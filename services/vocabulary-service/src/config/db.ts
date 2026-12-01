import { createDatabasePool } from "@studye/database";
import { env } from "./env.js";

export const vocabPool = createDatabasePool({
  connectionString: env.databaseUrl,
  schema: "vocab_service",
});
