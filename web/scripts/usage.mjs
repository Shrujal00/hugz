import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local", quiet: true });

const FREE = { bytes: 500 * 1024 * 1024, users: 50_000 };
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });

const [{ bytes }] = await sql`select pg_database_size(current_database())::bigint as bytes`;
const [{ users }] = await sql`select count(*)::int as users from auth.users`;
const tables = await sql`
  select relname as name, pg_total_relation_size(relid)::bigint as bytes
  from pg_catalog.pg_statio_user_tables order by 2 desc limit 6`;
await sql.end();

const mb = (b) => `${(Number(b) / 1024 / 1024).toFixed(1)} MB`;
const pct = (a, b) => `${((Number(a) / b) * 100).toFixed(1)}%`;
const bar = (a, b) => "█".repeat(Math.min(20, Math.round((Number(a) / b) * 20))).padEnd(20, "░");

console.log(`Database  ${bar(bytes, FREE.bytes)}  ${mb(bytes)} of 500 MB (${pct(bytes, FREE.bytes)})`);
console.log(`Users     ${bar(users, FREE.users)}  ${users} of 50,000 (${pct(users, FREE.users)})`);
console.log("\nBiggest tables:");
for (const t of tables) console.log(`  ${t.name.padEnd(20)} ${mb(t.bytes)}`);
if (Number(bytes) > FREE.bytes * 0.8 || users > FREE.users * 0.8) {
  console.log("\nOver 80% of the free plan. Time to clean old chats or move to Supabase Pro ($25: 8 GB, 100K users).");
  process.exit(2);
}
