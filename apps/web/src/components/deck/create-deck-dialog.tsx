"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import {
  parseVocabListText,
  SUPPORTED_LANGUAGES,
  type DeckWithCards,
} from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CreateDeckDialogProps {
  onCreated?: (deck: DeckWithCards) => void;
  triggerLabel?: string;
}

export function CreateDeckDialog({
  onCreated,
  triggerLabel = "Tạo bộ từ mới",
}: CreateDeckDialogProps) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [sourceLang, setSourceLang] = React.useState("en");
  const [targetLang, setTargetLang] = React.useState("vi");
  const [rawCards, setRawCards] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const parsed = React.useMemo(() => parseVocabListText(rawCards, "auto"), [rawCards]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Vui lòng nhập tên bộ từ vựng.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await studyeApi.createDeck({
        title: title.trim(),
        description: description.trim(),
        sourceLang,
        targetLang,
        cards: parsed.items,
      });
      onCreated?.(created);
      setTitle("");
      setDescription("");
      setRawCards("");
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo bộ từ mới");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Tạo bộ từ vựng mới</DialogTitle>
          <DialogDescription>
            Tạo bộ từ để học Flashcard và Trắc nghiệm. Bạn có thể dán luôn danh sách từ vựng bên dưới.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="deck-title">Tên bộ từ vựng *</Label>
            <Input
              id="deck-title"
              placeholder="VD: Tiếng Anh Giao Tiếp Văn Phòng"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="deck-desc">Mô tả ngắn</Label>
            <Input
              id="deck-desc"
              placeholder="Ghi chú chủ đề hoặc mục tiêu học"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Ngôn ngữ từ vựng</Label>
              <Select value={sourceLang} onValueChange={setSourceLang}>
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
              <Label>Ngôn ngữ nghĩa</Label>
              <Select value={targetLang} onValueChange={setTargetLang}>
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
              <Label htmlFor="deck-cards">Danh sách từ vựng (tùy chọn)</Label>
              {parsed.items.length > 0 && (
                <Badge variant="success">{parsed.items.length} từ hợp lệ</Badge>
              )}
            </div>
            <Textarea
              id="deck-cards"
              rows={5}
              className="font-mono text-xs"
              placeholder={`collaborate - hợp tác\ndeadline - hạn chót\nagenda : chương trình họp`}
              value={rawCards}
              onChange={(e) => setRawCards(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Đang tạo..." : "Lưu bộ từ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
