import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

export const env = {
  port: Number(process.env.QUIZ_SERVICE_PORT || 4002),
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://studye:studye_dev_password@localhost:5435/studye",
  vocabServiceUrl: process.env.VOCAB_SERVICE_URL || "http://localhost:4001",
  version: "1.0.0",
};
