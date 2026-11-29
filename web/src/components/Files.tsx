"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, platform } from "@/lib/platform";

export type DocRef = { id: string; name: string; kind: string; version?: number };
type Version = { version: number; note: string; createdAt: string };

const KIND_STYLE: Record<string, { tag: string; bg: string; fg: string; label: string }> = {
  docx: { tag: "W", bg: "#2F6FDB", fg: "#fff", label: "Word" },
  xlsx: { tag: "X", bg: "#1E9E62", fg: "#fff", label: "Excel" },
  pptx: { tag: "P", bg: "#E1622F", fg: "#fff", label: "PowerPoint" },
  pdf: { tag: "PDF", bg: "#E5484D", fg: "#fff", label: "PDF" },
  md: { tag: "MD", bg: "#3A3A42", fg: "#f6f5f8", label: "Markdown" },
  html: { tag: "</>", bg: "#7C5CFA", fg: "#fff", label: "Web page" },
};

export const ATTACH_RE = /^\[Attached: (.+?) · id ([0-9a-f-]{36})\]$/gm;

export function attachmentLine(d: DocRef) {
  return `[Attached: ${d.name} · id ${d.id}]`;
}

export function splitAttachments(text: string) {
  const files: DocRef[] = [];
  for (const m of text.matchAll(ATTACH_RE)) {
    const name = m[1];
    files.push({ id: m[2], name, kind: name.split(".").pop()?.toLowerCase() ?? "" });
  }
  return { files, text: text.replace(ATTACH_RE, "").trim() };
}

export function KindTile({ kind, size = 40 }: { kind: string; size?: number }) {
  const k = KIND_STYLE[kind] ?? KIND_STYLE.md;
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[10px] font-display font-extrabold"
      style={{ width: size, height: size, background: k.bg, color: k.fg, fontSize: k.tag.length > 1 ? size * 0.3 : size * 0.46 }}
    >
      {k.tag}
    </span>
  );
}

const ViewerContext = createContext<(doc: DocRef) => void>(() => {});
export const useOpenDoc = () => useContext(ViewerContext);

export function DocViewerProvider({ children }: { children: React.ReactNode }) {
  const [doc, setDoc] = useState<DocRef | null>(null);
  return (
    <ViewerContext.Provider value={setDoc}>
      {children}
      {doc && <DocViewer doc={doc} onClose={() => setDoc(null)} />}
    </ViewerContext.Provider>
  );
}

export async function downloadDoc(doc: DocRef, version?: number) {
  const res = await api(`/api/files/${doc.id}${version ? `?v=${version}` : ""}`);
  if (!res.ok) throw new Error("Couldn't download that file.");
  const blob = await res.blob();
  const header = res.headers.get("Content-Disposition") ?? "";
  const name = decodeURIComponent(header.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? doc.name);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function DocCard({ doc, title, detail }: { doc: DocRef; title: string; detail?: string }) {
  const open = useOpenDoc();
  const [busy, setBusy] = useState(false);
  const k = KIND_STYLE[doc.kind] ?? KIND_STYLE.md;
  return (
    <div className="flex w-full max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 [animation:hugz-rise_420ms_cubic-bezier(0.2,0.9,0.2,1)_both]">
      <button type="button" onClick={() => open(doc)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open ${doc.name}`}>
        <KindTile kind={doc.kind} />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold">{doc.name}</span>
          <span className="block truncate text-[12.5px] text-muted">
            {title} · {k.label}
            {doc.version && doc.version > 1 ? ` · version ${doc.version}` : ""}
            {detail ? ` · ${detail}` : ""}
          </span>
        </span>
      </button>
      <button type="button" onClick={() => open(doc)} className="h-9 shrink-0 rounded-full bg-surface-3 px-3.5 text-[13px] font-semibold hover:bg-[#2a2a30]">
        Open
      </button>
      <button
        type="button"
        aria-label={`Download ${doc.name}`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await downloadDoc(doc).catch(() => {});
          setBusy(false);
        }}
        className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 hover:bg-[#2a2a30] disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
      </button>
    </div>
  );
}

export function DocChip({ doc, onRemove }: { doc: DocRef; onRemove?: () => void }) {
  const open = useOpenDoc();
  return (
    <span className="inline-flex max-w-[260px] items-center gap-2 rounded-xl border border-line bg-surface py-1.5 pl-1.5 pr-2 text-[13px]">
      <button type="button" onClick={() => open(doc)} className="flex min-w-0 items-center gap-2" aria-label={`Open ${doc.name}`}>
        <KindTile kind={doc.kind} size={26} />
        <span className="truncate">{doc.name}</span>
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove ${doc.name}`} className="grid size-5 place-items-center rounded-full text-muted hover:bg-surface-3 hover:text-fg">
          ×
        </button>
      )}
    </span>
  );
}

function DocViewer({ doc, onClose }: { doc: DocRef; onClose: () => void }) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [stamp, setStamp] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const base = platform().apiBase;

  const loadVersions = useCallback(async () => {
    const r = await api(`/api/files/${doc.id}/versions`).catch(() => null);
    if (r?.ok) setVersions(((await r.json()) as { versions: Version[] }).versions);
  }, [doc.id]);

  useEffect(() => {
    queueMicrotask(loadVersions);
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loadVersions, onClose]);

  const latest = versions[0]?.version;

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/70 p-3 backdrop-blur-sm md:p-8 [animation:hugz-fade_200ms_ease-out]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={doc.name} className="flex w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-line bg-surface [animation:hugz-rise_320ms_cubic-bezier(0.2,0.9,0.2,1)_both]">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <KindTile kind={doc.kind} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{doc.name}</p>
            <p className="text-[12.5px] text-muted">{latest ? `Version ${latest}` : " "}</p>
          </div>
          <button type="button" onClick={() => downloadDoc(doc).catch(() => {})} className="h-9 rounded-full bg-fg px-4 text-[13px] font-semibold text-ink">
            Download
          </button>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-surface-3 text-lg hover:bg-[#2a2a30]">
            ×
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          <iframe
            key={stamp}
            title={`Preview of ${doc.name}`}
            src={`${base}/api/files/${doc.id}/preview?t=${stamp}`}
            sandbox={doc.kind === "html" ? "allow-scripts allow-popups allow-forms allow-modals" : doc.kind === "pdf" ? undefined : ""}
            className="min-h-0 flex-1 bg-[#f4f4f6]"
          />
          {versions.length > 1 && (
            <aside className="hidden w-64 shrink-0 flex-col border-l border-line md:flex">
              <p className="px-4 pb-2 pt-4 text-[12px] font-semibold uppercase tracking-wide text-faint">Versions</p>
              <ol className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {versions.map((v) => (
                  <li key={v.version} className="group rounded-xl px-2 py-2 hover:bg-surface-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13.5px] font-semibold">Version {v.version}</span>
                      <span className="text-[11.5px] text-faint">{new Date(v.createdAt).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })}</span>
                    </div>
                    <p className="text-[12.5px] leading-snug text-muted">{v.note || "Changed"}</p>
                    <div className="mt-1.5 flex gap-1.5">
                      <button type="button" onClick={() => downloadDoc(doc, v.version).catch(() => {})} className="rounded-full bg-surface-3 px-2.5 py-1 text-[12px] hover:bg-[#2a2a30]">
                        Download
                      </button>
                      {v.version !== latest && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await api(`/api/files/${doc.id}/versions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: v.version }) });
                            if (r.ok) {
                              setNote(`Restored version ${v.version}`);
                              setStamp((s) => s + 1);
                              await loadVersions();
                            }
                          }}
                          className="rounded-full bg-surface-3 px-2.5 py-1 text-[12px] hover:bg-[#2a2a30]"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {note && <p className="border-t border-line px-4 py-2.5 text-[12.5px] text-mint">{note}</p>}
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

export async function uploadFile(file: File, chatId: string): Promise<DocRef> {
  const form = new FormData();
  form.set("file", file);
  form.set("chatId", chatId);
  const r = await api("/api/files", { method: "POST", body: form });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(body.error ?? "Couldn't upload that file.");
  return body.document as DocRef;
}

export const ACCEPT = ".docx,.xlsx,.pptx,.pdf,.md,.markdown,.txt,.html,.htm,.csv";
