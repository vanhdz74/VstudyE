"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  RefreshCw,
  Filter,
} from "lucide-react";
import type {
  Deck,
  DeckWithCards,
  FlashcardDeckProgress,
  FlashcardReviewStatus,
  VocabCard,
} from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { getLanguageLabel, speakText } from "@/lib/tts";
import { emitToVahizTech } from "@/lib/vahiztech-bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface FlashcardWorkspaceProps {
  initialDeckId?: string;
  embedMode?: boolean;
}

export function FlashcardWorkspace({
  initialDeckId,
  embedMode = false,
}: FlashcardWorkspaceProps) {
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [selectedDeckId, setSelectedDeckId] = React.useState<string>(initialDeckId || "");
  const [deck, setDeck] = React.useState<DeckWithCards | null>(null);
  const [progress, setProgress] = React.useState<FlashcardDeckProgress | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [error, setError] = React.useState<string | null>(null);

  const [cardOrder, setCardOrder] = React.useState<VocabCard[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState<number>(0);
  const [isFlipped, setIsFlipped] = React.useState<boolean>(false);
  const [frontSide, setFrontSide] = React.useState<"term" | "meaning">("term");
  const [onlyUnlearned, setOnlyUnlearned] = React.useState<boolean>(false);
  const [savingReview, setSavingReview] = React.useState<boolean>(false);

  // Load decks list
  React.useEffect(() => {
    let active = true;
    setLoading(true);
    studyeApi
      .listDecks()
      .then((list) => {
        if (!active) return;
        setDecks(list);
        if (!selectedDeckId && list.length > 0) {
          setSelectedDeckId(initialDeckId || list[0]!.id);
        } else if (list.length === 0) {
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không thể tải danh sách bộ từ");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialDeckId, selectedDeckId]);

  // Load selected deck + flashcard progress
  React.useEffect(() => {
    if (!selectedDeckId) return;
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      studyeApi.getDeck(selectedDeckId),
      studyeApi.getFlashcardProgress(selectedDeckId).catch(() => ({
        deckId: selectedDeckId,
        reviews: {},
      })),
    ])
      .then(([deckData, progressData]) => {
        if (!active) return;
        setDeck(deckData);
        setProgress(progressData);
        setCardOrder(deckData.cards);
        setCurrentIndex(0);
        setIsFlipped(false);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không thể tải bộ từ vựng");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDeckId]);

  const visibleCards = React.useMemo(() => {
    if (!onlyUnlearned) return cardOrder;
    return cardOrder.filter((c) => progress?.reviews[c.id]?.status !== "known");
  }, [cardOrder, onlyUnlearned, progress]);

  React.useEffect(() => {
    if (currentIndex >= visibleCards.length && visibleCards.length > 0) {
      setCurrentIndex(0);
    }
  }, [visibleCards.length, currentIndex]);

  const currentCard = visibleCards[currentIndex] || null;

  const knownCount = React.useMemo(() => {
    if (!deck || !progress) return 0;
    return deck.cards.filter((c) => progress.reviews[c.id]?.status === "known").length;
  }, [deck, progress]);

  const learningCount = React.useMemo(() => {
    if (!deck || !progress) return 0;
    return deck.cards.filter((c) => progress.reviews[c.id]?.status === "learning").length;
  }, [deck, progress]);

  const handleNext = React.useCallback(() => {
    if (visibleCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % visibleCards.length);
  }, [visibleCards.length]);

  const handlePrev = React.useCallback(() => {
    if (visibleCards.length === 0) return;
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + visibleCards.length) % visibleCards.length);
  }, [visibleCards.length]);

  const handleShuffle = () => {
    if (!deck) return;
    const copy = [...cardOrder];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    setCardOrder(copy);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleMarkStatus = React.useCallback(
    async (status: FlashcardReviewStatus) => {
      if (!deck || !currentCard || savingReview) return;
      setSavingReview(true);
      try {
        const updated = await studyeApi.recordFlashcardReview(deck.id, currentCard.id, status);
        setProgress(updated);

        const nextKnown = deck.cards.filter(
          (c) => updated.reviews[c.id]?.status === "known"
        ).length;
        emitToVahizTech({
          type: "STUDY_E_FLASHCARD_PROGRESS",
          payload: {
            deckId: deck.id,
            knownCount: nextKnown,
            totalCount: deck.cards.length,
          },
        });

        // Advance automatically if there are more cards
        if (visibleCards.length > 1) {
          setIsFlipped(false);
          setCurrentIndex((prev) => (prev + 1) % visibleCards.length);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Không thể lưu tiến độ học");
      } finally {
        setSavingReview(false);
      }
    },
    [deck, currentCard, savingReview, visibleCards.length]
  );

  // Keyboard shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "1") {
        void handleMarkStatus("learning");
      } else if (e.key === "2") {
        void handleMarkStatus("known");
      } else if ((e.key === "s" || e.key === "S") && currentCard && deck) {
        speakText(currentCard.term, deck.sourceLang);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNext, handlePrev, handleMarkStatus, currentCard, deck]);

  if (loading && !deck) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="h-12 w-72 animate-pulse rounded-xl bg-muted" />
        <div className="h-80 w-full animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  if (error && !deck) {
    return (
      <Card className="mx-auto max-w-2xl border-destructive/40">
        <CardHeader>
          <CardTitle className="text-destructive">Không thể tải Flashcard</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => window.location.reload()}>Thử tải lại</Button>
        </CardContent>
      </Card>
    );
  }

  if (decks.length === 0) {
    return (
      <Card className="mx-auto max-w-2xl text-center">
        <CardHeader>
          <CardTitle>Chưa có bộ từ vựng nào</CardTitle>
          <CardDescription>
            Hãy tạo bộ từ vựng mới hoặc nhập nhanh danh sách từ để bắt đầu học Flashcard.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center gap-3">
          <Button asChild>
            <Link href="/decks">Tạo bộ từ mới</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/quiz">Nhập danh sách làm Quiz</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const totalCards = deck?.cards.length || 0;
  const masteryPercent = totalCards > 0 ? Math.round((knownCount / totalCards) * 100) : 0;
  const cardStatus = currentCard ? progress?.reviews[currentCard.id]?.status || "new" : "new";

  const frontContent =
    currentCard && deck
      ? frontSide === "term"
        ? {
            label: getLanguageLabel(deck.sourceLang),
            main: currentCard.term,
            sub: currentCard.phonetic,
            badge: currentCard.partOfSpeech,
            lang: deck.sourceLang,
          }
        : {
            label: getLanguageLabel(deck.targetLang),
            main: currentCard.meaning,
            sub: null,
            badge: null,
            lang: deck.targetLang,
          }
      : null;

  const backContent =
    currentCard && deck
      ? frontSide === "term"
        ? {
            label: getLanguageLabel(deck.targetLang),
            main: currentCard.meaning,
            example: currentCard.example,
            lang: deck.targetLang,
          }
        : {
            label: getLanguageLabel(deck.sourceLang),
            main: currentCard.term,
            example: currentCard.example,
            phonetic: currentCard.phonetic,
            lang: deck.sourceLang,
          }
      : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Học Flashcard</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Nhấn vào thẻ hoặc phím <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">Space</kbd> để lật thẻ ghi nhớ từ vựng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-64">
            <Select value={selectedDeckId} onValueChange={setSelectedDeckId}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn bộ từ vựng" />
              </SelectTrigger>
              <SelectContent>
                {decks.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.title} ({d.cardCount} từ)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!embedMode && deck && (
            <Button variant="outline" asChild>
              <Link href={`/quiz?deckId=${deck.id}`}>
                <Sparkles className="h-4 w-4 text-primary" />
                Làm Quiz bộ này
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Progress Strip */}
      {deck && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success">Đã thuộc: {knownCount}/{totalCards}</Badge>
                <Badge variant="warning">Cần ôn: {learningCount}</Badge>
                <Badge variant="secondary">
                  Mới: {Math.max(0, totalCards - knownCount - learningCount)}
                </Badge>
              </div>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {masteryPercent}% hoàn thành
              </span>
            </div>
            <Progress value={masteryPercent} className="mt-3" indicatorClassName="bg-success" />
          </CardContent>
        </Card>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleShuffle}>
            <Shuffle className="h-3.5 w-3.5" />
            Xáo trộn
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setFrontSide((prev) => (prev === "term" ? "meaning" : "term"));
              setIsFlipped(false);
            }}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Mặt trước: {frontSide === "term" ? "Từ vựng" : "Nghĩa"}
          </Button>
          <Button
            variant={onlyUnlearned ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setOnlyUnlearned((prev) => !prev);
              setCurrentIndex(0);
              setIsFlipped(false);
            }}
          >
            <Filter className="h-3.5 w-3.5" />
            {onlyUnlearned ? "Đang lọc: Chưa thuộc" : "Chỉ học từ chưa thuộc"}
          </Button>
        </div>

        <span className="font-mono text-sm font-semibold text-muted-foreground">
          {visibleCards.length > 0 ? `${currentIndex + 1} / ${visibleCards.length}` : "0 / 0"}
        </span>
      </div>

      {/* 3D Flip Card Stage */}
      {visibleCards.length === 0 ? (
        <Card className="py-14 text-center">
          <CardContent className="space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
            <div>
              <h2 className="text-xl font-bold">Tuyệt vời! Bạn đã thuộc hết bộ từ này</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tắt bộ lọc để ôn lại toàn bộ thẻ hoặc chuyển sang chế độ Trắc nghiệm để kiểm tra trí nhớ.
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <Button variant="outline" onClick={() => setOnlyUnlearned(false)}>
                Hiện tất cả thẻ
              </Button>
              {!embedMode && deck && (
                <Button asChild>
                  <Link href={`/quiz?deckId=${deck.id}`}>
                    <Sparkles className="h-4 w-4" />
                    Thử sức Trắc nghiệm ngay
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        currentCard &&
        deck &&
        frontContent &&
        backContent && (
          <div className="space-y-5">
            <div
              className="perspective-1000 group cursor-pointer select-none"
              onClick={() => setIsFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              aria-label="Lật thẻ flashcard"
              onKeyDown={(e) => {
                if (e.key === "Enter") setIsFlipped((f) => !f);
              }}
            >
              <div
                className={cn(
                  "transform-style-3d relative min-h-[320px] w-full transition-transform duration-500 sm:min-h-[360px]",
                  isFlipped && "rotate-y-180"
                )}
              >
                {/* Front Face */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border-2 bg-card p-6 shadow-md transition-colors group-hover:border-primary/40 sm:p-8">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{frontContent.label}</Badge>
                      {frontContent.badge && (
                        <Badge variant="outline" className="font-mono">
                          {frontContent.badge}
                        </Badge>
                      )}
                      {cardStatus === "known" && <Badge variant="success">Đã thuộc</Badge>}
                      {cardStatus === "learning" && <Badge variant="warning">Cần ôn lại</Badge>}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Nghe phát âm"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(frontContent.main, frontContent.lang);
                      }}
                    >
                      <Volume2 className="h-5 w-5 text-primary" />
                    </Button>
                  </div>

                  <div className="my-auto flex flex-col items-center justify-center px-4 text-center">
                    <p className="text-3xl font-bold tracking-tight sm:text-4xl">
                      {frontContent.main}
                    </p>
                    {frontContent.sub && (
                      <p className="mt-3 font-mono text-base text-muted-foreground">
                        {frontContent.sub}
                      </p>
                    )}
                  </div>

                  <div className="text-center text-xs text-muted-foreground">
                    Nhấn thẻ hoặc <span className="font-mono font-semibold">Space</span> để xem mặt sau
                  </div>
                </div>

                {/* Back Face */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border-2 border-primary/30 bg-card p-6 shadow-md sm:p-8">
                  <div className="flex items-center justify-between">
                    <Badge>{backContent.label}</Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Nghe phát âm mặt sau"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(currentCard.term, deck.sourceLang);
                      }}
                    >
                      <Volume2 className="h-5 w-5 text-primary" />
                    </Button>
                  </div>

                  <div className="my-auto flex flex-col items-center justify-center px-4 text-center">
                    <p className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">
                      {backContent.main}
                    </p>
                    {backContent.phonetic && (
                      <p className="mt-2 font-mono text-sm text-muted-foreground">
                        {backContent.phonetic}
                      </p>
                    )}
                    {backContent.example && (
                      <div className="mt-5 max-w-lg rounded-xl bg-muted/70 px-4 py-3 text-sm italic text-muted-foreground">
                        “{backContent.example}”
                      </div>
                    )}
                  </div>

                  <div className="text-center text-xs text-muted-foreground">
                    Đánh giá mức độ ghi nhớ bên dưới (Phím <span className="font-mono font-semibold">1</span> hoặc <span className="font-mono font-semibold">2</span>)
                  </div>
                </div>
              </div>
            </div>

            {/* Action & Navigation Bar */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-center">
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <Button variant="outline" size="icon" onClick={handlePrev} aria-label="Thẻ trước">
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button variant="outline" size="icon" onClick={handleNext} aria-label="Thẻ tiếp theo">
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>

              <div className="flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  className="flex-1 border-warning/40 hover:bg-warning/15 sm:flex-none"
                  disabled={savingReview}
                  onClick={() => void handleMarkStatus("learning")}
                >
                  <RotateCcw className="h-4 w-4 text-warning" />
                  Cần ôn lại
                  <kbd className="ml-1 hidden rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    1
                  </kbd>
                </Button>
                <Button
                  variant="success"
                  className="flex-1 sm:flex-none"
                  disabled={savingReview}
                  onClick={() => void handleMarkStatus("known")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Đã thuộc
                  <kbd className="ml-1 hidden rounded bg-black/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                    2
                  </kbd>
                </Button>
              </div>

              <div className="hidden items-center justify-end gap-2 text-xs text-muted-foreground sm:flex">
                <span className="inline-flex items-center gap-1">
                  <ArrowLeft className="h-3 w-3" />
                  <ArrowRight className="h-3 w-3" /> chuyển thẻ
                </span>
                <span>•</span>
                <span>
                  <kbd className="rounded border px-1 font-mono">S</kbd> phát âm
                </span>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
