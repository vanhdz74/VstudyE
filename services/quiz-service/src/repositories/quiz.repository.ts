import crypto from "node:crypto";
import type { Pool } from "pg";
import type {
  FlashcardDeckProgress,
  FlashcardReviewStatus,
  QuizDirection,
  TenantContext,
  VocabCardInput,
} from "@studye/contracts";
import {
  resolveItemDirection,
  shuffleArray,
  type QuizItemRecord,
} from "../domain/quiz-engine.js";

export interface QuizSessionRecord {
  id: string;
  tenantId: string;
  userId: string;
  deckId: string | null;
  title: string;
  direction: QuizDirection;
  sourceLang: string;
  targetLang: string;
  status: "active" | "completed";
  currentRound: number;
  totalItems: number;
  masteredCount: number;
  totalAttempts: number;
  totalWrongAnswers: number;
  createdAt: string;
  completedAt: string | null;
}

interface SessionRow {
  id: string;
  tenant_id: string;
  user_id: string;
  deck_id: string | null;
  title: string;
  direction: QuizDirection;
  source_lang: string;
  target_lang: string;
  status: "active" | "completed";
  current_round: number;
  total_items: number;
  mastered_count: number;
  total_attempts: number;
  total_wrong_answers: number;
  created_at: Date;
  completed_at: Date | null;
}

interface ItemRow {
  id: string;
  session_id: string;
  card_id: string;
  term: string;
  meaning: string;
  phonetic: string | null;
  round_number: number;
  queue_order: number;
  question_direction: "term_to_meaning" | "meaning_to_term";
  status: "pending" | "mastered" | "wrong_retry";
  attempts: number;
  wrong_count: number;
  mastered_on_round: number | null;
}

function mapSession(row: SessionRow): QuizSessionRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    deckId: row.deck_id,
    title: row.title,
    direction: row.direction,
    sourceLang: row.source_lang,
    targetLang: row.target_lang,
    status: row.status,
    currentRound: row.current_round,
    totalItems: row.total_items,
    masteredCount: row.mastered_count,
    totalAttempts: row.total_attempts,
    totalWrongAnswers: row.total_wrong_answers,
    createdAt: row.created_at.toISOString(),
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
  };
}

function mapItem(row: ItemRow): QuizItemRecord {
  return {
    id: row.id,
    sessionId: row.session_id,
    cardId: row.card_id,
    term: row.term,
    meaning: row.meaning,
    phonetic: row.phonetic,
    roundNumber: row.round_number,
    queueOrder: row.queue_order,
    questionDirection: row.question_direction,
    status: row.status,
    attempts: row.attempts,
    wrongCount: row.wrong_count,
    masteredOnRound: row.mastered_on_round,
  };
}

export class QuizRepository {
  constructor(private readonly pool: Pool) {}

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
  ): Promise<{ session: QuizSessionRecord; items: QuizItemRecord[] }> {
    const shuffled = shuffleArray(params.cards);
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");
      const sessionRes = await client.query<SessionRow>(
        `INSERT INTO quiz_service.quiz_sessions
          (tenant_id, user_id, deck_id, title, direction, source_lang, target_lang, status, current_round, total_items)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', 1, $8)
         RETURNING *`,
        [
          ctx.tenantId,
          ctx.userId,
          params.deckId,
          params.title,
          params.direction,
          params.sourceLang,
          params.targetLang,
          shuffled.length,
        ]
      );
      const session = mapSession(sessionRes.rows[0]!);

      const items: QuizItemRecord[] = [];
      for (let i = 0; i < shuffled.length; i++) {
        const card = shuffled[i]!;
        const cardId = card.id || crypto.randomUUID();
        const itemDirection = resolveItemDirection(params.direction);
        const itemRes = await client.query<ItemRow>(
          `INSERT INTO quiz_service.quiz_session_items
            (session_id, card_id, term, meaning, phonetic, round_number, queue_order, question_direction, status)
           VALUES ($1, $2, $3, $4, $5, 1, $6, $7, 'pending')
           RETURNING *`,
          [
            session.id,
            cardId,
            card.term,
            card.meaning,
            card.phonetic ?? null,
            i,
            itemDirection,
          ]
        );
        items.push(mapItem(itemRes.rows[0]!));
      }

      await client.query("COMMIT");
      return { session, items };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async getSessionWithItems(
    ctx: TenantContext,
    sessionId: string
  ): Promise<{ session: QuizSessionRecord; items: QuizItemRecord[] } | null> {
    const sessionRes = await this.pool.query<SessionRow>(
      `SELECT * FROM quiz_service.quiz_sessions WHERE id = $1 AND tenant_id = $2`,
      [sessionId, ctx.tenantId]
    );
    const sessionRow = sessionRes.rows[0];
    if (!sessionRow) return null;

    const itemsRes = await this.pool.query<ItemRow>(
      `SELECT * FROM quiz_service.quiz_session_items
       WHERE session_id = $1
       ORDER BY round_number ASC, queue_order ASC`,
      [sessionId]
    );

    return {
      session: mapSession(sessionRow),
      items: itemsRes.rows.map(mapItem),
    };
  }

  async listRecentSessions(ctx: TenantContext, limit = 10): Promise<QuizSessionRecord[]> {
    const res = await this.pool.query<SessionRow>(
      `SELECT * FROM quiz_service.quiz_sessions
       WHERE tenant_id = $1 AND user_id = $2
       ORDER BY created_at DESC
       LIMIT $3`,
      [ctx.tenantId, ctx.userId, limit]
    );
    return res.rows.map(mapSession);
  }

  async applyAnswerAndTransition(params: {
    sessionId: string;
    itemId: string;
    isCorrect: boolean;
    currentRound: number;
    nextStatus: "active" | "completed";
    nextRound: number;
    retryItemsToRequeue: { itemId: string; queueOrder: number; roundNumber: number }[];
  }): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");

      if (params.isCorrect) {
        await client.query(
          `UPDATE quiz_service.quiz_session_items
           SET status = 'mastered',
               attempts = attempts + 1,
               mastered_on_round = $2,
               last_answered_at = NOW()
           WHERE id = $1`,
          [params.itemId, params.currentRound]
        );
      } else {
        await client.query(
          `UPDATE quiz_service.quiz_session_items
           SET status = 'wrong_retry',
               attempts = attempts + 1,
               wrong_count = wrong_count + 1,
               last_answered_at = NOW()
           WHERE id = $1`,
          [params.itemId]
        );
      }

      for (const retryItem of params.retryItemsToRequeue) {
        await client.query(
          `UPDATE quiz_service.quiz_session_items
           SET status = 'pending',
               round_number = $2,
               queue_order = $3
           WHERE id = $1`,
          [retryItem.itemId, retryItem.roundNumber, retryItem.queueOrder]
        );
      }

      await client.query(
        `UPDATE quiz_service.quiz_sessions
         SET status = $2,
             current_round = $3,
             mastered_count = mastered_count + $4,
             total_attempts = total_attempts + 1,
             total_wrong_answers = total_wrong_answers + $5,
             completed_at = CASE WHEN $6::boolean THEN NOW() ELSE completed_at END
         WHERE id = $1`,
        [
          params.sessionId,
          params.nextStatus,
          params.nextRound,
          params.isCorrect ? 1 : 0,
          params.isCorrect ? 0 : 1,
          params.nextStatus === "completed",
        ]
      );

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async getFlashcardProgress(ctx: TenantContext, deckId: string): Promise<FlashcardDeckProgress> {
    const res = await this.pool.query<{
      card_id: string;
      status: FlashcardReviewStatus;
      review_count: number;
      last_reviewed_at: Date;
    }>(
      `SELECT card_id, status, review_count, last_reviewed_at
       FROM quiz_service.flashcard_reviews
       WHERE tenant_id = $1 AND user_id = $2 AND deck_id = $3`,
      [ctx.tenantId, ctx.userId, deckId]
    );

    const reviews: FlashcardDeckProgress["reviews"] = {};
    for (const row of res.rows) {
      reviews[row.card_id] = {
        status: row.status,
        reviewCount: row.review_count,
        lastReviewedAt: row.last_reviewed_at.toISOString(),
      };
    }

    return { deckId, reviews };
  }

  async upsertFlashcardReview(
    ctx: TenantContext,
    deckId: string,
    cardId: string,
    status: FlashcardReviewStatus
  ): Promise<void> {
    await this.pool.query(
      `INSERT INTO quiz_service.flashcard_reviews (tenant_id, user_id, deck_id, card_id, status, review_count, last_reviewed_at)
       VALUES ($1, $2, $3, $4, $5, 1, NOW())
       ON CONFLICT (tenant_id, user_id, deck_id, card_id)
       DO UPDATE SET
         status = EXCLUDED.status,
         review_count = quiz_service.flashcard_reviews.review_count + 1,
         last_reviewed_at = NOW()`,
      [ctx.tenantId, ctx.userId, deckId, cardId, status]
    );
  }
}
