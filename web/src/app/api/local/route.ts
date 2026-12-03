import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { answerDesktop } from "@/lib/agent/local";

const bodySchema = z.object({ chatId: z.string().min(1).max(64), callId: z.string().min(1).max(200), result: z.unknown() });

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send a chat, a call and a result." }, { status: 400 });
  const found = answerDesktop(user.id, parsed.data.chatId, parsed.data.callId, parsed.data.result ?? null);
  return Response.json({ ok: found }, { status: found ? 200 : 404 });
}
