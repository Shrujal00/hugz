import { z } from "zod";
import { answerApproval } from "@/lib/agent/approvals";
import { requireUser } from "@/lib/auth";

const bodySchema = z.object({ chatId: z.string().min(1).max(64), approved: z.boolean(), tool: z.string().max(40).optional() });

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send a chat and a decision." }, { status: 400 });
  const found = answerApproval(user.id, parsed.data.chatId, parsed.data.approved, parsed.data.tool);
  return Response.json({ ok: found }, { status: found ? 200 : 404 });
}
