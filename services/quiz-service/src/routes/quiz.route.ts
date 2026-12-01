import { Hono } from "hono";
import { z } from "zod";
import {
  createQuizSessionSchema,
  recordFlashcardReviewSchema,
  submitQuizAnswerSchema,
  type ApiResponse,
} from "@studye/contracts";
import { extractTenantContext } from "../middleware/context.js";
import type { QuizService } from "../services/quiz.service.js";

const uuidSchema = z.string().uuid();

function ok<T>(data: T, requestId?: string): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: { requestId, timestamp: new Date().toISOString() },
  };
}

function fail(code: string, message: string, requestId?: string, details?: unknown): ApiResponse<never> {
  return {
    success: false,
    error: { code, message, details },
    meta: { requestId, timestamp: new Date().toISOString() },
  };
}

export function createQuizRoutes(quizService: QuizService) {
  const routes = new Hono();

  routes.get("/quiz/sessions", async (c) => {
    const ctx = extractTenantContext(c);
    const sessions = await quizService.listRecentSessions(ctx);
    return c.json(ok(sessions, ctx.requestId));
  });

  routes.post("/quiz/sessions", async (c) => {
    const ctx = extractTenantContext(c);
    const body = await c.req.json().catch(() => null);
    const parsed = createQuizSessionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        fail("VALIDATION_ERROR", "Dữ liệu tạo bài trắc nghiệm không hợp lệ", ctx.requestId, parsed.error.flatten()),
        400
      );
    }

    try {
      const session = await quizService.createSession(ctx, parsed.data);
      return c.json(ok(session, ctx.requestId), 201);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể tạo phiên trắc nghiệm";
      return c.json(fail("QUIZ_CREATE_ERROR", message, ctx.requestId), 400);
    }
  });

  routes.get("/quiz/sessions/:id", async (c) => {
    const ctx = extractTenantContext(c);
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return c.json(fail("INVALID_ID", "Session ID không hợp lệ", ctx.requestId), 400);
    }
    const session = await quizService.getSession(ctx, id);
    if (!session) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy phiên trắc nghiệm", ctx.requestId), 404);
    }
    return c.json(ok(session, ctx.requestId));
  });

  routes.post("/quiz/sessions/:id/answer", async (c) => {
    const ctx = extractTenantContext(c);
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return c.json(fail("INVALID_ID", "Session ID không hợp lệ", ctx.requestId), 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = submitQuizAnswerSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        fail("VALIDATION_ERROR", "Đáp án gửi lên không hợp lệ", ctx.requestId, parsed.error.flatten()),
        400
      );
    }

    try {
      const result = await quizService.submitAnswer(ctx, id, parsed.data);
      return c.json(ok(result, ctx.requestId));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "UNKNOWN";
      if (msg === "NOT_FOUND") {
        return c.json(fail("NOT_FOUND", "Không tìm thấy phiên trắc nghiệm", ctx.requestId), 404);
      }
      if (msg === "SESSION_COMPLETED") {
        return c.json(fail("SESSION_COMPLETED", "Phiên trắc nghiệm đã kết thúc", ctx.requestId), 409);
      }
      if (msg === "INVALID_QUESTION") {
        return c.json(
          fail("INVALID_QUESTION", "Câu hỏi đã được trả lời hoặc không thuộc vòng hiện tại", ctx.requestId),
          409
        );
      }
      throw err;
    }
  });

  routes.get("/flashcard/progress/:deckId", async (c) => {
    const ctx = extractTenantContext(c);
    const deckId = c.req.param("deckId");
    if (!uuidSchema.safeParse(deckId).success) {
      return c.json(fail("INVALID_ID", "Deck ID không hợp lệ", ctx.requestId), 400);
    }
    const progress = await quizService.getFlashcardProgress(ctx, deckId);
    return c.json(ok(progress, ctx.requestId));
  });

  routes.post("/flashcard/reviews", async (c) => {
    const ctx = extractTenantContext(c);
    const body = await c.req.json().catch(() => null);
    const parsed = recordFlashcardReviewSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        fail("VALIDATION_ERROR", "Dữ liệu đánh giá flashcard không hợp lệ", ctx.requestId, parsed.error.flatten()),
        400
      );
    }
    const progress = await quizService.recordFlashcardReview(
      ctx,
      parsed.data.deckId,
      parsed.data.cardId,
      parsed.data.status
    );
    return c.json(ok(progress, ctx.requestId));
  });

  return routes;
}
