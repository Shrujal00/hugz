import { eq } from "drizzle-orm";
import { z } from "zod";
import { agents, chats, db, memories, outbox } from "@/db";

const patchSchema = z.object({
  name: z.string().min(2).max(24).optional(),
  job: z.string().min(20).max(1200).optional(),
  model: z.string().regex(/^[a-z]+\/.+/).nullable().optional(),
  schedule: z.string().max(120).nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Those changes aren't valid." }, { status: 400 });
  const [row] = await db.update(agents).set(parsed.data).where(eq(agents.id, id)).returning();
  if (!row) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  return Response.json({ agent: row });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.transaction(async (tx) => {
    await tx.delete(memories).where(eq(memories.chatId, id));
    await tx.delete(outbox).where(eq(outbox.chatId, id));
    await tx.delete(chats).where(eq(chats.id, id));
    await tx.delete(agents).where(eq(agents.id, id));
  });
  return Response.json({ ok: true });
}
