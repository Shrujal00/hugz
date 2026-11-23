import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { agents, db, groups } from "@/db";
import { requireUser } from "@/lib/auth";

const createSchema = z.object({ name: z.string().trim().min(1).max(40), memberIds: z.array(z.uuid()).min(1).max(6) });

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const rows = await db.select().from(groups).where(eq(groups.userId, user.id)).orderBy(asc(groups.createdAt));
  return Response.json({ groups: rows });
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Give the group a name and pick one to six Hugz." }, { status: 400 });
  const owned = await db
    .select({ id: agents.id })
    .from(agents)
    .where(and(eq(agents.userId, user.id), inArray(agents.id, parsed.data.memberIds)));
  if (owned.length !== new Set(parsed.data.memberIds).size) return Response.json({ error: "Some of those Hugz don't exist anymore." }, { status: 400 });
  const [group] = await db.insert(groups).values({ userId: user.id, name: parsed.data.name, memberIds: owned.map((o) => o.id) }).returning();
  return Response.json({ group }, { status: 201 });
}
