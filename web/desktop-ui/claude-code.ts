import { Channel, invoke } from "@tauri-apps/api/core";
import type { ChatTransport, UIMessage, UIMessageChunk } from "ai";
import { api, type ClaudeCodeChat, type ClaudeCodeControls, type ClaudeCodeStatus } from "@/lib/platform";

const ENABLED_KEY = "hugz:claude-code";
const NEEDS_APPROVAL = new Set(["callUser", "sendEmail"]);
const MODEL_ALIAS: Record<string, string> = {
  "anthropic/claude-opus-5-5": "opus",
  "anthropic/claude-sonnet-5-5": "sonnet",
  "anthropic/claude-haiku-5-5": "haiku",
};

type Json = Record<string, unknown>;

function textOf(message: UIMessage) {
  return message.parts
    .map((p) => {
      if (p.type === "text") return p.text;
      if (p.type.startsWith("tool-") && "state" in p && p.state === "output-available") return `[used ${p.type.slice(5)}]`;
      return "";
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function buildPrompt(messages: UIMessage[]) {
  const last = messages.at(-1);
  const latest = last ? textOf(last) : "";
  const history = messages
    .slice(0, -1)
    .map((m) => [m.role === "user" ? "User" : "You", textOf(m)] as const)
    .filter(([, t]) => t)
    .map(([who, t]) => `${who}: ${t}`);
  if (history.length === 0) return latest;
  return `<conversation_so_far>\n${history.join("\n\n")}\n</conversation_so_far>\n\n${latest}`;
}

function toolOutput(content: unknown): unknown {
  const text = Array.isArray(content)
    ? content.map((c: Json) => (typeof c.text === "string" ? c.text : "")).join("")
    : typeof content === "string"
      ? content
      : "";
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isDenied(output: unknown) {
  if (!output || typeof output !== "object") return false;
  const o = output as Json;
  return o.status === "declined" || o.handled === false;
}

function friendlyError(raw: string) {
  if (/log ?in|authenticat|401|oauth/i.test(raw)) return "Claude Code isn't signed in. Open Settings → Models and log in to Claude.";
  if (/rate|limit|usage/i.test(raw)) return "Your Claude plan has hit its usage limit for now. Try again later or switch to another model.";
  return raw.trim().split("\n").at(-1) || "Claude Code stopped unexpectedly. Try again.";
}

function createChat(chatId: string, modelId: string | null, apiBase: string, token: () => Promise<string | null>): ClaudeCodeChat {
  const approvals = new Map<string, string>();

  const transport: ChatTransport<UIMessage> = {
    async sendMessages({ messages, abortSignal }) {
      const bearer = await token();
      if (!bearer) throw new Error("Please log in again.");
      const ctxRes = await api(`/api/chats/${chatId}/context`);
      if (!ctxRes.ok) throw new Error("This Hugz doesn't exist anymore.");
      const { system } = (await ctxRes.json()) as { system: string };

      const mcp = {
        mcpServers: {
          hugz: { type: "http", url: `${apiBase}/api/mcp?chat=${encodeURIComponent(chatId)}`, headers: { Authorization: `Bearer ${bearer}` } },
        },
      };
      const args = [
        "-p",
        "--output-format",
        "stream-json",
        "--verbose",
        "--include-partial-messages",
        "--model",
        MODEL_ALIAS[modelId ?? ""] ?? "opus",
        "--system-prompt",
        system,
        "--tools",
        "",
        "--mcp-config",
        JSON.stringify(mcp),
        "--strict-mcp-config",
        "--allowedTools",
        "mcp__hugz",
        "--setting-sources",
        "project",
        "--no-session-persistence",
      ];
      const runId = crypto.randomUUID();

      return new ReadableStream<UIMessageChunk>({
        start(controller) {
          const send = (chunk: UIMessageChunk) => controller.enqueue(chunk);
          const textBlocks = new Map<number, string>();
          const seenTools = new Set<string>();
          let step = 0;
          let stepOpen = false;
          let failed = false;

          const handle = (line: string) => {
            let ev: Json;
            try {
              ev = JSON.parse(line);
            } catch {
              return;
            }
            if (ev.type === "stream_event") {
              const e = ev.event as Json;
              if (e.type === "message_start") {
                if (stepOpen) send({ type: "finish-step" });
                send({ type: "start-step" });
                stepOpen = true;
                step++;
              } else if (e.type === "content_block_start" && (e.content_block as Json)?.type === "text") {
                const id = `cc-${runId}-${step}-${e.index}`;
                textBlocks.set(e.index as number, id);
                send({ type: "text-start", id });
              } else if (e.type === "content_block_delta" && (e.delta as Json)?.type === "text_delta") {
                const id = textBlocks.get(e.index as number);
                if (id) send({ type: "text-delta", id, delta: String((e.delta as Json).text ?? "") });
              } else if (e.type === "content_block_stop") {
                const id = textBlocks.get(e.index as number);
                if (id) {
                  send({ type: "text-end", id });
                  textBlocks.delete(e.index as number);
                }
              }
            } else if (ev.type === "assistant") {
              for (const c of ((ev.message as Json)?.content as Json[]) ?? []) {
                if (c.type !== "tool_use" || seenTools.has(String(c.id))) continue;
                const toolCallId = String(c.id);
                const toolName = String(c.name).replace(/^mcp__hugz__/, "");
                seenTools.add(toolCallId);
                send({ type: "tool-input-available", toolCallId, toolName, input: c.input });
                if (NEEDS_APPROVAL.has(toolName)) {
                  approvals.set(toolCallId, toolName);
                  send({ type: "tool-approval-request", approvalId: toolCallId, toolCallId });
                }
              }
            } else if (ev.type === "user") {
              for (const c of ((ev.message as Json)?.content as Json[]) ?? []) {
                if (c.type !== "tool_result") continue;
                const toolCallId = String(c.tool_use_id);
                const output = toolOutput(c.content);
                approvals.delete(toolCallId);
                if (c.is_error) send({ type: "tool-output-error", toolCallId, errorText: typeof output === "string" ? output : "Tool failed" });
                else if (isDenied(output)) send({ type: "tool-output-denied", toolCallId });
                else send({ type: "tool-output-available", toolCallId, output });
              }
            } else if (ev.type === "result" && (ev.is_error || ev.subtype !== "success")) {
              failed = true;
              send({ type: "error", errorText: friendlyError(String(ev.result ?? ev.subtype ?? "")) });
            }
          };

          const onLine = new Channel<string>();
          onLine.onmessage = handle;
          const cancel = () => void invoke("claude_cancel", { runId });
          abortSignal?.addEventListener("abort", cancel, { once: true });

          send({ type: "start" });
          invoke<number>("claude_run", { runId, args, prompt: buildPrompt(messages), onLine })
            .catch((err) => {
              if (!failed && !abortSignal?.aborted) send({ type: "error", errorText: friendlyError(String(err)) });
            })
            .finally(() => {
              abortSignal?.removeEventListener("abort", cancel);
              if (stepOpen) send({ type: "finish-step" });
              send({ type: "finish" });
              controller.close();
            });
        },
      });
    },
    async reconnectToStream() {
      return null;
    },
  };

  return {
    transport,
    async answer(approvalId, approved) {
      const tool = approvals.get(approvalId);
      await api("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatId, approved, tool }),
      });
    },
  };
}

export function claudeCodeControls(apiBase: string, token: () => Promise<string | null>): ClaudeCodeControls {
  return {
    status: () => invoke<ClaudeCodeStatus>("claude_status"),
    login: () => invoke<void>("claude_login"),
    enabled: () => localStorage.getItem(ENABLED_KEY) === "on",
    setEnabled: (on) => (on ? localStorage.setItem(ENABLED_KEY, "on") : localStorage.removeItem(ENABLED_KEY)),
    chat: (chatId, modelId) =>
      localStorage.getItem(ENABLED_KEY) === "on" ? createChat(chatId, modelId, apiBase, token) : null,
  };
}
