"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import type { DeckWithCards } from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { getLanguageLabel, speakText } from "@/lib/tts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function DeckDetailPage() {
  const params = useParams<{ id: string }>();
  const deckId = params.id;

  const [deck, setDeck] = React.useState<DeckWithCards | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [term, setTerm] = React.useState("");
  const [meaning, setMeaning] = React.useState("");
  const [phonetic, setPhonetic] = React.useState("");
  const [example, setExample] = React.useState("");
  const [adding, setAdding] = React.useState(false);

  const load = React.useCallback(async () => {
    if (!deckId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await studyeApi.getDeck(deckId);
      setDeck(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải bộ từ vựng");
    } finally {
      setLoading(false);
    }
  }, [deckId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deck || !term.trim() || !meaning.trim()) return;
    setAdding(true);
    try {
      const added = await studyeApi.addCards(deck.id, [
        {
          term: term.trim(),
          meaning: meaning.trim(),
          phonetic: phonetic.trim() || null,
          example: example.trim() || null,
        },
      ]);
      setDeck((prev) =>
        prev
          ? {
              ...prev,
              cardCount: prev.cardCount + added.length,
              cards: [...prev.cards, ...added],
            }
          : prev
      );
      setTerm("");
      setMeaning("");
      setPhonetic("");
      setExample("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể thêm thẻ mới");
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    if (!deck) return;
    await studyeApi.deleteCard(deck.id, cardId);
    setDeck((prev) =>
      prev
        ? {
            ...prev,
            cardCount: Math.max(0, prev.cardCount - 1),
            cards: prev.cards.filter((c) => c.id !== cardId),
          }
        : prev
    );
  };

  if (loading) {
    return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  }

  if (error || !deck) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-destructive">Lỗi</CardTitle>
          <CardDescription>{error || "Không tìm thấy bộ từ"}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href="/decks">Quay lại danh sách</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/decks">
              <ArrowLeft className="h-4 w-4" />
              Quay lại kho bộ từ
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{deck.title}</h1>
            <Badge variant="secondary" className="font-mono">
              {getLanguageLabel(deck.sourceLang)} → {getLanguageLabel(deck.targetLang)}
            </Badge>
            <Badge variant="outline" className="font-mono">
              {deck.cards.length} từ
            </Badge>
          </div>
          {deck.description && <p className="text-sm text-muted-foreground">{deck.description}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`/flashcard?deckId=${deck.id}`}>
              <Layers className="h-4 w-4" />
              Học Flashcard
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/quiz?deckId=${deck.id}`}>
              <Sparkles className="h-4 w-4" />
              Làm Trắc nghiệm
            </Link>
          </Button>
        </div>
      </div>

      {/* Add Card Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Thêm từ vựng mới vào bộ</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddCard} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="space-y-1 sm:col-span-3">
              <Label>Từ vựng *</Label>
              <Input
                placeholder="VD: resilient"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-4">
              <Label>Nghĩa *</Label>
              <Input
                placeholder="VD: kiên cường"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Phiên âm</Label>
              <Input
                placeholder="/rɪˈzɪl.jənt/"
                value={phonetic}
                onChange={(e) => setPhonetic(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-3">
              <Label>Ví dụ</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Câu ví dụ..."
                  value={example}
                  onChange={(e) => setExample(e.target.value)}
                />
                <Button type="submit" disabled={adding || !term.trim() || !meaning.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Cards List */}
      <div className="divide-y rounded-xl border bg-card">
        {deck.cards.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Bộ từ chưa có thẻ nào. Hãy thêm từ vựng ở form phía trên.
          </div>
        ) : (
          deck.cards.map((card, index) => (
            <div
              key={card.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted font-mono text-xs text-muted-foreground">
                  {index + 1}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{card.term}</span>
                    {card.phonetic && (
                      <span className="font-mono text-xs text-muted-foreground">
                        {card.phonetic}
                      </span>
                    )}
                    {card.partOfSpeech && (
                      <Badge variant="outline" className="text-[10px]">
                        {card.partOfSpeech}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-primary">{card.meaning}</p>
                  {card.example && (
                    <p className="mt-0.5 text-xs italic text-muted-foreground">“{card.example}”</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 self-end sm:self-center">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Nghe phát âm"
                  onClick={() => speakText(card.term, deck.sourceLang)}
                >
                  <Volume2 className="h-4 w-4 text-primary" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Xóa thẻ"
                  onClick={() => void handleDeleteCard(card.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
