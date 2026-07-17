import type {
  DecisionReason,
  Device,
  PriorityDecision,
  PriorityLevel,
  ResponsibilityRoute,
  ServiceSupplier,
  SlaTarget,
  SupplierMetric,
  SupplierRecommendation,
  SupplierScore,
  SupplierScoreBreakdown,
  SupplierScoreWeights,
  WarrantyDecision,
  WorkOrder,
} from "./types";

export const DECISION_SUPPORT_DISCLAIMER =
  "该结论由可解释的演示规则计算，仅用于辅助分诊与审批预检，不是实际 AI 模型输出，也不能替代保修条款、现场诊断或人工审批。";

export const DEFAULT_SUPPLIER_WEIGHTS: SupplierScoreWeights = Object.freeze({
  response: 0.2,
  onTime: 0.18,
  firstTimeFix: 0.24,
  repeatFailure: 0.16,
  cost: 0.1,
  satisfaction: 0.12,
});

export const SLA_BY_PRIORITY: Readonly<Record<PriorityLevel, SlaTarget>> = Object.freeze({
  P0: { acknowledgementMinutes: 10, onSiteHours: 2, restoreHours: 4 },
  P1: { acknowledgementMinutes: 30, onSiteHours: 4, restoreHours: 8 },
  P2: { acknowledgementMinutes: 120, onSiteHours: 8, restoreHours: 24 },
  P3: { acknowledgementMinutes: 240, onSiteHours: 24, restoreHours: 72 },
});

const priorityLabels: Readonly<Record<PriorityLevel, string>> = {
  P0: "紧急处置",
  P1: "高优先级",
  P2: "常规优先级",
  P3: "计划处理",
};

const metricLabels: Readonly<Record<SupplierMetric, string>> = {
  response: "响应速度",
  onTime: "准时到场",
  firstTimeFix: "首次修复",
  repeatFailure: "重复故障控制",
  cost: "成本表现",
  satisfaction: "门店满意度",
};

function clamp(value: number, minimum = 0, maximum = 100): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function round(value: number, precision = 1): number {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function parseDate(value: string, fieldName: string): Date {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} 必须是有效的 ISO 日期字符串`);
  }
  return date;
}

function addMinutes(date: Date, minutes: number): string {
  return new Date(date.getTime() + minutes * 60_000).toISOString();
}

function addHours(date: Date, hours: number): string {
  return addMinutes(date, hours * 60);
}

function reason(code: string, label: string, detail: string): DecisionReason {
  return { code, label, detail };
}

function isEvidenceComplete(workOrder: WorkOrder): boolean {
  return workOrder.requiredEvidence.every((item) => workOrder.submittedEvidence.includes(item));
}

function isWithinDateRange(at: Date, startDate: string, endDate: string | null): boolean {
  const start = parseDate(startDate, "warranty.startDate");
  const end = endDate ? parseDate(endDate, "warranty.endDate") : null;
  return at.getTime() >= start.getTime() && (!end || at.getTime() <= end.getTime());
}

function hasActiveCallback(workOrder: WorkOrder, at: Date): boolean {
  return Boolean(
    workOrder.previousService &&
      at.getTime() <= parseDate(workOrder.previousService.callbackCoverageUntil, "callbackCoverageUntil").getTime(),
  );
}

/**
 * Produces a warranty pre-check and responsibility route. It never mutates the
 * work order and always flags ambiguous or incomplete claims for human review.
 */
export function evaluateWarranty(
  device: Device,
  workOrder: WorkOrder,
  evaluatedAt: string | Date = new Date(),
): WarrantyDecision {
  const at = evaluatedAt instanceof Date ? evaluatedAt : parseDate(evaluatedAt, "evaluatedAt");
  const reasons: DecisionReason[] = [];
  const evidenceComplete = isEvidenceComplete(workOrder);
  const isWithinWarrantyTerm = isWithinDateRange(
    at,
    device.warranty.startDate,
    device.warranty.endDate,
  );

  if (workOrder.deviceId !== device.id) {
    return {
      eligibility: "needs_review",
      responsibility: "manual_review",
      recommendedAction: "核对设备与工单关联后再继续审批。",
      humanReviewRequired: true,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons: [reason("DEVICE_MISMATCH", "设备不匹配", "工单中的设备编号与传入设备不一致。")],
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  if (workOrder.diagnosedCause === "repeat_after_repair" && hasActiveCallback(workOrder, at)) {
    reasons.push(
      reason("CALLBACK_ACTIVE", "返修期有效", "上次服务仍在返修保障期内，优先由原服务商复检。"),
    );
    return {
      eligibility: "eligible",
      responsibility: "supplier_callback",
      recommendedAction: "联系原服务商启动返修复检；结算前核验上次工单和返修条款。",
      humanReviewRequired: true,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons,
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  if (!evidenceComplete) {
    const missing = workOrder.requiredEvidence.filter(
      (item) => !workOrder.submittedEvidence.includes(item),
    );
    reasons.push(
      reason("EVIDENCE_INCOMPLETE", "材料不完整", `缺少 ${missing.join("、")}，无法完成保修预检。`),
    );
    return {
      eligibility: "needs_review",
      responsibility: "manual_review",
      recommendedAction: "补齐材料并由保修专员复核故障原因。",
      humanReviewRequired: true,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons,
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  if (["misuse", "accidental_damage", "external_event"].includes(workOrder.diagnosedCause)) {
    reasons.push(
      reason(
        "RESPONSIBLE_PARTY_ROUTE",
        "外部责任路径",
        "故障原因属于误用、意外损坏或外部事件，通常不进入制造商保修。",
      ),
    );
    return {
      eligibility: "not_eligible",
      responsibility: "insurer_or_responsible_party",
      recommendedAction: "保全现场证据，并转保险或责任方认定流程。",
      humanReviewRequired: true,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons,
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  if (!isWithinWarrantyTerm) {
    reasons.push(
      reason("WARRANTY_EXPIRED", "已过保修期", "评估时间不在设备保修起止日期内。"),
    );
    return {
      eligibility: "not_eligible",
      responsibility: "internal_maintenance_budget",
      recommendedAction: "按门店维修预算审批，并比较服务商成本与修复时效。",
      humanReviewRequired: false,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons,
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  if (
    device.warranty.exclusions.includes(workOrder.diagnosedCause) ||
    !device.warranty.coveredFaults.includes(workOrder.diagnosedCause)
  ) {
    if (workOrder.diagnosedCause === "unknown") {
      reasons.push(
        reason("CAUSE_UNKNOWN", "故障原因待确认", "设备仍在保修期，但当前诊断不足以判断是否属于承保故障。"),
      );
      return {
        eligibility: "needs_review",
        responsibility: "manual_review",
        recommendedAction: "安排有资质的诊断并向制造商申请预授权。",
        humanReviewRequired: true,
        isWithinWarrantyTerm,
        evidenceComplete,
        evaluatedAt: at.toISOString(),
        method: "transparent_rules_v1",
        reasons,
        disclaimer: DECISION_SUPPORT_DISCLAIMER,
      };
    }

    reasons.push(
      reason("WARRANTY_EXCLUSION", "不在承保范围", "诊断原因不在设备保修的承保故障列表中。"),
    );
    return {
      eligibility: "not_eligible",
      responsibility: "internal_maintenance_budget",
      recommendedAction: "按非保修维修审批；最终以制造商条款核验结果为准。",
      humanReviewRequired: true,
      isWithinWarrantyTerm,
      evidenceComplete,
      evaluatedAt: at.toISOString(),
      method: "transparent_rules_v1",
      reasons,
      disclaimer: DECISION_SUPPORT_DISCLAIMER,
    };
  }

  reasons.push(
    reason("WITHIN_WARRANTY", "处于保修期", "设备在保修期限内，且诊断原因列入承保故障。"),
  );
  if (device.warranty.requiresPreAuthorization) {
    reasons.push(
      reason("PREAUTH_REQUIRED", "需要预授权", "制造商条款要求维修前取得授权。"),
    );
  }

  return {
    eligibility: "eligible",
    responsibility: "manufacturer_warranty",
    recommendedAction: device.warranty.requiresPreAuthorization
      ? "向制造商提交材料取得预授权后派单。"
      : "进入制造商保修派单，并保留诊断与结算凭证。",
    humanReviewRequired: device.warranty.requiresPreAuthorization,
    isWithinWarrantyTerm,
    evidenceComplete,
    evaluatedAt: at.toISOString(),
    method: "transparent_rules_v1",
    reasons,
    disclaimer: DECISION_SUPPORT_DISCLAIMER,
  };
}

/** Alias for screens that frame the result as a responsibility routing step. */
export function routeResponsibility(
  device: Device,
  workOrder: WorkOrder,
  evaluatedAt?: string | Date,
): ResponsibilityRoute {
  return evaluateWarranty(device, workOrder, evaluatedAt).responsibility;
}

/** Calculates deterministic priority and SLA timestamps from operational impact. */
export function calculatePriorityAndSla(
  device: Device,
  workOrder: WorkOrder,
): PriorityDecision {
  let score = 0;
  const reasons: DecisionReason[] = [];

  const safetyPoints = { none: 0, low: 4, medium: 12, high: 30, critical: 55 }[workOrder.safetyRisk];
  score += safetyPoints;
  if (safetyPoints > 0) {
    reasons.push(reason("SAFETY_RISK", "安全风险", `${workOrder.safetyRisk} 级安全风险计 ${safetyPoints} 分。`));
  }

  if (workOrder.foodSafetyRisk) {
    score += 30;
    reasons.push(reason("FOOD_SAFETY", "食品安全", "存在食品安全影响，计 30 分。"));
  }

  const impactPoints = {
    none: 0,
    partial: 10,
    single_store_blocked: 28,
    multi_store_blocked: 45,
  }[workOrder.operationalImpact];
  score += impactPoints;
  if (impactPoints > 0) {
    reasons.push(reason("OPERATIONAL_IMPACT", "营业影响", `营业影响计 ${impactPoints} 分。`));
  }

  const criticalityPoints = { standard: 3, high: 10, critical: 18 }[device.criticality];
  score += criticalityPoints;
  reasons.push(reason("DEVICE_CRITICALITY", "设备关键度", `设备关键度计 ${criticalityPoints} 分。`));

  const severityPoints = { low: 0, medium: 5, high: 10, critical: 16 }[workOrder.severity];
  score += severityPoints;

  if (workOrder.affectedStores > 1) {
    const multiStorePoints = Math.min(12, (workOrder.affectedStores - 1) * 3);
    score += multiStorePoints;
    reasons.push(reason("MULTI_STORE", "多店影响", `${workOrder.affectedStores} 家门店受影响，追加 ${multiStorePoints} 分。`));
  }

  if (workOrder.revenueAtRiskPerHourCny >= 3000) {
    score += 8;
    reasons.push(reason("REVENUE_AT_RISK", "营业损失", "每小时营业风险金额达到高影响阈值，追加 8 分。"));
  } else if (workOrder.revenueAtRiskPerHourCny >= 1000) {
    score += 4;
  }

  if (device.recentFailureCount >= 2) {
    score += 5;
    reasons.push(reason("REPEAT_FAILURE", "近期重复故障", "近期故障达到 2 次或以上，追加 5 分。"));
  }

  score = clamp(score);
  const priority: PriorityLevel =
    workOrder.safetyRisk === "critical" || score >= 80
      ? "P0"
      : score >= 55
        ? "P1"
        : score >= 25
          ? "P2"
          : "P3";
  const sla = SLA_BY_PRIORITY[priority];
  const reportedAt = parseDate(workOrder.reportedAt, "workOrder.reportedAt");

  return {
    priority,
    score,
    label: priorityLabels[priority],
    sla,
    acknowledgementDueAt: addMinutes(reportedAt, sla.acknowledgementMinutes),
    onSiteDueAt: addHours(reportedAt, sla.onSiteHours),
    restoreDueAt: addHours(reportedAt, sla.restoreHours),
    reasons,
    method: "transparent_rules_v1",
  };
}

/** Short alias for clients that only need the combined decision object. */
export const calculatePriority = calculatePriorityAndSla;

function normalizeWeights(weights: SupplierScoreWeights): SupplierScoreWeights {
  const entries = Object.entries(weights) as [SupplierMetric, number][];
  const invalid = entries.find(([, weight]) => !Number.isFinite(weight) || weight < 0);
  if (invalid) {
    throw new Error(`服务商权重 ${invalid[0]} 必须是非负有限数值`);
  }
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (total <= 0) {
    throw new Error("服务商权重之和必须大于 0");
  }
  return Object.fromEntries(entries.map(([key, value]) => [key, value / total])) as SupplierScoreWeights;
}

function normalizedMetricScores(supplier: ServiceSupplier, targetResponseMinutes: number): Record<SupplierMetric, number> {
  const safeTarget = Math.max(1, targetResponseMinutes);
  return {
    response: clamp(100 - ((supplier.averageResponseMinutes - safeTarget) / (safeTarget * 2)) * 100),
    onTime: clamp(supplier.onTimeRate * 100),
    firstTimeFix: clamp(supplier.firstTimeFixRate * 100),
    repeatFailure: clamp((1 - supplier.repeatFailureRate) * 100),
    cost: clamp(((1.4 - supplier.averageCostIndex) / 0.6) * 100),
    satisfaction: clamp((supplier.satisfactionScore / 5) * 100),
  };
}

function rawMetricValue(supplier: ServiceSupplier, metric: SupplierMetric): number {
  const values: Record<SupplierMetric, number> = {
    response: supplier.averageResponseMinutes,
    onTime: supplier.onTimeRate,
    firstTimeFix: supplier.firstTimeFixRate,
    repeatFailure: supplier.repeatFailureRate,
    cost: supplier.averageCostIndex,
    satisfaction: supplier.satisfactionScore,
  };
  return values[metric];
}

function metricExplanation(
  supplier: ServiceSupplier,
  metric: SupplierMetric,
  targetResponseMinutes: number,
): string {
  const explanations: Record<SupplierMetric, string> = {
    response: `平均 ${supplier.averageResponseMinutes} 分钟，SLA 响应目标 ${targetResponseMinutes} 分钟。`,
    onTime: `历史准时率 ${(supplier.onTimeRate * 100).toFixed(1)}%。`,
    firstTimeFix: `历史首次修复率 ${(supplier.firstTimeFixRate * 100).toFixed(1)}%。`,
    repeatFailure: `历史重复故障率 ${(supplier.repeatFailureRate * 100).toFixed(1)}%，数值越低越好。`,
    cost: `平均成本指数 ${supplier.averageCostIndex.toFixed(2)}，1.00 为演示基准。`,
    satisfaction: `历史满意度 ${supplier.satisfactionScore.toFixed(1)} / 5。`,
  };
  return explanations[metric];
}

export interface ScoreSupplierOptions {
  readonly weights?: SupplierScoreWeights;
  readonly priority?: PriorityLevel;
  readonly responsibility?: ResponsibilityRoute;
}

/** Scores one supplier and retains every normalized component for UI explanation. */
export function scoreSupplier(
  supplier: ServiceSupplier,
  device: Device,
  workOrder: WorkOrder,
  options: ScoreSupplierOptions = {},
): SupplierScore {
  const priority = options.priority ?? calculatePriorityAndSla(device, workOrder).priority;
  const targetResponseMinutes = SLA_BY_PRIORITY[priority].acknowledgementMinutes;
  const weights = normalizeWeights(options.weights ?? DEFAULT_SUPPLIER_WEIGHTS);
  const scores = normalizedMetricScores(supplier, targetResponseMinutes);
  const breakdown = (Object.keys(weights) as SupplierMetric[]).map((metric): SupplierScoreBreakdown => ({
    metric,
    label: metricLabels[metric],
    rawValue: rawMetricValue(supplier, metric),
    normalizedScore: round(scores[metric]),
    weight: round(weights[metric], 3),
    weightedScore: round(scores[metric] * weights[metric], 2),
    explanation: metricExplanation(supplier, metric, targetResponseMinutes),
  }));
  const baseScore = round(breakdown.reduce((sum, item) => sum + item.weightedScore, 0));

  const eligibilityReasons: DecisionReason[] = [];
  const disqualifiers: DecisionReason[] = [];
  const adjustments: DecisionReason[] = [];

  if (!supplier.isActive) {
    disqualifiers.push(reason("SUPPLIER_INACTIVE", "服务商未启用", "当前服务商不在可派单状态。"));
  }
  if (supplier.capacity === "unavailable") {
    disqualifiers.push(reason("NO_CAPACITY", "暂无产能", "服务商当前无可用派单产能。"));
  }
  if (!supplier.serviceRegions.includes(device.region)) {
    disqualifiers.push(reason("REGION_UNSUPPORTED", "区域不覆盖", `服务范围不包含${device.region}。`));
  } else {
    eligibilityReasons.push(reason("REGION_MATCH", "区域匹配", `服务范围覆盖${device.region}。`));
  }
  if (!supplier.categories.includes(device.category)) {
    disqualifiers.push(reason("CATEGORY_UNSUPPORTED", "设备类别不支持", "服务商未声明该设备类别的维修能力。"));
  }

  const missingCapabilities = workOrder.requiredCapabilities.filter(
    (capability) => !supplier.capabilities.includes(capability),
  );
  if (missingCapabilities.length > 0) {
    disqualifiers.push(
      reason("CAPABILITY_MISSING", "能力不完整", `缺少能力：${missingCapabilities.join("、")}。`),
    );
  } else {
    eligibilityReasons.push(reason("CAPABILITY_MATCH", "能力匹配", "具备本工单要求的全部维修能力。"));
  }

  let adjustmentScore = 0;
  if (
    options.responsibility === "manufacturer_warranty" &&
    supplier.authorizedWarrantyBrands.includes(device.brand)
  ) {
    adjustmentScore += 4;
    adjustments.push(reason("WARRANTY_AUTHORIZED", "品牌保修授权", "具备该品牌保修授权，追加 4 分。"));
  }
  if ((priority === "P0" || priority === "P1") && supplier.emergency24h) {
    adjustmentScore += 2;
    adjustments.push(reason("EMERGENCY_READY", "紧急服务能力", "高优先级工单具备 24 小时应急能力，追加 2 分。"));
  }
  if (supplier.capacity === "limited") {
    adjustmentScore -= 3;
    adjustments.push(reason("CAPACITY_LIMITED", "产能有限", "当前产能有限，扣减 3 分。"));
  }
  if (workOrder.previousService?.supplierId === supplier.id && workOrder.diagnosedCause === "repeat_after_repair") {
    adjustmentScore += 5;
    adjustments.push(reason("ORIGINAL_SUPPLIER", "原服务商返修", "重复故障优先由原服务商复检，追加 5 分。"));
  }

  const eligible = disqualifiers.length === 0;
  const totalScore = eligible ? round(clamp(baseScore + adjustmentScore)) : 0;
  const strongestMetrics = [...breakdown]
    .sort((a, b) => b.weightedScore - a.weightedScore)
    .slice(0, 2)
    .map((item) => `${item.label} ${item.normalizedScore.toFixed(1)} 分`);
  const recommendationReasons = eligible
    ? [
        `综合得分 ${totalScore.toFixed(1)} 分（基础 ${baseScore.toFixed(1)}，调整 ${adjustmentScore >= 0 ? "+" : ""}${adjustmentScore.toFixed(1)}）。`,
        `主要贡献项：${strongestMetrics.join("、")}。`,
        ...adjustments.map((item) => item.detail),
      ]
    : disqualifiers.map((item) => item.detail);

  return {
    supplier,
    eligible,
    totalScore,
    baseScore,
    adjustmentScore,
    breakdown,
    adjustments,
    eligibilityReasons,
    disqualifiers,
    recommendationReasons,
  };
}

export interface RecommendSupplierOptions extends ScoreSupplierOptions {
  readonly maxAlternatives?: number;
}

/** Ranks suppliers with explicit eligibility gates, weights and recommendation reasons. */
export function recommendSuppliers(
  device: Device,
  workOrder: WorkOrder,
  suppliers: readonly ServiceSupplier[],
  options: RecommendSupplierOptions = {},
): SupplierRecommendation {
  const weights = normalizeWeights(options.weights ?? DEFAULT_SUPPLIER_WEIGHTS);
  const priorityDecision = calculatePriorityAndSla(device, workOrder);
  const warrantyDecision = evaluateWarranty(device, workOrder);
  const scores = suppliers
    .map((supplier) =>
      scoreSupplier(supplier, device, workOrder, {
        weights,
        priority: options.priority ?? priorityDecision.priority,
        responsibility: options.responsibility ?? warrantyDecision.responsibility,
      }),
    )
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.supplier.completedOrders !== a.supplier.completedOrders) {
        return b.supplier.completedOrders - a.supplier.completedOrders;
      }
      return a.supplier.name.localeCompare(b.supplier.name, "zh-CN");
    });

  const eligible = scores.filter((item) => item.eligible);
  const recommended = eligible[0] ?? null;
  const maxAlternatives = Math.max(0, Math.floor(options.maxAlternatives ?? 2));
  const alternatives = eligible.slice(1, maxAlternatives + 1);

  return {
    recommended,
    alternatives,
    allScores: scores,
    summary: recommended
      ? `建议优先联系${recommended.supplier.name}：资格校验通过，综合得分 ${recommended.totalScore.toFixed(1)} 分。最终派单仍需人工确认产能、报价与保修授权。`
      : "当前没有同时满足区域、设备类别、能力与产能要求的服务商，请转人工扩充候选池。",
    method: "explainable_weighted_rules_v1",
    weights,
    disclaimer: DECISION_SUPPORT_DISCLAIMER,
  };
}

/** Convenience helper for a complete work-order decision card. */
export function buildWorkOrderDecision(
  device: Device,
  workOrder: WorkOrder,
  suppliers: readonly ServiceSupplier[],
  evaluatedAt: string | Date = new Date(),
) {
  const warranty = evaluateWarranty(device, workOrder, evaluatedAt);
  const priority = calculatePriorityAndSla(device, workOrder);
  const supplierRecommendation = recommendSuppliers(device, workOrder, suppliers, {
    priority: priority.priority,
    responsibility: warranty.responsibility,
  });

  return { warranty, priority, supplierRecommendation } as const;
}
