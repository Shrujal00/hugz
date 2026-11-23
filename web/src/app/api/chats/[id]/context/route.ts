import { chatContext } from "@/lib/agent/context";
import { requireUser } from "@/lib/auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const context = await chatContext(user.id, id);
  if (!context) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  return Response.json({ system: context.system, isHome: context.isHome });
}
