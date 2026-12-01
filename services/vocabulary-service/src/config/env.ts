import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

export const env = {
  port: Number(process.env.VOCAB_SERVICE_PORT || 4001),
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://studye:studye_dev_password@localhost:5435/studye",
  version: "1.0.0",
};
