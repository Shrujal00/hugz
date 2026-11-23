import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { agents, chats, db, groups } from "@/db";
import { groupChatId, loadGroup, loadTranscript } from "@/lib/agent/group";
import { requireUser } from "@/lib/auth";

const patchSchema = z.object({ name: z.string().trim().min(1).max(40).optional(), memberIds: z.array(z.uuid()).min(1).max(6).optional() });
const isUuid = (id: string) => z.uuid().safeParse(id).success;
const GONE = { error: "This group doesn't exist anymore." };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const loaded = isUuid(id) ? await loadGroup(user.id, id) : null;
  if (!loaded) return Response.json(GONE, { status: 404 });
  return Response.json({ group: loaded.group, entries: await loadTranscript(user.id, id) });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!isUuid(id) || !parsed.success) return Response.json({ error: "Those changes aren't valid." }, { status: 400 });
  const set: { name?: string; memberIds?: string[] } = {};
  if (parsed.data.name) set.name = parsed.data.name;
  if (parsed.data.memberIds) {
    const owned = await db.select({ id: agents.id }).from(agents).where(and(eq(agents.userId, user.id), inArray(agents.id, parsed.data.memberIds)));
    set.memberIds = owned.map((o) => o.id);
  }
  const [group] = await db.update(groups).set(set).where(and(eq(groups.id, id), eq(groups.userId, user.id))).returning();
  if (!group) return Response.json(GONE, { status: 404 });
  return Response.json({ group });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!isUuid(id)) return Response.json(GONE, { status: 404 });
  await db.delete(groups).where(and(eq(groups.id, id), eq(groups.userId, user.id)));
  await db.delete(chats).where(and(eq(chats.userId, user.id), eq(chats.id, groupChatId(id))));
  return Response.json({ ok: true });
}
