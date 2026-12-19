import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 語音模擬面試",
  description: "練習回答、整理思路，為每一次重要的面試做好準備。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
