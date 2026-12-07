import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { chats, db } from "@/db";
import { chatContext } from "@/lib/agent/context";
import { toolsFor } from "@/lib/agent/mcp";
import { withApprovals } from "@/lib/agent/approvals";
import { localNote, localTools } from "@/lib/agent/local";
import { appsNote } from "@/lib/agent/tools";
import { appTools } from "@/lib/connections";
import { requireUser } from "@/lib/auth";
import { prefsFor } from "@/lib/model-prefs";
import { keyRing } from "@/lib/keys";
import { chipFor, ModelSetupError, resolveModel } from "@/lib/models";
import { TIERS } from "@/lib/auto";

export const maxDuration = 300; // Vercel Hobby limit

const bodySchema = z.object({
  chatId: z.string().min(1).max(64),
  text: z.string().trim().min(1).max(20000),
  tier: z.enum(TIERS).optional(),
  retry: z.boolean().optional(),
  folders: z.array(z.string().min(1).max(1000)).max(20).optional(),
});
const newId = createIdGenerator({ prefix: "msg", size: 16 });

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send a chat and a message." }, { status: 400 });
  const { chatId, text, tier, retry, folders } = parsed.data;

  const context = await chatContext(user.id, chatId);
  if (!context) return Response.json({ error: "This Hugz doesn't exist anymore." }, { status: 404 });

  let resolved;
  try {
    resolved = resolveModel(context.agent?.model, await keyRing(user.id), { text, tier, ...(await prefsFor(user.id, context.agent)) });
  } catch (err) {
    if (err instanceof ModelSetupError) return Response.json({ error: err.message }, { status: 400 });
    throw err;
  }

  const saved = await db.query.chats.findFirst({ where: and(eq(chats.userId, user.id), eq(chats.id, chatId)) });
  const history = [...(saved?.messages ?? [])];
  if (retry) {
    while (history.length && history[history.length - 1].role === "assistant") history.pop();
    const last = history[history.length - 1];
    if (last?.role === "user" && last.parts.map((p) => (p.type === "text" ? p.text : "")).join("") === text) history.pop();
  }
  const messages: UIMessage[] = [...history, { id: newId(), role: "user", parts: [{ type: "text", text }] }];

  const { model, info } = resolved;
  const apps = await appTools(user.id, new URL(req.url).origin);
  const result = streamText({
    model,
    maxRetries: 1,
    system: context.system + appsNote(Object.keys(apps.tools), apps.notes) + localNote(folders ?? []),
    messages: await convertToModelMessages(messages),
    tools: { ...toolsFor(user.id, chatId), ...withApprovals(apps.tools, user.id, chatId, apps.ask), ...(folders?.length ? localTools(user.id, chatId) : {}) },
    stopWhen: isStepCount(12),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      generateMessageId: newId,
      messageMetadata: ({ part }) => (part.type === "start" || part.type === "finish" ? chipFor(info) : undefined),
      onEnd: async ({ messages: all }) => {
        await apps.close();
        await db
          .insert(chats)
          .values({ userId: user.id, id: chatId, messages: all })
          .onConflictDoUpdate({ target: [chats.userId, chats.id], set: { messages: all, updatedAt: new Date() } });
      },
    }),
  });
}
