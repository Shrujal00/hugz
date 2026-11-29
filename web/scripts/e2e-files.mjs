import { config } from "dotenv";
import { Document, Packer, Paragraph, TextRun } from "docx";

config({ path: ".env.local" });
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const BASE = process.env.HUGZ_URL ?? "http://localhost:3000";
let fails = 0;
const ok = (c, m) => {
  console.log(c ? "PASS" : "FAIL", m);
  if (!c) fails++;
};

async function user(tag) {
  const email = `hugz.e2e.files.${tag}.${Date.now()}@mailinator.com`;
  const r = await fetch(`${SUPA}/auth/v1/signup`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "hugz-e2e-pass-1", data: { name: tag } }) });
  const j = await r.json();
  if (!j.access_token) throw new Error(`Sign-up failed: ${JSON.stringify(j)}`);
  return { email, token: j.access_token };
}
const H = (u) => ({ Authorization: `Bearer ${u.token}` });
async function rpc(u, method, params) {
  const r = await fetch(`${BASE}/api/mcp?chat=home`, { method: "POST", headers: { ...H(u), "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return r.json();
}
async function tool(u, name, args) {
  const j = await rpc(u, "tools/call", { name, arguments: args });
  const text = j.result?.content?.[0]?.text ?? JSON.stringify(j);
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}
async function upload(u, bytes, name) {
  const fd = new FormData();
  fd.set("file", new Blob([bytes]), name);
  fd.set("chatId", "home");
  const r = await fetch(`${BASE}/api/files`, { method: "POST", headers: H(u), body: fd });
  return { status: r.status, body: await r.json() };
}

const a = await user("a");
const b = await user("b");
console.log("users", a.email, b.email);

const list = await rpc(a, "tools/list");
const names = list.result.tools.map((t) => t.name);
ok(["createDocument", "readDocument", "editDocument", "listDocuments"].every((n) => names.includes(n)), "MCP lists the file tools");

const xl = await tool(a, "createDocument", { kind: "xlsx", name: "Goa budget", sheets: [{ name: "Budget", rows: [["Item", "Cost"], ["Hotel", 9000], ["Food", 4500], ["Total", "=SUM(B2:B3)"]] }] });
ok(xl.id && xl.name === "Goa budget.xlsx" && xl.version === 1, "create Excel");
const xl2 = await tool(a, "editDocument", { documentId: xl.id, note: "Added travel", edits: [{ op: "deleteRows", from: 4 }, { op: "appendRows", rows: [["Travel", 3000], ["Total", "=SUM(B2:B4)"]] }, { op: "formatCells", range: "A5:B5", bold: true }] });
ok(xl2.version === 2 && xl2.changes?.length === 3, "edit Excel");
const xr = await tool(a, "readDocument", { documentId: xl.id });
ok(xr.content?.includes("=SUM(B2:B4) → 16500"), "read Excel with computed total");

const docx = await tool(a, "createDocument", { kind: "docx", name: "Plan", markdown: "# Plan\n\nGo to **Goa**." });
ok((await tool(a, "editDocument", { documentId: docx.id, edits: [{ op: "replaceText", find: "Goa", replace: "Kerala", all: true }] })).version === 2, "create + edit Word");
ok((await tool(a, "createDocument", { kind: "pptx", name: "Deck", deck: { theme: "dark", accent: "mint", slides: [{ layout: "title", title: "Trip" }] } })).kind === "pptx", "create PowerPoint");
ok((await tool(a, "createDocument", { kind: "pdf", name: "Letter", markdown: "# Hello" })).kind === "pdf", "create PDF");
ok((await tool(a, "createDocument", { kind: "md", name: "Notes", markdown: "# Notes" })).kind === "md", "create Markdown");
const html = await tool(a, "createDocument", { kind: "html", name: "Page", html: "<!doctype html><h1 id=t>Hi</h1><script>t.textContent='ran'</script>" });
ok(html.kind === "html", "create HTML");
ok(typeof (await tool(a, "createDocument", { kind: "pptx", name: "Empty" })).error === "string", "missing content gives a clear error");

const word = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ children: [new TextRun({ text: "Trip to ", bold: true }), new TextRun({ text: "Goa", italics: true }), new TextRun(" in May.")] })] }] }));
const up = await upload(a, word, "Trip notes.docx");
ok(up.body.document?.origin === "upload", "upload Word");
const up2 = await tool(a, "editDocument", { documentId: up.body.document.id, edits: [{ op: "replaceText", find: "Trip to Goa", replace: "Trip to Kerala" }] });
ok(up2.version === 2 && up2.changes?.[0]?.includes("formatting kept"), "edit uploaded Word across styled runs");
ok((await upload(a, "a,b\n1,2\n", "data.csv")).body.document?.kind === "xlsx", "CSV becomes Excel");
ok((await upload(a, "not a docx", "fake.docx")).status === 415, "fake file refused");

const files = await (await fetch(`${BASE}/api/files?chatId=home`, { headers: H(a) })).json();
ok(files.documents.length === 8, `lists 8 files (got ${files.documents.length})`);
const dl = await fetch(`${BASE}/api/files/${xl.id}`, { headers: H(a) });
ok(dl.ok && Buffer.from(await dl.arrayBuffer()).subarray(0, 2).toString() === "PK" && dl.headers.get("content-disposition")?.includes("Goa%20budget.xlsx"), "download with file name");
ok((await fetch(`${BASE}/api/files/${html.id}/preview`, { headers: H(a) })).headers.get("content-security-policy")?.startsWith("sandbox allow-scripts"), "HTML preview is sandboxed");
const vs = await (await fetch(`${BASE}/api/files/${xl.id}/versions`, { headers: H(a) })).json();
ok(vs.versions.length === 2 && vs.versions[0].note === "Added travel", "version history");
const rs = await (await fetch(`${BASE}/api/files/${xl.id}/versions`, { method: "POST", headers: { ...H(a), "Content-Type": "application/json" }, body: JSON.stringify({ version: 1 }) })).json();
ok(rs.document?.version === 3, "restore an old version");

ok((await fetch(`${BASE}/api/files/${xl.id}`, { headers: H(b) })).status === 404, "another user can't download");
ok((await fetch(`${BASE}/api/files/${xl.id}/preview`, { headers: H(b) })).status === 404, "another user can't preview");
ok(typeof (await tool(b, "readDocument", { documentId: xl.id })).error === "string", "another user's Hugz can't read it");
ok(typeof (await tool(b, "editDocument", { documentId: xl.id, edits: [{ op: "setCells", cells: { A1: "x" } }] })).error === "string", "another user's Hugz can't edit it");
ok((await (await fetch(`${BASE}/api/files`, { headers: H(b) })).json()).documents.length === 0, "another user sees no files");

console.log(fails ? `${fails} FAILED` : "ALL PASSED");
console.log(`Delete the test users when done: ${a.email}, ${b.email}`);
process.exit(fails ? 1 : 0);
