import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { keyInfo, saveKey } from "@/lib/keys";
import { listModels } from "@/lib/models";

const bodySchema = z.object({
  code: z.string().min(8).max(500),
  verifier: z.string().min(43).max(128),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That OpenRouter sign-in didn't come through. Try again." }, { status: 400 });

  const res = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: parsed.data.code, code_verifier: parsed.data.verifier, code_challenge_method: "S256" }),
  }).catch(() => null);
  const body: { key?: string } = res ? await res.json().catch(() => ({})) : {};
  if (!res?.ok || !body.key) {
    return Response.json({ error: "OpenRouter didn't confirm the connection. It may have expired, so try again." }, { status: 400 });
  }
  await saveKey(user.id, "openrouter", body.key);
  return Response.json(listModels(await keyInfo(user.id)));
}
