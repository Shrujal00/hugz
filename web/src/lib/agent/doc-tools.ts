import "server-only";
import { tool } from "ai";
import { z } from "zod";
import { DOC_INFO, DOC_KINDS } from "@/lib/docs/kinds";
import { DocError, editSchema, readAsText } from "@/lib/docs/engine";
import { deckSchema, sheetSchema } from "@/lib/docs/specs";
import { createDoc, editDoc, getDoc, listDocs, stateOf, summary } from "@/lib/docs/store";

const fail = (e: unknown) => {
  if (e instanceof DocError) return { error: e.message };
  if (e instanceof z.ZodError) return { error: `That input isn't valid: ${e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}` };
  throw e;
};

export function docTools(userId: string, chatId: string) {
  return {
    createDocument: tool({
      description:
        "Make a new file the user can open and download: Word (docx), Excel (xlsx), PowerPoint (pptx), PDF, Markdown (md) or a web page (html). It appears as a card in the chat. Give it a clear name. Fill only the field for its kind: markdown for docx, pdf and md; html for html; sheets for xlsx; deck for pptx.",
      inputSchema: z.object({
        kind: z.enum(DOC_KINDS),
        name: z.string().min(1).max(80).describe('File name without extension, e.g. "Goa trip budget"'),
        markdown: z.string().optional().describe("For docx, pdf and md: the content in Markdown (headings, lists, tables, bold, links)."),
        html: z.string().optional().describe("For html: a complete HTML page with inline CSS and JS. It opens in a sandbox, so it can't reach the user's account."),
        sheets: z.array(sheetSchema).min(1).max(20).optional().describe("For xlsx."),
        deck: deckSchema.optional().describe("For pptx. Mix layouts: start with a title slide, keep bullets short (max 6), use stats/table/twoColumn where they fit."),
      }),
      execute: async ({ kind, name, markdown, html, sheets, deck }) => {
        try {
          const spec =
            kind === "xlsx" ? (sheets ? { sheets } : null)
            : kind === "pptx" ? (deck ? deckSchema.parse(deck) : null)
            : kind === "html" ? (html ? { text: html } : null)
            : kind === "md" ? (markdown ? { text: markdown } : null)
            : markdown ? { markdown } : null;
          if (!spec) throw new DocError(`A ${DOC_INFO[kind].label} file needs ${kind === "xlsx" ? "sheets" : kind === "pptx" ? "deck" : kind === "html" ? "html" : "markdown"}.`);
          const doc = await createDoc({ userId, chatId, name, kind, origin: "hugz", spec: kind === "xlsx" ? null : spec, data: kind === "xlsx" ? await (await import("@/lib/docs/render")).renderXlsx(sheets!) : undefined });
          return { ...summary(doc), status: "created" };
        } catch (e) {
          return fail(e);
        }
      },
    }),

    readDocument: tool({
      description: "Read a file's content before answering about it or editing it: text of Word, PDF (with form fields), Markdown and HTML; every cell of Excel with its address; every slide of PowerPoint.",
      inputSchema: z.object({ documentId: z.uuid() }),
      execute: async ({ documentId }) => {
        const doc = await getDoc(userId, documentId);
        if (!doc) return { error: "That file doesn't exist or isn't yours." };
        try {
          return { ...summary(doc), content: await readAsText(stateOf(doc)) };
        } catch (e) {
          return fail(e);
        }
      },
    }),

    editDocument: tool({
      description:
        "Change a file. Every edit saves a new version the user can undo. Read the file first. Text files and Word: replaceText, append, rewrite. Excel: setCells, appendRows, addSheet, deleteRows, formatCells, replaceText. Hugz decks: setSlide, addSlide, deleteSlide, moveSlide, setDeckStyle, replaceText (uploaded decks: replaceText only). PDF: fillForm, addText, deletePages, rotatePages, mergePdf, append, rewrite. For uploaded Word and PowerPoint files prefer replaceText so their formatting stays.",
      inputSchema: z.object({
        documentId: z.uuid(),
        edits: z.array(editSchema).min(1).max(40),
        note: z.string().max(120).optional().describe('A few words on what changed, e.g. "Added March expenses"'),
      }),
      execute: async ({ documentId, edits, note }) => {
        try {
          const { doc, changes } = await editDoc(userId, documentId, edits, note);
          return { ...summary(doc), status: "edited", changes };
        } catch (e) {
          return fail(e);
        }
      },
    }),

    listDocuments: tool({
      description: "List files: the ones in this chat, or every file the user has.",
      inputSchema: z.object({ scope: z.enum(["chat", "all"]).default("chat") }),
      execute: async ({ scope }) => ({ documents: (await listDocs(userId, scope === "chat" ? chatId : undefined, 40)).map((d) => ({ ...d, updatedAt: d.updatedAt.toISOString() })) }),
    }),
  };
}
