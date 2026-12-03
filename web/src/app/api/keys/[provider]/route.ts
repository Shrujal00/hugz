import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { deleteKey, keyInfo, saveKey, verifyKey } from "@/lib/keys";
import { isProviderId, listModels, ROUTER_ID } from "@/lib/models";

const bodySchema = z.object({
  key: z.string().trim().min(12).max(400),
  url: z.url().max(300).optional(),
  add: z.boolean().optional(),
});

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

  let key = parsed.data.key;
  if (provider === ROUTER_ID) {
    if (!parsed.data.url) return Response.json({ error: "Paste your router's link too." }, { status: 400 });
    key = JSON.stringify({ url: parsed.data.url.replace(/\/+$/, ""), token: key });
  }
  const check = await verifyKey(provider, key);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });
  await saveKey(user.id, provider, key, { add: parsed.data.add });
  return Response.json(listModels(await keyInfo(user.id)));
}

export async function DELETE(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const provider = await target(params);
  if (!provider) return Response.json({ error: "Hugz doesn't support that provider." }, { status: 404 });
  const last4 = new URL(req.url).searchParams.get("last4") ?? undefined;
  await deleteKey(user.id, provider, last4);
  return Response.json(listModels(await keyInfo(user.id)));
}
