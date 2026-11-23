"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/platform";
import { HUG_COLORS, HUG_COLOR_NAMES, HUG_SHAPES, type HugColor, type HugShape } from "@/lib/palette";
import { Mascot } from "./Mascot";
import type { AgentRow } from "./types";

const NAMES = ["Leena", "Ravi", "Momo", "Pip", "Juno", "Kiki", "Bo", "Nova", "Taro", "Zuzu", "Mira", "Otto"];
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function HugzSheet({
  agent,
  onClose,
  onSaved,
}: {
  agent?: AgentRow | null;
  onClose: () => void;
  onSaved: (agent: AgentRow) => void;
}) {
  const editing = Boolean(agent);
  const [name, setName] = useState(agent?.name ?? "");
  const [color, setColor] = useState<HugColor>((agent?.color as HugColor) ?? pick(HUG_COLOR_NAMES));
  const [shape, setShape] = useState<HugShape>((agent?.shape as HugShape) ?? pick(HUG_SHAPES));
  const [bounce, setBounce] = useState(0);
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

  const choose = (next: { color?: HugColor; shape?: HugShape }) => {
    if (next.color) setColor(next.color);
    if (next.shape) setShape(next.shape);
    setBounce((n) => n + 1);
  };

  const surprise = () => {
    setName(pick(NAMES.filter((n) => n !== name)));
    choose({ color: pick(HUG_COLOR_NAMES.filter((c) => c !== color)), shape: pick(HUG_SHAPES.filter((s) => s !== shape)) });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give your Hugz a name.");
      nameRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    const res = await api(editing ? `/api/agents/${agent!.id}` : "/api/agents", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed, color, shape }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      setError(body.error ?? "Couldn't save your Hugz. Try again.");
      return;
    }
    onSaved(body.agent as AgentRow);
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/70 transition-opacity duration-200 sm:items-center sm:p-6 ${
        closing ? "opacity-0" : "[animation:hugz-fade_200ms_ease_both]"
      }`}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hugz-sheet-title"
    >
      <form
        onSubmit={submit}
        className={`relative w-full max-w-[520px] overflow-hidden rounded-t-[30px] border border-line bg-surface shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)] transition-transform duration-200 sm:rounded-[30px] ${
          closing ? "translate-y-6" : "[animation:hugz-sheet_420ms_cubic-bezier(0.2,0.9,0.2,1)_both]"
        }`}
      >
        <div
          className="relative flex flex-col items-center px-6 pb-6 pt-8"
          style={{ background: `radial-gradient(70% 90% at 50% 0%, ${HUG_COLORS[color].fill}2e, transparent 70%)` }}
        >
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-fg"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
          <p id="hugz-sheet-title" className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">
            {editing ? "Edit Hugz" : "New Hugz"}
          </p>
          <div key={bounce} className={bounce ? "hugz-squish mt-4" : "hugz-drop mt-4"}>
            <div className="[animation:hugz-bob_3s_ease-in-out_infinite]">
              <Mascot color={color} shape={shape} size={132} />
            </div>
          </div>
          <input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder="Name your Hugz"
            aria-label="Name"
            className="mt-4 w-full max-w-[340px] bg-transparent text-center font-display text-[34px] font-extrabold tracking-tight placeholder:text-faint/70 focus:outline-none"
          />
          <button type="button" onClick={surprise} className="mt-1 rounded-full px-3 py-1 text-[13px] font-medium text-muted transition-colors hover:bg-surface-3 hover:text-fg">
            Surprise me
          </button>
        </div>

        <div className="px-6 pb-6 sm:px-8">
          <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Shape</p>
          <div className="grid grid-cols-6 gap-2">
            {HUG_SHAPES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => choose({ shape: s })}
                aria-label={s}
                aria-pressed={shape === s}
                className={`grid aspect-square place-items-center rounded-2xl border transition-[border-color,background-color,transform] duration-200 active:scale-95 ${
                  shape === s ? "border-fg/70 bg-surface-3" : "border-line bg-surface-2/60 hover:border-[#3a3a42]"
                }`}
              >
                <Mascot color={color} shape={s} size={34} alive={false} />
              </button>
            ))}
          </div>

          <p className="mb-2.5 mt-5 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Colour</p>
          <div className="flex flex-wrap gap-2.5">
            {HUG_COLOR_NAMES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => choose({ color: c })}
                aria-label={c}
                aria-pressed={color === c}
                className={`grid h-10 w-10 place-items-center rounded-full transition-transform duration-200 hover:scale-110 active:scale-95 ${
                  color === c ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : ""
                }`}
                style={{ background: HUG_COLORS[c].fill }}
              >
                {color === c && (
                  <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="#0a0a0a" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3.5 8.5l3 3 6-7" />
                  </svg>
                )}
              </button>
            ))}
          </div>

          <p className="min-h-[1.5em] pt-4 text-[13.5px] text-coral" role="alert">
            {error}
          </p>
          <button
            type="submit"
            disabled={busy}
            className="mt-1 flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[#f2f2f3] text-[16px] font-semibold text-ink transition-[background-color,transform] hover:bg-white active:scale-[0.98] disabled:opacity-60"
          >
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-r-transparent" />}
            {editing ? "Save changes" : `Create ${name.trim() || "Hugz"}`}
          </button>
          {!editing && (
            <p className="mt-3 text-center text-[13px] text-muted">Next, tell your new Hugz its job in the chat.</p>
          )}
        </div>
      </form>
    </div>
  );
}
