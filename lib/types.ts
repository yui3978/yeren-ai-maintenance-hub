export type ISODateString = string;

export type DeviceCategory =
  | "refrigeration"
  | "ice_maker"
  | "coffee_machine"
  | "water_system"
  | "display_cabinet"
  | "electrical"
  | "other";

export type DeviceStatus =
  | "online"
  | "degraded"
  | "offline"
  | "maintenance";

export type DeviceCriticality = "critical" | "high" | "standard";

export type FaultCause =
  | "manufacturing_defect"
  | "normal_wear"
  | "misuse"
  | "accidental_damage"
  | "external_event"
  | "repeat_after_repair"
  | "unknown";

export type EvidenceItem =
  | "fault_photos"
  | "serial_plate_photo"
  | "purchase_proof"
  | "diagnostic_report"
  | "incident_report";

export interface WarrantyCoverage {
  readonly provider: string;
  readonly startDate: ISODateString;
  readonly endDate: ISODateString | null;
  readonly coveredFaults: readonly FaultCause[];
  readonly exclusions: readonly FaultCause[];
  readonly requiresPreAuthorization: boolean;
}

export interface Device {
  readonly id: string;
  readonly name: string;
  readonly assetCode: string;
  readonly category: DeviceCategory;
  readonly brand: string;
  readonly model: string;
  readonly serialNumber: string;
  readonly storeId: string;
  readonly storeName: string;
  readonly city: string;
  readonly region: string;
  readonly commissionedAt: ISODateString;
  readonly purchasePriceCny: number;
  readonly status: DeviceStatus;
  readonly criticality: DeviceCriticality;
  readonly recentFailureCount: number;
  readonly lastServiceAt?: ISODateString;
  readonly warranty: WarrantyCoverage;
  readonly tags: readonly string[];
}

export type WorkOrderSeverity = "low" | "medium" | "high" | "critical";

export type WorkOrderStatus =
  | "pending_review"
  | "approved"
  | "assigned"
  | "in_progress"
  | "waiting_parts"
  | "resolved"
  | "closed";

export type SafetyRisk = "none" | "low" | "medium" | "high" | "critical";

export type OperationalImpact =
  | "none"
  | "partial"
  | "single_store_blocked"
  | "multi_store_blocked";

export interface PreviousService {
  readonly supplierId: string;
  readonly completedAt: ISODateString;
  readonly callbackCoverageUntil: ISODateString;
}

export interface WorkOrder {
  readonly id: string;
  readonly deviceId: string;
  readonly title: string;
  readonly description: string;
  readonly reportedAt: ISODateString;
  readonly reportedBy: string;
  readonly status: WorkOrderStatus;
  readonly severity: WorkOrderSeverity;
  readonly diagnosedCause: FaultCause;
  readonly safetyRisk: SafetyRisk;
  readonly foodSafetyRisk: boolean;
  readonly operationalImpact: OperationalImpact;
  readonly affectedStores: number;
  readonly revenueAtRiskPerHourCny: number;
  readonly estimatedPartsCostCny: number;
  readonly estimatedLaborCostCny: number;
  readonly submittedEvidence: readonly EvidenceItem[];
  readonly requiredEvidence: readonly EvidenceItem[];
  readonly requiredCapabilities: readonly string[];
  readonly previousService?: PreviousService;
  readonly symptoms: readonly string[];
}

export type SupplierCapacity = "available" | "limited" | "unavailable";

export interface ServiceSupplier {
  readonly id: string;
  readonly name: string;
  readonly serviceRegions: readonly string[];
  readonly categories: readonly DeviceCategory[];
  readonly capabilities: readonly string[];
  readonly authorizedWarrantyBrands: readonly string[];
  readonly isActive: boolean;
  readonly emergency24h: boolean;
  readonly capacity: SupplierCapacity;
  readonly averageResponseMinutes: number;
  readonly onTimeRate: number;
  readonly firstTimeFixRate: number;
  readonly repeatFailureRate: number;
  /** 1.0 represents the benchmark cost; lower is less expensive. */
  readonly averageCostIndex: number;
  /** A score from 0 to 5. */
  readonly satisfactionScore: number;
  readonly completedOrders: number;
}

export type PriorityLevel = "P0" | "P1" | "P2" | "P3";

export interface DecisionReason {
  readonly code: string;
  readonly label: string;
  readonly detail: string;
}

export type ResponsibilityRoute =
  | "manufacturer_warranty"
  | "supplier_callback"
  | "internal_maintenance_budget"
  | "insurer_or_responsible_party"
  | "manual_review";

export type WarrantyEligibility =
  | "eligible"
  | "not_eligible"
  | "needs_review";

export interface WarrantyDecision {
  readonly eligibility: WarrantyEligibility;
  readonly responsibility: ResponsibilityRoute;
  readonly recommendedAction: string;
  readonly humanReviewRequired: boolean;
  readonly isWithinWarrantyTerm: boolean;
  readonly evidenceComplete: boolean;
  readonly evaluatedAt: ISODateString;
  readonly method: "transparent_rules_v1";
  readonly reasons: readonly DecisionReason[];
  readonly disclaimer: string;
}

export interface SlaTarget {
  readonly acknowledgementMinutes: number;
  readonly onSiteHours: number;
  readonly restoreHours: number;
}

export interface PriorityDecision {
  readonly priority: PriorityLevel;
  readonly score: number;
  readonly label: string;
  readonly sla: SlaTarget;
  readonly acknowledgementDueAt: ISODateString;
  readonly onSiteDueAt: ISODateString;
  readonly restoreDueAt: ISODateString;
  readonly reasons: readonly DecisionReason[];
  readonly method: "transparent_rules_v1";
}

export type SupplierMetric =
  | "response"
  | "onTime"
  | "firstTimeFix"
  | "repeatFailure"
  | "cost"
  | "satisfaction";

export type SupplierScoreWeights = Readonly<Record<SupplierMetric, number>>;

export interface SupplierScoreBreakdown {
  readonly metric: SupplierMetric;
  readonly label: string;
  readonly rawValue: number;
  readonly normalizedScore: number;
  readonly weight: number;
  readonly weightedScore: number;
  readonly explanation: string;
}

export interface SupplierScore {
  readonly supplier: ServiceSupplier;
  readonly eligible: boolean;
  readonly totalScore: number;
  readonly baseScore: number;
  readonly adjustmentScore: number;
  readonly breakdown: readonly SupplierScoreBreakdown[];
  readonly adjustments: readonly DecisionReason[];
  readonly eligibilityReasons: readonly DecisionReason[];
  readonly disqualifiers: readonly DecisionReason[];
  readonly recommendationReasons: readonly string[];
}

export interface SupplierRecommendation {
  readonly recommended: SupplierScore | null;
  readonly alternatives: readonly SupplierScore[];
  readonly allScores: readonly SupplierScore[];
  readonly summary: string;
  readonly method: "explainable_weighted_rules_v1";
  readonly weights: SupplierScoreWeights;
  readonly disclaimer: string;
}
