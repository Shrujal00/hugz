import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, chats, db } from "@/db";
import { requireUser } from "@/lib/auth";
import { HUG_COLOR_NAMES, HUG_SHAPES } from "@/lib/palette";

const createSchema = z.object({
  name: z.string().trim().min(1).max(24),
  color: z.enum(HUG_COLOR_NAMES),
  shape: z.enum(HUG_SHAPES),
  model: z.string().regex(/^[a-z0-9-]+\/.+/).nullable().optional(),
});

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const rows = await db.select().from(agents).where(eq(agents.userId, user.id)).orderBy(asc(agents.createdAt));
  return Response.json({ agents: rows });
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Give your Hugz a name, a shape and a colour." }, { status: 400 });
  const [agent] = await db
    .insert(agents)
    .values({ userId: user.id, job: "", model: parsed.data.model ?? null, ...parsed.data })
    .returning();
  await db.insert(chats).values({ userId: user.id, id: agent.id, messages: [] }).onConflictDoNothing();
  return Response.json({ agent }, { status: 201 });
}
