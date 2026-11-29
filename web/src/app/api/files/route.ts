import { requireUser } from "@/lib/auth";
import { DOC_INFO, kindFromName } from "@/lib/docs/kinds";
import { parseCsv } from "@/lib/docs/engine";
import { renderXlsx } from "@/lib/docs/render";
import { createDoc, listDocs, summary } from "@/lib/docs/store";

const MAX = 15 * 1024 * 1024;

export async function GET(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const chatId = new URL(req.url).searchParams.get("chatId") ?? undefined;
  const docs = await listDocs(user.id, chatId, 100);
  return Response.json({ documents: docs.map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() })) });
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const chatId = String(form?.get("chatId") ?? "home").slice(0, 80);
  if (!(file instanceof File)) return Response.json({ error: "Pick a file to upload." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "That file is over 15 MB." }, { status: 413 });
  const kind = kindFromName(file.name);
  if (!kind) return Response.json({ error: "Hugz can open Word, Excel, PowerPoint, PDF, Markdown, HTML, CSV and text files. Old .doc, .xls and .ppt files need saving in the new format first." }, { status: 415 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const base = file.name.replace(/\.[^.]+$/, "");
  let doc;
  if (kind === "csv") {
    const rows = parseCsv(bytes.toString("utf8"));
    doc = await createDoc({ userId: user.id, chatId, name: base, kind: "xlsx", origin: "upload", spec: null, data: await renderXlsx([{ name: base.slice(0, 31) || "Sheet1", rows, header: true }]), note: "Uploaded from CSV" });
  } else if (kind === "txt" || kind === "md" || kind === "html") {
    const text = bytes.toString("utf8");
    doc = await createDoc({ userId: user.id, chatId, name: base, kind: kind === "txt" ? "md" : kind, origin: "upload", spec: { text }, data: Buffer.from(text, "utf8") });
  } else {
    const magicZip = bytes.subarray(0, 2).toString("latin1") === "PK";
    const magicPdf = bytes.subarray(0, 5).toString("latin1") === "%PDF-";
    if ((kind === "pdf" && !magicPdf) || (kind !== "pdf" && !magicZip)) return Response.json({ error: `That doesn't look like a real ${DOC_INFO[kind].label} file.` }, { status: 415 });
    doc = await createDoc({ userId: user.id, chatId, name: base, kind, origin: "upload", spec: null, data: bytes });
  }
  return Response.json({ document: summary(doc) });
}
