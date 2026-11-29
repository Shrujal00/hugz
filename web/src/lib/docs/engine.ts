import ExcelJS from "exceljs";
import mammoth from "mammoth";
import { PDFCheckBox, PDFDocument, PDFDropdown, PDFRadioGroup, PDFTextField, StandardFonts, degrees, rgb } from "pdf-lib";
import { z } from "zod";
import { DOC_INFO, type DocKind } from "./kinds";
import { computeFormulas } from "./formulas";
import { markdownToHtml } from "./markdown";
import { appendToDocx, replaceInOoxml, slidesText, SLIDES, WORD } from "./ooxml";
import { autoWidth, renderDocx, renderPdf, renderPptx, renderXlsx, setCell, styleHeader } from "./render";
import { cellValue, deckSchema, sheetSchema, slideSchema, type Deck, type SheetSpec } from "./specs";

export type Origin = "hugz" | "upload" | "edited";
export type DocState = { kind: DocKind; origin: Origin; spec: unknown; data: Buffer; name: string };

export const editSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("replaceText"), find: z.string().min(1), replace: z.string(), all: z.boolean().default(false).describe("Replace every match, not just the first.") }),
  z.object({ op: z.literal("append"), content: z.string().min(1).describe("Markdown to add at the end (HTML for HTML files).") }),
  z.object({ op: z.literal("rewrite"), content: z.string().min(1).describe("The whole new content as Markdown (HTML for HTML files). Replaces everything.") }),
  z.object({ op: z.literal("setCells"), sheet: z.string().optional(), cells: z.record(z.string().regex(/^[A-Za-z]{1,3}\d{1,7}$/), cellValue).describe('Cell address to value, e.g. {"B2": 120, "C2": "=B2*2"}') }),
  z.object({ op: z.literal("appendRows"), sheet: z.string().optional(), rows: z.array(z.array(cellValue)).min(1).max(2000) }),
  z.object({ op: z.literal("addSheet"), sheet: sheetSchema }),
  z.object({ op: z.literal("deleteRows"), sheet: z.string().optional(), from: z.number().int().min(1), count: z.number().int().min(1).max(10000).default(1) }),
  z.object({
    op: z.literal("formatCells"),
    sheet: z.string().optional(),
    range: z.string().regex(/^[A-Za-z]{1,3}\d{1,7}(:[A-Za-z]{1,3}\d{1,7})?$/),
    bold: z.boolean().optional(),
    fill: z.string().regex(/^#?[0-9a-fA-F]{6}$/).optional(),
    numberFormat: z.string().max(40).optional().describe('Excel number format, e.g. "#,##0.00" or "0%" or "dd-mmm-yyyy"'),
  }),
  z.object({ op: z.literal("setSlide"), index: z.number().int().min(1), slide: slideSchema }),
  z.object({ op: z.literal("addSlide"), at: z.number().int().min(1).optional().describe("Position for the new slide; omit to add at the end."), slide: slideSchema }),
  z.object({ op: z.literal("deleteSlide"), index: z.number().int().min(1) }),
  z.object({ op: z.literal("moveSlide"), from: z.number().int().min(1), to: z.number().int().min(1) }),
  z.object({ op: z.literal("setDeckStyle"), theme: z.enum(["light", "dark"]).optional(), accent: z.enum(["coral", "sun", "mint", "sky", "grape", "pink", "orange"]).optional() }),
  z.object({ op: z.literal("fillForm"), fields: z.record(z.string(), z.union([z.string(), z.boolean()])).describe("PDF form field name to value. Read the document first to get field names.") }),
  z.object({ op: z.literal("addText"), page: z.number().int().min(1), text: z.string().min(1).max(2000), x: z.number().optional(), y: z.number().optional().describe("Points from the bottom of the page."), size: z.number().min(6).max(48).default(11) }),
  z.object({ op: z.literal("deletePages"), pages: z.array(z.number().int().min(1)).min(1) }),
  z.object({ op: z.literal("rotatePages"), pages: z.array(z.number().int().min(1)).min(1), degrees: z.union([z.literal(90), z.literal(180), z.literal(270)]) }),
  z.object({ op: z.literal("mergePdf"), documentId: z.uuid().describe("Another PDF to add at the end.") }),
]);
export type EditOp = z.infer<typeof editSchema>;

export class DocError extends Error {}

export function shiftRows(formula: string, from: number, count: number, sheet: string | null) {
  const quoted = sheet ? `(?:'${sheet.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "''")}'|${/^[A-Za-z0-9_]+$/.test(sheet) ? sheet : "(?!)"})!` : "(?<![A-Za-z0-9_!'])";
  const re = new RegExp(`${quoted}(\\$?[A-Z]{1,3})(\\$?)(\\d+)(?![\\d(])`, "g");
  return formula.replace(re, (m, col: string, dollar: string, row: string) => {
    const r = Number(row);
    const next = r >= from + count ? r - count : r >= from ? Math.max(1, from - 1) : r;
    return m.slice(0, m.length - col.length - dollar.length - row.length) + col + dollar + next;
  });
}

const textOf = (d: DocState) => (d.spec as { text?: string } | null)?.text ?? d.data.toString("utf8");
const markdownOf = (d: DocState) => (d.spec as { markdown?: string } | null)?.markdown;

export async function renderFrom(kind: DocKind, spec: unknown, name: string): Promise<Buffer> {
  const title = name.replace(/\.[a-z]+$/i, "");
  switch (kind) {
    case "md":
    case "html":
      return Buffer.from((spec as { text: string }).text, "utf8");
    case "docx":
      return renderDocx((spec as { markdown: string }).markdown, title);
    case "pdf":
      return renderPdf((spec as { markdown: string }).markdown, title);
    case "pptx":
      return renderPptx(deckSchema.parse(spec), title);
    case "xlsx":
      return renderXlsx((spec as { sheets: SheetSpec[] }).sheets);
  }
}

function replaceAllCount(text: string, find: string, replace: string, all: boolean) {
  const n = text.split(find).length - 1;
  if (!n) return { text, count: 0 };
  return all ? { text: text.split(find).join(replace), count: n } : { text: text.replace(find, () => replace), count: 1 };
}

function deckStrings(deck: Deck, fn: (s: string) => string): Deck {
  const walk = (v: unknown): unknown =>
    typeof v === "string" ? fn(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "layout" ? x : walk(x)])) : v;
  return walk(deck) as Deck;
}

function sheetOf(wb: ExcelJS.Workbook, name?: string) {
  const ws = name ? wb.getWorksheet(name) : wb.worksheets[0];
  if (!ws) throw new DocError(`There's no sheet called "${name}". Sheets: ${wb.worksheets.map((w) => w.name).join(", ")}`);
  return ws;
}

function pageList(pdf: PDFDocument, pages: number[]) {
  const n = pdf.getPageCount();
  const bad = pages.filter((p) => p > n);
  if (bad.length) throw new DocError(`The PDF has ${n} pages; there's no page ${bad.join(", ")}.`);
  return [...new Set(pages)].sort((a, b) => a - b);
}

export async function applyEdits(doc: DocState, ops: EditOp[], loadPdf: (id: string) => Promise<Buffer>) {
  let { spec, data, origin } = doc;
  const changes: string[] = [];
  const cur = (): DocState => ({ ...doc, spec, data, origin });
  const unsupported = (op: string) => new DocError(`"${op}" doesn't work on ${DOC_INFO[doc.kind].label} files.`);

  for (const op of ops) {
    if (doc.kind === "md" || doc.kind === "html") {
      const text = textOf(cur());
      if (op.op === "replaceText") {
        const r = replaceAllCount(text, op.find, op.replace, op.all);
        if (!r.count) throw new DocError(`Couldn't find "${op.find}".`);
        spec = { text: r.text };
        changes.push(`Replaced ${r.count} match${r.count > 1 ? "es" : ""}`);
      } else if (op.op === "append") {
        const body = doc.kind === "html" ? text.lastIndexOf("</body>") : -1;
        spec = { text: body > -1 ? text.slice(0, body) + op.content + "\n" + text.slice(body) : `${text.trimEnd()}\n\n${op.content}\n` };
        changes.push("Added to the end");
      } else if (op.op === "rewrite") {
        spec = { text: op.content };
        changes.push("Rewrote it");
      } else throw unsupported(op.op);
      data = Buffer.from((spec as { text: string }).text, "utf8");
      continue;
    }

    if (doc.kind === "docx" || (doc.kind === "pdf" && markdownOf(cur()) !== undefined && ["replaceText", "append", "rewrite"].includes(op.op))) {
      const md = markdownOf(cur());
      if (md !== undefined) {
        let next = md;
        if (op.op === "replaceText") {
          const r = replaceAllCount(md, op.find, op.replace, op.all);
          if (!r.count) throw new DocError(`Couldn't find "${op.find}".`);
          next = r.text;
          changes.push(`Replaced ${r.count} match${r.count > 1 ? "es" : ""}`);
        } else if (op.op === "append") {
          next = `${md.trimEnd()}\n\n${op.content}\n`;
          changes.push("Added to the end");
        } else if (op.op === "rewrite") {
          next = op.content;
          changes.push("Rewrote it");
        } else throw unsupported(op.op);
        spec = { markdown: next };
        data = await renderFrom(doc.kind, spec, doc.name);
        continue;
      }
      if (op.op === "replaceText") {
        const r = await replaceInOoxml(data, WORD, op.find, op.replace, op.all);
        if (!r.count) throw new DocError(`Couldn't find "${op.find}" in one paragraph. Read the document and copy the exact text.`);
        data = r.data;
        changes.push(`Replaced ${r.count} match${r.count > 1 ? "es" : ""}, formatting kept`);
      } else if (op.op === "append") {
        data = await appendToDocx(data, op.content);
        changes.push("Added to the end");
      } else if (op.op === "rewrite") {
        spec = { markdown: op.content };
        origin = "hugz";
        data = await renderFrom("docx", spec, doc.name);
        changes.push("Rewrote it with Hugz formatting");
      } else throw unsupported(op.op);
      continue;
    }

    if (doc.kind === "pdf") {
      if (op.op === "rewrite") {
        spec = { markdown: op.content };
        origin = "hugz";
        data = await renderFrom("pdf", spec, doc.name);
        changes.push("Rewrote it as a new PDF");
        continue;
      }
      if (op.op === "replaceText") throw new DocError("Text inside an existing PDF can't be changed in place. Use addText to write on a page, or rewrite to make a new PDF from the text.");
      const pdf = await PDFDocument.load(data, { ignoreEncryption: true });
      if (op.op === "append") {
        const extra = await PDFDocument.load(await renderPdf(op.content));
        (await pdf.copyPages(extra, extra.getPageIndices())).forEach((p) => pdf.addPage(p));
        changes.push("Added pages at the end");
      } else if (op.op === "fillForm") {
        const form = pdf.getForm();
        const names = form.getFields().map((f) => f.getName());
        for (const [key, value] of Object.entries(op.fields)) {
          const field = form.getFields().find((f) => f.getName() === key);
          if (!field) throw new DocError(`No form field "${key}". Fields: ${names.slice(0, 40).join(", ")}`);
          if (field instanceof PDFTextField) field.setText(String(value));
          else if (field instanceof PDFCheckBox) {
            if (value === true || value === "true" || value === "yes") field.check();
            else field.uncheck();
          }
          else if (field instanceof PDFDropdown) field.select(String(value));
          else if (field instanceof PDFRadioGroup) field.select(String(value));
          else throw new DocError(`Field "${key}" can't be filled automatically.`);
        }
        form.updateFieldAppearances(await pdf.embedFont(StandardFonts.Helvetica));
        changes.push(`Filled ${Object.keys(op.fields).length} field${Object.keys(op.fields).length > 1 ? "s" : ""}`);
      } else if (op.op === "addText") {
        const [n] = pageList(pdf, [op.page]);
        const page = pdf.getPage(n - 1);
        const font = await pdf.embedFont(StandardFonts.Helvetica);
        const { height } = page.getSize();
        page.drawText(op.text.replace(/[^\x20-\x7e\n -ÿ]/g, "?"), { x: op.x ?? 48, y: op.y ?? height - 60, size: op.size, font, color: rgb(0.08, 0.08, 0.1), lineHeight: op.size * 1.3 });
        changes.push(`Wrote on page ${n}`);
      } else if (op.op === "deletePages") {
        const pages = pageList(pdf, op.pages);
        if (pages.length >= pdf.getPageCount()) throw new DocError("That would delete every page.");
        pages.reverse().forEach((p) => pdf.removePage(p - 1));
        changes.push(`Deleted page${pages.length > 1 ? "s" : ""} ${pages.reverse().join(", ")}`);
      } else if (op.op === "rotatePages") {
        const pages = pageList(pdf, op.pages);
        pages.forEach((p) => {
          const page = pdf.getPage(p - 1);
          page.setRotation(degrees((page.getRotation().angle + op.degrees) % 360));
        });
        changes.push(`Rotated page${pages.length > 1 ? "s" : ""} ${pages.join(", ")}`);
      } else if (op.op === "mergePdf") {
        const other = await PDFDocument.load(await loadPdf(op.documentId), { ignoreEncryption: true });
        (await pdf.copyPages(other, other.getPageIndices())).forEach((p) => pdf.addPage(p));
        changes.push(`Added ${other.getPageCount()} pages from another PDF`);
      } else throw unsupported(op.op);
      data = Buffer.from(await pdf.save());
      spec = null;
      origin = origin === "hugz" ? "edited" : origin;
      continue;
    }

    if (doc.kind === "xlsx") {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(data as unknown as ArrayBuffer);
      if (op.op === "setCells") {
        const ws = sheetOf(wb, op.sheet);
        for (const [addr, v] of Object.entries(op.cells)) setCell(ws.getCell(addr.toUpperCase()), v);
        changes.push(`Set ${Object.keys(op.cells).length} cell${Object.keys(op.cells).length > 1 ? "s" : ""}`);
      } else if (op.op === "appendRows") {
        const ws = sheetOf(wb, op.sheet);
        const start = ws.actualRowCount + 1;
        op.rows.forEach((r, i) => r.forEach((v, j) => setCell(ws.getCell(start + i, j + 1), v)));
        changes.push(`Added ${op.rows.length} row${op.rows.length > 1 ? "s" : ""}`);
      } else if (op.op === "addSheet") {
        if (wb.getWorksheet(op.sheet.name)) throw new DocError(`A sheet called "${op.sheet.name}" already exists.`);
        const ws = wb.addWorksheet(op.sheet.name.slice(0, 31));
        op.sheet.rows.forEach((r, i) => r.forEach((v, j) => setCell(ws.getCell(i + 1, j + 1), v)));
        if (op.sheet.header && op.sheet.rows.length) styleHeader(ws);
        autoWidth(ws);
        changes.push(`Added sheet "${op.sheet.name}"`);
      } else if (op.op === "deleteRows") {
        const ws = sheetOf(wb, op.sheet);
        ws.spliceRows(op.from, op.count);
        wb.eachSheet((other) =>
          other.eachRow((row) =>
            row.eachCell((cell) => {
              const v = cell.value as { formula?: string } | null;
              if (v && typeof v === "object" && typeof v.formula === "string") cell.value = { formula: shiftRows(v.formula, op.from, op.count, other === ws ? null : ws.name) };
            }),
          ),
        );
        changes.push(`Deleted ${op.count} row${op.count > 1 ? "s" : ""} from row ${op.from}`);
      } else if (op.op === "formatCells") {
        const ws = sheetOf(wb, op.sheet);
        const [a, b = a] = op.range.toUpperCase().split(":");
        const from = ws.getCell(a), to = ws.getCell(b);
        for (let r = Math.min(+from.row, +to.row); r <= Math.max(+from.row, +to.row); r++)
          for (let c = Math.min(+from.col, +to.col); c <= Math.max(+from.col, +to.col); c++) {
            const cell = ws.getCell(r, c);
            if (op.bold !== undefined) cell.font = { ...cell.font, bold: op.bold };
            if (op.fill) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${op.fill.replace("#", "").toUpperCase()}` } };
            if (op.numberFormat) cell.numFmt = op.numberFormat;
          }
        changes.push(`Formatted ${op.range}`);
      } else if (op.op === "replaceText") {
        let count = 0;
        wb.eachSheet((ws) =>
          ws.eachRow((row) =>
            row.eachCell((cell) => {
              if (typeof cell.value === "string" && cell.value.includes(op.find) && (op.all || count === 0)) {
                const r = replaceAllCount(cell.value, op.find, op.replace, op.all);
                cell.value = r.text;
                count += r.count;
              }
            }),
          ),
        );
        if (!count) throw new DocError(`Couldn't find "${op.find}" in any cell.`);
        changes.push(`Replaced ${count} match${count > 1 ? "es" : ""}`);
      } else throw unsupported(op.op);
      computeFormulas(wb);
      data = Buffer.from(await wb.xlsx.writeBuffer());
      origin = origin === "hugz" ? "edited" : origin;
      spec = null;
      continue;
    }

    if (doc.kind === "pptx") {
      const deck = spec ? deckSchema.parse(spec) : null;
      if (!deck) {
        if (op.op !== "replaceText") throw new DocError("For a deck you uploaded I can change its text (replaceText). To add, remove or redesign slides, ask me to rebuild it as a new Hugz deck.");
        const r = await replaceInOoxml(data, SLIDES, op.find, op.replace, op.all);
        if (!r.count) throw new DocError(`Couldn't find "${op.find}" on any slide. Read the deck and copy the exact text.`);
        data = r.data;
        changes.push(`Replaced ${r.count} match${r.count > 1 ? "es" : ""}, design kept`);
        continue;
      }
      const slides = [...deck.slides];
      const check = (i: number) => {
        if (i < 1 || i > slides.length) throw new DocError(`The deck has ${slides.length} slides; there's no slide ${i}.`);
      };
      let next: Deck = deck;
      if (op.op === "setSlide") {
        check(op.index);
        slides[op.index - 1] = op.slide;
        next = { ...deck, slides };
        changes.push(`Changed slide ${op.index}`);
      } else if (op.op === "addSlide") {
        const at = Math.min(op.at ?? slides.length + 1, slides.length + 1);
        slides.splice(at - 1, 0, op.slide);
        next = { ...deck, slides };
        changes.push(`Added slide ${at}`);
      } else if (op.op === "deleteSlide") {
        check(op.index);
        if (slides.length === 1) throw new DocError("A deck needs at least one slide.");
        slides.splice(op.index - 1, 1);
        next = { ...deck, slides };
        changes.push(`Deleted slide ${op.index}`);
      } else if (op.op === "moveSlide") {
        check(op.from);
        check(op.to);
        const [s] = slides.splice(op.from - 1, 1);
        slides.splice(op.to - 1, 0, s);
        next = { ...deck, slides };
        changes.push(`Moved slide ${op.from} to ${op.to}`);
      } else if (op.op === "setDeckStyle") {
        next = { ...deck, theme: op.theme ?? deck.theme, accent: op.accent ?? deck.accent };
        changes.push("Changed the deck style");
      } else if (op.op === "replaceText") {
        let count = 0;
        next = deckStrings(deck, (s) => {
          if (!s.includes(op.find) || (!op.all && count > 0)) return s;
          const r = replaceAllCount(s, op.find, op.replace, op.all);
          count += r.count;
          return r.text;
        });
        if (!count) throw new DocError(`Couldn't find "${op.find}" on any slide.`);
        changes.push(`Replaced ${count} match${count > 1 ? "es" : ""}`);
      } else throw unsupported(op.op);
      spec = next;
      data = await renderFrom("pptx", spec, doc.name);
      continue;
    }
  }
  return { spec, data, origin, changes };
}

const LIMIT = 40000;

function describeCell(v: unknown): string {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (v && typeof v === "object") {
    const o = v as { formula?: string; result?: unknown; text?: unknown; richText?: { text: string }[]; error?: string };
    if (typeof o.formula === "string") return `=${o.formula}${o.result !== undefined ? ` → ${describeCell(o.result)}` : ""}`;
    if (typeof o.error === "string") return o.error;
    if (Array.isArray(o.richText)) return o.richText.map((t) => t.text).join("");
    if (o.text !== undefined) return String(o.text);
  }
  return String(v);
}

export async function readAsText(doc: DocState): Promise<string> {
  let out = "";
  switch (doc.kind) {
    case "md":
    case "html":
      out = textOf(doc);
      break;
    case "docx":
      out = markdownOf(doc) ?? (await mammoth.extractRawText({ buffer: doc.data })).value;
      break;
    case "pdf": {
      const md = markdownOf(doc);
      if (md !== undefined) {
        out = md;
        break;
      }
      const { extractText, getDocumentProxy } = await import("unpdf");
      const proxy = await getDocumentProxy(new Uint8Array(doc.data));
      const { text } = await extractText(proxy, { mergePages: false });
      out = (text as string[]).map((t, i) => `--- Page ${i + 1} ---\n${t.trim()}`).join("\n\n");
      try {
        const fields = (await PDFDocument.load(doc.data, { ignoreEncryption: true })).getForm().getFields();
        if (fields.length)
          out += `\n\n--- Form fields ---\n${fields
            .map((f) => {
              const kind = f instanceof PDFTextField ? "text" : f instanceof PDFCheckBox ? "checkbox" : f instanceof PDFDropdown ? `choice (${f.getOptions().join(" | ")})` : f instanceof PDFRadioGroup ? `radio (${f.getOptions().join(" | ")})` : "other";
              const value = f instanceof PDFTextField ? f.getText() ?? "" : f instanceof PDFCheckBox ? String(f.isChecked()) : f instanceof PDFDropdown ? f.getSelected().join(", ") : f instanceof PDFRadioGroup ? f.getSelected() ?? "" : "";
              return `- "${f.getName()}" [${kind}]${value ? ` = ${value}` : ""}`;
            })
            .join("\n")}`;
      } catch {}
      break;
    }
    case "xlsx": {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(doc.data as unknown as ArrayBuffer);
      out = wb.worksheets
        .map((ws) => {
          const lines = [`--- Sheet "${ws.name}" (${ws.actualRowCount} rows, ${ws.actualColumnCount} columns) ---`];
          ws.eachRow({ includeEmpty: false }, (row, r) => {
            if (r > 400) return;
            const cells: string[] = [];
            row.eachCell({ includeEmpty: false }, (cell) => {
              const v = cell.value as unknown;
              const shown = describeCell(v);
              cells.push(`${cell.address}: ${shown}`);
            });
            lines.push(cells.join(" | "));
          });
          if (ws.actualRowCount > 400) lines.push(`… ${ws.actualRowCount - 400} more rows`);
          return lines.join("\n");
        })
        .join("\n\n");
      break;
    }
    case "pptx": {
      const deck = doc.spec ? deckSchema.safeParse(doc.spec) : null;
      if (deck?.success) out = `Hugz deck (theme ${deck.data.theme}, accent ${deck.data.accent}). Slides as JSON:\n${deck.data.slides.map((s, i) => `${i + 1}. ${JSON.stringify(s)}`).join("\n")}`;
      else out = (await slidesText(doc.data)).map((lines, i) => `--- Slide ${i + 1} ---\n${lines.join("\n")}`).join("\n\n");
      break;
    }
  }
  return out.length > LIMIT ? `${out.slice(0, LIMIT)}\n… (cut off, ${out.length - LIMIT} more characters)` : out;
}

const PAGE = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title.replace(/</g, "&lt;")}</title><style>
body{margin:0;background:#f4f4f6;font:15px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#15161a}
.page{max-width:820px;margin:28px auto;background:#fff;padding:48px 56px;border-radius:14px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
h1,h2,h3{line-height:1.2}table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border:1px solid #e2e2e7;padding:6px 10px;text-align:left;vertical-align:top}th{background:#ededf0}
pre{background:#f4f4f6;padding:12px;border-radius:8px;overflow:auto}blockquote{margin:0;padding-left:14px;border-left:3px solid #d4d4d8;color:#555}img{max-width:100%}
.sheet{max-width:none;overflow:auto;padding:24px}.sheet td{white-space:nowrap}.rn{background:#f4f4f6;color:#888;text-align:right}
.slides{display:grid;gap:18px;max-width:900px;margin:24px auto}.slide{background:#fff;aspect-ratio:16/9;border-radius:12px;padding:36px 44px;box-shadow:0 1px 3px rgba(0,0,0,.08);overflow:hidden;position:relative}
.slide h2{margin:0 0 14px;font-size:28px}.slide .n{position:absolute;right:16px;bottom:10px;color:#999;font-size:12px}.slide.dark{background:#0d0e10;color:#f5f5f7}
.stats{display:flex;gap:14px}.stat{flex:1;background:rgba(127,127,140,.12);border-radius:12px;padding:18px;text-align:center}.stat b{display:block;font-size:40px}
</style></head><body>${body}</body></html>`;

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function previewHtml(doc: DocState): Promise<string> {
  switch (doc.kind) {
    case "html":
      return textOf(doc);
    case "md":
      return PAGE(doc.name, `<div class="page">${markdownToHtml(textOf(doc))}</div>`);
    case "docx": {
      const md = markdownOf(doc);
      const html = md !== undefined ? markdownToHtml(md) : (await mammoth.convertToHtml({ buffer: doc.data })).value;
      return PAGE(doc.name, `<div class="page">${html}</div>`);
    }
    case "xlsx": {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(doc.data as unknown as ArrayBuffer);
      const parts = wb.worksheets.map((ws) => {
        const cols = Math.min(ws.actualColumnCount || 1, 40);
        const head = `<tr><th class="rn"></th>${Array.from({ length: cols }, (_, i) => `<th>${esc(ws.getColumn(i + 1).letter)}</th>`).join("")}</tr>`;
        const rows: string[] = [];
        for (let r = 1; r <= Math.min(ws.actualRowCount, 500); r++) {
          const row = ws.getRow(r);
          rows.push(`<tr><td class="rn">${r}</td>${Array.from({ length: cols }, (_, c) => {
            const cell = row.getCell(c + 1);
            return `<td${cell.font?.bold ? ' style="font-weight:600"' : ""}>${esc(cell.text)}</td>`;
          }).join("")}</tr>`);
        }
        return `<h3>${esc(ws.name)}</h3><table>${head}${rows.join("")}</table>`;
      });
      return PAGE(doc.name, `<div class="page sheet">${parts.join("")}</div>`);
    }
    case "pptx": {
      const deck = doc.spec ? deckSchema.safeParse(doc.spec) : null;
      if (deck?.success) {
        const dark = deck.data.theme === "dark" ? " dark" : "";
        const li = (a?: string[]) => (a?.length ? `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
        return PAGE(doc.name, `<div class="slides">${deck.data.slides
          .map((s, i) => {
            const body =
              s.layout === "twoColumn" ? `<div style="display:flex;gap:24px"><div style="flex:1"><b>${esc(s.leftTitle)}</b>${li(s.left)}</div><div style="flex:1"><b>${esc(s.rightTitle)}</b>${li(s.right)}</div></div>`
              : s.layout === "quote" ? `<blockquote style="font-size:26px">“${esc(s.quote)}”</blockquote><p>${esc(s.author ? `— ${s.author}` : "")}</p>`
              : s.layout === "table" ? `<table>${(s.table ?? []).map((r, ri) => `<tr>${r.map((c) => (ri ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join("")}</tr>`).join("")}</table>`
              : s.layout === "stats" ? `<div class="stats">${(s.stats ?? []).map((x) => `<div class="stat"><b>${esc(x.value)}</b>${esc(x.label)}</div>`).join("")}</div>`
              : `${s.subtitle ? `<p>${esc(s.subtitle)}</p>` : ""}${li(s.bullets)}`;
            return `<div class="slide${dark}"><h2>${esc(s.title ?? "")}</h2>${body}<span class="n">${i + 1}</span></div>`;
          })
          .join("")}</div>`);
      }
      const slides = await slidesText(doc.data);
      return PAGE(doc.name, `<div class="slides">${slides.map((lines, i) => `<div class="slide"><h2>${esc(lines[0] ?? "")}</h2>${lines.slice(1).map((l) => `<p>${esc(l)}</p>`).join("")}<span class="n">${i + 1}</span></div>`).join("")}</div>`);
    }
    case "pdf":
      return "";
  }
}

export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => (c.trim() !== "" && !Number.isNaN(Number(c)) ? Number(c) : c)));
}
