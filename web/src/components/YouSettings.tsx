"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/platform";
import type { ModelMode } from "./types";

type Profession = { id: string; label: string; tagline: string };
type Profile = { name: string; profession: string | null; about: string | null; timezone: string | null };

const MODES: { id: ModelMode; label: string; note: string }[] = [
  { id: "free", label: "Free only", note: "Your Hugz only use free models. You never pay." },
  { id: "free-first", label: "Free first", note: "Free models first, a paid one only if needed." },
  { id: "any", label: "Any model", note: "The best model you've connected, free or paid." },
];

export function YouSettings({ onSaved, onModeChange }: { onSaved?: (p: { name: string }) => void; onModeChange?: (mode: ModelMode) => void }) {
  const [mode, setMode] = useState<ModelMode>("free");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [saved, setSaved] = useState<Profile | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    let live = true;
    api("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        const p: Profile = {
          name: d.profile?.name ?? "",
          profession: d.profile?.profession ?? null,
          about: d.profile?.about ?? "",
          timezone: d.profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
        setProfile(p);
        if (d.profile?.modelMode) setMode(d.profile.modelMode);
        setSaved(p);
        setProfessions(d.professions ?? []);
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, []);

  if (!profile) return <p className="py-10 text-center text-muted">{state === "error" ? "Couldn't load your details. Try again." : "Loading…"}</p>;

  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);
  const set = (patch: Partial<Profile>) => {
    setProfile({ ...profile, ...patch });
    setState("idle");
  };

  async function save() {
    if (!profile) return;
    setState("saving");
    const res = await api("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profile.name.trim(), profession: profile.profession, about: profile.about?.trim() || null, timezone: profile.timezone ?? undefined }),
    }).catch(() => null);
    if (res?.ok) {
      setSaved(profile);
      setState("saved");
      onSaved?.({ name: profile.name.trim() });
    } else setState("error");
  }

  const field = "w-full rounded-[16px] border-[1.5px] border-line bg-black/40 px-4 text-[15px] placeholder:text-faint focus:border-fg/50 focus:outline-none";

  return (
    <form
      className="flex flex-col gap-5 pb-2 pt-1"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="block">
        <span className="mb-2 block px-1 text-[13.5px] font-semibold">What should your Hugz call you?</span>
        <input value={profile.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} placeholder="Your first name" className={`${field} h-12`} />
      </label>

      <div>
        <span className="mb-2 block px-1 text-[13.5px] font-semibold">What do you do?</span>
        <div className="flex flex-wrap gap-2">
          {professions.map((p) => {
            const on = profile.profession === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => set({ profession: on ? null : p.id })}
                className={`h-10 rounded-full border px-4 text-[14px] transition-colors ${on ? "border-fg bg-fg font-semibold text-ink" : "border-line text-muted hover:border-fg/30 hover:text-fg"}`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-[12.5px] text-faint">Optional. It only changes which starter Hugz we suggest.</p>
      </div>

      <label className="block">
        <span className="mb-2 block px-1 text-[13.5px] font-semibold">Anything your Hugz should know about you?</span>
        <textarea
          value={profile.about ?? ""}
          onChange={(e) => set({ about: e.target.value })}
          maxLength={400}
          rows={4}
          placeholder="For example: I run a small bakery in Pune. Keep messages short. I’m free after 6 pm."
          className={`${field} resize-none py-3 leading-relaxed`}
        />
        <span className="mt-1.5 flex justify-between px-1 text-[12.5px] text-faint">
          <span>Optional. Every Hugz reads this before it works for you.</span>
          <span>{(profile.about ?? "").length}/400</span>
        </span>
      </label>

      <div className="rounded-[20px] border border-line bg-black/25 p-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Defaults for every Hugz</p>
        <span className="mt-3 block text-[13.5px] font-semibold">Which AI models can they use?</span>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-full border border-line bg-black/40 p-1" role="radiogroup" aria-label="Default models">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => {
                setMode(m.id);
                onModeChange?.(m.id);
                void api("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ modelMode: m.id }) }).catch(() => null);
              }}
              className={`h-9 rounded-full text-[13px] font-semibold transition-colors ${mode === m.id ? "bg-fg text-ink" : "text-muted hover:text-fg"}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-2 px-1 text-[12.5px] text-muted">{MODES.find((m) => m.id === mode)?.note} Each Hugz can change this at the top of its chat.</p>
        <div className="mt-4 flex items-center justify-between gap-3 text-[13px]">
          <span className="font-semibold">Time zone</span>
          <span className="truncate text-muted">{profile.timezone}</span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3 text-[13px]">
          <span className="font-semibold">Language</span>
          <span className="truncate text-muted">Hugz replies in whatever language you write</span>
        </div>
      </div>

      <SetupFile />

      <div className="flex items-center gap-3">
        <button type="submit" disabled={!dirty || state === "saving"} className="h-11 rounded-full bg-fg px-6 text-[14.5px] font-semibold text-ink transition-opacity disabled:opacity-35">
          {state === "saving" ? "Saving…" : "Save"}
        </button>
        {state === "saved" && !dirty && <span className="text-[13.5px] font-medium text-mint">✓ Saved</span>}
        {state === "error" && <span className="text-[13.5px] text-coral">{"Couldn't save. Try again."}</span>}
      </div>
    </form>
  );
}

function SetupFile() {
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function download() {
    setNote(null);
    const res = await api("/api/setup").catch(() => null);
    if (!res?.ok) return setNote({ ok: false, text: "Couldn't make the file. Try again." });
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = "hugz.yaml";
    a.click();
    URL.revokeObjectURL(url);
    setNote({ ok: true, text: "Saved hugz.yaml. Keep it anywhere, or put it in your own GitHub." });
  }

  async function upload(file: File) {
    setNote(null);
    const res = await api("/api/setup", { method: "POST", headers: { "Content-Type": "application/yaml" }, body: await file.text() }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) return setNote({ ok: false, text: d.error ?? "Couldn't read that file." });
    const parts = [d.added && `${d.added} new Hugz`, d.updated && `${d.updated} updated`, d.groupsAdded && `${d.groupsAdded} groups`].filter(Boolean);
    setNote({ ok: true, text: parts.length ? `Imported: ${parts.join(", ")}. Reload to see them.` : "Imported your details." });
  }

  return (
    <div className="rounded-[20px] border border-line bg-black/25 p-4">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Your setup as a file</p>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">Every Hugz, its job and schedule, your groups and defaults in one hugz.yaml. No keys, no chats. Move to a new account or keep a copy in your own GitHub.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={download} className="h-10 rounded-full bg-surface-3 px-4 text-[13.5px] font-semibold hover:bg-surface-2">
          Export hugz.yaml
        </button>
        <button type="button" onClick={() => input.current?.click()} className="h-10 rounded-full border border-line px-4 text-[13.5px] font-semibold text-muted hover:text-fg">
          Import
        </button>
        <input
          ref={input}
          type="file"
          accept=".yaml,.yml,application/yaml,text/yaml"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
      </div>
      {note && <p className={`mt-2 text-[13px] ${note.ok ? "text-mint" : "text-coral"}`}>{note.text}</p>}
    </div>
  );
}
