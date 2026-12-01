import type { Metadata } from "next";
import { ThemeProvider } from "@/components/layout/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "StudyE — Học Ngoại Ngữ Thông Minh (Flashcard & Trắc Nghiệm)",
  description:
    "Nền tảng học từ vựng đa ngôn ngữ theo kiến trúc Microservice (Next.js, shadcn/ui, PostgreSQL) — sẵn sàng tích hợp vào VahizTech.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
