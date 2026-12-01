import { serve } from "@hono/node-server";
import { createVocabApp } from "./app.js";
import { env } from "./config/env.js";
import { vocabPool } from "./config/db.js";

const app = createVocabApp();

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
  },
  (info) => {
    console.log(`[vocabulary-service] Listening on http://localhost:${info.port}`);
  }
);

const shutdown = async () => {
  console.log("[vocabulary-service] Shutting down...");
  server.close();
  await vocabPool.end();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
