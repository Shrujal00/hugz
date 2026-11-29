import "server-only";
import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { agents, chats, db, memories, outbox } from "@/db";
import { HUG_COLOR_NAMES, HUG_SHAPES } from "@/lib/palette";
import { readWebpage } from "./web";
import { docTools } from "./doc-tools";

export function agentTools(userId: string, chatId: string) {
  return {
    ...docTools(userId, chatId),
    readWebpage: tool({
      description:
        "Read a web page and get its text. Use it for any URL the user gives you or that you need to check. If the result says the site refused, do not retry: use callUser.",
      inputSchema: z.object({ url: z.url().describe("Full URL including https://") }),
      execute: async ({ url }) => readWebpage(url),
    }),

    remember: tool({
      description:
        "Save one short fact about the user or this job that will matter in future conversations (a preference, an account name, a recurring detail). Not for temporary details.",
      inputSchema: z.object({ fact: z.string().min(3).max(300) }),
      execute: async ({ fact }) => {
        await db.insert(memories).values({ userId, chatId, fact });
        return { saved: fact };
      },
    }),

    callUser: tool({
      description:
        "Ring the user's phone because you need them for a step only a person should do: solving a CAPTCHA, signing in, entering a one-time code, confirming a payment, or answering a question you cannot answer yourself. The call waits for the user. Never try to get around a CAPTCHA or security check yourself.",
      inputSchema: z.object({
        kind: z.enum(["captcha", "login", "code", "payment", "confirm", "question"]),
        title: z.string().max(60).describe('Short headline for the call screen, e.g. "Solve one CAPTCHA"'),
        detail: z.string().max(240).describe("One or two sentences: what you need and why."),
        url: z.url().optional().describe("The page where the user should act, if there is one."),
      }),
      execute: async ({ kind }) => ({
        handled: true,
        note:
          kind === "question"
            ? "The user picked up. Read their next chat message for the answer."
            : "The user says they've handled it. Continue the task.",
      }),
    }),

    setJob: tool({
      description:
        "Save or update your own job description once the user has told you what you should do. Write it in second person: the result you own, where you get information, what to deliver and when.",
      inputSchema: z.object({
        job: z.string().min(20).max(1200),
        schedule: z.string().max(120).optional().describe('When you run, in plain words, e.g. "Every Monday at 9:00". Omit if only on request.'),
      }),
      execute: async ({ job, schedule }) => {
        if (chatId === "home") return { saved: false, note: "The home Hugz has no job to save." };
        await db
          .update(agents)
          .set({ job, ...(schedule ? { schedule } : {}) })
          .where(and(eq(agents.id, chatId), eq(agents.userId, userId)));
        return { saved: true, job, schedule: schedule ?? null };
      },
    }),

    sendEmail: tool({
      description:
        "Send an email on the user's behalf. The user always approves it first. Write the full email; keep it short and in the user's voice.",
      inputSchema: z.object({
        to: z.string().min(3),
        subject: z.string().min(1).max(200),
        body: z.string().min(1),
      }),
      execute: async ({ to, subject, body }) => {
        await db.insert(outbox).values({ userId, chatId, to, subject, body });
        return {
          status: "queued",
          note: "Approved and queued in the Hugz outbox. Email delivery isn't connected yet, so tell the user it's queued, not sent.",
        };
      },
    }),
  } satisfies ToolSet;
}

export function homeTools(userId: string) {
  return {
    ...agentTools(userId, "home"),
    createAgent: tool({
      description:
        "Create a new Hugz agent with one job. Call it once you know what result the Hugz owns and roughly when it should work.",
      inputSchema: z.object({
        name: z.string().min(2).max(24).describe('One or two words naming the job, e.g. "Receipts" or "Inbox"'),
        job: z
          .string()
          .min(20)
          .max(1200)
          .describe(
            "Instructions for the new Hugz in second person: the result it owns, where it gets information, the format to deliver, what to ask the user before doing, and what to do when information is missing.",
          ),
        color: z.enum(HUG_COLOR_NAMES).describe("Pick one not already used by the user's other Hugz if possible."),
        shape: z.enum(HUG_SHAPES),
        schedule: z.string().max(120).optional().describe('When it runs, in plain words, e.g. "Every Monday at 9:00". Omit if only on request.'),
      }),
      execute: async (input) => {
        const [created] = await db
          .insert(agents)
          .values({ ...input, userId, schedule: input.schedule ?? null })
          .returning({ id: agents.id, name: agents.name, color: agents.color, shape: agents.shape });
        await db.insert(chats).values({ userId, id: created.id, messages: [] }).onConflictDoNothing();
        return created;
      },
    }),
  } satisfies ToolSet;
}

export const ALWAYS_ASK = { callUser: "user-approval", sendEmail: "user-approval" } as const;
