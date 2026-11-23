import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, db, memories, profiles, type Agent } from "@/db";
import { professionById } from "@/lib/professions";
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

  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  const who = profile?.name
    ? `\n\nThe user's name is ${profile.name}.${profile.profession ? ` They work as: ${professionById(profile.profession)?.label ?? profile.profession}.` : ""}`
    : "";

  const base = isHome
    ? homePrompt(
        await db.select({ name: agents.name, color: agents.color, job: agents.job }).from(agents).where(eq(agents.userId, userId)),
        facts,
      )
    : agentPrompt(agent!, facts);
  const system = base + who;

  return { isHome, agent, system };
}
