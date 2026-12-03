import "server-only";
import { prefsFor } from "@/lib/model-prefs";
import { isStepCount, streamText, type ModelMessage } from "ai";
import { and, asc, eq, inArray } from "drizzle-orm";
import { agents, chats, db, memories, type Agent, type Group } from "@/db";
import { keyRing } from "@/lib/keys";
import { resolveModel } from "@/lib/models";
import { withApprovals } from "./approvals";
import { agentPrompt } from "./prompts";
import { ALWAYS_ASK, agentTools } from "./tools";

export type GroupToolCall = { id: string; name: string; input: unknown; output?: unknown; state: "running" | "done" | "denied" | "error" };
export type GroupEntry = { id: string; author: string; text: string; tools: GroupToolCall[]; at: string };
export type GroupEvent =
  | { type: "turn-start"; id: string; author: string }
  | { type: "text-delta"; id: string; delta: string }
  | { type: "tool-call"; id: string; toolCallId: string; name: string; input: unknown }
  | { type: "tool-result"; id: string; toolCallId: string; output: unknown; state: GroupToolCall["state"] }
  | { type: "turn-end"; id: string }
  | { type: "error"; message: string }
  | { type: "done" };

export const COORDINATOR = "hugz";
const MAX_TURNS = 6;

export const groupChatId = (groupId: string) => `group:${groupId}`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function mentioned(text: string, members: Pick<Agent, "id" | "name">[]) {
  if (/@all\b/i.test(text)) return members.map((m) => m.id);
  return members
    .map((m) => ({ id: m.id, at: text.search(new RegExp(`@${escape(m.name)}(?![\\p{L}\\p{N}_])`, "iu")) }))
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((m) => m.id);
}

export async function loadGroup(userId: string, groupId: string) {
  const group = await db.query.groups.findFirst({ where: (g, { and, eq }) => and(eq(g.id, groupId), eq(g.userId, userId)) });
  if (!group) return null;
  const members = group.memberIds.length
    ? await db.select().from(agents).where(and(eq(agents.userId, userId), inArray(agents.id, group.memberIds)))
    : [];
  return { group, members };
}

export async function loadTranscript(userId: string, groupId: string): Promise<GroupEntry[]> {
  const row = await db.query.chats.findFirst({ where: and(eq(chats.userId, userId), eq(chats.id, groupChatId(groupId))) });
  return (row?.messages as unknown as GroupEntry[] | undefined) ?? [];
}

async function saveTranscript(userId: string, groupId: string, entries: GroupEntry[]) {
  const messages = entries as unknown as never[];
  await db
    .insert(chats)
    .values({ userId, id: groupChatId(groupId), messages })
    .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages, updatedAt: new Date() } });
}

function render(entries: GroupEntry[], names: Map<string, string>) {
  return entries
    .slice(-40)
    .map((e) => `${e.author === "user" ? "User" : (names.get(e.author) ?? "Hugz")}: ${e.text || "(used a tool)"}`)
    .join("\n\n");
}

async function factsFor(userId: string, chatId: string) {
  return (
    await db
      .select({ fact: memories.fact })
      .from(memories)
      .where(and(eq(memories.userId, userId), eq(memories.chatId, chatId)))
      .orderBy(asc(memories.createdAt))
  ).map((m) => m.fact);
}

function coordinatorPrompt(group: Group, members: Agent[]) {
  const roster = members.map((m) => `- @${m.name}: ${m.job.slice(0, 160) || "no job yet"}`).join("\n");
  return `You are Hugz, the coordinator of the group chat "${group.name}". The members are:
${roster}

The user wrote without tagging anyone. In one or two short sentences, hand the request to the right member(s) by tagging them with @Name, or answer yourself if it's a quick question nobody owns. Never pretend a member already did something.`;
}

function groupNote(group: Group, self: Agent, members: Agent[]) {
  const others = members.filter((m) => m.id !== self.id).map((m) => `@${m.name}`);
  return `\n\nYou are in the group chat "${group.name}" with the user${others.length ? ` and ${others.join(", ")}` : ""}. Keep replies short. If part of the work belongs to another member, hand it off by tagging them with @Name and saying exactly what you need. Only tag someone when you need them.`;
}

export async function runGroup(
  userId: string,
  group: Group,
  members: Agent[],
  text: string,
  emit: (event: GroupEvent) => void,
) {
  const entries = await loadTranscript(userId, group.id);
  const names = new Map(members.map((m) => [m.id, m.name]));
  entries.push({ id: crypto.randomUUID(), author: "user", text, tools: [], at: new Date().toISOString() });
  await saveTranscript(userId, group.id, entries);

  const ring = await keyRing(userId);
  const chatId = groupChatId(group.id);
  const first = mentioned(text, members);
  const queue: string[] = first.length ? first : [COORDINATOR];

  for (let turn = 0; turn < MAX_TURNS && queue.length; turn++) {
    const author = queue.shift()!;
    const agent = members.find((m) => m.id === author) ?? null;
    const id = crypto.randomUUID();
    const entry: GroupEntry = { id, author, text: "", tools: [], at: new Date().toISOString() };
    emit({ type: "turn-start", id, author });

    try {
      const system = agent
        ? agentPrompt(agent, await factsFor(userId, agent.id)) + groupNote(group, agent, members)
        : coordinatorPrompt(group, members);
      const messages: ModelMessage[] = [
        {
          role: "user",
          content: `Group chat so far:\n\n${render(entries, names)}\n\nIt's your turn${agent ? `, ${agent.name}` : ""}. Reply to the latest messages.`,
        },
      ];
      const tools = agent ? withApprovals(agentTools(userId, agent.id), userId, chatId, Object.keys(ALWAYS_ASK)) : undefined;
      const result = streamText({
        model: resolveModel(agent?.model, ring, { text, ...(await prefsFor(userId, agent)) }).model,
        maxRetries: 1,
        system,
        messages,
        tools,
        stopWhen: isStepCount(8),
      });
      for await (const part of result.stream) {
        if (part.type === "text-delta") {
          entry.text += part.text;
          emit({ type: "text-delta", id, delta: part.text });
        } else if (part.type === "tool-call") {
          entry.tools.push({ id: part.toolCallId, name: part.toolName, input: part.input, state: "running" });
          emit({ type: "tool-call", id, toolCallId: part.toolCallId, name: part.toolName, input: part.input });
        } else if (part.type === "tool-result" || part.type === "tool-error") {
          const call = entry.tools.find((t) => t.id === part.toolCallId);
          const output = part.type === "tool-result" ? part.output : String(part.error);
          const denied = Boolean(output && typeof output === "object" && ("status" in output ? output.status === "declined" : "handled" in output && output.handled === false));
          const state: GroupToolCall["state"] = part.type === "tool-error" ? "error" : denied ? "denied" : "done";
          if (call) Object.assign(call, { output, state });
          emit({ type: "tool-result", id, toolCallId: part.toolCallId, output, state });
        } else if (part.type === "error") {
          throw part.error;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      entry.text = entry.text || message;
      emit({ type: "error", message });
    }

    entries.push(entry);
    await saveTranscript(userId, group.id, entries);
    emit({ type: "turn-end", id });

    for (const next of mentioned(entry.text, members)) {
      if (next !== author && !queue.includes(next)) queue.push(next);
    }
  }
  emit({ type: "done" });
}
