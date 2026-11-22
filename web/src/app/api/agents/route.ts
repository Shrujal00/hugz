import { asc } from "drizzle-orm";
import { agents, db } from "@/db";

export async function GET() {
  const rows = await db.select().from(agents).orderBy(asc(agents.createdAt));
  return Response.json({ agents: rows });
}
