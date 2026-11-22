import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { asc, eq } from "drizzle-orm";
import { agents, chats, db, memories } from "@/db";
import { agentPrompt, homePrompt } from "@/lib/agent/prompts";
import { ALWAYS_ASK, agentTools, homeTools } from "@/lib/agent/tools";
import { ModelSetupError, resolveModel } from "@/lib/models";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { id, messages }: { id: string; messages: UIMessage[] } = await req.json();
  if (!id || !Array.isArray(messages)) {
    return Response.json({ error: "Send a chat id and messages." }, { status: 400 });
  }

  const isHome = id === "home";
  const agent = isHome ? null : await db.query.agents.findFirst({ where: eq(agents.id, id) });
  if (!isHome && !agent) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });

  let model;
  try {
    model = resolveModel(agent?.model);
  } catch (err) {
    if (err instanceof ModelSetupError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }

  const facts = (
    await db.select({ fact: memories.fact }).from(memories).where(eq(memories.chatId, id)).orderBy(asc(memories.createdAt))
  ).map((m) => m.fact);

  const tools = isHome ? homeTools() : agentTools(id);
  const system = isHome
    ? homePrompt(await db.select({ name: agents.name, color: agents.color, job: agents.job }).from(agents), facts)
    : agentPrompt(agent!, facts);

  const result = streamText({
    model,
    system,
    messages: await convertToModelMessages(messages),
    tools,
    toolApproval: ALWAYS_ASK,
    stopWhen: isStepCount(12),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      generateMessageId: createIdGenerator({ prefix: "msg", size: 16 }),
      onEnd: async ({ messages: all }) => {
        await db
          .insert(chats)
          .values({ id, messages: all })
          .onConflictDoUpdate({ target: chats.id, set: { messages: all, updatedAt: new Date() } });
      },
    }),
  });
}
