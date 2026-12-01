import { Pool, type PoolConfig } from "pg";

export function createDatabasePool(options?: {
  connectionString?: string;
  schema?: string;
  max?: number;
}): Pool {
  const connectionString =
    options?.connectionString ||
    process.env.DATABASE_URL ||
    "postgresql://studye:studye_dev_password@localhost:5435/studye";

  const config: PoolConfig = {
    connectionString,
    max: options?.max ?? 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  };

  const pool = new Pool(config);

  if (options?.schema) {
    const schema = options.schema;
    pool.on("connect", (client) => {
      void client.query(`SET search_path TO ${schema}, public`);
    });
  }

  return pool;
}

export async function checkDatabaseHealth(pool: Pool): Promise<boolean> {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
