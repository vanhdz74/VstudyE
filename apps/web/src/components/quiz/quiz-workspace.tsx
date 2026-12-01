"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Layers,
  ListChecks,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import {
  parseVocabListText,
  SUPPORTED_LANGUAGES,
  type Deck,
  type QuizDirection,
  type QuizSessionState,
  type SubmitQuizAnswerResponse,
} from "@studye/contracts";
import { studyeApi } from "@/lib/api-client";
import { getLanguageLabel, speakText } from "@/lib/tts";
import { emitToVahizTech } from "@/lib/vahiztech-bridge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SAMPLE_VOCAB_TEXT = `resilient - kiên cường, phục hồi nhanh - /rɪˈzɪl.jənt/
ubiquitous - có mặt khắp mọi nơi - /juːˈbɪk.wɪ.təs/
pragmatic - thực tế, thực dụng - /præɡˈmæt.ɪk/
ephemeral - thoáng qua, ngắn ngủi - /ɪˈfem.ər.əl/
mitigate - làm giảm nhẹ, xoa dịu - /ˈmɪt.ɪ.ɡeɪt/
catalyst - chất xúc tác, động lực - /ˈkæt.əl.ɪst/`;

interface QuizWorkspaceProps {
  initialDeckId?: string;
  embedMode?: boolean;
}

export function QuizWorkspace({ initialDeckId, embedMode = false }: QuizWorkspaceProps) {
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [setupTab, setSetupTab] = React.useState<string>(initialDeckId ? "deck" : "quick");

  // Setup state
  const [rawListText, setRawListText] = React.useState<string>("");
  const [saveAsDeck, setSaveAsDeck] = React.useState<boolean>(false);
  const [deckTitle, setDeckTitle] = React.useState<string>("");
  const [sourceLang, setSourceLang] = React.useState<string>("en");
  const [targetLang, setTargetLang] = React.useState<string>("vi");
  const [selectedDeckId, setSelectedDeckId] = React.useState<string>(initialDeckId || "");
  const [direction, setDirection] = React.useState<QuizDirection>("term_to_meaning");
  const [autoAdvanceOnCorrect, setAutoAdvanceOnCorrect] = React.useState<boolean>(true);

  // Active Quiz state
  const [session, setSession] = React.useState<QuizSessionState | null>(null);
  const [displayedQuestion, setDisplayedQuestion] =
    React.useState<QuizSessionState["currentQuestion"]>(null);
  const [feedback, setFeedback] = React.useState<SubmitQuizAnswerResponse | null>(null);
  const [pendingNextSession, setPendingNextSession] = React.useState<QuizSessionState | null>(null);
  const [roundTransition, setRoundTransition] = React.useState<{
    finishedRound: number;
    nextRound: number;
    retryCount: number;
  } | null>(null);

  const [starting, setStarting] = React.useState<boolean>(false);
  const [submitting, setSubmitting] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);

  // Remember last config for instant restart
  const lastLaunchRef = React.useRef<
    | { type: "deck"; deckId: string }
    | { type: "custom"; items: ReturnType<typeof parseVocabListText>["items"]; title: string }
    | null
  >(null);

  React.useEffect(() => {
    studyeApi
      .listDecks()
      .then((list) => {
        setDecks(list);
        if (!selectedDeckId && list.length > 0) {
          setSelectedDeckId(initialDeckId || list[0]!.id);
        }
      })
      .catch(() => {});
  }, [initialDeckId, selectedDeckId]);

  const parsedPreview = React.useMemo(
    () => parseVocabListText(rawListText, "auto"),
    [rawListText]
  );

  const applyNewSession = React.useCallback((next: QuizSessionState) => {
    setSession(next);
    setDisplayedQuestion(next.currentQuestion);
    setFeedback(null);
    setPendingNextSession(null);
    setRoundTransition(null);
    setError(null);
  }, []);

  const startFromQuickList = async () => {
    if (parsedPreview.items.length < 2) {
      setError("Vui lòng nhập ít nhất 2 cặp từ vựng & nghĩa hợp lệ để bắt đầu.");
      return;
    }

    setStarting(true);
    setError(null);
    try {
      if (saveAsDeck) {
        const imported = await studyeApi.bulkImport({
          rawText: rawListText,
          delimiter: "auto",
          newDeckTitle: deckTitle.trim() || undefined,
          sourceLang,
          targetLang,
        });
        setDecks((prev) => [imported.deck, ...prev]);
        const created = await studyeApi.createQuizSession({
          deckId: imported.deck.id,
          direction,
          sourceLang,
          targetLang,
        });
        lastLaunchRef.current = { type: "deck", deckId: imported.deck.id };
        applyNewSession(created);
      } else {
        const title = deckTitle.trim() || `Trắc nghiệm nhanh (${parsedPreview.items.length} từ)`;
        const created = await studyeApi.createQuizSession({
          title,
          direction,
          sourceLang,
          targetLang,
          customItems: parsedPreview.items,
        });
        lastLaunchRef.current = { type: "custom", items: parsedPreview.items, title };
        applyNewSession(created);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo bài trắc nghiệm");
    } finally {
      setStarting(false);
    }
  };

  const startFromDeck = async () => {
    if (!selectedDeckId) {
      setError("Vui lòng chọn một bộ từ vựng.");
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const created = await studyeApi.createQuizSession({
        deckId: selectedDeckId,
        direction,
        sourceLang,
        targetLang,
      });
      lastLaunchRef.current = { type: "deck", deckId: selectedDeckId };
      applyNewSession(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo bài trắc nghiệm từ bộ từ này");
    } finally {
      setStarting(false);
    }
  };

  const handleRestartSameQuiz = async () => {
    const last = lastLaunchRef.current;
    if (!last) {
      setSession(null);
      return;
    }
    setStarting(true);
    setError(null);
    try {
      if (last.type === "deck") {
        const created = await studyeApi.createQuizSession({
          deckId: last.deckId,
          direction,
          sourceLang,
          targetLang,
        });
        applyNewSession(created);
      } else {
        const created = await studyeApi.createQuizSession({
          title: last.title,
          direction,
          sourceLang,
          targetLang,
          customItems: last.items,
        });
        applyNewSession(created);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo lại phiên trắc nghiệm");
    } finally {
      setStarting(false);
    }
  };

  const advanceAfterFeedback = React.useCallback(() => {
    if (!pendingNextSession) return;
    const next = pendingNextSession;

    if (feedback?.roundJustFinished && next.status === "active" && feedback.nextRoundNumber) {
      setSession(next);
      setRoundTransition({
        finishedRound: feedback.nextRoundNumber - 1,
        nextRound: feedback.nextRoundNumber,
        retryCount: feedback.retryCountForNextRound,
      });
      setFeedback(null);
      setPendingNextSession(null);
      return;
    }

    setSession(next);
    setDisplayedQuestion(next.currentQuestion);
    setFeedback(null);
    setPendingNextSession(null);

    if (next.status === "completed") {
      const firstTryCorrect =
        next.summary?.filter((i) => i.wrongCount === 0).length ?? 0;
      const firstTryAccuracy =
        next.progress.totalItems > 0
          ? Math.round((firstTryCorrect / next.progress.totalItems) * 100)
          : 100;

      emitToVahizTech({
        type: "STUDY_E_QUIZ_COMPLETED",
        payload: {
          sessionId: next.id,
          deckId: next.deckId,
          totalItems: next.progress.totalItems,
          totalRounds: next.progress.currentRound,
          firstTryAccuracy,
        },
      });
    }
  }, [pendingNextSession, feedback]);

  const handleSelectOption = React.useCallback(
    async (optionId: string) => {
      if (!session || !displayedQuestion || feedback || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        const res = await studyeApi.submitQuizAnswer(session.id, {
          itemId: displayedQuestion.itemId,
          selectedOptionId: optionId,
        });
        setFeedback(res);
        setPendingNextSession(res.session);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Không thể gửi đáp án");
      } finally {
        setSubmitting(false);
      }
    },
    [session, displayedQuestion, feedback, submitting]
  );

  // Auto-advance briefly after correct answer if enabled (unless round just finished)
  React.useEffect(() => {
    if (!feedback || !pendingNextSession) return;
    if (feedback.isCorrect && autoAdvanceOnCorrect) {
      const timer = window.setTimeout(() => {
        advanceAfterFeedback();
      }, 750);
      return () => window.clearTimeout(timer);
    }
  }, [feedback, pendingNextSession, autoAdvanceOnCorrect, advanceAfterFeedback]);

  // Keyboard shortcuts: 1-4 to pick option, Enter to continue
  React.useEffect(() => {
    if (!session || session.status === "completed") return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (roundTransition && e.key === "Enter") {
        e.preventDefault();
        setDisplayedQuestion(session.currentQuestion);
        setRoundTransition(null);
        return;
      }

      if (feedback && e.key === "Enter") {
        e.preventDefault();
        advanceAfterFeedback();
        return;
      }

      if (!feedback && !roundTransition && displayedQuestion) {
        const num = Number(e.key);
        if (num >= 1 && num <= displayedQuestion.options.length) {
          const opt = displayedQuestion.options[num - 1];
          if (opt) {
            e.preventDefault();
            void handleSelectOption(opt.id);
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    session,
    displayedQuestion,
    feedback,
    roundTransition,
    handleSelectOption,
    advanceAfterFeedback,
  ]);

  // ===================== VIEW 1: SETUP SCREEN =====================
  if (!session) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Trắc Nghiệm Random & Ôn Lại Câu Sai
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Nhập danh sách từ vựng & nghĩa hoặc chọn bộ từ có sẵn. Chọn đúng sẽ qua ngay; chọn sai sẽ tự động tổng hợp để làm lại khi kết thúc vòng cho đến khi đúng 100%.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Tabs value={setupTab} onValueChange={setSetupTab}>
          <TabsList className="grid w-full grid-cols-2 sm:w-[440px]">
            <TabsTrigger value="quick" className="gap-2">
              <ClipboardList className="h-4 w-4" />
              Nhập danh sách nhanh
            </TabsTrigger>
            <TabsTrigger value="deck" className="gap-2">
              <BookOpen className="h-4 w-4" />
              Chọn bộ từ đã lưu ({decks.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: QUICK VOCAB LIST INPUT */}
          <TabsContent value="quick" className="space-y-5">
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>Nhập danh sách từ vựng và nghĩa</CardTitle>
                    <CardDescription className="mt-1">
                      Mỗi dòng 1 cặp, tự động nhận diện dấu <code className="font-mono">-</code>,{" "}
                      <code className="font-mono">:</code>, <code className="font-mono">=</code>,{" "}
                      <code className="font-mono">|</code> hoặc dán trực tiếp từ Excel / Google Sheets.
                    </CardDescription>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRawListText(SAMPLE_VOCAB_TEXT);
                      setError(null);
                    }}
                  >
                    Điền danh sách mẫu
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="quick-vocab-textarea">Danh sách từ vựng (Từ - Nghĩa)</Label>
                  <Textarea
                    id="quick-vocab-textarea"
                    rows={8}
                    className="font-mono text-sm leading-relaxed"
                    placeholder={`apple - quả táo\nresilient - kiên cường\nubiquitous : có mặt ở khắp mọi nơi\nありがとう = cảm ơn`}
                    value={rawListText}
                    onChange={(e) => setRawListText(e.target.value)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Badge variant={parsedPreview.items.length >= 2 ? "success" : "secondary"}>
                        <ListChecks className="h-3 w-3" />
                        Nhận diện: {parsedPreview.items.length} từ hợp lệ
                      </Badge>
                      {parsedPreview.invalidLines.length > 0 && (
                        <Badge variant="warning">
                          {parsedPreview.invalidLines.length} dòng chưa đúng định dạng
                        </Badge>
                      )}
                    </div>
                    <span className="text-muted-foreground">Tối thiểu 2 từ để tạo trắc nghiệm</span>
                  </div>
                </div>

                {/* Live preview of parsed vocab pairs */}
                {parsedPreview.items.length > 0 && (
                  <div className="rounded-xl border bg-muted/40 p-3.5">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Xem trước ({parsedPreview.items.length} cặp)
                    </p>
                    <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                      {parsedPreview.items.map((item, idx) => (
                        <div
                          key={`${item.term}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs"
                        >
                          <span className="truncate font-semibold">{item.term}</span>
                          <span className="truncate text-muted-foreground">{item.meaning}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Quiz Options Grid */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Chiều câu hỏi</Label>
                    <Select
                      value={direction}
                      onValueChange={(v) => setDirection(v as QuizDirection)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="term_to_meaning">Từ vựng → Chọn nghĩa</SelectItem>
                        <SelectItem value="meaning_to_term">Nghĩa → Chọn từ vựng</SelectItem>
                        <SelectItem value="mixed">Ngẫu nhiên cả 2 chiều</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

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

                {/* Save to Deck Option */}
                <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input accent-primary"
                      checked={saveAsDeck}
                      onChange={(e) => setSaveAsDeck(e.target.checked)}
                    />
                    Lưu danh sách này thành Bộ từ vựng trong thư viện để học Flashcard sau này
                  </label>
                  {saveAsDeck && (
                    <Input
                      placeholder="Nhập tên bộ từ vựng (VD: Từ vựng IELTS tuần 1)"
                      value={deckTitle}
                      onChange={(e) => setDeckTitle(e.target.value)}
                    />
                  )}
                </div>

                <div className="flex justify-end">
                  <Button
                    size="lg"
                    disabled={starting || parsedPreview.items.length < 2}
                    onClick={() => void startFromQuickList()}
                  >
                    <Play className="h-4 w-4" />
                    {starting
                      ? "Đang khởi tạo vòng trắc nghiệm..."
                      : `Bắt đầu trắc nghiệm (${parsedPreview.items.length} từ)`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: CHOOSE FROM SAVED DECK */}
          <TabsContent value="deck" className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Chọn bộ từ vựng từ thư viện</CardTitle>
                <CardDescription>
                  Toàn bộ thẻ trong bộ từ sẽ được xáo trộn ngẫu nhiên cho vòng 1.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {decks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Chưa có bộ từ nào được lưu. Hãy chuyển sang tab Nhập danh sách nhanh.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {decks.map((d) => {
                        const isSelected = d.id === selectedDeckId;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setSelectedDeckId(d.id)}
                            className={cn(
                              "flex flex-col items-start rounded-xl border-2 p-4 text-left transition-all",
                              isSelected
                                ? "border-primary bg-accent/60 shadow-sm"
                                : "border-border bg-card hover:border-primary/40"
                            )}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span className="font-semibold">{d.title}</span>
                              <Badge variant="secondary">{d.cardCount} từ</Badge>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                              {d.description || "Không có mô tả"}
                            </p>
                            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                              <span>{getLanguageLabel(d.sourceLang)}</span>
                              <span>→</span>
                              <span>{getLanguageLabel(d.targetLang)}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="max-w-xs space-y-1.5">
                      <Label>Chiều câu hỏi</Label>
                      <Select
                        value={direction}
                        onValueChange={(v) => setDirection(v as QuizDirection)}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="term_to_meaning">Từ vựng → Chọn nghĩa</SelectItem>
                          <SelectItem value="meaning_to_term">Nghĩa → Chọn từ vựng</SelectItem>
                          <SelectItem value="mixed">Ngẫu nhiên cả 2 chiều</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        size="lg"
                        disabled={starting || !selectedDeckId}
                        onClick={() => void startFromDeck()}
                      >
                        <Play className="h-4 w-4" />
                        {starting ? "Đang tạo phiên thi..." : "Bắt đầu làm trắc nghiệm"}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  // ===================== VIEW 2: COMPLETED SUMMARY =====================
  if (session.status === "completed") {
    const firstTryCorrect =
      session.summary?.filter((item) => item.wrongCount === 0).length ?? 0;
    const firstTryAccuracy =
      session.progress.totalItems > 0
        ? Math.round((firstTryCorrect / session.progress.totalItems) * 100)
        : 100;

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <Card className="overflow-hidden border-success/40">
          <div className="bg-success/10 px-6 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success text-success-foreground shadow-sm">
              <Trophy className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Hoàn thành xuất sắc!
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Bạn đã trả lời đúng toàn bộ {session.progress.totalItems} từ vựng trong{" "}
              <span className="font-semibold text-foreground">{session.title}</span>.
            </p>
          </div>

          <CardContent className="space-y-6 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border bg-muted/30 p-4 text-center">
                <p className="text-xs font-medium text-muted-foreground">Tổng từ vượt qua</p>
                <p className="mt-1 font-mono text-2xl font-bold text-success">
                  {session.progress.masteredCount}/{session.progress.totalItems}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-4 text-center">
                <p className="text-xs font-medium text-muted-foreground">Số vòng hoàn thành</p>
                <p className="mt-1 font-mono text-2xl font-bold text-primary">
                  {session.progress.currentRound} vòng
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-4 text-center">
                <p className="text-xs font-medium text-muted-foreground">Đúng ngay lần đầu</p>
                <p className="mt-1 font-mono text-2xl font-bold">{firstTryAccuracy}%</p>
              </div>
            </div>

            {session.summary && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Chi tiết từng từ vựng
                </h2>
                <div className="divide-y rounded-xl border">
                  {session.summary.map((item) => (
                    <div
                      key={item.itemId}
                      className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold">{item.term}</p>
                        <p className="text-sm text-muted-foreground">{item.meaning}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.wrongCount === 0 ? (
                          <Badge variant="success">Đúng ngay vòng 1</Badge>
                        ) : (
                          <Badge variant="warning">
                            Sai {item.wrongCount} lần • Đúng ở vòng {item.masteredOnRound}
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button onClick={() => void handleRestartSameQuiz()} disabled={starting}>
                <RotateCcw className="h-4 w-4" />
                Làm lại (Random mới)
              </Button>
              <Button variant="outline" onClick={() => setSession(null)}>
                Nhập danh sách / Chọn bộ khác
              </Button>
              {!embedMode && session.deckId && (
                <Button variant="secondary" asChild>
                  <Link href={`/flashcard?deckId=${session.deckId}`}>
                    <Layers className="h-4 w-4" />
                    Ôn lại bằng Flashcard
                  </Link>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ===================== VIEW 3: ROUND TRANSITION INTERSTITIAL =====================
  if (roundTransition) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <Card className="border-warning/50 text-center shadow-md">
          <CardHeader className="pb-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/20 text-warning">
              <RotateCcw className="h-7 w-7" />
            </div>
            <Badge variant="warning" className="mx-auto mt-3 w-fit">
              Hết Vòng {roundTransition.finishedRound}
            </Badge>
            <CardTitle className="mt-2 text-2xl">
              Bắt đầu Vòng {roundTransition.nextRound} — Ôn lại câu sai
            </CardTitle>
            <CardDescription className="text-base">
              Bạn đã chọn hết các câu ở vòng {roundTransition.finishedRound}. Còn{" "}
              <span className="font-bold text-foreground">
                {roundTransition.retryCount} câu làm sai
              </span>{" "}
              đã được xáo trộn ngẫu nhiên để bạn làm lại cho đến khi đúng hết!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            <div className="mx-auto max-w-sm rounded-xl bg-muted/50 p-3 text-sm">
              Đã vượt qua:{" "}
              <span className="font-mono font-bold text-success">
                {session.progress.masteredCount}/{session.progress.totalItems}
              </span>{" "}
              từ
            </div>
            <Button
              size="lg"
              onClick={() => {
                setDisplayedQuestion(session.currentQuestion);
                setRoundTransition(null);
              }}
            >
              Bắt đầu Vòng {roundTransition.nextRound}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ===================== VIEW 4: ACTIVE QUIZ RUNNER =====================
  const displayProgress = pendingNextSession?.progress || session.progress;
  const masteryPercent =
    displayProgress.totalItems > 0
      ? Math.round((displayProgress.masteredCount / displayProgress.totalItems) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Top Status & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={session.progress.currentRound > 1 ? "warning" : "default"}>
            {session.progress.currentRound === 1
              ? "Vòng 1"
              : `Vòng ${session.progress.currentRound} • Ôn lại câu sai`}
          </Badge>
          <span className="text-sm font-semibold">{session.title}</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="hidden cursor-pointer items-center gap-1.5 text-xs text-muted-foreground sm:flex">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-primary"
              checked={autoAdvanceOnCorrect}
              onChange={(e) => setAutoAdvanceOnCorrect(e.target.checked)}
            />
            Tự qua câu khi đúng
          </label>
          <Button variant="ghost" size="sm" onClick={() => setSession(null)}>
            Thoát bài
          </Button>
        </div>
      </div>

      {/* Dual Progress Card */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success" className="font-mono">
                Đã vượt qua: {displayProgress.masteredCount}/{displayProgress.totalItems}
              </Badge>
              <Badge variant="secondary" className="font-mono">
                Vòng này: {Math.min(session.progress.roundCompleted + 1, session.progress.roundTotal)}/
                {session.progress.roundTotal}
              </Badge>
              {displayProgress.retryQueueCount > 0 && (
                <Badge variant="warning" className="font-mono">
                  <RotateCcw className="h-3 w-3" />
                  Làm lại cuối vòng: {displayProgress.retryQueueCount} câu
                </Badge>
              )}
            </div>
            <span className="font-mono text-muted-foreground">{masteryPercent}%</span>
          </div>
          <Progress value={masteryPercent} indicatorClassName="bg-success" />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Question Card */}
      {displayedQuestion && (
        <Card className="shadow-md">
          <CardHeader className="space-y-3 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline">
                  {displayedQuestion.direction === "term_to_meaning"
                    ? "Chọn nghĩa đúng"
                    : "Chọn từ vựng đúng"}
                </Badge>
                {displayedQuestion.isRetryItem && (
                  <Badge variant="warning">Ôn lại từ câu sai</Badge>
                )}
              </div>

              <Button
                variant="ghost"
                size="icon"
                aria-label="Phát âm câu hỏi"
                onClick={() => speakText(displayedQuestion.prompt, displayedQuestion.promptLang)}
              >
                <Volume2 className="h-5 w-5 text-primary" />
              </Button>
            </div>

            <div className="py-4 text-center">
              <p className="text-3xl font-bold tracking-tight sm:text-4xl">
                {displayedQuestion.prompt}
              </p>
              {displayedQuestion.promptSubtext && (
                <p className="mt-2 font-mono text-sm text-muted-foreground">
                  {displayedQuestion.promptSubtext}
                </p>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Options Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {displayedQuestion.options.map((opt, idx) => {
                const isSelected = feedback?.selectedOptionId === opt.id;
                const isCorrectOption = feedback?.correctOptionId === opt.id;

                let stateClass =
                  "border-border bg-card hover:border-primary/60 hover:bg-accent/40";
                if (feedback) {
                  if (isCorrectOption) {
                    stateClass =
                      "border-success bg-success/15 text-foreground animate-quiz-pop";
                  } else if (isSelected && !feedback.isCorrect) {
                    stateClass =
                      "border-destructive bg-destructive/15 text-foreground animate-quiz-shake";
                  } else {
                    stateClass = "border-border bg-muted/40 opacity-60";
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback) || submitting}
                    onClick={() => void handleSelectOption(opt.id)}
                    className={cn(
                      "group flex min-h-[72px] w-full items-center gap-3.5 rounded-xl border-2 px-4 py-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      stateClass
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold",
                        feedback && isCorrectOption
                          ? "border-success bg-success text-success-foreground"
                          : feedback && isSelected && !feedback.isCorrect
                            ? "border-destructive bg-destructive text-destructive-foreground"
                            : "bg-muted text-muted-foreground group-hover:border-primary/40 group-hover:text-primary"
                      )}
                    >
                      {idx + 1}
                    </span>

                    <span className="flex-1 text-sm font-medium leading-snug sm:text-base">
                      {opt.label}
                    </span>

                    {feedback && isCorrectOption && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    )}
                    {feedback && isSelected && !feedback.isCorrect && (
                      <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center",
                  feedback.isCorrect
                    ? "border-success/40 bg-success/10"
                    : "border-destructive/40 bg-destructive/10"
                )}
              >
                <div className="flex items-start gap-3">
                  {feedback.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  )}
                  <div className="text-sm">
                    {feedback.isCorrect ? (
                      <p className="font-semibold text-success">
                        Chính xác! Đã vượt qua từ này.
                      </p>
                    ) : (
                      <>
                        <p className="font-semibold text-destructive">
                          Chưa chính xác! Đáp án đúng:{" "}
                          <span className="underline">{feedback.correctAnswerLabel}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Câu này đã được đưa vào hàng đợi để làm lại sau khi hết vòng hiện tại.
                        </p>
                      </>
                    )}
                  </div>
                </div>

                <Button
                  onClick={advanceAfterFeedback}
                  variant={feedback.isCorrect ? "success" : "default"}
                  className="shrink-0"
                >
                  {feedback.roundJustFinished && pendingNextSession?.status === "completed"
                    ? "Xem tổng kết"
                    : feedback.roundJustFinished
                      ? `Qua Vòng ${feedback.nextRoundNumber}`
                      : "Câu tiếp theo"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            )}

            {!feedback && (
              <p className="text-center text-xs text-muted-foreground">
                Mẹo: Dùng phím <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">1</kbd>–
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">4</kbd> để chọn nhanh đáp án,{" "}
                <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono">Enter</kbd> để qua câu tiếp.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
