import "server-only";
import { convertToModelMessages, createIdGenerator, isStepCount, isToolUIPart, streamText, toUIMessageStream, type UIMessage } from "ai";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { agents, chats, db, profiles, runs, type Agent } from "@/db";
import { keyRing } from "@/lib/keys";
import { prefsFor } from "@/lib/model-prefs";
import { chipFor, ModelSetupError, resolveModel } from "@/lib/models";
import { isDue, parseSchedule } from "@/lib/schedule";
import { chatContext } from "./context";
import { agentTools, appsNote, approvalMap } from "./tools";
import { appTools } from "@/lib/connections";

const newId = createIdGenerator({ prefix: "msg", size: 16 });

export type RunTrigger = "schedule" | "manual";

function textOf(m: UIMessage) {
  return m.parts.map((p) => (p.type === "text" ? p.text : "")).join("").trim();
}

function needsYou(m: UIMessage | undefined) {
  return Boolean(m?.parts.some((p) => isToolUIPart(p) && p.state === "approval-requested"));
}

export async function runAgent(userId: string, agent: Agent, trigger: RunTrigger) {
  const [run] = await db.insert(runs).values({ userId, agentId: agent.id, trigger }).returning();
  const finish = (status: string, summary: string, model: string | null = null) =>
    db.update(runs).set({ status, summary: summary.slice(0, 500), model, finishedAt: new Date() }).where(eq(runs.id, run.id));

  try {
    const context = await chatContext(userId, agent.id);
    if (!context) return finish("failed", "This Hugz doesn't exist anymore.");
    const saved = await db.query.chats.findFirst({ where: and(eq(chats.userId, userId), eq(chats.id, agent.id)) });
    const when = trigger === "schedule" ? `Scheduled run (${agent.schedule ?? "on schedule"})` : "Run now";
    const prompt: UIMessage = {
      id: newId(),
      role: "user",
      metadata: { run: trigger },
      parts: [
        {
          type: "text",
          text: `⏰ ${when}: do your job now. Work on your own, use your tools, and finish with a short report of what you did and found. If something needs me (a login, a CAPTCHA, a payment, sending something), ask through your tools and stop there.`,
        },
      ],
    };
    const messages: UIMessage[] = [...(saved?.messages ?? []).slice(-30), prompt];
    const { model, info } = resolveModel(agent.model, await keyRing(userId), { text: agent.job, tier: "balanced", ...(await prefsFor(userId, agent)) });

    const apps = await appTools(userId);
    const result = streamText({
      model,
      maxRetries: 1,
      system: `${context.system}${appsNote(Object.keys(apps.tools), apps.notes)}\n\nThis is a background run: the user isn't watching. Don't ask questions in text; finish the job or use callUser.`,
      messages: await convertToModelMessages(messages),
      tools: { ...agentTools(userId, agent.id), ...apps.tools },
      toolApproval: approvalMap(apps.ask),
      stopWhen: isStepCount(14),
    });

    let all: UIMessage[] = messages;
    const stream = toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      generateMessageId: newId,
      messageMetadata: ({ part }) => (part.type === "finish" ? { ...chipFor(info), run: trigger } : undefined),
      onEnd: async ({ messages: done }) => {
        all = done;
      },
    });
    const reader = stream.getReader();
    while (!(await reader.read()).done) {}
    await apps.close();

    await db
      .insert(chats)
      .values({ userId, id: agent.id, messages: all })
      .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages: all, updatedAt: new Date() } });

    const last = all[all.length - 1];
    const summary = last?.role === "assistant" ? textOf(last) : "";
    return finish(needsYou(last) ? "needs-you" : "done", summary || "Finished.", info.used?.id ?? null);
  } catch (err) {
    const msg = err instanceof ModelSetupError ? err.message : err instanceof Error ? err.message : "The run failed.";
    await finish("failed", msg);
    return null;
  }
}

export async function lastRun(agentId: string) {
  const row = await db.query.runs.findFirst({ where: eq(runs.agentId, agentId), orderBy: desc(runs.startedAt) });
  return row ?? null;
}

export async function dueAgents(now = new Date()) {
  const rows = await db
    .select({ agent: agents, timezone: profiles.timezone })
    .from(agents)
    .leftJoin(profiles, eq(profiles.userId, agents.userId))
    .where(isNotNull(agents.schedule));
  const due: Agent[] = [];
  for (const { agent, timezone } of rows) {
    const rule = parseSchedule(agent.schedule);
    if (!rule || !agent.job) continue;
    const last = await lastRun(agent.id);
    if (last?.status === "running" && now.getTime() - last.startedAt.getTime() < 15 * 60_000) continue;
    if (isDue(rule, now, timezone || process.env.HUGZ_TIMEZONE || "UTC", last?.startedAt ?? null)) due.push(agent);
  }
  return due;
}

export async function tick(now = new Date(), limit = 10) {
  const due = (await dueAgents(now)).slice(0, limit);
  const results = await Promise.allSettled(due.map((a) => runAgent(a.userId, a, "schedule")));
  return due.map((a, i) => ({ id: a.id, name: a.name, ok: results[i].status === "fulfilled" }));
}
