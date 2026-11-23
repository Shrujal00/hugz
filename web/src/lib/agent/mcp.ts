import "server-only";
import type { ToolSet } from "ai";
import { z } from "zod";
import { withApprovals } from "./approvals";
import { ALWAYS_ASK, agentTools, homeTools } from "./tools";

type JsonRpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

export function toolsFor(userId: string, chatId: string): ToolSet {
  const tools = chatId === "home" ? homeTools(userId) : agentTools(userId, chatId);
  return withApprovals(tools, userId, chatId, Object.keys(ALWAYS_ASK));
}

function describe(tools: ToolSet) {
  return Object.entries(tools).map(([name, t]) => ({
    name,
    description: t.description ?? "",
    inputSchema: z.toJSONSchema(t.inputSchema as z.ZodType, { target: "draft-07" }),
  }));
}

async function call(tools: ToolSet, name: string, args: unknown) {
  const t = tools[name];
  if (!t?.execute) return { isError: true, content: [{ type: "text", text: `Unknown tool ${name}` }] };
  const parsed = (t.inputSchema as z.ZodType).safeParse(args ?? {});
  if (!parsed.success) return { isError: true, content: [{ type: "text", text: z.prettifyError(parsed.error) }] };
  try {
    const output = await t.execute(parsed.data, { toolCallId: `mcp-${Date.now()}`, messages: [] } as never);
    return { content: [{ type: "text", text: JSON.stringify(output ?? null) }] };
  } catch (err) {
    return { isError: true, content: [{ type: "text", text: err instanceof Error ? err.message : "Tool failed" }] };
  }
}

export async function handleMcp(userId: string, chatId: string, message: JsonRpc) {
  const reply = (result: unknown) => ({ jsonrpc: "2.0" as const, id: message.id ?? null, result });
  const tools = toolsFor(userId, chatId);
  switch (message.method) {
    case "initialize":
      return reply({
        protocolVersion: typeof message.params?.protocolVersion === "string" ? message.params.protocolVersion : "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "hugz", version: "0.1.0" },
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: describe(tools) });
    case "tools/call":
      return reply(await call(tools, String(message.params?.name ?? ""), message.params?.arguments));
    default:
      return { jsonrpc: "2.0" as const, id: message.id ?? null, error: { code: -32601, message: `Method not found: ${message.method}` } };
  }
}
