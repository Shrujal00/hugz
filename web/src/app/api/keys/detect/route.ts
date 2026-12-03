import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { detectProvider } from "@/lib/key-detect";
import { keyInfo, saveKey } from "@/lib/keys";
import { listModels, provider } from "@/lib/models";

const bodySchema = z.object({ key: z.string().trim().min(12).max(400) });

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That doesn't look like a full key. Copy it again, all of it." }, { status: 400 });
  const found = await detectProvider(parsed.data.key);
  if ("error" in found) return Response.json({ error: found.error }, { status: 400 });
  await saveKey(user.id, found.id, parsed.data.key, { add: true });
  const def = provider(found.id)!;
  return Response.json({
    detected: { id: def.id, name: def.name, free: def.models.filter((m) => m.free).length },
    ...listModels(await keyInfo(user.id)),
  });
}
