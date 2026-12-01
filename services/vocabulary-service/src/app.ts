import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { ServiceHealth } from "@studye/contracts";
import { checkDatabaseHealth } from "@studye/database";
import { vocabPool } from "./config/db.js";
import { env } from "./config/env.js";
import { DeckRepository } from "./repositories/deck.repository.js";
import { DeckService } from "./services/deck.service.js";
import { createDeckRoutes } from "./routes/decks.route.js";

export function createVocabApp() {
  const app = new Hono();

  app.use("*", logger());
  app.use("*", cors());

  app.get("/health", async (c) => {
    const dbOk = await checkDatabaseHealth(vocabPool);
    const payload: ServiceHealth = {
      service: "vocabulary-service",
      status: dbOk ? "healthy" : "unhealthy",
      database: dbOk ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
      version: env.version,
    };
    return c.json(payload, dbOk ? 200 : 503);
  });

  const repo = new DeckRepository(vocabPool);
  const service = new DeckService(repo);
  app.route("/api/v1", createDeckRoutes(service));

  app.onError((err, c) => {
    console.error("[vocabulary-service] Unhandled error:", err);
    return c.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Lỗi hệ thống tại vocabulary-service",
        },
        meta: { timestamp: new Date().toISOString() },
      },
      500
    );
  });

  return app;
}
