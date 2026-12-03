import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { ConnectError, removeConnection, startConnect } from "@/lib/connections";

export const maxDuration = 60;

const bodySchema = z.object({
  url: z.string().trim().max(500).optional(),
  token: z.string().trim().min(8).max(2000).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ app: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { app } = await params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "That doesn't look right. Check the link and token." }, { status: 400 });
  try {
    const origin = process.env.HUGZ_URL?.replace(/\/+$/, "") || new URL(req.url).origin;
    return Response.json(await startConnect(user.id, app, origin, parsed.data));
  } catch (err) {
    if (err instanceof ConnectError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ app: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { app } = await params;
  await removeConnection(user.id, app);
  return Response.json({ ok: true });
}
