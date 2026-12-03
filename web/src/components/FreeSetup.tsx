"use client";

import { useEffect, useState } from "react";
import { api, platform } from "@/lib/platform";
import { ProviderLogo } from "./ModelsSettings";
import type { ModelMode, ModelsInfo } from "./types";

const PICKS: { id: string; name: string; why: string; url: string }[] = [
  { id: "google", name: "Gemini", why: "Free every day", url: "https://aistudio.google.com/apikey" },
  { id: "groq", name: "Groq", why: "Free and very fast", url: "https://console.groq.com/keys" },
  { id: "openrouter", name: "OpenRouter", why: "Free models, one click", url: "" },
  { id: "cerebras", name: "Cerebras", why: "Free and fastest", url: "https://cloud.cerebras.ai" },
  { id: "mistral", name: "Mistral", why: "Free plan", url: "https://console.mistral.ai/api-keys" },
  { id: "nvidia", name: "NVIDIA", why: "Free models", url: "https://build.nvidia.com/settings/api-keys" },
];

const MODES: { id: ModelMode; label: string; note: string }[] = [
  { id: "free", label: "Free only", note: "Hugz only uses free models. You never pay anything." },
  { id: "free-first", label: "Free first", note: "Free models first. A paid one only when no free model can help." },
  { id: "any", label: "Any model", note: "Hugz picks the best model you've connected, free or paid." },
];

export function FreeSetup({ models, onChange }: { models: ModelsInfo | null; onChange: (next: ModelsInfo) => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const ready = new Set((models?.providers ?? []).filter((p) => p.ready).map((p) => p.id));
  const freeCount = (models?.models ?? []).filter((m) => m.free).length;

  async function add(raw: string) {
    const k = raw.trim();
    if (k.length < 12 || busy) return;
    setBusy(true);
    setError(null);
    setDone(null);
    const res = await api("/api/keys/detect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: k }) }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      setError(body.error ?? "Couldn't add that key. Try again.");
      return;
    }
    setKey("");
    setDone(`${body.detected.name} connected${body.detected.free ? ` · ${body.detected.free} free models ready` : ""}`);
    onChange({ defaultId: body.defaultId, models: body.models, providers: body.providers, freeReady: body.freeReady });
  }

  async function openRouter() {
    setError(null);
    try {
      onChange((await platform().connectOpenRouter()) as ModelsInfo);
      setDone("OpenRouter connected · free models ready");
    } catch {
      setError("OpenRouter didn't finish connecting. Try again.");
    }
  }

  return (
    <section className="mt-2 overflow-hidden rounded-[26px] border border-mint/25 bg-[radial-gradient(120%_90%_at_0%_0%,rgba(46,230,166,0.13),transparent_60%)] p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-[21px] font-bold tracking-tight">Free AI in 3 clicks</h3>
        {freeCount > 0 && <span className="shrink-0 rounded-full bg-mint/12 px-2.5 py-1 text-[12px] font-medium text-mint">{freeCount} free models ready</span>}
      </div>
      <p className="mt-1 text-[14px] text-muted">Pick one, copy your key, paste it below. Hugz figures out the rest.</p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PICKS.map((p) => {
          const on = ready.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              disabled={on}
              onClick={() => (p.id === "openrouter" ? openRouter() : platform().openExternal(p.url))}
              className={`group flex items-center gap-2.5 rounded-[16px] border px-3 py-2.5 text-left transition-colors ${
                on ? "border-mint/30 bg-mint/[0.06]" : "border-line bg-black/30 hover:border-fg/25 hover:bg-black/50"
              }`}
            >
              <ProviderLogo id={p.id} size={30} />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold leading-tight">{p.name}</span>
                <span className={`block truncate text-[12px] ${on ? "text-mint" : "text-faint"}`}>
                  {on ? "✓ Connected" : p.id === "openrouter" ? "One click" : "Get free key ↗"}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add(key);
        }}
      >
        <input
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (text.trim().length >= 12) {
              e.preventDefault();
              setKey(text.trim());
              void add(text);
            }
          }}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste any key here"
          aria-label="Paste an API key"
          className="h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-line bg-black/50 px-5 font-mono text-[14px] placeholder:font-sans placeholder:text-faint focus:border-mint/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || key.trim().length < 12}
          className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-mint px-5 text-[14.5px] font-semibold text-ink transition-opacity disabled:opacity-40"
        >
          {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-ink border-r-transparent" />}
          {busy ? "Checking" : "Add"}
        </button>
      </form>
      {error && (
        <p className="mt-2 px-2 text-[13px] text-coral" role="alert">
          {error}
        </p>
      )}
      {done && <p className="mt-2 px-2 text-[13px] font-medium text-mint">✓ {done}</p>}
    </section>
  );
}

export function ModeAndFavourites({ models, onModeChange }: { models: ModelsInfo | null; onModeChange?: (mode: ModelMode) => void }) {
  const [mode, setMode] = useState<ModelMode>("free");
  const [favs, setFavs] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let live = true;
    api("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        if (!live || !d?.profile) return;
        if (d.profile.modelMode) setMode(d.profile.modelMode);
        setFavs(d.profile.favouriteModels ?? []);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const save = (patch: Record<string, unknown>) =>
    api("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => null);

  const pick = (m: ModelMode) => {
    setMode(m);
    onModeChange?.(m);
    void save({ modelMode: m });
  };
  const star = (id: string) => {
    const next = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id].slice(0, 30);
    setFavs(next);
    void save({ favouriteModels: next });
  };

  const list = (models?.models ?? []).filter((m) => m.provider !== "hugz-router");
  const shown = [...list]
    .sort((a, b) => Number(favs.includes(b.id)) - Number(favs.includes(a.id)) || Number(Boolean(b.free)) - Number(Boolean(a.free)))
    .filter((m) => mode !== "free" || m.free || favs.includes(m.id))
    .slice(0, showAll ? 400 : 6);
  const current = MODES.find((m) => m.id === mode)!;

  return (
    <section className="mt-5">
      <p className="px-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Which models can Hugz use?</p>
      <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-full border border-line bg-black/40 p-1" role="radiogroup" aria-label="Which models can Hugz use">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            onClick={() => pick(m.id)}
            className={`h-9 rounded-full text-[13.5px] font-semibold transition-colors ${mode === m.id ? "bg-fg text-ink" : "text-muted hover:text-fg"}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="mt-2 px-2 text-[13px] text-muted">{current.note}</p>

      {list.length > 0 && (
        <>
          <p className="mt-5 px-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Favourites · Hugz Auto tries these first</p>
          <div className="mt-2 flex flex-col gap-1">
            {shown.map((m) => {
              const on = favs.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => star(m.id)}
                  aria-pressed={on}
                  className="flex items-center gap-3 rounded-[14px] px-3 py-2 text-left transition-colors hover:bg-surface-2"
                >
                  <span className={`text-[17px] leading-none ${on ? "text-sun" : "text-faint"}`}>{on ? "★" : "☆"}</span>
                  <ProviderLogo id={m.provider} size={24} />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{m.label}</span>
                  {m.free && <span className="shrink-0 rounded-full bg-mint/12 px-2 py-0.5 text-[11px] font-medium text-mint">Free</span>}
                </button>
              );
            })}
          </div>
          {list.length > 6 && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-1 px-3 text-[13px] text-muted hover:text-fg">
              {showAll ? "Show fewer" : `Show all ${mode === "free" ? "free " : ""}models`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
