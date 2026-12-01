import { serve } from "@hono/node-server";
import { createQuizApp } from "./app.js";
import { env } from "./config/env.js";
import { quizPool } from "./config/db.js";

const app = createQuizApp();

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
  },
  (info) => {
    console.log(`[quiz-service] Listening on http://localhost:${info.port}`);
  }
);

const shutdown = async () => {
  console.log("[quiz-service] Shutting down...");
  server.close();
  await quizPool.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
