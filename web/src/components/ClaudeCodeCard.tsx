"use client";

import { useCallback, useEffect, useState } from "react";
import { platform, type ClaudeCodeControls, type ClaudeCodeStatus } from "@/lib/platform";

const INSTALL = "curl -fsSL https://claude.ai/install.sh | bash";

export function ClaudeCodeCard({ controls, onEngineChange }: { controls: ClaudeCodeControls; onEngineChange: () => void }) {
  const [status, setStatus] = useState<ClaudeCodeStatus | null>(null);
  const [enabled, setEnabled] = useState(controls.enabled());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      setStatus(await controls.status());
    } finally {
      setBusy(false);
    }
  }, [controls]);

  useEffect(() => {
    let live = true;
    controls.status().then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, [controls]);

  const login = async () => {
    setBusy(true);
    setError(null);
    try {
      await controls.login();
      setStatus(await controls.status());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    const next = !enabled;
    controls.setEnabled(next);
    setEnabled(next);
    onEngineChange();
  };

  const ready = status?.installed && status.loggedIn;

  return (
    <div className="hugz-rise rounded-[22px] border border-line bg-surface-2/60 p-4 sm:p-5" style={{ animationDelay: "40ms" }}>
      <div className="flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#d97757] text-[#1a0f0a]" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[16px] font-semibold">
            Claude Code on this computer
            <span className="rounded-full bg-sun/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-sun">Experimental</span>
          </p>
          <p className="text-[13px] text-muted">Your Claude subscription, through the Claude Code app you&apos;re signed in to.</p>
        </div>
        {ready && (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Use Claude Code for my Hugz"
            onClick={toggle}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${enabled ? "bg-mint" : "bg-surface-3"}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 [transition-timing-function:cubic-bezier(.3,1.6,.5,1)] ${
                enabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        )}
      </div>

      <div className="mt-4">
        {!status ? (
          <p className="text-[13.5px] text-muted">Looking for Claude Code…</p>
        ) : !status.installed ? (
          <div>
            <p className="text-[13.5px] text-muted">Install Claude Code first. Paste this in a terminal:</p>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border border-line bg-black/40 py-1.5 pl-4 pr-1.5">
              <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-fg">{INSTALL}</code>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(INSTALL).then(() => setCopied(true))}
                className="h-8 shrink-0 rounded-full bg-surface-3 px-3 text-[13px] font-medium hover:bg-[#2a2a30]"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <button type="button" onClick={refresh} disabled={busy} className="mt-3 h-10 rounded-full bg-surface-3 px-4 text-[14px] font-medium hover:bg-[#2a2a30] disabled:opacity-60">
              {busy ? "Checking…" : "I've installed it"}
            </button>
          </div>
        ) : !status.loggedIn ? (
          <button
            type="button"
            onClick={login}
            disabled={busy}
            className="flex h-10 items-center gap-2 rounded-full bg-[#d97757] px-4 text-[14px] font-semibold text-[#1a0f0a] transition-[filter,transform] hover:brightness-110 active:scale-[0.97] disabled:opacity-60"
          >
            {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#1a0f0a] border-r-transparent" />}
            {busy ? "Finish in your browser" : "Log in to Claude"}
          </button>
        ) : (
          <p className="flex items-center gap-2 text-[13.5px] text-muted">
            <i className="h-2 w-2 rounded-full bg-mint shadow-[0_0_10px_var(--color-mint)]" />
            Signed in{status.version ? ` · Claude Code ${status.version}` : ""}.{" "}
            {enabled ? "Your Hugz think with Claude while this app is open." : "Switch it on to use it for your Hugz."}
          </p>
        )}
        {error && (
          <p className="hugz-shake mt-2 text-[13px] text-coral" role="alert">
            {error}
          </p>
        )}
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-faint">
        Runs the official Claude Code app; Hugz never reads your Claude login. Anthropic asks apps to use API keys, so this mode is
        experimental and at your own risk. Scheduled Hugz still need a key or OpenRouter.{" "}
        <button type="button" onClick={() => platform().openExternal("https://code.claude.com/docs")} className="underline-offset-2 hover:text-muted hover:underline">
          About Claude Code ↗
        </button>
      </p>
    </div>
  );
}
