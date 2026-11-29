import { createRequire } from "node:module";
import ExcelJS from "exceljs";
import PptxGenJS from "pptxgenjs";
import type { Deck, SheetSpec, Slide } from "./specs";
import { computeFormulas } from "./formulas";
import { markdownToDocx, markdownToPdfDefinition } from "./markdown";

const ACCENTS: Record<string, string> = { coral: "FF5E57", sun: "F5B700", mint: "12B886", sky: "2F8FE8", grape: "7C5CFA", pink: "E8539F", orange: "F2762E" };

export async function renderPdf(markdown: string, title?: string) {
  const pdfmake = (await import("pdfmake")).default as unknown as {
    setFonts: (f: unknown) => void;
    setUrlAccessPolicy: (f: (url: string) => boolean) => void;
    setLocalAccessPolicy: (f: (path: string) => boolean) => void;
    createPdf: (d: unknown) => { getBuffer: () => Promise<Buffer> };
  };
  const roboto = createRequire(`${process.cwd()}/`)("pdfmake/fonts/Roboto") as { Roboto: Record<string, string> };
  pdfmake.setFonts({ ...roboto, Courier: { normal: "Courier", bold: "Courier-Bold", italics: "Courier-Oblique", bolditalics: "Courier-BoldOblique" } });
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy((path) => !path.includes("/") || Object.values(roboto.Roboto).includes(path));
  return Buffer.from(await pdfmake.createPdf(markdownToPdfDefinition(markdown, title)).getBuffer());
}

export async function renderDocx(markdown: string, title?: string) {
  return markdownToDocx(markdown, title);
}

export function styleHeader(ws: ExcelJS.Worksheet) {
  const row = ws.getRow(1);
  row.font = { bold: true };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDEDF0" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

export function setCell(cell: ExcelJS.Cell, value: string | number | boolean | null) {
  if (typeof value === "string" && value.startsWith("=") && value.length > 1) cell.value = { formula: value.slice(1) };
  else cell.value = value;
}

export function autoWidth(ws: ExcelJS.Worksheet) {
  ws.columns.forEach((col) => {
    let max = 8;
    col.eachCell?.({ includeEmpty: false }, (c) => {
      const v = c.value as unknown;
      const text = v && typeof v === "object" && "formula" in (v as object) ? "0000000000" : String(v ?? "");
      max = Math.max(max, Math.min(60, text.length + 2));
    });
    col.width = max;
  });
}

export async function renderXlsx(sheets: SheetSpec[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Hugz";
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    s.rows.forEach((r, i) => r.forEach((v, j) => setCell(ws.getCell(i + 1, j + 1), v)));
    if (s.header && s.rows.length) styleHeader(ws);
    autoWidth(ws);
  }
  if (!sheets.length) wb.addWorksheet("Sheet1");
  computeFormulas(wb);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function renderPptx(deck: Deck, title?: string) {
  const p = new PptxGenJS();
  p.layout = "LAYOUT_WIDE";
  p.title = title ?? "Presentation";
  p.author = "Hugz";
  const dark = deck.theme === "dark";
  const bg = dark ? "0D0E10" : "FFFFFF";
  const fg = dark ? "F5F5F7" : "15161A";
  const muted = dark ? "A1A1AA" : "5C5C66";
  const panel = dark ? "1E1F23" : "F3F3F5";
  const accent = ACCENTS[deck.accent] ?? ACCENTS.grape;
  const font = "Calibri";
  const W = 13.333;

  const add = (s: Slide, i: number) => {
    const slide = p.addSlide();
    slide.background = { color: s.layout === "section" ? accent : bg };
    const ink = s.layout === "section" ? "FFFFFF" : fg;
    if (s.layout !== "title" && s.layout !== "section") slide.addShape(p.ShapeType.rect, { x: 0.6, y: 0.55, w: 0.6, h: 0.08, fill: { color: accent }, line: { color: accent } });
    const heading = (y = 0.75, h = 0.9) => s.title && slide.addText(s.title, { x: 0.6, y, w: W - 1.2, h, fontFace: font, fontSize: 36, bold: true, color: ink, valign: "top" });
    const list = (items: string[], x: number, y: number, w: number, h: number, size = 24) =>
      slide.addText(
        items.map((t) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: true, paraSpaceAfter: 10 } })),
        { x, y, w, h, fontFace: font, fontSize: size, color: fg, valign: "top" },
      );
    switch (s.layout) {
      case "title":
        slide.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 0.25, h: 7.5, fill: { color: accent }, line: { color: accent } });
        slide.addText(s.title ?? "", { x: 0.9, y: 2.3, w: W - 1.8, h: 1.6, fontFace: font, fontSize: 44, bold: true, color: fg, valign: "bottom" });
        if (s.subtitle) slide.addText(s.subtitle, { x: 0.9, y: 4.05, w: W - 1.8, h: 1, fontFace: font, fontSize: 20, color: muted, valign: "top" });
        break;
      case "section":
        slide.addText(s.title ?? "", { x: 0.9, y: 2.6, w: W - 1.8, h: 1.4, fontFace: font, fontSize: 40, bold: true, color: "FFFFFF" });
        if (s.subtitle) slide.addText(s.subtitle, { x: 0.9, y: 4, w: W - 1.8, h: 0.8, fontFace: font, fontSize: 18, color: "FFFFFF" });
        break;
      case "bullets":
        heading();
        if (s.subtitle) slide.addText(s.subtitle, { x: 0.6, y: 1.6, w: W - 1.2, h: 0.5, fontFace: font, fontSize: 16, color: muted });
        list(s.bullets ?? [], 0.6, s.subtitle ? 2.2 : 1.85, W - 1.2, 5);
        break;
      case "twoColumn": {
        heading();
        const colW = (W - 1.6) / 2;
        [[s.leftTitle, s.left], [s.rightTitle, s.right]].forEach(([t, items], k) => {
          const x = 0.6 + k * (colW + 0.4);
          slide.addShape(p.ShapeType.roundRect, { x, y: 1.85, w: colW, h: 5, fill: { color: panel }, line: { color: panel }, rectRadius: 0.15 });
          if (t) slide.addText(t as string, { x: x + 0.3, y: 2.0, w: colW - 0.6, h: 0.6, fontFace: font, fontSize: 22, bold: true, color: accent });
          list((items as string[] | undefined) ?? [], x + 0.3, t ? 2.65 : 2.1, colW - 0.6, 4, 20);
        });
        break;
      }
      case "quote":
        slide.addText("“", { x: 0.6, y: 0.6, w: 2, h: 2, fontFace: "Georgia", fontSize: 120, color: accent });
        slide.addText(s.quote ?? s.title ?? "", { x: 1.2, y: 2.0, w: W - 2.4, h: 3, fontFace: font, fontSize: 32, italic: true, color: fg, valign: "middle" });
        if (s.author) slide.addText(`— ${s.author}`, { x: 1.2, y: 5.2, w: W - 2.4, h: 0.6, fontFace: font, fontSize: 18, color: muted });
        break;
      case "table": {
        heading();
        const rows = s.table ?? [];
        if (rows.length)
          slide.addTable(
            rows.map((r, ri) => r.map((c) => ({ text: c, options: { bold: ri === 0, color: ri === 0 ? "FFFFFF" : fg, fill: { color: ri === 0 ? accent : ri % 2 ? bg : panel } } }))),
            { x: 0.6, y: 1.85, w: W - 1.2, fontFace: font, fontSize: 18, border: { type: "solid", pt: 0.5, color: dark ? "2A2B30" : "DDDDE2" }, autoPage: true },
          );
        break;
      }
      case "stats": {
        heading();
        const stats = s.stats ?? [];
        const n = Math.max(1, stats.length);
        const boxW = (W - 1.2 - 0.3 * (n - 1)) / n;
        stats.forEach((st, k) => {
          const x = 0.6 + k * (boxW + 0.3);
          slide.addShape(p.ShapeType.roundRect, { x, y: 2.3, w: boxW, h: 3, fill: { color: panel }, line: { color: panel }, rectRadius: 0.15 });
          slide.addText(st.value, { x, y: 2.6, w: boxW, h: 1.5, fontFace: font, fontSize: 54, bold: true, color: accent, align: "center" });
          slide.addText(st.label, { x: x + 0.2, y: 4.1, w: boxW - 0.4, h: 0.9, fontFace: font, fontSize: 16, color: muted, align: "center", valign: "top" });
        });
        break;
      }
    }
    if (s.layout !== "title" && s.layout !== "section") slide.addText(String(i + 1), { x: W - 1.1, y: 6.9, w: 0.6, h: 0.35, fontFace: font, fontSize: 11, color: muted, align: "right" });
    if (s.notes) slide.addNotes(s.notes);
  };
  deck.slides.forEach(add);
  return Buffer.from((await p.write({ outputType: "nodebuffer" })) as ArrayBuffer);
}
