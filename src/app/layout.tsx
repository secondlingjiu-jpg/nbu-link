import type { Metadata } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "NBU Link · 宁大跨界广场 — 宁波大学竞赛与创业跨专业组队平台",
  description:
    "遵循 Apple HIG Liquid Glass 设计的宁波大学跨专业竞赛组队、创业合伙与指导老师智能匹配广场。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="antialiased selection:bg-[#007aff]/20">
        <div className="spatial-backdrop" aria-hidden="true" />
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
