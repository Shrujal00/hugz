"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/platform";
import { Mascot } from "./Mascot";
import type { AgentRow, GroupRow } from "./types";

export function GroupSheet({
  agents,
  group,
  onClose,
  onSaved,
  onNewHugz,
}: {
  agents: AgentRow[];
  group?: GroupRow | null;
  onClose: () => void;
  onSaved: (group: GroupRow) => void;
  onNewHugz: () => void;
}) {
  const editing = Boolean(group);
  const [name, setName] = useState(group?.name ?? "");
  const [members, setMembers] = useState<string[]>(group?.memberIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const close = () => {
    setClosing(true);
    window.setTimeout(onClose, 200);
  };

  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const toggle = (id: string) =>
    setMembers((list) => (list.includes(id) ? list.filter((m) => m !== id) : list.length >= 6 ? list : [...list, id]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError("Give the group a name.");
    if (members.length === 0) return setError("Pick at least one Hugz.");
    setBusy(true);
    setError(null);
    const res = await api(editing ? `/api/groups/${group!.id}` : "/api/groups", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), memberIds: members }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setError(body.error ?? "Couldn't save the group. Try again.");
    onSaved(body.group as GroupRow);
  }

  const chosen = agents.filter((a) => members.includes(a.id));

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/70 transition-opacity duration-200 sm:items-center sm:p-6 ${
        closing ? "opacity-0" : "[animation:hugz-fade_200ms_ease_both]"
      }`}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-sheet-title"
    >
      <form
        onSubmit={submit}
        className={`relative flex max-h-[90dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[30px] border border-line bg-surface shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)] transition-transform duration-200 sm:rounded-[30px] ${
          closing ? "translate-y-6" : "[animation:hugz-sheet_420ms_cubic-bezier(0.2,0.9,0.2,1)_both]"
        }`}
      >
        <div className="shrink-0 px-6 pt-7 sm:px-8">
          <p id="group-sheet-title" className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
            {editing ? "Edit group" : "New group"}
          </p>
          <div className="mt-4 flex h-[72px] items-center">
            {chosen.length === 0 ? (
              <span className="grid h-14 w-14 place-items-center rounded-full border border-dashed border-line text-[22px] text-faint">#</span>
            ) : (
              chosen.map((a, i) => (
                <span key={a.id} className="hugz-drop -ml-3 first:ml-0" style={{ zIndex: 10 - i }}>
                  <span className="block rounded-full bg-surface p-1">
                    <Mascot color={a.color} shape={a.shape} size={52} />
                  </span>
                </span>
              ))
            )}
          </div>
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Group name, like Trip planning"
            aria-label="Group name"
            className="mt-3 w-full bg-transparent font-display text-[28px] font-extrabold tracking-tight placeholder:text-faint/70 focus:outline-none"
          />
          <p className="mt-1 text-[14px] text-muted">Tag Hugz with @name in the chat. They can tag each other to hand off work.</p>
          <p className="mb-2 mt-5 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Members · {members.length}/6</p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 sm:px-8">
          {agents.length === 0 ? (
            <button type="button" onClick={onNewHugz} className="w-full rounded-2xl border border-dashed border-line p-5 text-[14px] text-muted hover:text-fg">
              You don&apos;t have any Hugz yet. Create one first →
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              {agents.map((a) => {
                const on = members.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => toggle(a.id)}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                      on ? "border-fg/40 bg-surface-3" : "border-line bg-surface-2/50 hover:border-[#34343c]"
                    }`}
                  >
                    <Mascot color={a.color} shape={a.shape} size={36} alive={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{a.name}</span>
                      <span className="block truncate text-[12.5px] text-muted">{a.job || "No job yet"}</span>
                    </span>
                    <span className={`grid h-6 w-6 place-items-center rounded-full border transition-colors ${on ? "border-mint bg-mint" : "border-line"}`}>
                      {on && (
                        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="#0a0a0a" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5l3 3 6-7" />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="shrink-0 px-6 pb-6 sm:px-8">
          <p className="min-h-[1.5em] pt-3 text-[13.5px] text-coral" role="alert">
            {error}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="mt-1 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[#f2f2f3] text-[16px] font-semibold text-ink transition-[background-color,transform] hover:bg-white active:scale-[0.98] disabled:opacity-60"
          >
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-r-transparent" />}
            {editing ? "Save group" : "Create group"}
          </button>
        </div>
      </form>
    </div>
  );
}
