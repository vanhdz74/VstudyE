import { Hono } from "hono";
import { z } from "zod";
import {
  bulkImportSchema,
  createDeckSchema,
  updateDeckSchema,
  vocabCardInputSchema,
  type ApiResponse,
} from "@studye/contracts";
import { extractTenantContext } from "../middleware/context.js";
import type { DeckService } from "../services/deck.service.js";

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

export function createDeckRoutes(deckService: DeckService) {
  const routes = new Hono();

  routes.get("/decks", async (c) => {
    const ctx = extractTenantContext(c);
    const search = c.req.query("q");
    const decks = await deckService.listDecks(ctx, search);
    return c.json(ok(decks, ctx.requestId));
  });

  routes.post("/decks", async (c) => {
    const ctx = extractTenantContext(c);
    const body = await c.req.json().catch(() => null);
    const parsed = createDeckSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(fail("VALIDATION_ERROR", "Dữ liệu bộ từ không hợp lệ", ctx.requestId, parsed.error.flatten()), 400);
    }
    const deck = await deckService.createDeck(ctx, parsed.data);
    return c.json(ok(deck, ctx.requestId), 201);
  });

  routes.get("/decks/:id", async (c) => {
    const ctx = extractTenantContext(c);
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return c.json(fail("INVALID_ID", "Deck ID không hợp lệ", ctx.requestId), 400);
    }
    const deck = await deckService.getDeck(ctx, id);
    if (!deck) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy bộ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok(deck, ctx.requestId));
  });

  routes.patch("/decks/:id", async (c) => {
    const ctx = extractTenantContext(c);
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return c.json(fail("INVALID_ID", "Deck ID không hợp lệ", ctx.requestId), 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = updateDeckSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(fail("VALIDATION_ERROR", "Dữ liệu cập nhật không hợp lệ", ctx.requestId, parsed.error.flatten()), 400);
    }
    const deck = await deckService.updateDeck(ctx, id, parsed.data);
    if (!deck) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy bộ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok(deck, ctx.requestId));
  });

  routes.delete("/decks/:id", async (c) => {
    const ctx = extractTenantContext(c);
    const id = c.req.param("id");
    if (!uuidSchema.safeParse(id).success) {
      return c.json(fail("INVALID_ID", "Deck ID không hợp lệ", ctx.requestId), 400);
    }
    const deleted = await deckService.deleteDeck(ctx, id);
    if (!deleted) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy bộ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok({ deleted: true, id }, ctx.requestId));
  });

  routes.post("/decks/:id/cards", async (c) => {
    const ctx = extractTenantContext(c);
    const deckId = c.req.param("id");
    if (!uuidSchema.safeParse(deckId).success) {
      return c.json(fail("INVALID_ID", "Deck ID không hợp lệ", ctx.requestId), 400);
    }
    const body = await c.req.json().catch(() => null);
    const schema = z.object({
      cards: z.array(vocabCardInputSchema).min(1),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return c.json(fail("VALIDATION_ERROR", "Danh sách thẻ từ không hợp lệ", ctx.requestId, parsed.error.flatten()), 400);
    }
    const cards = await deckService.addCards(ctx, deckId, parsed.data.cards);
    if (!cards) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy bộ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok(cards, ctx.requestId), 201);
  });

  routes.patch("/decks/:id/cards/:cardId", async (c) => {
    const ctx = extractTenantContext(c);
    const deckId = c.req.param("id");
    const cardId = c.req.param("cardId");
    if (!uuidSchema.safeParse(deckId).success || !uuidSchema.safeParse(cardId).success) {
      return c.json(fail("INVALID_ID", "ID không hợp lệ", ctx.requestId), 400);
    }
    const body = await c.req.json().catch(() => null);
    const parsed = vocabCardInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return c.json(fail("VALIDATION_ERROR", "Dữ liệu thẻ không hợp lệ", ctx.requestId, parsed.error.flatten()), 400);
    }
    const card = await deckService.updateCard(ctx, deckId, cardId, parsed.data);
    if (!card) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy thẻ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok(card, ctx.requestId));
  });

  routes.delete("/decks/:id/cards/:cardId", async (c) => {
    const ctx = extractTenantContext(c);
    const deckId = c.req.param("id");
    const cardId = c.req.param("cardId");
    if (!uuidSchema.safeParse(deckId).success || !uuidSchema.safeParse(cardId).success) {
      return c.json(fail("INVALID_ID", "ID không hợp lệ", ctx.requestId), 400);
    }
    const deleted = await deckService.deleteCard(ctx, deckId, cardId);
    if (!deleted) {
      return c.json(fail("NOT_FOUND", "Không tìm thấy thẻ từ vựng", ctx.requestId), 404);
    }
    return c.json(ok({ deleted: true, cardId }, ctx.requestId));
  });

  routes.post("/import", async (c) => {
    const ctx = extractTenantContext(c);
    const body = await c.req.json().catch(() => null);
    const parsed = bulkImportSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(fail("VALIDATION_ERROR", "Dữ liệu import không hợp lệ", ctx.requestId, parsed.error.flatten()), 400);
    }
    try {
      const result = await deckService.bulkImport(ctx, parsed.data);
      return c.json(ok(result, ctx.requestId), 201);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Không thể nhập danh sách từ vựng";
      return c.json(fail("IMPORT_ERROR", message, ctx.requestId), 400);
    }
  });

  return routes;
}
