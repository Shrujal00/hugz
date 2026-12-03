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
import { agentTools, appsNote, approvalMap, homeTools } from "@/lib/agent/tools";
import { appTools } from "@/lib/connections";
import { requireUser } from "@/lib/auth";
import { prefsFor } from "@/lib/model-prefs";
import { keyRing } from "@/lib/keys";
import { chipFor, ModelSetupError, resolveModel } from "@/lib/models";
import { TIERS, type Tier } from "@/lib/auto";
import { lastUserText } from "@/lib/agent/text";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id, messages, tier }: { id: string; messages: UIMessage[]; tier?: Tier } = await req.json();
  if (!id || !Array.isArray(messages)) {
    return Response.json({ error: "Send a chat id and messages." }, { status: 400 });
  }

  const context = await chatContext(user.id, id);
  if (!context) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });
  const { isHome, agent, system } = context;

  let resolved;
  try {
    resolved = resolveModel(agent?.model, await keyRing(user.id), {
      ...(await prefsFor(user.id, agent)),
      text: lastUserText(messages),
      tier: tier && TIERS.includes(tier) ? tier : undefined,
    });
  } catch (err) {
    if (err instanceof ModelSetupError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }

  const apps = await appTools(user.id, new URL(req.url).origin);
  const tools = { ...(isHome ? homeTools(user.id) : agentTools(user.id, id)), ...apps.tools };

  const { model, info } = resolved;
  const result = streamText({
    model,
    maxRetries: 1,
    system: system + appsNote(Object.keys(apps.tools), apps.notes),
    messages: await convertToModelMessages(messages),
    tools,
    toolApproval: approvalMap(apps.ask),
    stopWhen: isStepCount(12),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      generateMessageId: createIdGenerator({ prefix: "msg", size: 16 }),
      messageMetadata: ({ part }) => (part.type === "start" || part.type === "finish" ? chipFor(info) : undefined),
      onEnd: async ({ messages: all }) => {
        await apps.close();
        await db
          .insert(chats)
          .values({ userId: user.id, id, messages: all })
          .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages: all, updatedAt: new Date() } });
      },
    }),
  });
}
