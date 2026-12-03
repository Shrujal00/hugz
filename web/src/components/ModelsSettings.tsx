"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api, platform } from "@/lib/platform";
import { ClaudeCodeCard } from "./ClaudeCodeCard";
import { FreeSetup, ModeAndFavourites } from "./FreeSetup";
import { YouSettings } from "./YouSettings";
import type { ModelMode, ModelsInfo } from "./types";

type Provider = ModelsInfo["providers"][number];

const FEATURED = ["hugz-router", "anthropic", "openai", "google", "openrouter", "xai", "deepseek", "mistral", "groq", "nous"];

export function ProviderLogo({ id, size = 40 }: { id: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[12px] border border-white/[0.07] bg-[#18181c]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span
        className="block bg-contain bg-center bg-no-repeat"
        style={{ width: size * 0.55, height: size * 0.55, backgroundImage: `url(/logos/providers/${id}.svg)` }}
      />
    </span>
  );
}

export function ModelsSettings({
  initialTab = "models",
  onProfileSaved,
  onModeChange,
  models,
  onChange,
  onClose,
  onEngineChange,
}: {
  initialTab?: "models" | "you";
  onProfileSaved?: (p: { name: string }) => void;
  onModeChange?: (mode: ModelMode) => void;
  models: ModelsInfo | null;
  onChange: (next: ModelsInfo) => void;
  onClose: () => void;
  onEngineChange: () => void;
}) {
  const claudeCode = platform().claudeCode;
  const [closing, setClosing] = useState(false);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<"models" | "you">(initialTab);

  const close = () => {
    setClosing(true);
    window.setTimeout(onClose, 220);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const providers = useMemo(() => models?.providers ?? [], [models]);
  const anyReady = providers.some((p) => p.ready);
  const { connected, rest } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (p: Provider) => !q || p.label.toLowerCase().includes(q) || p.blurb.toLowerCase().includes(q);
    const rank = (p: Provider) => {
      const i = FEATURED.indexOf(p.id);
      return i === -1 ? FEATURED.length : i;
    };
    const sorted = providers
      .filter(match)
      .sort((a, b) => Number(Boolean(b.freeTier)) - Number(Boolean(a.freeTier)) || rank(a) - rank(b) || (b.freeModels ?? 0) - (a.freeModels ?? 0) || a.label.localeCompare(b.label));
    return { connected: sorted.filter((p) => p.ready), rest: sorted.filter((p) => !p.ready) };
  }, [providers, query]);

  const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/70 transition-opacity duration-200 sm:items-center sm:p-6 ${
        closing ? "opacity-0" : "opacity-100 [animation:hugz-fade_200ms_ease_both]"
      }`}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="models-title"
    >
      <div
        className={`relative flex max-h-[92dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[30px] border border-line bg-surface shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)] transition-transform duration-200 sm:max-h-[88dvh] sm:rounded-[30px] ${
          closing ? "translate-y-6" : "[animation:hugz-sheet_420ms_cubic-bezier(0.2,0.9,0.2,1)_both]"
        }`}
      >
        <div className="shrink-0 px-6 pb-4 pt-6 sm:px-8 sm:pt-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Settings</p>
              <h2 id="models-title" className="mt-1.5 flex gap-5 font-display text-[32px] font-extrabold leading-none tracking-tight" role="tablist">
                {(["models", "you"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={`transition-colors ${tab === t ? "text-fg" : "text-faint hover:text-muted"}`}
                  >
                    {t === "models" ? "Models" : "You"}
                  </button>
                ))}
              </h2>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close settings"
              className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <p className="mt-3 max-w-[480px] text-[15px] leading-relaxed text-muted">
            {tab === "you"
              ? "Your name, your details and your defaults."
              : anyReady
              ? "Your Hugz are ready to think. Add another free key any time to get more free use."
              : "Give your Hugz a brain for free. It takes three clicks."}
          </p>

        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-8">
          {tab === "you" && <YouSettings onSaved={onProfileSaved} onModeChange={onModeChange} />}
          {tab === "models" && !query && <FreeSetup models={models} onChange={onChange} />}
          {tab === "models" && !query && <ModeAndFavourites models={models} onModeChange={onModeChange} />}
          {tab === "models" && claudeCode && !query && <ClaudeCodeCard controls={claudeCode} onEngineChange={onEngineChange} />}

          {tab === "models" && !models && <p className="py-10 text-center text-muted">Loading…</p>}

          {tab === "models" && connected.length > 0 && <SectionLabel>Connected</SectionLabel>}
          <div className={`flex flex-col gap-2 ${tab === "models" ? "" : "hidden"}`}>
            {connected.map((p, i) => (
              <ProviderRow key={p.id} provider={p} index={i} open={openId === p.id} onToggle={() => toggle(p.id)} onChange={onChange} />
            ))}
          </div>

          {tab === "models" && (rest.length > 0 || query) && <SectionLabel>{query ? "Results" : "More services (free and paid)"}</SectionLabel>}
          <label className={`relative mb-3 mt-1 block ${tab === "models" ? "" : "hidden"}`}>
            <svg
              viewBox="0 0 20 20"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
            >
              <circle cx="9" cy="9" r="5.5" />
              <path d="M13.5 13.5L17 17" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${providers.length || 30} providers`}
              aria-label="Search providers"
              className="h-11 w-full rounded-full border-[1.5px] border-line bg-black/40 pl-11 pr-4 text-[14.5px] placeholder:text-faint focus:border-fg/50 focus:outline-none"
            />
          </label>
          <div className={`flex flex-col gap-2 ${tab === "models" ? "" : "hidden"}`}>
            {rest.map((p, i) => (
              <ProviderRow
                key={p.id}
                provider={p}
                index={connected.length + i}
                open={openId === p.id}
                onToggle={() => toggle(p.id)}
                onChange={onChange}
              />
            ))}
          </div>
          {tab === "models" && models && connected.length + rest.length === 0 && (
            <p className="py-10 text-center text-[14px] text-muted">No provider matches “{query}”.</p>
          )}
        </div>

        <p className="flex shrink-0 items-center gap-2 border-t border-line px-6 py-3.5 text-[12.5px] text-faint sm:px-8">
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.6}>
            <rect x="3" y="7" width="10" height="7" rx="2" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
          </svg>
          {tab === "you" ? "Only your Hugz read these details. They never leave your account." : "Keys are checked with the provider, encrypted, and only used for your own Hugz."}
        </p>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2.5 mt-6 px-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint first:mt-2">{children}</p>;
}

function ProviderRow({
  provider,
  index,
  open,
  onToggle,
  onChange,
}: {
  provider: Provider;
  index: number;
  open: boolean;
  onToggle: () => void;
  onChange: (next: ModelsInfo) => void;
}) {
  const [key, setKey] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [justSaved, setJustSaved] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isOpenRouter = provider.id === "openrouter";
  const isRouter = provider.id === "hugz-router";
  const keys = provider.keys ?? (provider.last4 ? [provider.last4] : []);

  useEffect(() => {
    if (open && !isOpenRouter) inputRef.current?.focus();
  }, [open, isOpenRouter]);

  const celebrate = (next: ModelsInfo) => {
    onChange(next);
    setKey("");
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2200);
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await api(`/api/keys/${provider.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: key.trim(), add: provider.source === "yours" && !isRouter, ...(isRouter ? { url: url.trim() } : {}) }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res || !res.ok) {
      setError(body.error ?? "Couldn't save the key. Try again.");
      setShake((n) => n + 1);
      return;
    }
    celebrate(body as ModelsInfo);
    onToggle();
  }

  async function connectOpenRouter() {
    setBusy(true);
    setError(null);
    try {
      celebrate((await platform().connectOpenRouter()) as ModelsInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OpenRouter didn't finish the sign-in. Try again.");
      setShake((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  async function remove(last4?: string) {
    setBusy(true);
    const res = await api(`/api/keys/${provider.id}${last4 ? `?last4=${encodeURIComponent(last4)}` : ""}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (res?.ok) onChange(await res.json());
  }

  return (
    <div
      className={`hugz-rise overflow-hidden rounded-[20px] border transition-colors ${
        open ? "border-[#3a3a42] bg-surface-2" : "border-line bg-surface-2/50 hover:border-[#34343c] hover:bg-surface-2/80"
      }`}
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3.5 px-4 py-3 text-left">
        <span className={justSaved ? "hugz-squish" : ""}>
          <ProviderLogo id={provider.id} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[15px] font-semibold">
            {provider.label}
            {provider.freeTier && <span className="rounded-full bg-mint/12 px-1.5 py-px text-[10.5px] font-semibold text-mint">Free</span>}
          </span>
          <span className="block truncate text-[12.5px] text-muted">{provider.blurb}</span>
        </span>
        <Status provider={provider} justSaved={justSaved} />
        <svg
          viewBox="0 0 16 16"
          className={`h-4 w-4 shrink-0 text-faint transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <div key={shake} className={`px-4 pb-4 [animation:hugz-fade_180ms_ease_both] ${shake ? "hugz-shake" : ""}`}>
          {isOpenRouter && provider.source !== "yours" && (
            <button
              type="button"
              onClick={connectOpenRouter}
              disabled={busy}
              className="mb-3 flex h-11 w-full items-center justify-center gap-2.5 rounded-full bg-[#f2f2f3] text-[14.5px] font-semibold text-ink transition-[background-color,transform] hover:bg-white active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink border-r-transparent" />
              ) : (
                <span className="block h-4 w-4 bg-contain bg-center bg-no-repeat invert" style={{ backgroundImage: "url(/logos/providers/openrouter.svg)" }} />
              )}
              {busy ? "Waiting for OpenRouter" : "Connect with OpenRouter"}
            </button>
          )}
          {isRouter && (
            <div className="mb-3 rounded-2xl bg-black/30 p-3.5 text-[13px] leading-relaxed text-muted">
              HugzRoute is a tiny Cloudflare Worker you run on your own free account. It puts your free keys from Groq, Gemini,
              Cerebras, Mistral and others behind one link and always picks a free model that still has quota. Deploy it with the
              steps in <code className="text-fg">router/README.md</code>, then paste its link and token here.
            </div>
          )}
          {keys.length > 0 && !isRouter && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {keys.map((k, i) => (
                <span key={`${k}-${i}`} className="flex items-center gap-1.5 rounded-full bg-black/40 py-1 pl-3 pr-1 font-mono text-[12px] text-muted">
                  ··{k}
                  <button
                    type="button"
                    onClick={() => remove(k)}
                    disabled={busy}
                    aria-label={`Remove key ending ${k}`}
                    className="grid size-5 place-items-center rounded-full hover:bg-coral/20 hover:text-coral"
                  >
                    ×
                  </button>
                </span>
              ))}
              {keys.length > 1 && <span className="self-center text-[12px] text-faint">Hugz takes turns and skips a key that hits its limit</span>}
            </div>
          )}
          {isRouter && (
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://hugz-router.your-name.workers.dev"
              spellCheck={false}
              className="mb-2 h-11 w-full rounded-full border-[1.5px] border-line bg-black/40 px-5 font-mono text-[13.5px] text-fg placeholder:font-sans placeholder:text-faint focus:border-fg/60 focus:outline-none"
            />
          )}
          <form onSubmit={save} className="flex gap-2">
            <input
              ref={inputRef}
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={
                isRouter
                  ? "Router token (ROUTER_TOKEN)"
                  : provider.source === "yours"
                    ? keys.length >= 5
                      ? "Up to 5 keys. Remove one to add another"
                      : "Add another key"
                    : `Paste your ${provider.label} API key`
              }
              autoComplete="off"
              spellCheck={false}
              className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-line bg-black/40 px-5 font-mono text-[13.5px] text-fg placeholder:font-sans placeholder:text-faint focus:border-fg/60 focus:shadow-[0_0_0_4px_rgba(246,245,248,0.07)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || key.trim().length < 12 || (isRouter && !/^https?:\/\/./.test(url.trim())) || (!isRouter && keys.length >= 5)}
              className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-surface-3 px-5 text-[14.5px] font-semibold transition-[background-color,opacity] hover:bg-[#2c2c33] disabled:opacity-45"
            >
              {busy && !isOpenRouter && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-fg border-r-transparent" />}
              {busy && !isOpenRouter ? "Checking" : provider.source === "yours" && !isRouter ? "Add" : "Save"}
            </button>
          </form>
          <div className="mt-2.5 flex items-center justify-between gap-3 px-1 text-[13px]">
            {error ? (
              <span className="text-coral" role="alert">
                {error}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => platform().openExternal(provider.keysUrl)}
                className="text-muted underline-offset-4 hover:text-fg hover:underline"
              >
                Get a {provider.label} key ↗
              </button>
            )}
            {provider.source === "yours" && (
              <button type="button" onClick={() => remove()} disabled={busy} className="shrink-0 text-muted transition-colors hover:text-coral disabled:opacity-50">
                {keys.length > 1 ? "Remove all" : "Remove key"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Status({ provider, justSaved }: { provider: Provider; justSaved: boolean }) {
  if (provider.source === "yours") {
    return (
      <span
        className={`flex shrink-0 items-center gap-1.5 rounded-full bg-mint/12 px-2.5 py-1 text-[12px] font-medium text-mint ${justSaved ? "hugz-squish" : ""}`}
      >
        {justSaved ? (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8.5l3 3 6-7" className="[stroke-dasharray:20] [animation:hugz-draw_420ms_ease-out_both]" />
          </svg>
        ) : (
          <i className="h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_8px_var(--color-mint)]" />
        )}
        ··{provider.last4}
        {(provider.keys?.length ?? 0) > 1 && <span className="opacity-70">+{(provider.keys?.length ?? 1) - 1}</span>}
      </span>
    );
  }
  if (provider.source === "hugz") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-sky/12 px-2.5 py-1 text-[12px] font-medium text-sky">
        <i className="h-1.5 w-1.5 rounded-full bg-sky" />
        Included
      </span>
    );
  }
  return null;
}
