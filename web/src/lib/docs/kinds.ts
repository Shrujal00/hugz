export const DOC_KINDS = ["docx", "xlsx", "pptx", "pdf", "md", "html"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DOC_INFO: Record<DocKind, { label: string; ext: string; mime: string }> = {
  docx: { label: "Word", ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xlsx: { label: "Excel", ext: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pptx: { label: "PowerPoint", ext: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  pdf: { label: "PDF", ext: "pdf", mime: "application/pdf" },
  md: { label: "Markdown", ext: "md", mime: "text/markdown; charset=utf-8" },
  html: { label: "HTML", ext: "html", mime: "text/html; charset=utf-8" },
};

export function kindFromName(name: string): DocKind | "csv" | "txt" | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext === "markdown") return "md";
  if (ext === "htm") return "html";
  if (ext === "csv" || ext === "txt") return ext;
  return (DOC_KINDS as readonly string[]).includes(ext) ? (ext as DocKind) : null;
}

export function fileName(name: string, kind: DocKind) {
  const base = name.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\.(docx|xlsx|pptx|pdf|md|markdown|html?|csv|txt)$/i, "") || "Untitled";
  return `${base}.${DOC_INFO[kind].ext}`;
}
