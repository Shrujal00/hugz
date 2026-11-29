import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { DOC_INFO, type DocKind } from "@/lib/docs/kinds";
import { deleteDoc, getDoc, versionData } from "@/lib/docs/store";

const GONE = { error: "That file doesn't exist anymore." };

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json(GONE, { status: 404 });
  const doc = await getDoc(user.id, id);
  if (!doc) return Response.json(GONE, { status: 404 });
  const url = new URL(req.url);
  const v = Number(url.searchParams.get("v"));
  const data = v && v !== doc.version ? (await versionData(user.id, id, v))?.data : doc.data;
  if (!data) return Response.json({ error: "That version doesn't exist." }, { status: 404 });
  const info = DOC_INFO[doc.kind as DocKind];
  const inline = url.searchParams.get("inline") === "1" && doc.kind === "pdf";
  const name = v && v !== doc.version ? doc.name.replace(/(\.[a-z]+)$/i, ` (v${v})$1`) : doc.name;
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": info.mime,
      "Content-Length": String(data.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return Response.json(GONE, { status: 404 });
  await deleteDoc(user.id, id);
  return Response.json({ ok: true });
}
