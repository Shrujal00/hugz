import { eq } from "drizzle-orm";
import { chats, db } from "@/db";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chat = await db.query.chats.findFirst({ where: eq(chats.id, id) });
  return Response.json({ messages: chat?.messages ?? [] });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.update(chats).set({ messages: [], updatedAt: new Date() }).where(eq(chats.id, id));
  return Response.json({ ok: true });
}
