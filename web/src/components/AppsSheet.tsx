"use client";

import { useEffect, useState } from "react";
import { api, platform } from "@/lib/platform";

type App = {
  id: string;
  name: string;
  blurb: string;
  auth: "oauth" | "token" | "url";
  logo: string;
  group: "partner" | "work" | "creative" | "build" | "custom";
  tokenHelp: string | null;
  tokenUrl: string | null;
  needsUrl: boolean;
  site: string | null;
  soon: string | null;
};

type Data = {
  apps: App[];
  connected: { app: string; url: string; since: string }[];
  suggested?: { label: string; apps: { app: string; why: string }[] } | null;
};

const GROUPS: { id: App["group"]; label: string }[] = [
  { id: "partner", label: "Homingo Hack Days partners" },
  { id: "work", label: "Work" },
  { id: "creative", label: "Voice, images and video" },
  { id: "build", label: "Build and ship" },
  { id: "custom", label: "Anything else" },
];

export function AppsSheet({ onClose, flash }: { onClose: () => void; flash?: { ok: boolean; text: string } | null }) {
  const [data, setData] = useState<Data | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const load = () =>
    api("/api/connections")
      .then((r) => r.json())
      .then((d: Data) => setData(d))
      .catch(() => setData({ apps: [], connected: [] }));

  useEffect(() => {
    void load();
  }, []);

  const close = () => {
    setClosing(true);
    window.setTimeout(onClose, 220);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const isOn = (id: string) => Boolean(data?.connected.some((c) => c.app === id));

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/70 transition-opacity duration-200 sm:items-center sm:p-6 ${
        closing ? "opacity-0" : "opacity-100 [animation:hugz-fade_200ms_ease_both]"
      }`}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="apps-title"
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
              <h2 id="apps-title" className="mt-1.5 font-display text-[32px] font-extrabold leading-none tracking-tight">
                Apps
              </h2>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close apps"
              className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <p className="mt-3 max-w-[500px] text-[15px] leading-relaxed text-muted">
            Connect an app once and every Hugz can use it, through the app&apos;s own official MCP server. Reading is free. Anything that
            writes, posts, sends or spends asks you first.
          </p>
          {flash && (
            <p className={`mt-3 rounded-2xl px-4 py-2.5 text-[13.5px] ${flash.ok ? "bg-mint/12 text-mint" : "bg-coral/12 text-coral"}`}>{flash.text}</p>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-8">
          {!data && <p className="py-10 text-center text-muted">Loading…</p>}
          {data?.suggested && data.suggested.apps.length > 0 && (
            <div className="mt-2 rounded-[22px] border border-sky/25 bg-[radial-gradient(120%_90%_at_0%_0%,rgba(61,169,255,0.12),transparent_60%)] p-3">
              <p className="mb-2.5 px-2 pt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-sky">Picked for you · {data.suggested.label}</p>
              <div className="flex flex-col gap-2">
                {data.suggested.apps.map(({ app: id, why }, i) => {
                  const a = data.apps.find((x) => x.id === id);
                  if (!a) return null;
                  return (
                    <AppRow
                      key={a.id}
                      app={{ ...a, blurb: why }}
                      index={i}
                      on={isOn(a.id)}
                      open={openId === a.id}
                      onToggle={() => setOpenId((c) => (c === a.id ? null : a.id))}
                      onChanged={load}
                    />
                  );
                })}
              </div>
            </div>
          )}
          {data &&
            GROUPS.map((g) => {
              const picked = new Set(data.suggested?.apps.map((x) => x.app) ?? []);
              const apps = data.apps.filter((a) => a.group === g.id && !picked.has(a.id));
              if (!apps.length) return null;
              return (
                <div key={g.id}>
                  <p className="mb-2.5 mt-6 px-1 font-mono text-[11px] uppercase tracking-[0.1em] text-faint first:mt-2">{g.label}</p>
                  <div className="flex flex-col gap-2">
                    {apps.map((a, i) => (
                      <AppRow
                        key={a.id}
                        app={a}
                        index={i}
                        on={isOn(a.id)}
                        open={openId === a.id}
                        onToggle={() => setOpenId((c) => (c === a.id ? null : a.id))}
                        onChanged={load}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

function AppRow({
  app,
  index,
  on,
  open,
  onToggle,
  onChanged,
}: {
  app: App;
  index: number;
  on: boolean;
  open: boolean;
  onToggle: () => void;
  onChanged: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const connect = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNote(null);
    const res = await api(`/api/connections/${app.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(url.trim() ? { url: url.trim() } : {}), ...(token.trim() ? { token: token.trim() } : {}) }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setBusy(false);
      setError(body.error ?? "Couldn't connect. Try again.");
      return;
    }
    if (body.status === "redirect") {
      window.location.href = body.authorizeUrl;
      return;
    }
    setBusy(false);
    setToken("");
    setNote(`Connected. ${body.tools} tool${body.tools === 1 ? "" : "s"} ready for your Hugz.`);
    await onChanged();
  };

  const disconnect = async () => {
    setBusy(true);
    await api(`/api/connections/${app.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    await onChanged();
  };

  return (
    <div
      className={`hugz-rise overflow-hidden rounded-[20px] border transition-colors ${
        open ? "border-[#3a3a42] bg-surface-2" : "border-line bg-surface-2/50 hover:border-[#34343c] hover:bg-surface-2/80"
      }`}
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3.5 px-4 py-3 text-left">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-white/[0.07] bg-[#18181c]" aria-hidden>
          <span className="block size-[22px] bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url(${app.logo})` }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">{app.name}</span>
          <span className="block truncate text-[12.5px] text-muted">{app.blurb}</span>
        </span>
        {app.soon && !on && (
          <span className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[12px] font-medium text-faint">Soon</span>
        )}
        {on && (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-mint/12 px-2.5 py-1 text-[12px] font-medium text-mint">
            <i className="h-1.5 w-1.5 rounded-full bg-mint shadow-[0_0_8px_var(--color-mint)]" />
            Connected
          </span>
        )}
      </button>
      {open && app.soon && (
        <div className="flex flex-col gap-2 px-4 pb-4 [animation:hugz-fade_180ms_ease_both]">
          <p className="px-1 text-[13px] leading-relaxed text-muted">{app.soon}</p>
          {app.site && (
            <button
              type="button"
              onClick={() => platform().openExternal(app.site!)}
              className="self-start px-1 text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline"
            >
              Visit {app.name} ↗
            </button>
          )}
        </div>
      )}
      {open && !app.soon && (
        <form onSubmit={connect} className="flex flex-col gap-2 px-4 pb-4 [animation:hugz-fade_180ms_ease_both]">
          {app.tokenHelp && <p className="px-1 text-[13px] leading-relaxed text-muted">{app.tokenHelp}</p>}
          {app.needsUrl && (
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…/mcp"
              spellCheck={false}
              className="h-11 rounded-full border-[1.5px] border-line bg-black/40 px-5 font-mono text-[13.5px] placeholder:font-sans placeholder:text-faint focus:border-fg/60 focus:outline-none"
            />
          )}
          {(app.auth === "token" || app.auth === "url") && (
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={app.auth === "url" ? "Token (if it needs one)" : `Your ${app.name} token`}
              autoComplete="off"
              spellCheck={false}
              className="h-11 rounded-full border-[1.5px] border-line bg-black/40 px-5 font-mono text-[13.5px] placeholder:font-sans placeholder:text-faint focus:border-fg/60 focus:outline-none"
            />
          )}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy || (app.needsUrl && !url.trim()) || (app.auth === "token" && token.trim().length < 8)}
              className="flex h-11 items-center gap-2 rounded-full bg-fg px-5 text-[14.5px] font-semibold text-ink transition-opacity disabled:opacity-40"
            >
              {busy && <span className="size-3.5 animate-spin rounded-full border-2 border-ink border-r-transparent" />}
              {on ? "Reconnect" : app.auth === "oauth" ? `Sign in with ${app.name}` : "Connect"}
            </button>
            {app.tokenUrl && (
              <button
                type="button"
                onClick={() => platform().openExternal(app.tokenUrl!)}
                className="px-2 text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline"
              >
                {app.auth === "url" ? "How ↗" : "Get a token ↗"}
              </button>
            )}
            {on && (
              <button type="button" onClick={disconnect} disabled={busy} className="ml-auto text-[13px] text-muted hover:text-coral">
                Disconnect
              </button>
            )}
          </div>
          {error && (
            <p className="px-1 text-[13px] text-coral" role="alert">
              {error}
            </p>
          )}
          {note && <p className="px-1 text-[13px] text-mint">{note}</p>}
        </form>
      )}
    </div>
  );
}
