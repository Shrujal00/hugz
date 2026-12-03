import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, chats, db, memories, outbox } from "@/db";
import { requireUser } from "@/lib/auth";
import { HUG_COLOR_NAMES, HUG_SHAPES } from "@/lib/palette";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(24).optional(),
  job: z.string().max(1200).optional(),
  color: z.enum(HUG_COLOR_NAMES).optional(),
  shape: z.enum(HUG_SHAPES).optional(),
  model: z.string().regex(/^[a-z0-9-]+\/.+/).nullable().optional(),
  modelMode: z.enum(["free", "free-first", "any"]).nullable().optional(),
  schedule: z.string().max(120).nullable().optional(),
});

const isUuid = (id: string) => z.uuid().safeParse(id).success;
const GONE = { error: "This Hugz doesn't exist anymore." };

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return Response.json(GONE, { status: 404 });
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Those changes aren't valid." }, { status: 400 });
  const [row] = await db
    .update(agents)
    .set(parsed.data)
    .where(and(eq(agents.id, id), eq(agents.userId, user.id)))
    .returning();
  if (!row) return Response.json(GONE, { status: 404 });
  return Response.json({ agent: row });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return Response.json(GONE, { status: 404 });
  await db.transaction(async (tx) => {
    const [owned] = await tx
      .delete(agents)
      .where(and(eq(agents.id, id), eq(agents.userId, user.id)))
      .returning({ id: agents.id });
    if (!owned) return;
    await tx.delete(memories).where(and(eq(memories.userId, user.id), eq(memories.chatId, id)));
    await tx.delete(outbox).where(and(eq(outbox.userId, user.id), eq(outbox.chatId, id)));
    await tx.delete(chats).where(and(eq(chats.userId, user.id), eq(chats.id, id)));
  });
  return Response.json({ ok: true });
}
