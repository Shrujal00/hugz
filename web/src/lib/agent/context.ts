import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { agents, db, memories, profiles, type Agent } from "@/db";
import { professionById } from "@/lib/professions";
import { listDocs } from "@/lib/docs/store";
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
  const files = await listDocs(userId, chatId, 20);
  const fileNote = `\n\nFiles: you can make and edit Word, Excel, PowerPoint, PDF, Markdown and HTML files with createDocument, readDocument and editDocument. Each edit saves a version the user can undo, so edit freely when asked. When the user attaches a file, their message has a line like "[Attached: Budget.xlsx · id <uuid>]"; read it before answering.${
    files.length ? `\nFiles in this chat:\n${files.map((f) => `- ${f.name} (${f.kind}, version ${f.version}) id ${f.id}`).join("\n")}` : ""
  }`;
  const system = base + who + fileNote;

  return { isHome, agent, system };
}
