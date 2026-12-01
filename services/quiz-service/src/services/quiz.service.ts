import type {
  CreateQuizSessionInput,
  FlashcardDeckProgress,
  FlashcardReviewStatus,
  QuizProgress,
  QuizSessionState,
  SubmitQuizAnswerInput,
  SubmitQuizAnswerResponse,
  TenantContext,
} from "@studye/contracts";
import { VocabularyServiceClient } from "../clients/vocab.client.js";
import {
  buildQuizQuestion,
  evaluateRoundTransition,
  getAnswerLabel,
  type QuizItemRecord,
} from "../domain/quiz-engine.js";
import type { QuizRepository, QuizSessionRecord } from "../repositories/quiz.repository.js";

export class QuizService {
  constructor(
    private readonly repo: QuizRepository,
    private readonly vocabClient: VocabularyServiceClient
  ) {}

  private buildSessionState(
    session: QuizSessionRecord,
    items: QuizItemRecord[]
  ): QuizSessionState {
    const currentRoundItems = items.filter((item) => item.roundNumber === session.currentRound);
    const pendingInCurrentRound = currentRoundItems
      .filter((item) => item.status === "pending")
      .sort((a, b) => a.queueOrder - b.queueOrder);

    const retryQueueCount = items.filter((item) => item.status === "wrong_retry").length;
    const roundTotal = currentRoundItems.length;
    const roundCompleted = roundTotal - pendingInCurrentRound.length;

    const progress: QuizProgress = {
      currentRound: session.currentRound,
      totalItems: session.totalItems,
      masteredCount: session.masteredCount,
      roundTotal,
      roundCompleted,
      retryQueueCount,
      totalAttempts: session.totalAttempts,
      totalWrongAnswers: session.totalWrongAnswers,
    };

    const nextPending = session.status === "active" ? pendingInCurrentRound[0] ?? null : null;
    const currentQuestion = nextPending
      ? buildQuizQuestion(nextPending, items, session.sourceLang, session.targetLang)
      : null;

    const summary =
      session.status === "completed"
        ? items
            .map((item) => ({
              itemId: item.id,
              term: item.term,
              meaning: item.meaning,
              attempts: item.attempts,
              wrongCount: item.wrongCount,
              masteredOnRound: item.masteredOnRound,
            }))
            .sort((a, b) => b.wrongCount - a.wrongCount)
        : null;

    return {
      id: session.id,
      deckId: session.deckId,
      title: session.title,
      direction: session.direction,
      sourceLang: session.sourceLang,
      targetLang: session.targetLang,
      status: session.status,
      progress,
      currentQuestion,
      summary,
      createdAt: session.createdAt,
      completedAt: session.completedAt,
    };
  }

  async createSession(
    ctx: TenantContext,
    input: CreateQuizSessionInput
  ): Promise<QuizSessionState> {
    if (input.deckId) {
      const deck = await this.vocabClient.getDeck(ctx, input.deckId);
      if (!deck) {
        throw new Error("Không tìm thấy bộ từ vựng để tạo bài trắc nghiệm.");
      }
      if (deck.cards.length < 2) {
        throw new Error("Bộ từ vựng cần ít nhất 2 từ để bắt đầu làm trắc nghiệm.");
      }

      const { session, items } = await this.repo.createSession(ctx, {
        deckId: deck.id,
        title: input.title?.trim() || deck.title,
        direction: input.direction,
        sourceLang: deck.sourceLang,
        targetLang: deck.targetLang,
        cards: deck.cards,
      });

      return this.buildSessionState(session, items);
    }

    const customItems = input.customItems ?? [];
    if (customItems.length < 2) {
      throw new Error("Cần nhập tối thiểu 2 cặp từ vựng & nghĩa để tạo trắc nghiệm.");
    }

    const { session, items } = await this.repo.createSession(ctx, {
      deckId: null,
      title: input.title?.trim() || `Trắc nghiệm nhanh (${customItems.length} từ)`,
      direction: input.direction,
      sourceLang: input.sourceLang,
      targetLang: input.targetLang,
      cards: customItems,
    });

    return this.buildSessionState(session, items);
  }

  async getSession(ctx: TenantContext, sessionId: string): Promise<QuizSessionState | null> {
    const data = await this.repo.getSessionWithItems(ctx, sessionId);
    if (!data) return null;
    return this.buildSessionState(data.session, data.items);
  }

  async listRecentSessions(ctx: TenantContext): Promise<QuizSessionRecord[]> {
    return this.repo.listRecentSessions(ctx, 12);
  }

  async submitAnswer(
    ctx: TenantContext,
    sessionId: string,
    input: SubmitQuizAnswerInput
  ): Promise<SubmitQuizAnswerResponse> {
    const data = await this.repo.getSessionWithItems(ctx, sessionId);
    if (!data) {
      throw new Error("NOT_FOUND");
    }

    const { session, items } = data;
    if (session.status === "completed") {
      throw new Error("SESSION_COMPLETED");
    }

    const targetItem = items.find((i) => i.id === input.itemId);
    if (!targetItem || targetItem.status !== "pending" || targetItem.roundNumber !== session.currentRound) {
      throw new Error("INVALID_QUESTION");
    }

    const correctLabel = getAnswerLabel(targetItem);
    const selectedItem = items.find((i) => i.id === input.selectedOptionId);
    const selectedLabel = selectedItem
      ? targetItem.questionDirection === "term_to_meaning"
        ? selectedItem.meaning
        : selectedItem.term
      : "";

    const isCorrect =
      input.selectedOptionId === targetItem.id ||
      selectedLabel.trim().toLowerCase() === correctLabel.trim().toLowerCase();

    // Simulate updated items array to compute pure round transition
    const simulatedItems: QuizItemRecord[] = items.map((item) => {
      if (item.id !== targetItem.id) return item;
      return {
        ...item,
        status: isCorrect ? "mastered" : "wrong_retry",
        attempts: item.attempts + 1,
        wrongCount: isCorrect ? item.wrongCount : item.wrongCount + 1,
        masteredOnRound: isCorrect ? session.currentRound : item.masteredOnRound,
      };
    });

    const transition = evaluateRoundTransition(simulatedItems, session.currentRound);

    await this.repo.applyAnswerAndTransition({
      sessionId: session.id,
      itemId: targetItem.id,
      isCorrect,
      currentRound: session.currentRound,
      nextStatus: transition.nextStatus,
      nextRound: transition.nextRound,
      retryItemsToRequeue: transition.retryItemsToRequeue,
    });

    const refreshed = await this.repo.getSessionWithItems(ctx, session.id);
    if (!refreshed) {
      throw new Error("NOT_FOUND");
    }

    return {
      isCorrect,
      correctOptionId: targetItem.id,
      correctAnswerLabel: correctLabel,
      selectedOptionId: input.selectedOptionId,
      movedToRetryQueue: !isCorrect,
      roundJustFinished: transition.roundJustFinished,
      nextRoundNumber:
        transition.roundJustFinished && transition.nextStatus === "active"
          ? transition.nextRound
          : null,
      retryCountForNextRound: transition.retryItemsToRequeue.length,
      session: this.buildSessionState(refreshed.session, refreshed.items),
    };
  }

  getFlashcardProgress(ctx: TenantContext, deckId: string): Promise<FlashcardDeckProgress> {
    return this.repo.getFlashcardProgress(ctx, deckId);
  }

  async recordFlashcardReview(
    ctx: TenantContext,
    deckId: string,
    cardId: string,
    status: FlashcardReviewStatus
  ): Promise<FlashcardDeckProgress> {
    await this.repo.upsertFlashcardReview(ctx, deckId, cardId, status);
    return this.repo.getFlashcardProgress(ctx, deckId);
  }
}
