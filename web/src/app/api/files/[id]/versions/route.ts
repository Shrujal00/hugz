import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { DocError } from "@/lib/docs/engine";
import { restoreDoc, summary, versionsOf } from "@/lib/docs/store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ versions: [] });
  const versions = await versionsOf(user.id, id);
  return Response.json({ versions: versions.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() })) });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const body = z.object({ version: z.number().int().min(1) }).safeParse(await req.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !body.success) return Response.json({ error: "Pick a version to restore." }, { status: 400 });
  try {
    return Response.json({ document: summary(await restoreDoc(user.id, id, body.data.version)) });
  } catch (e) {
    if (e instanceof DocError) return Response.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
