import { z } from "zod";

export const slideSchema = z.object({
  layout: z.enum(["title", "section", "bullets", "twoColumn", "quote", "table", "stats"]).describe("title: cover slide. section: divider. bullets: title + points. twoColumn: two lists side by side. quote: one big quote. table: rows of cells. stats: 2-4 big numbers."),
  title: z.string().max(140).optional(),
  subtitle: z.string().max(240).optional(),
  bullets: z.array(z.string().max(300)).max(10).optional(),
  leftTitle: z.string().max(80).optional(),
  left: z.array(z.string().max(240)).max(8).optional(),
  rightTitle: z.string().max(80).optional(),
  right: z.array(z.string().max(240)).max(8).optional(),
  quote: z.string().max(400).optional(),
  author: z.string().max(80).optional(),
  table: z.array(z.array(z.string().max(120)).max(8)).max(14).optional().describe("First row is the header."),
  stats: z.array(z.object({ value: z.string().max(16), label: z.string().max(60) })).max(4).optional(),
  notes: z.string().max(1500).optional().describe("Speaker notes."),
});
export type Slide = z.infer<typeof slideSchema>;

export const deckSchema = z.object({
  theme: z.enum(["light", "dark"]).default("light"),
  accent: z.enum(["coral", "sun", "mint", "sky", "grape", "pink", "orange"]).default("grape"),
  slides: z.array(slideSchema).min(1).max(60),
});
export type Deck = z.infer<typeof deckSchema>;

export const cellValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export const sheetSchema = z.object({
  name: z.string().min(1).max(31),
  rows: z.array(z.array(cellValue).max(60)).max(2000).describe('Rows of cells. A string starting with "=" is a formula, e.g. "=SUM(B2:B9)".'),
  header: z.boolean().default(true).describe("Style the first row as a header."),
});
export type SheetSpec = z.infer<typeof sheetSchema>;

export type TextSpec = { text: string };
export type MarkdownSpec = { markdown: string };
