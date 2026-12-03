import "server-only";
import type { ToolSet } from "ai";

type Pending = { tool: string; resolve: (approved: boolean) => void; timer: ReturnType<typeof setTimeout> };

const globalForApprovals = globalThis as unknown as { hugzApprovals?: Map<string, Pending[]> };
const pending: Map<string, Pending[]> = (globalForApprovals.hugzApprovals ??= new Map<string, Pending[]>());

const keyOf = (userId: string, chatId: string) => `${userId}:${chatId}`;

export function waitForApproval(userId: string, chatId: string, tool: string, timeoutMs = 10 * 60_000) {
  return new Promise<boolean>((resolve) => {
    const key = keyOf(userId, chatId);
    const entry: Pending = {
      tool,
      resolve: (approved) => {
        clearTimeout(entry.timer);
        const list = pending.get(key)?.filter((p) => p !== entry) ?? [];
        if (list.length) pending.set(key, list);
        else pending.delete(key);
        resolve(approved);
      },
      timer: setTimeout(() => entry.resolve(false), timeoutMs),
    };
    pending.set(key, [...(pending.get(key) ?? []), entry]);
  });
}

export function answerApproval(userId: string, chatId: string, approved: boolean, tool?: string) {
  const next = pending.get(keyOf(userId, chatId))?.find((p) => !tool || p.tool === tool);
  if (!next) return false;
  next.resolve(approved);
  return true;
}

export const DENIED = {
  callUser: { handled: false, note: "The user chose Later. Don't call again for this; tell them what you need and wait." },
  sendEmail: { status: "declined", note: "The user declined this email. Don't send it; ask what they'd like instead." },
  browserSubmit: { status: "declined", note: "The user said no to pressing that button. Don't press it; ask what they'd like instead." },
} as const;

export function withApprovals<T extends ToolSet>(tools: T, userId: string, chatId: string, names: readonly string[]): T {
  const wrapped: ToolSet = { ...tools };
  for (const name of names) {
    const original = tools[name];
    if (!original?.execute) continue;
    const execute = original.execute;
    wrapped[name] = {
      ...original,
      execute: async (input, options) => {
        const approved = await waitForApproval(userId, chatId, name);
        if (!approved) return DENIED[name as keyof typeof DENIED] ?? { status: "declined" };
        return execute(input, options);
      },
    };
  }
  return wrapped as T;
}
