"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Layers,
  Search,
  Sparkles,
  Trash2,
  Code2,
} from "lucide-react";
import type { Deck } from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { getLanguageLabel } from "@/lib/tts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CreateDeckDialog } from "@/components/deck/create-deck-dialog";

export default function HomePage() {
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [search, setSearch] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDecks = React.useCallback(async (q?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await studyeApi.listDecks(q);
      setDecks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải danh sách bộ từ");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDecks(search);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search, loadDecks]);

  const handleDeleteDeck = async (id: string, title: string) => {
    if (!window.confirm(`Xóa bộ từ "${title}"?`)) return;
    try {
      await studyeApi.deleteDeck(id);
      setDecks((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xóa bộ từ");
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <Badge variant="secondary" className="font-mono">
              StudyE • Microservice Language Learning
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Học ngoại ngữ chủ động bằng Flashcard & Trắc nghiệm thông minh
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              Lật thẻ ghi nhớ đa ngôn ngữ kèm phát âm TTS, hoặc dán nhanh danh sách từ vựng & nghĩa để luyện trắc nghiệm ngẫu nhiên — chọn đúng qua ngay, chọn sai tự động gom ôn lại cuối vòng cho đến khi thuộc 100%.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/quiz">
                <Sparkles className="h-4 w-4" />
                Nhập list làm Trắc nghiệm
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/flashcard">
                <Layers className="h-4 w-4" />
                Học Flashcard
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Deck Library Section */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Thư viện bộ từ vựng</h2>
            <p className="text-sm text-muted-foreground">
              Dữ liệu lưu trữ trên PostgreSQL qua Vocabulary Microservice.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Tìm bộ từ vựng..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <CreateDeckDialog onCreated={(deck) => setDecks((prev) => [deck, ...prev])} />
          </div>
        </div>

        {error && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="p-4 text-sm text-destructive">{error}</CardContent>
          </Card>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 animate-pulse rounded-xl border bg-muted/60" />
            ))}
          </div>
        ) : decks.length === 0 ? (
          <Card className="py-12 text-center">
            <CardContent className="space-y-3">
              <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="font-semibold">Không tìm thấy bộ từ vựng nào</p>
              <p className="text-sm text-muted-foreground">
                Tạo bộ từ mới hoặc dùng chức năng nhập nhanh danh sách từ ở trang Trắc nghiệm.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {decks.map((deck) => (
              <Card
                key={deck.id}
                className="flex flex-col justify-between transition-all hover:border-primary/40 hover:shadow-md"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {getLanguageLabel(deck.sourceLang)} → {getLanguageLabel(deck.targetLang)}
                    </Badge>
                    <Badge variant="outline" className="font-mono">
                      {deck.cardCount} từ
                    </Badge>
                  </div>
                  <CardTitle className="mt-2 line-clamp-1 text-lg">
                    <Link href={`/decks/${deck.id}`} className="hover:text-primary">
                      {deck.title}
                    </Link>
                  </CardTitle>
                  <CardDescription className="line-clamp-2 min-h-[40px]">
                    {deck.description || "Bộ từ vựng học tập trên StudyE."}
                  </CardDescription>
                </CardHeader>

                <CardFooter className="flex items-center justify-between gap-2 border-t pt-4">
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="default" asChild>
                      <Link href={`/flashcard?deckId=${deck.id}`}>
                        <Layers className="h-3.5 w-3.5" />
                        Flashcard
                      </Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href={`/quiz?deckId=${deck.id}`}>
                        <Sparkles className="h-3.5 w-3.5" />
                        Quiz
                      </Link>
                    </Button>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" asChild title="Chi tiết & Chỉnh sửa">
                      <Link href={`/decks/${deck.id}`}>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      title="Xóa bộ từ"
                      onClick={() => void handleDeleteDeck(deck.id, deck.title)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* VahizTech Embed Preview Info */}
      <section className="rounded-xl border bg-muted/30 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <h3 className="text-sm font-semibold">Sẵn sàng nhúng vào hệ sinh thái VahizTech</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Hỗ trợ route độc lập không header thừa, đồng bộ theme qua <code className="font-mono">postMessage</code> và cách ly dữ liệu theo <code className="font-mono">X-VahizTech-Tenant</code>.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href="/embed/flashcard">Xem thử Embed Flashcard</Link>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link href="/embed/quiz">Xem thử Embed Quiz</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
