import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, db } from "@/db";
import { lastRun, runAgent } from "@/lib/agent/run";
import { requireUser } from "@/lib/auth";

export const maxDuration = 300; // Vercel Hobby limit

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  const agent = await db.query.agents.findFirst({ where: and(eq(agents.id, id), eq(agents.userId, user.id)) });
  if (!agent) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  if (!agent.job) return Response.json({ error: "Tell this Hugz its job first." }, { status: 400 });
  const running = await lastRun(id);
  if (running?.status === "running" && Date.now() - running.startedAt.getTime() < 15 * 60_000) {
    return Response.json({ error: `${agent.name} is already working.` }, { status: 409 });
  }
  await runAgent(user.id, agent, "manual");
  return Response.json({ run: await lastRun(id) });
}
