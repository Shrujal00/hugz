import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, db, profiles, runs } from "@/db";
import { requireUser } from "@/lib/auth";
import { nextRun, parseSchedule } from "@/lib/schedule";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  const agent = await db.query.agents.findFirst({ where: and(eq(agents.id, id), eq(agents.userId, user.id)) });
  if (!agent) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  const list = await db.query.runs.findMany({
    where: and(eq(runs.agentId, id), eq(runs.userId, user.id)),
    orderBy: desc(runs.startedAt),
    limit: 20,
  });
  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, user.id) });
  const rule = parseSchedule(agent.schedule);
  const next = rule ? nextRun(rule, new Date(), profile?.timezone || "UTC", list[0]?.startedAt ?? null) : null;
  return Response.json({
    runs: list,
    schedule: agent.schedule,
    understood: Boolean(rule),
    next: next?.toISOString() ?? null,
    automatic: Boolean(process.env.CRON_SECRET),
  });
}
