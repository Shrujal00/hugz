import { marked, type Token, type Tokens } from "marked";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ParagraphChild,
} from "docx";

type Style = { bold?: boolean; italics?: boolean; code?: boolean; strike?: boolean; link?: string };
type Run = Style & { text: string };

function inline(tokens: Token[] | undefined, style: Style = {}): Run[] {
  const out: Run[] = [];
  for (const t of tokens ?? []) {
    switch (t.type) {
      case "strong":
        out.push(...inline((t as Tokens.Strong).tokens, { ...style, bold: true }));
        break;
      case "em":
        out.push(...inline((t as Tokens.Em).tokens, { ...style, italics: true }));
        break;
      case "del":
        out.push(...inline((t as Tokens.Del).tokens, { ...style, strike: true }));
        break;
      case "codespan":
        out.push({ ...style, code: true, text: decode((t as Tokens.Codespan).text) });
        break;
      case "link":
        out.push(...inline((t as Tokens.Link).tokens, { ...style, link: (t as Tokens.Link).href }));
        break;
      case "br":
        out.push({ ...style, text: "\n" });
        break;
      case "text": {
        const tt = t as Tokens.Text;
        if (tt.tokens?.length) out.push(...inline(tt.tokens, style));
        else out.push({ ...style, text: decode(tt.text) });
        break;
      }
      default:
        if ("text" in t && typeof t.text === "string") out.push({ ...style, text: decode(t.text) });
    }
  }
  return out;
}

function decode(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

export function lex(markdown: string) {
  return marked.lexer(markdown, { gfm: true });
}

export function plainText(markdown: string) {
  return lex(markdown)
    .map((t) => ("text" in t && typeof t.text === "string" ? t.text : ""))
    .join("\n");
}

function docxRuns(runs: Run[], extra: { size?: number; color?: string } = {}): ParagraphChild[] {
  return runs.map((r) => {
    const run = new TextRun({
      text: r.text,
      bold: r.bold,
      italics: r.italics,
      strike: r.strike,
      font: r.code ? "Consolas" : undefined,
      color: r.link ? "1F6FEB" : extra.color,
      underline: r.link ? {} : undefined,
      size: extra.size,
      break: undefined,
    });
    return r.link ? new ExternalHyperlink({ link: r.link, children: [run] }) : run;
  });
}

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6];

function docxBlocks(tokens: Token[], depth = 0, ordered: string[] = []): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const t of tokens) {
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        out.push(new Paragraph({ heading: HEADINGS[Math.min(h.depth, 6) - 1], children: docxRuns(inline(h.tokens)) }));
        break;
      }
      case "paragraph":
        out.push(new Paragraph({ children: docxRuns(inline((t as Tokens.Paragraph).tokens)), spacing: { after: 120 } }));
        break;
      case "list": {
        const l = t as Tokens.List;
        const ref = `ordered-${ordered.length}`;
        if (l.ordered) ordered.push(ref);
        for (const item of l.items) {
          const [first, ...rest] = item.tokens.filter((x) => x.type !== "checkbox");
          const runs = first && (first.type === "text" || first.type === "paragraph") ? inline((first as Tokens.Text).tokens ?? [first]) : [];
          const prefix = item.task ? [{ text: item.checked ? "☑ " : "☐ " }] : [];
          out.push(
            new Paragraph({
              children: docxRuns([...prefix, ...runs]),
              ...(l.ordered ? { numbering: { reference: ref, level: Math.min(depth, 8) } } : { bullet: { level: Math.min(depth, 8) } }),
            }),
          );
          const nested = first && (first.type === "text" || first.type === "paragraph") ? rest : [first, ...rest].filter(Boolean);
          out.push(...docxBlocks(nested, depth + 1, ordered));
        }
        break;
      }
      case "table": {
        const tb = t as Tokens.Table;
        const cell = (c: Tokens.TableCell, header: boolean) =>
          new TableCell({
            children: [new Paragraph({ children: docxRuns(inline(c.tokens).map((r) => ({ ...r, bold: r.bold || header }))) })],
            shading: header ? { type: ShadingType.CLEAR, fill: "EDEDF0", color: "auto" } : undefined,
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
          });
        out.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [new TableRow({ tableHeader: true, children: tb.header.map((c) => cell(c, true)) }), ...tb.rows.map((r) => new TableRow({ children: r.map((c) => cell(c, false)) }))],
          }),
        );
        out.push(new Paragraph({ text: "" }));
        break;
      }
      case "code":
        for (const line of (t as Tokens.Code).text.split("\n"))
          out.push(new Paragraph({ children: [new TextRun({ text: line || " ", font: "Consolas", size: 20 })], shading: { type: ShadingType.CLEAR, fill: "F4F4F6", color: "auto" } }));
        break;
      case "blockquote":
        for (const b of docxBlocks((t as Tokens.Blockquote).tokens, depth, ordered)) {
          if (b instanceof Paragraph) out.push(b);
        }
        break;
      case "hr":
        out.push(new Paragraph({ text: "", border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CCCCCC", space: 1 } } }));
        break;
      case "space":
        break;
      default:
        if ("text" in t && typeof t.text === "string" && t.text.trim()) out.push(new Paragraph({ text: decode(t.text) }));
    }
  }
  return out;
}

export async function markdownToDocx(markdown: string, title?: string) {
  const ordered: string[] = [];
  const children = docxBlocks(lex(markdown), 0, ordered);
  const doc = new Document({
    title,
    creator: "Hugz",
    styles: {
      default: { document: { run: { font: "Calibri", size: 22 } } },
    },
    numbering: {
      config: (ordered.length ? ordered : ["ordered-0"]).map((reference) => ({
        reference,
        levels: Array.from({ length: 9 }, (_, level) => ({
          level,
          format: [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN][level % 3],
          text: `%${level + 1}.`,
          alignment: AlignmentType.START,
          style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
        })),
      })),
    },
    sections: [{ children: children.length ? children : [new Paragraph({ text: "" })] }],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

type PdfNode = Record<string, unknown> | string;

function pdfInline(runs: Run[]): PdfNode[] {
  return runs.map((r) => ({
    text: r.text,
    bold: r.bold || undefined,
    italics: r.italics || undefined,
    font: r.code ? "Courier" : undefined,
    decoration: r.strike ? "lineThrough" : r.link ? "underline" : undefined,
    color: r.link ? "#1F6FEB" : undefined,
    link: r.link,
  }));
}

function pdfBlocks(tokens: Token[]): PdfNode[] {
  const out: PdfNode[] = [];
  for (const t of tokens) {
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        out.push({ text: pdfInline(inline(h.tokens)), style: `h${Math.min(h.depth, 4)}` });
        break;
      }
      case "paragraph":
        out.push({ text: pdfInline(inline((t as Tokens.Paragraph).tokens)), style: "p" });
        break;
      case "list": {
        const l = t as Tokens.List;
        const items = l.items.map((item) => {
          const tokens = item.tokens.filter((x) => x.type !== "checkbox");
          const [first, ...rest] = tokens;
          const head = first && (first.type === "text" || first.type === "paragraph") ? { text: pdfInline(inline((first as Tokens.Text).tokens ?? [first])) } : null;
          const nested = pdfBlocks(head ? rest : tokens);
          const prefix = item.task ? (item.checked ? "[x] " : "[ ] ") : "";
          const headNode = head ? { text: [prefix, ...(head.text as PdfNode[])] } : null;
          return nested.length ? { stack: [headNode, ...nested].filter(Boolean) } : headNode ?? "";
        });
        out.push({ [l.ordered ? "ol" : "ul"]: items, style: "list" });
        break;
      }
      case "table": {
        const tb = t as Tokens.Table;
        out.push({
          table: {
            headerRows: 1,
            widths: tb.header.map(() => "*"),
            body: [tb.header.map((c) => ({ text: pdfInline(inline(c.tokens)), bold: true, fillColor: "#EDEDF0" })), ...tb.rows.map((r) => r.map((c) => ({ text: pdfInline(inline(c.tokens)) })))],
          },
          layout: "lightHorizontalLines",
          style: "table",
        });
        break;
      }
      case "code":
        out.push({ table: { widths: ["*"], body: [[{ text: (t as Tokens.Code).text, font: "Courier", fontSize: 9, fillColor: "#F4F4F6" }]] }, layout: "noBorders", style: "table" });
        break;
      case "blockquote":
        out.push({ stack: pdfBlocks((t as Tokens.Blockquote).tokens), italics: true, color: "#555555", margin: [16, 2, 0, 8] });
        break;
      case "hr":
        out.push({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 0.5, lineColor: "#CCCCCC" }], margin: [0, 8, 0, 8] });
        break;
      case "space":
        break;
      default:
        if ("text" in t && typeof t.text === "string" && t.text.trim()) out.push({ text: decode(t.text), style: "p" });
    }
  }
  return out;
}

export function markdownToPdfDefinition(markdown: string, title?: string) {
  return {
    info: { title, creator: "Hugz" },
    pageSize: "A4",
    pageMargins: [48, 56, 48, 56],
    defaultStyle: { font: "Roboto", fontSize: 11, lineHeight: 1.3 },
    styles: {
      h1: { fontSize: 22, bold: true, margin: [0, 6, 0, 10] },
      h2: { fontSize: 17, bold: true, margin: [0, 12, 0, 6] },
      h3: { fontSize: 14, bold: true, margin: [0, 10, 0, 4] },
      h4: { fontSize: 12, bold: true, margin: [0, 8, 0, 4] },
      p: { margin: [0, 0, 0, 8] },
      list: { margin: [0, 0, 0, 8] },
      table: { margin: [0, 4, 0, 12], fontSize: 10 },
    },
    content: pdfBlocks(lex(markdown)),
  };
}

export function markdownToHtml(markdown: string) {
  return marked.parse(markdown, { gfm: true, async: false });
}
