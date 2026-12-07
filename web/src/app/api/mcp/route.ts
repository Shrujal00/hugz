import { handleMcp } from "@/lib/agent/mcp";
import { chatContext } from "@/lib/agent/context";
import { requireUser } from "@/lib/auth";

export const maxDuration = 300; // Vercel Hobby limit

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const chatId = new URL(req.url).searchParams.get("chat") ?? "";
  if (!(await chatContext(user.id, chatId))) return Response.json({ error: "Unknown chat" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  const messages = Array.isArray(body) ? body : [body];
  const requests = messages.filter((m) => m && typeof m.method === "string" && m.id !== undefined);
  if (requests.length === 0) return new Response(null, { status: 202 });

  const replies = await Promise.all(requests.map((m) => handleMcp(user.id, chatId, m)));
  return Response.json(Array.isArray(body) ? replies : replies[0]);
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export function DELETE() {
  return new Response(null, { status: 200 });
}
