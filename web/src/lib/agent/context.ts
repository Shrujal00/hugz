import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, db, memories, type Agent } from "@/db";
import { agentPrompt, homePrompt } from "./prompts";

export type ChatContext = { isHome: boolean; agent: Agent | null; system: string };

export async function chatContext(userId: string, chatId: string): Promise<ChatContext | null> {
  const isHome = chatId === "home";
  if (!isHome && !z.uuid().safeParse(chatId).success) return null;
  const agent = isHome
    ? null
    : ((await db.query.agents.findFirst({ where: and(eq(agents.id, chatId), eq(agents.userId, userId)) })) ?? null);
  if (!isHome && !agent) return null;

  const facts = (
    await db
      .select({ fact: memories.fact })
      .from(memories)
      .where(and(eq(memories.userId, userId), eq(memories.chatId, chatId)))
      .orderBy(asc(memories.createdAt))
  ).map((m) => m.fact);

  const system = isHome
    ? homePrompt(
        await db.select({ name: agents.name, color: agents.color, job: agents.job }).from(agents).where(eq(agents.userId, userId)),
        facts,
      )
    : agentPrompt(agent!, facts);

  return { isHome, agent, system };
}
