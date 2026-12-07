import { z } from "zod";
import { loadGroup, runGroup, type GroupEvent } from "@/lib/agent/group";
import { requireUser } from "@/lib/auth";

export const maxDuration = 300; // Vercel Hobby limit

const bodySchema = z.object({ text: z.string().trim().min(1).max(20000) });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!z.uuid().safeParse(id).success || !parsed.success) return Response.json({ error: "Send a message." }, { status: 400 });
  const loaded = await loadGroup(user.id, id);
  if (!loaded) return Response.json({ error: "This group doesn't exist anymore." }, { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: GroupEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        await runGroup(user.id, loaded.group, loaded.members, parsed.data.text, emit);
      } catch (err) {
        emit({ type: "error", message: err instanceof Error ? err.message : "Something went wrong." });
        emit({ type: "done" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" } });
}
