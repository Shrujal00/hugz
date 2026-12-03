import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, chats, db, profiles, runs } from "@/db";
import { nextRun, parseSchedule } from "@/lib/schedule";
import { requireUser } from "@/lib/auth";
import { HUG_COLOR_NAMES, HUG_SHAPES } from "@/lib/palette";

const createSchema = z.object({
  name: z.string().trim().min(1).max(24),
  color: z.enum(HUG_COLOR_NAMES),
  shape: z.enum(HUG_SHAPES),
  model: z.string().regex(/^[a-z0-9-]+\/.+/).nullable().optional(),
});

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const [rows, recent, profile] = await Promise.all([
    db.select().from(agents).where(eq(agents.userId, user.id)).orderBy(asc(agents.createdAt)),
    db
      .selectDistinctOn([runs.agentId], { agentId: runs.agentId, status: runs.status, summary: runs.summary, startedAt: runs.startedAt, finishedAt: runs.finishedAt })
      .from(runs)
      .where(eq(runs.userId, user.id))
      .orderBy(runs.agentId, desc(runs.startedAt)),
    db.query.profiles.findFirst({ where: eq(profiles.userId, user.id), columns: { timezone: true } }),
  ]);
  const last = new Map(recent.map((r) => [r.agentId, r]));
  const tz = profile?.timezone || "UTC";
  const now = new Date();
  return Response.json({
    agents: rows.map((a) => {
      const r = last.get(a.id);
      const stale = r?.status === "running" && now.getTime() - r.startedAt.getTime() > 15 * 60_000;
      const rule = parseSchedule(a.schedule);
      const next = rule ? nextRun(rule, now, tz, r?.startedAt ?? null) : null;
      return {
        ...a,
        lastRun: r ? { status: stale ? "failed" : r.status, summary: r.summary, at: (r.finishedAt ?? r.startedAt).toISOString() } : null,
        nextRunAt: next?.toISOString() ?? null,
      };
    }),
  });
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Give your Hugz a name, a shape and a colour." }, { status: 400 });
  const [agent] = await db
    .insert(agents)
    .values({ userId: user.id, job: "", model: parsed.data.model ?? null, ...parsed.data })
    .returning();
  await db.insert(chats).values({ userId: user.id, id: agent.id, messages: [] }).onConflictDoNothing();
  return Response.json({ agent }, { status: 201 });
}
