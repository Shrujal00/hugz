import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { previewHtml } from "@/lib/docs/engine";
import { getDoc, stateOf } from "@/lib/docs/store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });
  const doc = await getDoc(user.id, id);
  if (!doc) return new Response("Not found", { status: 404 });
  if (doc.kind === "pdf") return Response.redirect(new URL(`/api/files/${id}?inline=1`, _req.url), 302);
  const html = await previewHtml(stateOf(doc));
  const scripts = doc.kind === "html" ? " allow-scripts allow-popups allow-forms allow-modals" : "";
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `sandbox${scripts}; frame-ancestors 'self'`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
