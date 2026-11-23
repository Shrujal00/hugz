import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { hugzSql?: ReturnType<typeof postgres> };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and add your Supabase connection string.");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return postgres(url, { max: 5, prepare: false, ssl: local ? false : "require" });
}

const sql = globalForDb.hugzSql ?? connect();
if (process.env.NODE_ENV !== "production") globalForDb.hugzSql = sql;

export const db = drizzle(sql, { schema });
export * from "./schema";
