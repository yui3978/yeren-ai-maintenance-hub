# 野人先生 AI 设备运维中枢

面向门店设备报修与运维协作的交互式演示站。项目把门店、维修部和设备服务商常见的信息放到同一个工作台中，用于展示 AI 辅助审批、派单建议、工单跟进和风险提示等场景。

> 本仓库是前端产品原型，不是已经接入生产系统的运维平台。

## 功能概览

- 首页总览：汇总设备状态、待处理任务和关键运维指标
- AI 报修分析：归纳故障描述，生成优先级、P0–P3 SLA 与处理建议
- 保修责任判断：按保修期、返修期、故障原因和材料完整性形成责任路由
- 人工审批：AI 只做辅助预检，批准、复核和派单均保留人工决策节点
- 服务商评分推荐：先校验区域、设备品类、能力和产能，再进行可解释排序
- 工单进度：查看从报修、审批、派单到处理完成的进度
- 管理指标：集中展示运维效率和风险提示

## 技术栈

- React 19
- vinext（基于 Vite 的 Next.js API 兼容层）
- TypeScript
- CSS

## 可解释决策逻辑

`lib/decision-engine.ts` 提供纯函数规则模块，前端实际调用这些规则生成演示结果：

- `evaluateWarranty`：保修资格预检与责任主体建议
- `calculatePriorityAndSla`：设备故障优先级与响应、到场、恢复时限
- `recommendSuppliers`：服务商资格门槛、评分明细和推荐理由
- `buildWorkOrderDecision`：一次性组合保修、SLA 和服务商建议

默认服务商评分包含响应速度、准时到场、首次修复、重复故障控制、成本表现和门店满意度六项指标。材料缺失、原因未知、返修争议等情况会强制进入人工复核，不会由规则直接作出最终审批。

## 本地运行

需要 Node.js `22.13.0` 或更高版本。

```bash
npm install
npm run dev
```

启动后按终端提示访问本地地址。提交前可运行：

```bash
npm run build
npm run lint
```

当前脚本使用类 Unix 环境变量写法。在 Windows PowerShell 中，如果 `npm run dev` 提示无法识别 `WRANGLER_LOG_PATH`，可改用：

```powershell
npx vinext dev
```

同理，Windows 上可用 `npx vinext build` 执行本地构建。

## GitHub Pages 发布

仓库包含 `.github/workflows/deploy-pages.yml`。推送到 `main` 后，GitHub Actions 会：

1. 安装锁定版本的依赖；
2. 以 `output: "export"` 构建 vinext 静态站点；
3. 将 `dist/client` 上传并部署到 GitHub Pages。

首次发布前，请在仓库的 **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。发布地址通常为：

```text
https://<GitHub 用户名或组织名>.github.io/yeren-ai-maintenance-hub/
```

也可以在 Actions 页面手动运行 **Deploy GitHub Pages**。

### 静态部署限制

GitHub Pages 只能托管静态文件。当前 Pages 构建会关闭运行时图片优化并预渲染页面，因此适用于本仓库的前端演示；以下能力不能直接在 Pages 上运行：

- 服务端渲染和按请求读取用户身份
- Server Actions、API Routes 和中间件
- Cloudflare D1、R2 或其他服务端绑定
- 依赖实时后端的持久化写入、鉴权和消息通知

后续如果加入这些能力，应改用 Cloudflare Workers、Node.js 服务或其他支持服务端运行时的平台，而不是继续使用纯 GitHub Pages。

## 演示数据声明

页面中的门店、设备、人员、故障、时间、金额、评分、工单编号和 AI 建议均为演示数据或虚构内容，仅用于说明界面与流程。它们不代表真实运营状态，不应作为维修、安全、采购、财务或人员管理决策依据。

当前演示不会把页面操作写入真实业务系统。刷新页面后，临时交互状态可能恢复为初始值。
