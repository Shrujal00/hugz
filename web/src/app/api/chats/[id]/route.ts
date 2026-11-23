import type { UIMessage } from "ai";
import { and, eq } from "drizzle-orm";
import { chats, db } from "@/db";
import { requireUser } from "@/lib/auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const chat = await db.query.chats.findFirst({ where: and(eq(chats.userId, user.id), eq(chats.id, id)) });
  return Response.json({ messages: chat?.messages ?? [] });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  await db
    .update(chats)
    .set({ messages: [], updatedAt: new Date() })
    .where(and(eq(chats.userId, user.id), eq(chats.id, id)));
  return Response.json({ ok: true });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const body: { messages?: UIMessage[] } | null = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.messages) || id.length > 64) {
    return Response.json({ error: "Send the messages to save." }, { status: 400 });
  }
  await db
    .insert(chats)
    .values({ userId: user.id, id, messages: body.messages })
    .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages: body.messages, updatedAt: new Date() } });
  return Response.json({ ok: true });
}
