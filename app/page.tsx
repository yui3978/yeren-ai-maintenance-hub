import type { Metadata } from "next";
import { MaintenanceHub } from "./components/MaintenanceHub";

export const metadata: Metadata = {
  title: "野人先生 AI 设备运维中枢",
  description: "从 AI 报修审批、保修责任判断到服务商匹配与工单履约的一站式设备运维工作台。",
};

export default function Home() {
  return <MaintenanceHub />;
}
