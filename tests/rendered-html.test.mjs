import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("GitHub Pages export contains the complete maintenance hub", async () => {
  const indexUrl = new URL("../dist/client/index.html", import.meta.url);
  await access(indexUrl);
  const html = await readFile(indexUrl, "utf8");

  assert.match(html, /<title>野人先生 AI 设备运维中枢<\/title>/);
  assert.match(html, /AI 报修审批/);
  assert.match(html, /保修责任判断/);
  assert.match(html, /服务商智能匹配/);
  assert.match(html, /进行中的工单/);
  assert.match(html, /人工最终确认/);
  assert.doesNotMatch(html, /Your site is taking shape|Building your site/);
});

test("product source preserves the review, dispatch and decision contracts", async () => {
  const [component, engine, readme] = await Promise.all([
    readFile(new URL("../app/components/MaintenanceHub.tsx", import.meta.url), "utf8"),
    readFile(new URL("../lib/decision-engine.ts", import.meta.url), "utf8"),
    readFile(new URL("../README.md", import.meta.url), "utf8"),
  ]);

  for (const testId of [
    "open-quick-repair",
    "run-ai-analysis",
    "approve-repair",
    "submit-manual-review",
    "dispatch-provider-",
  ]) {
    assert.match(component, new RegExp(testId));
  }

  assert.match(component, /buildWorkOrderDecision/);
  assert.match(component, /最终审批仍由维修负责人确认/);
  assert.match(engine, /export function evaluateWarranty/);
  assert.match(engine, /export function recommendSuppliers/);
  assert.match(engine, /不能替代保修条款、现场诊断或人工审批/);
  assert.match(readme, /演示数据声明/);
});

test("Pages export is prepared for repository-subpath hosting", async () => {
  const html = await readFile(new URL("../dist/client/index.html", import.meta.url), "utf8");
  await access(new URL("../dist/client/.nojekyll", import.meta.url));
  await access(new URL("../dist/client/404.html", import.meta.url));

  if (process.env.GITHUB_PAGES_BASE_PATH) {
    const escaped = process.env.GITHUB_PAGES_BASE_PATH.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    assert.match(html, new RegExp(`${escaped}/assets/`));
    assert.doesNotMatch(html, /(?<!yeren-ai-maintenance-hub)\/assets\//);
  }
});
