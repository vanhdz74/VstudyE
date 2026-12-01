import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import type { ServiceHealth } from "@studye/contracts";
import { checkDatabaseHealth } from "@studye/database";
import { quizPool } from "./config/db.js";
import { env } from "./config/env.js";
import { VocabularyServiceClient } from "./clients/vocab.client.js";
import { QuizRepository } from "./repositories/quiz.repository.js";
import { QuizService } from "./services/quiz.service.js";
import { createQuizRoutes } from "./routes/quiz.route.js";

export function createQuizApp() {
  const app = new Hono();

  app.use("*", logger());
  app.use("*", cors());

  app.get("/health", async (c) => {
    const dbOk = await checkDatabaseHealth(quizPool);
    const payload: ServiceHealth = {
      service: "quiz-service",
      status: dbOk ? "healthy" : "unhealthy",
      database: dbOk ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
      version: env.version,
    };
    return c.json(payload, dbOk ? 200 : 503);
  });

  const repo = new QuizRepository(quizPool);
  const vocabClient = new VocabularyServiceClient(env.vocabServiceUrl);
  const service = new QuizService(repo, vocabClient);
  app.route("/api/v1", createQuizRoutes(service));

  app.onError((err, c) => {
    console.error("[quiz-service] Unhandled error:", err);
    return c.json(
      {
        success: false,
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Lỗi hệ thống tại quiz-service",
        },
        meta: { timestamp: new Date().toISOString() },
      },
      500
    );
  });

  return app;
}
