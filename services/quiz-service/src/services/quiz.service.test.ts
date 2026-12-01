import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import type { TenantContext, VocabCardInput, QuizDirection } from "@studye/contracts";
import { QuizService } from "./quiz.service.js";
import type { QuizRepository, QuizSessionRecord } from "../repositories/quiz.repository.js";
import type { VocabularyServiceClient } from "../clients/vocab.client.js";
import { resolveItemDirection, shuffleArray, type QuizItemRecord } from "../domain/quiz-engine.js";

function createInMemoryQuizRepo(): QuizRepository {
  const sessions = new Map<string, QuizSessionRecord>();
  const itemsBySession = new Map<string, QuizItemRecord[]>();

  return {
    async createSession(
      ctx: TenantContext,
      params: {
        deckId: string | null;
        title: string;
        direction: QuizDirection;
        sourceLang: string;
        targetLang: string;
        cards: (VocabCardInput & { id?: string })[];
      }
    ) {
      const id = crypto.randomUUID();
      const session: QuizSessionRecord = {
        id,
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        deckId: params.deckId,
        title: params.title,
        direction: params.direction,
        sourceLang: params.sourceLang,
        targetLang: params.targetLang,
        status: "active",
        currentRound: 1,
        totalItems: params.cards.length,
        masteredCount: 0,
        totalAttempts: 0,
        totalWrongAnswers: 0,
        createdAt: new Date().toISOString(),
        completedAt: null,
      };
      const shuffled = shuffleArray(params.cards);
      const items: QuizItemRecord[] = shuffled.map((card, idx) => ({
        id: crypto.randomUUID(),
        sessionId: id,
        cardId: card.id || crypto.randomUUID(),
        term: card.term,
        meaning: card.meaning,
        phonetic: card.phonetic ?? null,
        roundNumber: 1,
        queueOrder: idx,
        questionDirection: resolveItemDirection(params.direction),
        status: "pending",
        attempts: 0,
        wrongCount: 0,
        masteredOnRound: null,
      }));
      sessions.set(id, session);
      itemsBySession.set(id, items);
      return { session, items };
    },

    async getSessionWithItems(_ctx: TenantContext, sessionId: string) {
      const session = sessions.get(sessionId);
      const items = itemsBySession.get(sessionId);
      if (!session || !items) return null;
      return { session: { ...session }, items: items.map((i) => ({ ...i })) };
    },

    async applyAnswerAndTransition(params: {
      sessionId: string;
      itemId: string;
      isCorrect: boolean;
      currentRound: number;
      nextStatus: "active" | "completed";
      nextRound: number;
      retryItemsToRequeue: { itemId: string; queueOrder: number; roundNumber: number }[];
    }) {
      const session = sessions.get(params.sessionId)!;
      const items = itemsBySession.get(params.sessionId)!;
      const target = items.find((i) => i.id === params.itemId)!;

      target.attempts += 1;
      if (params.isCorrect) {
        target.status = "mastered";
        target.masteredOnRound = params.currentRound;
        session.masteredCount += 1;
      } else {
        target.status = "wrong_retry";
        target.wrongCount += 1;
        session.totalWrongAnswers += 1;
      }

      for (const req of params.retryItemsToRequeue) {
        const retryItem = items.find((i) => i.id === req.itemId)!;
        retryItem.status = "pending";
        retryItem.roundNumber = req.roundNumber;
        retryItem.queueOrder = req.queueOrder;
      }

      session.totalAttempts += 1;
      session.currentRound = params.nextRound;
      session.status = params.nextStatus;
      if (params.nextStatus === "completed") {
        session.completedAt = new Date().toISOString();
      }
    },
  } as unknown as QuizRepository;
}

test("QuizService full flow: correct items pass, wrong items retry after round ends until 100% mastered", async () => {
  const ctx: TenantContext = {
    tenantId: "vahiztech-default",
    userId: "learner-1",
    requestId: "req-test",
  };
  const service = new QuizService(
    createInMemoryQuizRepo(),
    {} as VocabularyServiceClient
  );

  let state = await service.createSession(ctx, {
    title: "Quick Test",
    direction: "term_to_meaning",
    sourceLang: "en",
    targetLang: "vi",
    customItems: [
      { term: "apple", meaning: "quả táo" },
      { term: "banana", meaning: "quả chuối" },
      { term: "orange", meaning: "quả cam" },
      { term: "mango", meaning: "quả xoài" },
    ],
  });

  assert.equal(state.status, "active");
  assert.equal(state.progress.currentRound, 1);
  assert.equal(state.progress.totalItems, 4);

  // Round 1: answer first 2 wrong, last 2 right
  const wrongItemIds: string[] = [];
  for (let i = 0; i < 4; i++) {
    const q = state.currentQuestion!;
    assert.equal(q.roundNumber, 1);

    if (i < 2) {
      const wrongOption = q.options.find((o) => o.id !== q.itemId)!;
      wrongItemIds.push(q.itemId);
      const res = await service.submitAnswer(ctx, state.id, {
        itemId: q.itemId,
        selectedOptionId: wrongOption.id,
      });
      assert.equal(res.isCorrect, false);
      assert.equal(res.movedToRetryQueue, true);
      state = res.session;
    } else {
      const res = await service.submitAnswer(ctx, state.id, {
        itemId: q.itemId,
        selectedOptionId: q.itemId,
      });
      assert.equal(res.isCorrect, true);
      if (i === 3) {
        assert.equal(res.roundJustFinished, true);
        assert.equal(res.nextRoundNumber, 2);
        assert.equal(res.retryCountForNextRound, 2);
      }
      state = res.session;
    }
  }

  // Round 2 should ONLY ask the 2 missed questions
  assert.equal(state.status, "active");
  assert.equal(state.progress.currentRound, 2);
  assert.equal(state.progress.roundTotal, 2);
  assert.equal(state.progress.masteredCount, 2);

  const round2ItemIds: string[] = [];
  for (let i = 0; i < 2; i++) {
    const q = state.currentQuestion!;
    assert.equal(q.roundNumber, 2);
    assert.equal(q.isRetryItem, true);
    round2ItemIds.push(q.itemId);

    const res = await service.submitAnswer(ctx, state.id, {
      itemId: q.itemId,
      selectedOptionId: q.itemId,
    });
    assert.equal(res.isCorrect, true);
    state = res.session;
  }

  assert.deepEqual(round2ItemIds.sort(), wrongItemIds.sort());
  assert.equal(state.status, "completed");
  assert.equal(state.progress.masteredCount, 4);
  assert.equal(state.summary?.length, 4);
});
