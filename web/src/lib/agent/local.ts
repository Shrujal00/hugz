import "server-only";
import { tool, type ToolSet } from "ai";
import { z } from "zod";

type Waiting = { resolve: (result: unknown) => void; timer: ReturnType<typeof setTimeout> };

const globalForLocal = globalThis as unknown as { hugzLocal?: Map<string, Waiting> };
const waiting: Map<string, Waiting> = (globalForLocal.hugzLocal ??= new Map<string, Waiting>());

const keyOf = (userId: string, chatId: string, callId: string) => `${userId}:${chatId}:${callId}`;

export function askDesktop(userId: string, chatId: string, callId: string, timeoutMs: number) {
  return new Promise<unknown>((resolve) => {
    const key = keyOf(userId, chatId, callId);
    const entry: Waiting = {
      resolve: (result) => {
        clearTimeout(entry.timer);
        waiting.delete(key);
        resolve(result);
      },
      timer: setTimeout(() => entry.resolve({ error: "The Hugz app didn't answer. Is it still open?" }), timeoutMs),
    };
    waiting.set(key, entry);
  });
}

export function answerDesktop(userId: string, chatId: string, callId: string, result: unknown) {
  const entry = waiting.get(keyOf(userId, chatId, callId));
  if (!entry) return false;
  entry.resolve(result);
  return true;
}

export const LOCAL_READ = ["filesList", "filesRead", "filesSearch"] as const;
export const LOCAL_WRITE = ["filesWrite", "filesRename", "filesDelete"] as const;

const path = z.string().min(1).max(1000).describe("A path inside one of the user's shared folders. Relative paths start in the first folder.");

export function localTools(userId: string, chatId: string): ToolSet {
  const run = (timeoutMs: number) => async (_input: unknown, options: { toolCallId: string }) => askDesktop(userId, chatId, options.toolCallId, timeoutMs);
  const quick = run(60_000);
  const asks = run(10 * 60_000);
  return {
    filesList: tool({
      description: "List what's in a folder on the user's computer (only folders they shared with Hugz).",
      inputSchema: z.object({ path: path.optional() }),
      execute: quick,
    }),
    filesRead: tool({
      description: "Read a text file from the user's shared folders (notes, CSVs, Markdown, code, text exports). Up to 200 KB.",
      inputSchema: z.object({ path }),
      execute: quick,
    }),
    filesSearch: tool({
      description: "Find files in the user's shared folders by name or by words inside them.",
      inputSchema: z.object({ query: z.string().min(1).max(200), path: path.optional() }),
      execute: quick,
    }),
    filesWrite: tool({
      description: "Create or replace a text file in the user's shared folders. The user approves first unless they trust that folder.",
      inputSchema: z.object({ path, content: z.string().max(400_000), why: z.string().max(200).describe("One short line telling the user why") }),
      execute: asks,
    }),
    filesRename: tool({
      description: "Rename or move a file inside the user's shared folders. The user approves first unless they trust that folder.",
      inputSchema: z.object({ from: path, to: path, why: z.string().max(200) }),
      execute: asks,
    }),
    filesDelete: tool({
      description: "Move a file to the trash (never deletes for good). The user approves first unless they trust that folder.",
      inputSchema: z.object({ path, why: z.string().max(200) }),
      execute: asks,
    }),
  };
}

export function localNote(folders: string[]) {
  if (!folders.length) return "";
  return `\n\nThe user is in the Hugz desktop app and shared these folders on their computer with you: ${folders.join(", ")}. Use filesList, filesSearch and filesRead to look inside them. filesWrite, filesRename and filesDelete ask the user first; say in "why" what you're doing. You can't reach anything outside these folders.`;
}
