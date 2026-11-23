import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { deleteKey, keyInfo, saveKey, verifyKey } from "@/lib/keys";
import { isProviderId, listModels } from "@/lib/models";

const bodySchema = z.object({ key: z.string().trim().min(12).max(400) });

async function target(params: Promise<{ provider: string }>) {
  const { provider } = await params;
  return isProviderId(provider) ? provider : null;
}

export async function PUT(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const provider = await target(params);
  if (!provider) return Response.json({ error: "Hugz doesn't support that provider." }, { status: 404 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That doesn't look like a full API key." }, { status: 400 });

  const check = await verifyKey(provider, parsed.data.key);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });
  await saveKey(user.id, provider, parsed.data.key);
  return Response.json(listModels(await keyInfo(user.id)));
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const provider = await target(params);
  if (!provider) return Response.json({ error: "Hugz doesn't support that provider." }, { status: 404 });
  await deleteKey(user.id, provider);
  return Response.json(listModels(await keyInfo(user.id)));
}
