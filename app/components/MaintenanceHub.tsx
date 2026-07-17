"use client";

import { useMemo, useState } from "react";
import {
  buildWorkOrderDecision,
  sampleDevices,
  sampleSuppliers,
  sampleWorkOrders,
} from "../../lib";

type Repair = {
  id: string;
  device: string;
  store: string;
  issue: string;
  time: string;
  confidence: number;
  risk: "紧急" | "普通";
  amount: string;
};

type Provider = {
  name: string;
  initials: string;
  specialty: string;
  score: number;
  coverage: string;
  response: string;
  responseMinutes: number;
  firstFixRate: number;
  completed: number;
  warranty: string;
  color: string;
  rationale: string;
};

const demoDecision = buildWorkOrderDecision(
  sampleDevices[0],
  sampleWorkOrders[0],
  sampleSuppliers,
  "2026-07-18T01:00:00.000Z",
);

const responsibilityLabels = {
  manufacturer_warranty: "设备供应商承担",
  supplier_callback: "原服务商返修",
  internal_maintenance_budget: "内部维修预算",
  insurer_or_responsible_party: "保险或责任方",
  manual_review: "等待人工复核",
} as const;

const repairs: Repair[] = [
  {
    id: "AI-0728",
    device: "YR-S2 双缸冰淇淋机",
    store: "上海 · 武康路店",
    issue: "出料速度变慢，AI 初判搅拌轴组件异常",
    time: "8 分钟前",
    confidence: 94,
    risk: "紧急",
    amount: "¥680–920",
  },
  {
    id: "AI-0727",
    device: "FZ-620 立式低温冷冻柜",
    store: "杭州 · 湖滨银泰店",
    issue: "柜内温度波动，疑似冷凝器散热异常",
    time: "24 分钟前",
    confidence: 87,
    risk: "普通",
    amount: "¥420–660",
  },
  {
    id: "AI-0726",
    device: "IM-45 商用制冰机",
    store: "苏州 · 仁恒仓街店",
    issue: "制冰周期延长，疑似冷凝器积尘",
    time: "41 分钟前",
    confidence: 91,
    risk: "普通",
    amount: "¥280–450",
  },
];

const providers: Provider[] = demoDecision.supplierRecommendation.allScores
  .filter((item) => item.eligible)
  .slice(0, 3)
  .map((item, index) => ({
    name: item.supplier.name,
    initials: item.supplier.name.slice(0, 1),
    specialty: item.supplier.categories.includes("ice_maker")
      ? "制冰机 · 商用制冷"
      : "门店综合设备",
    score: item.totalScore,
    coverage: item.supplier.serviceRegions.join(" / "),
    response: `${item.supplier.averageResponseMinutes} 分钟`,
    responseMinutes: item.supplier.averageResponseMinutes,
    firstFixRate: item.supplier.firstTimeFixRate,
    completed: item.supplier.completedOrders,
    warranty: item.supplier.authorizedWarrantyBrands.includes(sampleDevices[0].brand)
      ? "原厂授权"
      : "平台认证",
    color: ["#315f53", "#e7653d", "#3d70a3"][index] ?? "#315f53",
    rationale: item.recommendationReasons[0] ?? "通过区域、能力与产能资格校验",
  }));

const orders = [
  { id: "WO-240718-09", store: "上海武康路店", device: "双缸冰淇淋机", provider: "迅维商用设备服务", stage: 3, eta: "预计 16:30 完成", tone: "orange" },
  { id: "WO-240718-06", store: "南京德基店", device: "低温冷冻柜", provider: "匠心机电服务", stage: 2, eta: "工程师距门店 3.2 km", tone: "blue" },
  { id: "WO-240717-21", store: "杭州湖滨银泰店", device: "商用制冰机", provider: "恒通门店维修", stage: 4, eta: "待门店验收", tone: "green" },
];

const navItems = [
  ["overview", "⌂", "管理总览"],
  ["approval", "✦", "AI 报修审批"],
  ["warranty", "盾", "保修责任判断"],
  ["matching", "⌁", "服务商智能匹配"],
  ["orders", "单", "工单进度"],
];

const stageNames = ["报修受理", "服务商接单", "到店检修", "完成验收"];

export function MaintenanceHub() {
  const [activeNav, setActiveNav] = useState("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [selectedRepair, setSelectedRepair] = useState(0);
  const [approved, setApproved] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [warrantyMode, setWarrantyMode] = useState<"ai" | "manual">("ai");
  const [providerFilter, setProviderFilter] = useState("综合最优");
  const [dispatched, setDispatched] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState(0);
  const [toast, setToast] = useState("");
  const [quickRepair, setQuickRepair] = useState(false);

  const pendingRepairs = useMemo(
    () => repairs.filter((repair) => !approved.includes(repair.id) && !dismissed.includes(repair.id)),
    [approved, dismissed],
  );

  const sortedProviders = useMemo(() => {
    const items = [...providers];
    if (providerFilter === "响应最快") {
      return items.sort((a, b) => a.responseMinutes - b.responseMinutes);
    }
    if (providerFilter === "首次修复率") {
      return items.sort((a, b) => b.firstFixRate - a.firstFixRate);
    }
    return items.sort((a, b) => b.score - a.score);
  }, [providerFilter]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const navigate = (id: string) => {
    setActiveNav(id);
    setMobileOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const approveRepair = (id: string) => {
    setApproved((items) => [...items, id]);
    showToast(`${id} 已审批，正在生成工单`);
  };

  const rejectRepair = (id: string) => {
    setDismissed((items) => [...items, id]);
    showToast(`${id} 已转人工复核`);
  };

  const submitQuickRepair = () => {
    setQuickRepair(false);
    showToast("报修已提交，AI 正在识别故障");
  };

  return (
    <main className="hub-shell">
      <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`} aria-label="主导航">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true"><span>Y</span></div>
          <div><strong>野人先生</strong><small>AI 设备运维中枢</small></div>
        </div>

        <nav className="nav-list">
          <p className="nav-label">工作台</p>
          {navItems.map(([id, icon, label]) => (
            <button key={id} type="button" className={activeNav === id ? "active" : ""} onClick={() => navigate(id)}>
              <span className="nav-icon" aria-hidden="true">{icon}</span><span>{label}</span>
              {id === "approval" && pendingRepairs.length > 0 && <em>{pendingRepairs.length}</em>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="health-mini">
            <div className="health-title"><span className="live-dot" />系统运行正常</div>
            <div className="health-row"><span>AI 诊断服务</span><strong>99.98%</strong></div>
            <div className="health-bar"><i /></div>
          </div>
          <button className="account" type="button" onClick={() => showToast("账户菜单已展开") }>
            <span className="avatar">林</span><span><strong>林知夏</strong><small>全国运维经理</small></span><b>•••</b>
          </button>
        </div>
      </aside>

      {mobileOpen && <button className="backdrop" type="button" aria-label="关闭导航" onClick={() => setMobileOpen(false)} />}

      <section className="workspace">
        <header className="topbar">
          <button className="menu-button" type="button" aria-label="打开导航" aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>☰</button>
          <div className="today"><span>2026 年 7 月 18 日 · 周六</span><strong>早上好，知夏</strong></div>
          <div className="top-actions">
            <button type="button" className="icon-button" aria-label="查看通知" onClick={() => showToast("暂无新的系统通知")}>♢<span /></button>
            <button type="button" className="pending-button" onClick={() => navigate("approval")}><span className="spark">✦</span>待审批 <b>{pendingRepairs.length}</b></button>
            <button type="button" className="primary-button" data-testid="open-quick-repair" onClick={() => setQuickRepair(true)}>＋ 快速报修</button>
          </div>
        </header>

        <div className="content">
          <section id="overview" className="hero-section section-anchor" aria-labelledby="overview-title">
            <div className="hero-copy">
              <div className="eyebrow"><span />全国设备运维实时驾驶舱</div>
              <h1 id="overview-title">让每一次设备故障，<br/><em>都被更快地解决。</em></h1>
              <p>AI 自动判断责任、匹配服务商、跟进履约。你只需要处理真正需要决策的部分。</p>
            </div>
            <div className="hero-status" aria-label="全国设备健康指数">
              <div className="ring"><div><strong>96.4</strong><small>健康指数</small></div></div>
              <div><span>全国 128 家门店</span><strong>1,846 台设备在线</strong><small><i>↑ 1.8%</i> 较上月提升</small></div>
            </div>
          </section>

          <section className="metric-grid" aria-label="关键运维指标">
            <article className="metric-card warm">
              <div className="metric-top"><span className="metric-icon">单</span><small>今日新增工单</small><b>+12%</b></div>
              <div className="metric-value">24 <small>单</small></div>
              <div className="mini-chart bars" aria-hidden="true">{[34,51,43,68,54,82,66,91,74,88,98,83].map((h, i) => <i key={i} style={{height:`${h}%`}} />)}</div>
            </article>
            <article className="metric-card blue">
              <div className="metric-top"><span className="metric-icon">✦</span><small>AI 自动处理率</small><b>+4.2%</b></div>
              <div className="metric-value">82.6<small>%</small></div>
              <div className="progress-line"><i style={{width:"82.6%"}} /></div>
              <p>本月已自动处理 <strong>386</strong> 个任务</p>
            </article>
            <article className="metric-card green">
              <div className="metric-top"><span className="metric-icon">时</span><small>平均响应时长</small><b>−8 分钟</b></div>
              <div className="metric-value">18 <small>分钟</small></div>
              <div className="tiny-trend"><span>目标 ≤ 30 分钟</span><strong>达标</strong></div>
            </article>
            <article className="metric-card cream">
              <div className="metric-top"><span className="metric-icon">¥</span><small>本月维保支出</small><b className="neutral">预算内</b></div>
              <div className="metric-value"><small>¥</small>128,460</div>
              <div className="budget"><span><i /></span><small>预算使用 64%</small></div>
            </article>
          </section>

          <section id="approval" className="panel approval-panel section-anchor" aria-labelledby="approval-title">
            <div className="panel-head">
              <div><span className="section-kicker">AI REPAIR REVIEW</span><h2 id="approval-title">AI 报修审批</h2><p>AI 已完成故障识别与费用预估，等待你的最终确认。</p></div>
              <button type="button" className="text-button" onClick={() => showToast("已展示全部待审批报修")}>查看全部 <span>→</span></button>
            </div>
            <div className="approval-layout">
              <div className="repair-list" role="list" aria-label="待审批报修列表">
                {pendingRepairs.length === 0 ? (
                  <div className="empty-state"><span>✓</span><strong>审批已清空</strong><p>所有 AI 报修均已处理。</p></div>
                ) : pendingRepairs.map((repair) => {
                  const originalIndex = repairs.findIndex((item) => item.id === repair.id);
                  return (
                    <button type="button" role="listitem" key={repair.id} className={`repair-card ${selectedRepair === originalIndex ? "selected" : ""}`} onClick={() => setSelectedRepair(originalIndex)}>
                      <span className={`urgency ${repair.risk === "紧急" ? "urgent" : ""}`}>{repair.risk}</span>
                      <span className="repair-main"><small>{repair.id} · {repair.time}</small><strong>{repair.device}</strong><span>{repair.store}</span><p>{repair.issue}</p></span>
                      <span className="confidence"><small>AI 置信度</small><strong>{repair.confidence}%</strong><i><b style={{width:`${repair.confidence}%`}} /></i></span>
                    </button>
                  );
                })}
              </div>

              <article className="decision-card">
                <div className="ai-tag"><span>✦</span> AI 决策建议</div>
                <div className="decision-title"><small>当前报修</small><strong>{repairs[selectedRepair].device}</strong><span>{repairs[selectedRepair].store} · {repairs[selectedRepair].id}</span></div>
                <div className="diagnosis">
                  <p>建议批准维修</p>
                  <h3>{repairs[selectedRepair].issue.split("，")[1] || "建议进行到店检测"}</h3>
                  <span>规则引擎结合营业影响、设备关键度与材料完整性生成建议；最终审批仍由维修负责人确认。</span>
                </div>
                <dl className="decision-facts">
                  <div><dt>预估费用</dt><dd>{repairs[selectedRepair].amount}</dd></div>
                  <div><dt>响应 SLA</dt><dd>{demoDecision.priority.sla.acknowledgementMinutes} 分钟</dd></div>
                  <div><dt>责任建议</dt><dd>{responsibilityLabels[demoDecision.warranty.responsibility]}</dd></div>
                </dl>
                <div className="decision-actions">
                  <button type="button" className="approve" data-testid="approve-repair" onClick={() => approveRepair(repairs[selectedRepair].id)}>✓ 批准并派单</button>
                  <button type="button" className="review" data-testid="submit-manual-review" onClick={() => rejectRepair(repairs[selectedRepair].id)}>提交人工审批</button>
                </div>
                <p className="audit-note">透明规则辅助预检 · 所有建议可追溯并须由人工最终确认</p>
              </article>
            </div>
          </section>

          <div className="two-column">
            <section id="warranty" className="panel warranty-panel section-anchor" aria-labelledby="warranty-title">
              <div className="panel-head compact">
                <div><span className="section-kicker">WARRANTY INTELLIGENCE</span><h2 id="warranty-title">保修责任判断</h2></div>
                <span className="ai-online"><i />AI 实时判断</span>
              </div>
              <div className="warranty-tabs" role="tablist" aria-label="判断方式">
                <button type="button" role="tab" aria-selected={warrantyMode === "ai"} className={warrantyMode === "ai" ? "active" : ""} onClick={() => setWarrantyMode("ai")}>AI 判断结果</button>
                <button type="button" role="tab" aria-selected={warrantyMode === "manual"} className={warrantyMode === "manual" ? "active" : ""} onClick={() => setWarrantyMode("manual")}>人工复核记录</button>
              </div>
              {warrantyMode === "ai" ? (
                <div className="warranty-body">
                  <div className="warranty-result">
                    <span className="shield">✓</span>
                    <div><small>规则预检 · {demoDecision.priority.priority} {demoDecision.priority.label}</small><strong>{responsibilityLabels[demoDecision.warranty.responsibility]}</strong><p>{demoDecision.warranty.recommendedAction}</p></div>
                  </div>
                  <div className="evidence-chain">
                    <p>判断依据</p>
                    <ol>
                      {demoDecision.warranty.reasons.map((item, index) => <li key={item.code}><span>{index + 1}</span><div><strong>{item.label}</strong><small>{item.detail}</small></div><b>已核验</b></li>)}
                      <li><span>{demoDecision.warranty.reasons.length + 1}</span><div><strong>材料完整性</strong><small>设备档案、故障视频与保修凭证已关联</small></div><b>{demoDecision.warranty.evidenceComplete ? "完整" : "待补充"}</b></li>
                    </ol>
                  </div>
                  <button type="button" className="outline-full" onClick={() => { setWarrantyMode("manual"); showToast("已打开人工复核记录"); }}>查看完整判断链路 <span>→</span></button>
                </div>
              ) : (
                <div className="manual-review">
                  <span>复</span><strong>最近一次人工复核</strong><p>2026-07-12 · 运维主管周成确认 AI 责任判断准确，无需调整。</p><button type="button" onClick={() => showToast("复核任务已创建")}>发起新复核</button>
                </div>
              )}
            </section>

            <section id="matching" className="panel matching-panel section-anchor" aria-labelledby="matching-title">
              <div className="panel-head compact">
                <div><span className="section-kicker">SMART MATCHING</span><h2 id="matching-title">服务商智能匹配</h2></div>
                <span className="match-count">已筛选 {providers.length} 家</span>
              </div>
              <div className="filter-row" aria-label="服务商排序方式">
                {["综合最优", "响应最快", "首次修复率"].map((filter) => <button type="button" key={filter} className={providerFilter === filter ? "active" : ""} onClick={() => setProviderFilter(filter)}>{filter}</button>)}
              </div>
              <div className="provider-list">
                {sortedProviders.map((provider, index) => (
                  <article className={`provider ${index === 0 ? "recommended" : ""}`} key={provider.name}>
                    {index === 0 && <span className="recommend-tag">AI 首选</span>}
                    <div className="provider-logo" style={{background:provider.color}}>{provider.initials}</div>
                    <div className="provider-info"><strong>{provider.name}</strong><span>{provider.specialty}</span><p title={provider.rationale}><b>综合 {provider.score.toFixed(1)}</b><i /> 已完成 {provider.completed} 单</p></div>
                    <dl><div><dt>覆盖区域</dt><dd>{provider.coverage}</dd></div><div><dt>预计响应</dt><dd>{provider.response}</dd></div><div><dt>服务资质</dt><dd>{provider.warranty}</dd></div></dl>
                    <button type="button" data-testid={`dispatch-provider-${index}`} className={dispatched === provider.name ? "dispatched" : ""} onClick={() => {setDispatched(provider.name); showToast(`已向${provider.name}派单`);}}>{dispatched === provider.name ? "已派单 ✓" : "确认派单"}</button>
                  </article>
                ))}
              </div>
            </section>
          </div>

          <section id="orders" className="panel orders-panel section-anchor" aria-labelledby="orders-title">
            <div className="panel-head">
              <div><span className="section-kicker">WORK ORDER TRACKING</span><h2 id="orders-title">进行中的工单</h2><p>3 个工单正在履约，所有关键节点由 AI 自动跟进。</p></div>
              <button type="button" className="text-button" onClick={() => showToast("已切换至工单管理视图")}>工单管理 <span>→</span></button>
            </div>
            <div className="order-layout">
              <div className="order-list" role="list" aria-label="进行中的工单">
                {orders.map((order, index) => (
                  <button type="button" role="listitem" key={order.id} className={selectedOrder === index ? "active" : ""} onClick={() => setSelectedOrder(index)}>
                    <span className={`order-signal ${order.tone}`} /><span><small>{order.id}</small><strong>{order.store}</strong><p>{order.device} · {order.provider}</p></span><b>{stageNames[order.stage - 1]}<i>›</i></b>
                  </button>
                ))}
              </div>
              <article className="order-detail">
                <div className="order-detail-head"><div><span>当前进度</span><strong>{orders[selectedOrder].store} · {orders[selectedOrder].device}</strong></div><span className="eta">{orders[selectedOrder].eta}</span></div>
                <div className="stepper">
                  {stageNames.map((stage, index) => (
                    <div className={index < orders[selectedOrder].stage ? "done" : index === orders[selectedOrder].stage ? "current" : ""} key={stage}>
                      <span>{index < orders[selectedOrder].stage ? "✓" : index + 1}</span><strong>{stage}</strong><small>{index < orders[selectedOrder].stage ? ["09:12", "09:26", "14:08", "待确认"][index] : "待进行"}</small>
                    </div>
                  ))}
                </div>
                <div className="order-update"><span className="engineer-avatar">陈</span><div><strong>工程师陈师傅已到店</strong><p>正在拆检搅拌轴组件，已上传 3 张现场照片。</p></div><small>14:12 更新</small></div>
              </article>
            </div>
          </section>

          <footer><span><i />数据已于 08:42 自动同步</span><p>© 2026 野人先生 · AI 让设备运维更简单</p><button type="button" onClick={() => showToast("帮助中心即将打开")}>帮助与反馈</button></footer>
        </div>
      </section>

      {quickRepair && (
        <div className="modal-wrap" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickRepair(false); }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="quick-title">
            <button className="modal-close" type="button" aria-label="关闭" onClick={() => setQuickRepair(false)}>×</button>
            <div className="modal-icon">＋</div><span className="section-kicker">QUICK REPAIR</span><h2 id="quick-title">快速报修</h2><p>填写基础信息，AI 将自动识别故障并推荐处理方案。</p>
            <label>门店<select defaultValue=""><option value="" disabled>选择报修门店</option><option>上海 · 武康路店</option><option>杭州 · 湖滨银泰店</option><option>南京 · 德基店</option></select></label>
            <label>设备<select defaultValue=""><option value="" disabled>选择故障设备</option><option>YR-S2 双缸冰淇淋机</option><option>FZ-620 立式低温冷冻柜</option><option>IM-45 商用制冰机</option></select></label>
            <label>故障描述<textarea placeholder="请描述设备目前的异常表现…" rows={3} /></label>
              <div className="modal-actions"><button type="button" onClick={() => setQuickRepair(false)}>取消</button><button type="button" data-testid="run-ai-analysis" onClick={submitQuickRepair}>运行AI分析</button></div>
          </section>
        </div>
      )}

      <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite"><span>✓</span>{toast}</div>

      <style>{styles}</style>
    </main>
  );
}

const styles = `
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; }
  button, select, textarea { font: inherit; }
  button { -webkit-tap-highlight-color: transparent; }
  .hub-shell { --ink:#17211c; --forest:#1d2b25; --muted:#707970; --line:#e4e1d9; --paper:#f5f3ed; --white:#fffefa; --orange:#e9663d; --blue:#2e6f98; min-height:100vh; background:var(--paper); color:var(--ink); font-family:var(--font-geist-sans),"PingFang SC","Microsoft YaHei",sans-serif; }
  .sidebar { position:fixed; inset:0 auto 0 0; width:248px; z-index:40; display:flex; flex-direction:column; color:#f7f3e8; background:var(--forest); border-right:1px solid rgba(255,255,255,.08); }
  .brand { height:96px; display:flex; align-items:center; gap:12px; padding:0 25px; border-bottom:1px solid rgba(255,255,255,.09); }
  .brand-mark { width:38px; height:38px; position:relative; display:grid; place-items:center; border:1px solid rgba(255,255,255,.6); transform:rotate(45deg); }
  .brand-mark:after { content:""; position:absolute; inset:5px; border:1px solid #ef8d68; }
  .brand-mark span { transform:rotate(-45deg); font-family:Georgia,serif; font-size:18px; font-weight:700; }
  .brand strong,.brand small { display:block; }
  .brand strong { font-size:17px; letter-spacing:.12em; }
  .brand small { margin-top:5px; color:#a8b2ac; font-size:10px; letter-spacing:.16em; }
  .nav-list { padding:24px 14px; flex:1; }
  .nav-label { margin:0 12px 12px; font-size:10px; letter-spacing:.22em; color:#718078; }
  .nav-list button { position:relative; width:100%; display:flex; align-items:center; gap:12px; padding:12px 13px; margin-bottom:5px; border:0; border-radius:7px; color:#b8c1bb; background:transparent; cursor:pointer; text-align:left; font-size:13px; transition:.2s ease; }
  .nav-list button:hover,.nav-list button:focus-visible { background:rgba(255,255,255,.07); color:white; outline:none; }
  .nav-list button.active { background:#30463c; color:white; box-shadow:inset 3px 0 #ef7148; }
  .nav-icon { width:25px; height:25px; display:grid; place-items:center; color:#d8dfda; font-size:13px; border:1px solid rgba(255,255,255,.18); border-radius:5px; }
  .nav-list em { margin-left:auto; width:20px; height:20px; display:grid; place-items:center; border-radius:50%; background:var(--orange); color:white; font-size:10px; font-style:normal; }
  .sidebar-bottom { padding:13px 14px 18px; border-top:1px solid rgba(255,255,255,.08); }
  .health-mini { padding:14px; margin-bottom:12px; background:rgba(255,255,255,.045); border:1px solid rgba(255,255,255,.08); border-radius:8px; }
  .health-title { font-size:11px; display:flex; align-items:center; gap:7px; margin-bottom:11px; }
  .live-dot { width:7px; height:7px; border-radius:50%; background:#61b987; box-shadow:0 0 0 4px rgba(97,185,135,.12); }
  .health-row { display:flex; justify-content:space-between; color:#89958e; font-size:9px; }.health-row strong{color:#dbe7df;font-size:10px}.health-bar{height:3px;margin-top:8px;background:#3a4942;border-radius:4px;overflow:hidden}.health-bar i{display:block;width:92%;height:100%;background:#61b987}
  .account { display:flex; align-items:center; gap:10px; width:100%; padding:8px; color:white; background:transparent; border:0; border-radius:8px; cursor:pointer; text-align:left; }.account:hover,.account:focus-visible{background:rgba(255,255,255,.07);outline:none}.avatar{width:32px;height:32px;display:grid;place-items:center;border-radius:50%;background:#e8d8c8;color:#5b4333;font-size:12px}.account strong,.account small{display:block}.account strong{font-size:11px}.account small{font-size:9px;color:#8c9991;margin-top:3px}.account b{margin-left:auto;color:#718078;font-size:10px;letter-spacing:2px}
  .workspace { min-height:100vh; margin-left:248px; }
  .topbar { height:72px; position:sticky; top:0; z-index:30; display:flex; align-items:center; justify-content:space-between; padding:0 clamp(22px,4vw,58px); background:rgba(255,254,250,.91); backdrop-filter:blur(16px); border-bottom:1px solid var(--line); }
  .today span,.today strong { display:block; }.today span{font-size:9px;color:#899087;letter-spacing:.08em;margin-bottom:4px}.today strong{font-family:Georgia,"Noto Serif SC",serif;font-size:14px;font-weight:500}
  .top-actions { display:flex; align-items:center; gap:9px; }.top-actions button{height:36px;border-radius:5px;cursor:pointer}.icon-button{position:relative;width:36px;border:1px solid var(--line);background:var(--white);font-size:18px}.icon-button span{position:absolute;right:8px;top:7px;width:5px;height:5px;border-radius:50%;background:var(--orange);border:1px solid white}.pending-button{padding:0 13px;border:1px solid #d8d6ce;background:var(--white);color:#424c45;font-size:11px}.pending-button .spark{color:var(--blue);margin-right:6px}.pending-button b{margin-left:7px;color:var(--orange)}.primary-button{padding:0 15px;border:0;background:var(--forest);color:white;font-size:11px;box-shadow:0 5px 14px rgba(29,43,37,.15)}.top-actions button:hover,.top-actions button:focus-visible{transform:translateY(-1px);outline:2px solid rgba(47,110,151,.25);outline-offset:2px}
  .menu-button { display:none; }
  .content { max-width:1540px; padding:0 clamp(22px,4vw,58px) 28px; margin:0 auto; }
  .section-anchor { scroll-margin-top:90px; }
  .hero-section { min-height:263px; display:flex; align-items:center; justify-content:space-between; gap:30px; padding:45px 0 34px; border-bottom:1px solid #ddd9cf; }
  .eyebrow { display:flex;align-items:center;gap:9px;color:#798078;font-size:9px;letter-spacing:.18em;text-transform:uppercase;margin-bottom:14px}.eyebrow span{width:18px;height:1px;background:var(--orange)}
  .hero-copy h1 { margin:0; font-family:Georgia,"Songti SC","Noto Serif SC",serif; font-size:clamp(30px,3.2vw,48px); line-height:1.18; letter-spacing:-.03em; font-weight:500; }.hero-copy h1 em{color:var(--orange);font-style:normal}.hero-copy p{max-width:610px;margin:17px 0 0;color:#6f776f;font-size:12px;line-height:1.8}
  .hero-status { min-width:320px; display:flex;align-items:center;gap:21px;padding-left:34px;border-left:1px solid #ddd9cf}.ring{width:100px;height:100px;display:grid;place-items:center;border-radius:50%;background:conic-gradient(var(--forest) 0 96.4%,#ddd9cf 96.4% 100%);position:relative}.ring:before{content:"";position:absolute;inset:7px;background:var(--paper);border-radius:50%}.ring div{position:relative;text-align:center}.ring strong,.ring small{display:block}.ring strong{font-family:Georgia,serif;font-size:26px;font-weight:500}.ring small{font-size:8px;color:#7d847d;margin-top:2px}.hero-status>div+div span,.hero-status>div+div strong,.hero-status>div+div small{display:block}.hero-status>div+div span{font-size:9px;color:#8a918a}.hero-status>div+div strong{font-family:Georgia,"Noto Serif SC",serif;font-size:15px;margin:7px 0}.hero-status>div+div small{font-size:9px;color:#879087}.hero-status>div+div small i{font-style:normal;color:#399260;margin-right:5px}
  .metric-grid { display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:#dedbd2;border:1px solid #dedbd2;margin:25px 0; }.metric-card{min-height:164px;padding:21px 22px;background:var(--white);position:relative;overflow:hidden}.metric-card:before{content:"";position:absolute;left:0;top:0;width:3px;height:100%;background:#d7d2c7}.metric-card.warm:before{background:var(--orange)}.metric-card.blue:before{background:#397aa3}.metric-card.green:before{background:#3a8061}.metric-card.cream:before{background:#b79768}.metric-top{display:flex;align-items:center;gap:9px}.metric-icon{width:27px;height:27px;display:grid;place-items:center;border-radius:6px;background:#f1eee7;font-size:11px;color:#515d55}.metric-top small{font-size:9px;color:#737c74}.metric-top b{margin-left:auto;padding:3px 6px;border-radius:10px;background:#e9f4ed;color:#397c58;font-size:8px}.metric-top b.neutral{background:#f1eee7;color:#7e7262}.metric-value{font-family:Georgia,serif;font-size:29px;margin-top:15px}.metric-value small{font-family:var(--font-geist-sans);font-size:9px;color:#858b85;margin-left:3px}.mini-chart{height:30px;margin-top:10px}.bars{display:flex;gap:3px;align-items:flex-end}.bars i{display:block;flex:1;max-width:10px;background:#eab29e;border-radius:1px}.bars i:nth-last-child(-n+3){background:var(--orange)}.progress-line{height:4px;background:#e6e9e8;margin:14px 0 8px;border-radius:4px;overflow:hidden}.progress-line i{height:100%;display:block;background:#397aa3}.metric-card p{margin:0;color:#8a918b;font-size:8px}.metric-card p strong{color:#536158}.tiny-trend{display:flex;justify-content:space-between;margin-top:14px;font-size:8px;color:#889087}.tiny-trend strong{color:#367c59}.budget{margin-top:15px}.budget span{display:block;height:4px;background:#e6e1d8}.budget i{display:block;width:64%;height:100%;background:#a9895e}.budget small{display:block;margin-top:7px;color:#8a918a;font-size:8px}
  .panel { background:var(--white); border:1px solid #dedbd2; }
  .approval-panel { padding:27px; margin-bottom:25px; }
  .panel-head { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; margin-bottom:22px; }.section-kicker{display:block;color:var(--orange);font-size:8px;letter-spacing:.2em;font-weight:700;margin-bottom:7px}.panel-head h2{margin:0;font-family:Georgia,"Noto Serif SC",serif;font-size:21px;font-weight:500}.panel-head p{margin:7px 0 0;color:#899087;font-size:9px}.text-button{border:0;background:transparent;color:#59635d;font-size:9px;cursor:pointer;padding:7px}.text-button span{margin-left:7px;color:var(--orange);font-size:14px}.text-button:hover,.text-button:focus-visible{color:var(--orange);outline:1px solid #edaa94}
  .approval-layout { display:grid;grid-template-columns:minmax(0,1.58fr) minmax(300px,.72fr);gap:18px; }.repair-list{display:flex;flex-direction:column;gap:8px}.repair-card{position:relative;width:100%;display:grid;grid-template-columns:auto minmax(0,1fr) 86px;gap:15px;align-items:center;padding:15px 17px;border:1px solid #e2dfd7;background:#faf9f5;text-align:left;color:var(--ink);cursor:pointer;transition:.2s}.repair-card:hover,.repair-card:focus-visible{border-color:#aab4ad;outline:none;box-shadow:0 7px 20px rgba(45,55,49,.06)}.repair-card.selected{background:#f3f6f4;border-color:#8da196;box-shadow:inset 3px 0 var(--forest)}.urgency{align-self:start;padding:4px 7px;border-radius:3px;background:#eef0ed;color:#707971;font-size:8px}.urgency.urgent{background:#fff0eb;color:#d9522d}.repair-main small,.repair-main strong,.repair-main>span{display:block}.repair-main small{color:#929892;font-size:8px}.repair-main strong{font-size:11px;margin:5px 0}.repair-main>span{font-size:8px;color:#7c857f}.repair-main p{margin:7px 0 0;font-size:9px;color:#454f49}.confidence{text-align:right}.confidence small,.confidence strong{display:block}.confidence small{font-size:7px;color:#8a918c}.confidence strong{margin:5px 0;color:var(--blue);font-family:Georgia,serif;font-size:16px}.confidence>i{display:block;height:3px;background:#dce4e7}.confidence>i b{display:block;height:100%;background:var(--blue)}
  .empty-state{min-height:306px;display:grid;place-content:center;text-align:center;border:1px dashed #ced5d0;background:#f7faf8}.empty-state span{width:40px;height:40px;display:grid;place-items:center;margin:0 auto 10px;border-radius:50%;background:#dff0e5;color:#318359}.empty-state strong{font-size:13px}.empty-state p{font-size:9px;color:#7a857d}
  .decision-card{position:relative;padding:20px;border:1px solid #b9ccd7;background:#f1f7fa}.ai-tag{display:inline-flex;align-items:center;gap:5px;padding:5px 8px;color:#24618b;background:#daeaf2;border-radius:3px;font-size:8px;font-weight:700}.ai-tag span{font-size:11px}.decision-title{padding:14px 0;border-bottom:1px solid #d5e0e5}.decision-title small,.decision-title strong,.decision-title>span{display:block}.decision-title small{font-size:7px;color:#879297}.decision-title strong{font-size:11px;margin:5px 0}.decision-title>span{font-size:8px;color:#76848a}.diagnosis{padding:13px 0}.diagnosis p{margin:0 0 7px;color:#2d7856;font-size:8px;font-weight:700}.diagnosis h3{margin:0 0 7px;font-family:Georgia,"Noto Serif SC",serif;font-size:17px;font-weight:500}.diagnosis>span{display:block;color:#69767b;font-size:8px;line-height:1.65}.decision-facts{display:grid;grid-template-columns:repeat(3,1fr);margin:0;background:rgba(255,255,255,.72);border:1px solid #d7e0e4}.decision-facts div{padding:10px;border-right:1px solid #d7e0e4}.decision-facts div:last-child{border:0}.decision-facts dt{font-size:7px;color:#859096}.decision-facts dd{margin:4px 0 0;font-size:9px;font-weight:700}.decision-actions{display:grid;grid-template-columns:1.3fr 1fr;gap:7px;margin-top:14px}.decision-actions button{height:34px;border-radius:3px;font-size:9px;cursor:pointer}.approve{border:0;color:white;background:var(--forest)}.review{border:1px solid #bdccd4;color:#4f666f;background:rgba(255,255,255,.72)}.decision-actions button:hover,.decision-actions button:focus-visible{outline:2px solid #89aabb;outline-offset:2px}.audit-note{text-align:center;margin:10px 0 0;color:#8a969a;font-size:7px}
  .two-column { display:grid;grid-template-columns:1fr 1fr;gap:25px;margin-bottom:25px; }.two-column .panel{padding:25px}.panel-head.compact{align-items:center;margin-bottom:17px}.ai-online,.match-count{font-size:8px;color:#758079}.ai-online{display:flex;align-items:center;gap:6px}.ai-online i{width:6px;height:6px;border-radius:50%;background:#3a9564;box-shadow:0 0 0 3px #dff0e6}.match-count{padding:5px 8px;background:#f0eee8;border-radius:3px}
  .warranty-tabs{display:flex;border-bottom:1px solid #dedbd2}.warranty-tabs button{padding:8px 13px;border:0;border-bottom:2px solid transparent;background:transparent;color:#7e8781;font-size:8px;cursor:pointer}.warranty-tabs button.active{border-color:var(--orange);color:var(--ink);font-weight:700}.warranty-tabs button:focus-visible{outline:1px solid #e99a7f}.warranty-result{display:flex;gap:13px;padding:17px 0;border-bottom:1px solid #e4e1da}.shield{flex:0 0 auto;width:35px;height:39px;display:grid;place-items:center;background:#dceee3;color:#2f8158;border-radius:13px 13px 17px 17px;font-size:14px}.warranty-result small,.warranty-result strong{display:block}.warranty-result small{font-size:7px;color:#829088}.warranty-result strong{margin:4px 0;font-family:Georgia,"Noto Serif SC",serif;font-size:16px;font-weight:500;color:#2f7654}.warranty-result p{margin:0;color:#707b73;font-size:8px;line-height:1.5}.evidence-chain>p{font-size:8px;font-weight:700;margin:15px 0 8px}.evidence-chain ol{list-style:none;padding:0;margin:0}.evidence-chain li{display:flex;align-items:center;gap:9px;padding:9px 0;border-bottom:1px dashed #e1ded7}.evidence-chain li>span{width:20px;height:20px;display:grid;place-items:center;border-radius:50%;background:#eff1ed;color:#647069;font-size:8px}.evidence-chain li div{flex:1}.evidence-chain strong,.evidence-chain small{display:block}.evidence-chain strong{font-size:9px}.evidence-chain small{margin-top:3px;font-size:7px;color:#8d948e}.evidence-chain li>b{padding:3px 6px;border-radius:8px;background:#e7f2eb;color:#357a58;font-size:7px}.outline-full{width:100%;height:34px;margin-top:14px;border:1px solid #d8d5cd;background:transparent;color:#566159;font-size:8px;cursor:pointer}.outline-full span{float:right;margin-right:10px;color:var(--orange)}.outline-full:hover,.outline-full:focus-visible{border-color:var(--orange);outline:none}.manual-review{min-height:300px;display:grid;place-content:center;text-align:center;padding:30px}.manual-review>span{width:46px;height:46px;display:grid;place-items:center;margin:0 auto 12px;border-radius:50%;background:#eef0eb;color:#657169}.manual-review strong{font-family:Georgia,"Noto Serif SC",serif;font-size:15px}.manual-review p{max-width:310px;font-size:9px;line-height:1.7;color:#7b847d}.manual-review button{justify-self:center;padding:8px 14px;border:0;background:var(--forest);color:white;font-size:8px;cursor:pointer}
  .filter-row{display:flex;gap:5px;margin-bottom:12px}.filter-row button{padding:6px 10px;border:1px solid #dedbd3;background:#f8f7f2;color:#788078;font-size:7px;cursor:pointer}.filter-row button.active{border-color:var(--forest);background:var(--forest);color:white}.provider-list{display:flex;flex-direction:column;gap:7px}.provider{position:relative;display:grid;grid-template-columns:36px minmax(120px,1fr) 1.35fr auto;align-items:center;gap:10px;padding:11px;border:1px solid #e0ded7;background:#faf9f5}.provider.recommended{border-color:#e6a58e;background:#fff9f6}.recommend-tag{position:absolute;right:-1px;top:-1px;padding:3px 7px;background:var(--orange);color:white;font-size:6px}.provider-logo{width:34px;height:34px;display:grid;place-items:center;color:white;border-radius:7px;font-family:Georgia,serif;font-size:14px}.provider-info strong,.provider-info>span{display:block}.provider-info strong{font-size:9px}.provider-info>span{font-size:7px;color:#818a83;margin:3px 0}.provider-info p{margin:0;font-size:6px;color:#8c938e}.provider-info p b{color:#d58836;font-size:7px}.provider-info p i{display:inline-block;width:1px;height:7px;background:#d7d5ce;margin:0 5px;vertical-align:middle}.provider dl{display:grid;grid-template-columns:repeat(3,1fr);margin:0}.provider dl div{text-align:center;border-left:1px solid #e1dfd8}.provider dt{font-size:6px;color:#8a918c}.provider dd{margin:3px 0 0;font-size:8px;font-weight:700}.provider>button{height:29px;padding:0 9px;border:1px solid var(--forest);background:transparent;color:var(--forest);font-size:7px;cursor:pointer}.provider>button:hover,.provider>button:focus-visible{background:var(--forest);color:white;outline:none}.provider>button.dispatched{border-color:#418263;background:#e4f0e8;color:#2e7653}
  .orders-panel{padding:27px}.order-layout{display:grid;grid-template-columns:.82fr 1.6fr;gap:18px}.order-list{border:1px solid #e0ddd5}.order-list button{width:100%;display:grid;grid-template-columns:5px minmax(0,1fr) auto;align-items:center;gap:11px;padding:13px 10px;border:0;border-bottom:1px solid #e4e1da;background:#faf9f5;text-align:left;cursor:pointer;color:var(--ink)}.order-list button:last-child{border-bottom:0}.order-list button.active{background:#f1f4f1}.order-list button:focus-visible{outline:2px solid #7e9c8d;outline-offset:-2px}.order-signal{width:4px;height:30px;border-radius:4px;background:#d7d4cd}.order-signal.orange{background:var(--orange)}.order-signal.blue{background:#3c78a0}.order-signal.green{background:#3b855f}.order-list small,.order-list strong{display:block}.order-list small{font-size:6px;color:#8b928c}.order-list strong{font-size:9px;margin:4px 0}.order-list p{font-size:7px;color:#7c857f;margin:0}.order-list button>b{font-size:7px;color:#6e7972}.order-list button>b i{font-style:normal;font-size:15px;margin-left:7px;color:#b4bab6}.order-detail{padding:17px 18px;border:1px solid #e0ddd5}.order-detail-head{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e4e1da;padding-bottom:13px}.order-detail-head span,.order-detail-head strong{display:block}.order-detail-head span{font-size:7px;color:#89918b}.order-detail-head strong{font-size:10px;margin-top:4px}.order-detail-head .eta{padding:5px 7px;background:#fff0e9;color:#ce5b36;font-size:7px}.stepper{display:grid;grid-template-columns:repeat(4,1fr);padding:24px 0 20px}.stepper div{position:relative;text-align:center}.stepper div:before{content:"";position:absolute;height:1px;top:11px;left:0;right:0;background:#dddcd6}.stepper div:first-child:before{left:50%}.stepper div:last-child:before{right:50%}.stepper span{position:relative;z-index:1;width:23px;height:23px;display:grid;place-items:center;margin:0 auto 7px;border-radius:50%;border:1px solid #d5d5cf;background:white;color:#9a9f9b;font-size:7px}.stepper div.done span{border-color:var(--forest);background:var(--forest);color:white}.stepper div.done:before{background:var(--forest)}.stepper strong,.stepper small{display:block}.stepper strong{font-size:7px}.stepper small{font-size:6px;color:#979c98;margin-top:3px}.order-update{display:flex;align-items:center;gap:10px;padding:10px;background:#f2f3ef}.engineer-avatar{width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:#c8d6ce;color:#345e4c;font-size:9px}.order-update div{flex:1}.order-update strong{display:block;font-size:8px}.order-update p{margin:3px 0 0;font-size:7px;color:#7d857f}.order-update>small{font-size:6px;color:#929892}
  footer{height:70px;display:flex;align-items:center;justify-content:space-between;color:#8a918b;font-size:8px}footer>span{display:flex;align-items:center;gap:7px}footer>span i{width:5px;height:5px;border-radius:50%;background:#3e9a69}footer p{margin:0}footer button{border:0;background:transparent;color:#6d766f;font-size:8px;cursor:pointer}
  .backdrop{display:none}.toast{position:fixed;z-index:100;left:50%;bottom:25px;transform:translate(-50%,20px);display:flex;align-items:center;gap:9px;padding:11px 16px;border-radius:5px;background:var(--forest);color:white;box-shadow:0 12px 35px rgba(20,30,25,.3);font-size:10px;opacity:0;pointer-events:none;transition:.25s}.toast.show{opacity:1;transform:translate(-50%,0)}.toast span{color:#83d3a4}
  .modal-wrap{position:fixed;z-index:90;inset:0;display:grid;place-items:center;padding:20px;background:rgba(16,25,21,.58);backdrop-filter:blur(5px)}.modal{position:relative;width:min(440px,100%);padding:30px;background:var(--white);box-shadow:0 30px 80px rgba(12,22,17,.3)}.modal-close{position:absolute;right:15px;top:12px;border:0;background:transparent;color:#778078;font-size:20px;cursor:pointer}.modal-icon{width:38px;height:38px;display:grid;place-items:center;margin-bottom:15px;border-radius:50%;background:#f5e7df;color:var(--orange);font-size:20px}.modal h2{margin:0;font-family:Georgia,"Noto Serif SC",serif;font-size:23px;font-weight:500}.modal>p{margin:8px 0 19px;color:#7c857e;font-size:9px}.modal label{display:block;margin-top:12px;font-size:8px;font-weight:700}.modal select,.modal textarea{width:100%;margin-top:6px;padding:10px;border:1px solid #dcd9d1;background:#faf9f5;color:#3c4740;font-size:9px;resize:vertical}.modal select:focus,.modal textarea:focus{outline:2px solid rgba(46,111,152,.2);border-color:#7f9fb2}.modal-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:19px}.modal-actions button{height:34px;padding:0 14px;border:1px solid #dad7cf;background:transparent;color:#5f6962;font-size:9px;cursor:pointer}.modal-actions button:last-child{border-color:var(--forest);background:var(--forest);color:white}
  @media (max-width:1180px){.metric-grid{grid-template-columns:repeat(2,1fr)}.two-column{grid-template-columns:1fr}.provider{grid-template-columns:36px 1fr 1.2fr auto}.hero-status{min-width:290px}.approval-layout{grid-template-columns:1fr}.decision-card{display:grid;grid-template-columns:1.1fr 1fr;gap:0 18px}.ai-tag{justify-self:start}.decision-title{grid-column:1;grid-row:2}.diagnosis{grid-column:1;grid-row:3}.decision-facts{grid-column:2;grid-row:1/3;align-self:end}.decision-actions{grid-column:2;grid-row:3}.audit-note{grid-column:2}.order-layout{grid-template-columns:1fr}.order-list{display:grid;grid-template-columns:repeat(3,1fr)}.order-list button{border-bottom:0;border-right:1px solid #e4e1da}}
  @media (max-width:820px){.sidebar{transform:translateX(-100%);transition:transform .25s}.sidebar.is-open{transform:translateX(0)}.backdrop{display:block;position:fixed;z-index:35;inset:0;border:0;background:rgba(18,28,23,.55)}.workspace{margin-left:0}.topbar{padding:0 18px}.menu-button{display:grid;place-items:center;width:36px;height:36px;border:1px solid #ddd9d1;background:white;color:var(--forest);border-radius:4px}.today{display:none}.hero-section{align-items:flex-start;flex-direction:column}.hero-status{width:100%;padding:20px 0 0;border-left:0;border-top:1px solid #ddd9cf}.approval-layout{grid-template-columns:1fr}.decision-card{display:block}.order-list{grid-template-columns:1fr}.order-list button{border-right:0;border-bottom:1px solid #e4e1da}.order-list button:last-child{border-bottom:0}}
  @media (max-width:580px){.content{padding:0 14px 20px}.topbar{height:62px}.top-actions{gap:6px}.pending-button{width:38px;padding:0;font-size:0}.pending-button .spark{font-size:13px;margin:0}.pending-button b{display:none}.primary-button{font-size:0;width:38px;padding:0}.primary-button:first-letter{font-size:16px}.hero-section{padding:34px 0 25px}.hero-copy h1{font-size:31px}.hero-copy p{font-size:11px}.hero-status{min-width:0}.metric-grid{grid-template-columns:1fr 1fr}.metric-card{min-height:145px;padding:16px 14px}.metric-top small{font-size:8px}.metric-top b{display:none}.metric-value{font-size:23px}.approval-panel,.two-column .panel,.orders-panel{padding:17px}.panel-head{align-items:end}.panel-head p{line-height:1.5}.repair-card{grid-template-columns:auto 1fr;padding:12px}.confidence{grid-column:2;text-align:left}.confidence strong{display:inline-block;margin-right:8px}.confidence>i{display:inline-block;width:70px}.urgency{grid-row:1/3}.provider{grid-template-columns:34px 1fr auto}.provider dl{grid-column:2/4}.provider>button{grid-column:1/4}.order-detail{padding:13px 9px}.order-detail-head{align-items:flex-start;gap:10px}.stepper strong{font-size:6px}.order-update>small{display:none}.two-column{gap:16px}.panel-head h2{font-size:19px}.approval-panel{margin-bottom:16px}.metric-grid{margin:16px 0}.decision-facts{grid-template-columns:1fr}.decision-facts div{border-right:0;border-bottom:1px solid #d7e0e4}.decision-facts div:last-child{border:0}.hero-status{gap:15px}.ring{width:88px;height:88px}.hero-status>div+div strong{font-size:13px}footer{flex-wrap:wrap;justify-content:center;gap:8px;padding-top:14px}footer p{width:100%;text-align:center;order:3}}
  @media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
`;
