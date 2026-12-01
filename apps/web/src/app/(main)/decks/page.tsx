"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Layers, Sparkles, Upload, ArrowRight, Trash2 } from "lucide-react";
import {
  parseVocabListText,
  SUPPORTED_LANGUAGES,
  type Deck,
} from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { getLanguageLabel } from "@/lib/tts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CreateDeckDialog } from "@/components/deck/create-deck-dialog";

export default function DecksManagementPage() {
  const router = useRouter();
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Quick bulk import form
  const [importTitle, setImportTitle] = React.useState("");
  const [importSourceLang, setImportSourceLang] = React.useState("en");
  const [importTargetLang, setImportTargetLang] = React.useState("vi");
  const [importRaw, setImportRaw] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const parsed = React.useMemo(() => parseVocabListText(importRaw, "auto"), [importRaw]);

  React.useEffect(() => {
    studyeApi
      .listDecks()
      .then((list) => setDecks(list))
      .catch((err) => setError(err instanceof Error ? err.message : "Lỗi tải bộ từ"))
      .finally(() => setLoading(false));
  }, []);

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.items.length === 0) {
      setError("Vui lòng nhập ít nhất 1 cặp từ hợp lệ.");
      return;
    }
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await studyeApi.bulkImport({
        rawText: importRaw,
        delimiter: "auto",
        newDeckTitle: importTitle.trim() || undefined,
        sourceLang: importSourceLang,
        targetLang: importTargetLang,
      });
      setDecks((prev) => [res.deck, ...prev]);
      setImportTitle("");
      setImportRaw("");
      setMessage(`Đã tạo bộ "${res.deck.title}" với ${res.importedCount} từ vựng.`);
      router.push(`/decks/${res.deck.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể nhập danh sách");
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Xóa bộ từ "${title}"?`)) return;
    await studyeApi.deleteDeck(id);
    setDecks((prev) => prev.filter((d) => d.id !== id));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quản lý bộ từ vựng</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tạo bộ từ mới, dán danh sách từ hàng loạt và tổ chức kho từ vựng của bạn.
          </p>
        </div>
        <CreateDeckDialog onCreated={(deck) => setDecks((prev) => [deck, ...prev])} />
      </div>

      {/* Bulk Import Panel */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-primary" />
            <CardTitle>Nhập nhanh hàng loạt thành Bộ từ mới</CardTitle>
          </div>
          <CardDescription>
            Hỗ trợ dán từ Excel/Google Sheets hoặc dạng <code className="font-mono">Từ - Nghĩa - Phiên âm</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleBulkImport} className="space-y-4">
            {error && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
                {message}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tên bộ từ</Label>
                <Input
                  placeholder="VD: TOEIC 600 Từ Cốt Lõi"
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ngôn ngữ nguồn</Label>
                <Select value={importSourceLang} onValueChange={setImportSourceLang}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <SelectItem key={l.code} value={l.code}>
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ngôn ngữ đích</Label>
                <Select value={importTargetLang} onValueChange={setImportTargetLang}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <SelectItem key={l.code} value={l.code}>
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Danh sách từ vựng</Label>
                <Badge variant={parsed.items.length > 0 ? "success" : "secondary"}>
                  {parsed.items.length} từ hợp lệ
                </Badge>
              </div>
              <Textarea
                rows={5}
                className="font-mono text-sm"
                placeholder={`negotiate - đàm phán - /nɪˈɡəʊ.ʃi.eɪt/\nbenchmark - tiêu chuẩn đối chiếu\nrevenue : doanh thu`}
                value={importRaw}
                onChange={(e) => setImportRaw(e.target.value)}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={importing || parsed.items.length === 0}>
                <Upload className="h-4 w-4" />
                {importing ? "Đang lưu..." : `Nhập ${parsed.items.length} từ vào bộ mới`}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Deck List */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Danh sách bộ từ ({decks.length})</h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-muted" />
        ) : (
          <div className="divide-y rounded-xl border bg-card">
            {decks.map((d) => (
              <div
                key={d.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <Link href={`/decks/${d.id}`} className="font-semibold hover:text-primary">
                      {d.title}
                    </Link>
                    <Badge variant="outline" className="font-mono">
                      {d.cardCount} từ
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {getLanguageLabel(d.sourceLang)} → {getLanguageLabel(d.targetLang)}
                    {d.description ? ` • ${d.description}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/flashcard?deckId=${d.id}`}>
                      <Layers className="h-3.5 w-3.5" />
                      Flashcard
                    </Link>
                  </Button>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/quiz?deckId=${d.id}`}>
                      <Sparkles className="h-3.5 w-3.5" />
                      Quiz
                    </Link>
                  </Button>
                  <Button size="sm" variant="secondary" asChild>
                    <Link href={`/decks/${d.id}`}>
                      Chi tiết
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => void handleDelete(d.id, d.title)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
