import { Navbar } from "@/components/layout/navbar";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t bg-card/50 py-5 text-center text-xs text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
          <span>StudyE — Kiến trúc Microservice (Next.js + shadcn/ui + PostgreSQL)</span>
          <span className="font-mono">Embed-ready for VahizTech • /embed/flashcard • /embed/quiz</span>
        </div>
      </footer>
    </div>
  );
}
