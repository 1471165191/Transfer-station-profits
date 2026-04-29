import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "NewAPI 利润与风控助手",
  description: "面向 NewAPI 站长的利润与风控分析 MVP"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
