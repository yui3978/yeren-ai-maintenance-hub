import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "野人先生 AI 设备运维中枢",
  description:
    "连接门店、维修部与设备服务商的 AI 保修审批、智能派单与工单协同演示平台。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
