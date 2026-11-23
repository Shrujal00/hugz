import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { chats, db } from "@/db";
import { chatContext } from "@/lib/agent/context";
import { ALWAYS_ASK, agentTools, homeTools } from "@/lib/agent/tools";
import { requireUser } from "@/lib/auth";
import { keyRing } from "@/lib/keys";
import { ModelSetupError, resolveModel } from "@/lib/models";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id, messages }: { id: string; messages: UIMessage[] } = await req.json();
  if (!id || !Array.isArray(messages)) {
    return Response.json({ error: "Send a chat id and messages." }, { status: 400 });
  }

  const context = await chatContext(user.id, id);
  if (!context) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  const { isHome, agent, system } = context;

  let model;
  try {
    model = resolveModel(agent?.model, await keyRing(user.id));
  } catch (err) {
    if (err instanceof ModelSetupError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }

  const tools = isHome ? homeTools(user.id) : agentTools(user.id, id);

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
          .values({ userId: user.id, id, messages: all })
          .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages: all, updatedAt: new Date() } });
      },
    }),
  });
}
