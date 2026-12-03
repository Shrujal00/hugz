"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Mascot } from "./Mascot";
import { ProviderLogo } from "./ModelsSettings";
import type { ModelMode, ModelsInfo } from "./types";

const TIER_DOT = { light: "bg-mint", balanced: "bg-sky", smart: "bg-grape" } as const;
const TIER_NAME = { light: "Light", balanced: "Balanced", smart: "Smart" } as const;

const AUTO: { value: string; title: string; sub: string; color: string }[] = [
  { value: "mode:default", title: "Auto", sub: "Follows your setting", color: "mint" },
  { value: "mode:free", title: "Auto · free only", sub: "Never costs a thing", color: "mint" },
  { value: "mode:free-first", title: "Auto · free first", sub: "Paid only if needed", color: "sun" },
  { value: "mode:any", title: "Auto · any model", sub: "Best you've connected", color: "grape" },
];

export function ModelPicker({
  models,
  value,
  disabled,
  defaultMode,
  onPick,
  onOpenSettings,
}: {
  models: ModelsInfo;
  value: string;
  disabled?: boolean;
  defaultMode?: ModelMode;
  onPick: (value: string) => void;
  onOpenSettings?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [freeOnly, setFreeOnly] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    search.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return models.providers
      .filter((p) => p.ready)
      .map((p) => ({
        provider: p,
        items: models.models
          .filter((m) => m.provider === p.id)
          .filter((m) => !freeOnly || m.free)
          .filter((m) => !q || m.label.toLowerCase().includes(q) || p.label.toLowerCase().includes(q))
          .sort((a, b) => Number(Boolean(b.free)) - Number(Boolean(a.free))),
      }))
      .filter((g) => g.items.length);
  }, [models, query, freeOnly]);

  const auto = AUTO.find((a) => a.value === value);
  const picked = models.models.find((m) => m.id === value);
  const freeCount = models.models.filter((m) => m.free).length;
  const pick = (v: string) => {
    setOpen(false);
    setQuery("");
    if (v !== value) onPick(v);
  };
  const autoSub = (a: (typeof AUTO)[number]) =>
    a.value === "mode:default" ? `Your default: ${defaultMode === "any" ? "any" : defaultMode === "free-first" ? "free first" : "free only"}` : a.sub;

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-9 max-w-[240px] shrink-0 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] transition-colors disabled:opacity-50 ${
          open ? "border-fg/30 bg-surface-3" : "border-line bg-surface-2 hover:border-fg/20"
        }`}
      >
        {picked ? <ProviderLogo id={picked.provider} size={24} /> : <Mascot color={auto?.color ?? "mint"} shape="circle" size={24} alive={false} />}
        <span className="hidden min-w-0 truncate font-medium sm:block">{picked ? picked.label : auto?.title ?? value}</span>
        {picked?.free && <span className="hidden shrink-0 sm:inline rounded-full bg-mint/12 px-1.5 text-[10.5px] font-semibold text-mint">Free</span>}
        <svg viewBox="0 0 12 12" className={`h-3 w-3 shrink-0 text-faint transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-[44px] z-40 flex max-h-[min(560px,75dvh)] w-[min(400px,92vw)] flex-col overflow-hidden rounded-[22px] border border-line bg-surface-2 shadow-[0_30px_80px_-24px_rgba(0,0,0,0.95)] [animation:hugz-sheet_240ms_cubic-bezier(0.2,0.9,0.2,1)_both]"
        >
          <div className="shrink-0 border-b border-line p-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {AUTO.map((a) => {
                const on = value === a.value;
                return (
                  <button
                    key={a.value}
                    type="button"
                    role="option"
                    aria-selected={on}
                    onClick={() => pick(a.value)}
                    className={`flex items-center gap-2.5 rounded-[14px] border p-2.5 text-left transition-colors ${
                      on ? "border-mint/40 bg-mint/[0.07]" : "border-transparent bg-black/25 hover:bg-black/45"
                    }`}
                  >
                    <Mascot color={a.color} shape="circle" size={26} alive={on} />
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold">{a.title}</span>
                      <span className="block truncate text-[11.5px] text-faint">{autoSub(a)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <label className="relative flex-1">
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                  <circle cx="9" cy="9" r="5.5" />
                  <path d="M13.5 13.5L17 17" />
                </svg>
                <input
                  ref={search}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${models.models.length} models`}
                  aria-label="Search models"
                  className="h-9 w-full rounded-full border border-line bg-black/40 pl-9 pr-3 text-[13px] placeholder:text-faint focus:border-fg/40 focus:outline-none"
                />
              </label>
              <button
                type="button"
                aria-pressed={freeOnly}
                onClick={() => setFreeOnly((v) => !v)}
                className={`h-9 shrink-0 rounded-full border px-3 text-[12.5px] font-semibold transition-colors ${
                  freeOnly ? "border-mint/50 bg-mint/12 text-mint" : "border-line text-muted hover:text-fg"
                }`}
              >
                Free · {freeCount}
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
            {groups.map(({ provider, items }) => (
              <div key={provider.id} className="mb-1">
                <p className="flex items-center gap-2 px-2.5 pb-1 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">
                  <ProviderLogo id={provider.id} size={18} />
                  {provider.label}
                </p>
                {items.map((m) => {
                  const on = m.id === value;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="option"
                      aria-selected={on}
                      onClick={() => pick(m.id)}
                      className={`flex w-full items-center gap-2.5 rounded-[12px] px-2.5 py-2 text-left transition-colors ${on ? "bg-surface-3" : "hover:bg-black/35"}`}
                    >
                      {m.tier && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TIER_DOT[m.tier]}`} title={TIER_NAME[m.tier]} />}
                      <span className="min-w-0 flex-1 truncate text-[13.5px]">{m.label}</span>
                      {m.free && <span className="shrink-0 rounded-full bg-mint/12 px-2 py-0.5 text-[10.5px] font-semibold text-mint">Free</span>}
                      {on && <span className="shrink-0 text-[13px] text-mint">✓</span>}
                    </button>
                  );
                })}
              </div>
            ))}
            {!groups.length && <p className="px-3 py-8 text-center text-[13px] text-muted">{query ? `No model matches “${query}”.` : "Connect a model in Settings → Models."}</p>}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line px-3.5 py-2.5 text-[11.5px] text-faint">
            <span className="flex items-center gap-3">
              {(["light", "balanced", "smart"] as const).map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <i className={`h-1.5 w-1.5 rounded-full ${TIER_DOT[t]}`} />
                  {TIER_NAME[t]}
                </span>
              ))}
            </span>
            {onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
                className="font-semibold text-muted hover:text-fg"
              >
                Add models →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
