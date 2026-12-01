import { createDatabasePool } from "@studye/database";
import { env } from "./env.js";

export const quizPool = createDatabasePool({
  connectionString: env.databaseUrl,
  schema: "quiz_service",
});
