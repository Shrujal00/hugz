"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/platform";
import { HUG_COLORS, isHugColor } from "@/lib/palette";
import type { Profession } from "@/lib/professions";
import { Mascot } from "./Mascot";
import type { AgentRow } from "./types";

type Step = "hello" | "name" | "profession" | "team" | "creating";
const STEPS: Step[] = ["hello", "name", "profession", "team"];
const HELLO = ["Hi! I'm Hugz.", "I'll put together a little team that takes care of your errands."];

const TONES = ["Short and simple", "Warm and friendly", "Formal"];

function describe(tone: string, extra: string) {
  return [`Writing style: ${tone.toLowerCase()}.`, extra.trim()].filter(Boolean).join(" ");
}

export function Onboarding({
  initialName,
  professions,
  onDone,
}: {
  initialName: string;
  professions: Profession[];
  onDone: (agents: AgentRow[]) => void;
}) {
  const [step, setStep] = useState<Step>("hello");
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? initialName;
  const [about, setAbout] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [professionId, setProfessionId] = useState<string | null>(null);
  const [kept, setKept] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<AgentRow[] | null>(null);
  const profession = useMemo(() => professions.find((p) => p.id === professionId) ?? null, [professions, professionId]);

  const go = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const pickProfession = (id: string) => {
    setProfessionId(id);
    const p = professions.find((x) => x.id === id);
    setKept(p ? p.team.map((h) => h.name) : []);
  };

  async function finish(skip = false, chosen?: string | null) {
    go("creating");
    const res = await api("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim() || "Friend",
        profession: skip ? null : chosen !== undefined ? chosen : professionId,
        about: describe(tone, about),
        team: skip ? [] : kept,
      }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setError(body.error ?? "Couldn't set up your team. Try again.");
      setStep(skip ? "hello" : profession ? "team" : "profession");
      return;
    }
    setCreated(body.agents ?? []);
  }

  useEffect(() => {
    if (!created) return;
    const t = window.setTimeout(() => onDone(created), 2600);
    return () => window.clearTimeout(t);
  }, [created, onDone]);

  const index = step === "creating" ? STEPS.length : STEPS.indexOf(step);

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-bg text-fg">
      <Glow />

      <header className="relative z-10 flex items-center justify-between px-6 pt-6">
        <div className="flex items-center gap-2.5">
          <Mascot logo size={28} />
          <span className="font-display text-[20px] font-extrabold tracking-tight">hugz</span>
        </div>
        <div className="flex gap-1.5" aria-label={`Step ${Math.min(index + 1, STEPS.length)} of ${STEPS.length}`}>
          {STEPS.map((s, i) => (
            <i
              key={s}
              className={`h-1.5 rounded-full transition-all duration-500 ${i < index ? "w-6 bg-fg/60" : i === index ? "w-10 bg-fg" : "w-6 bg-surface-3"}`}
            />
          ))}
        </div>
        {step !== "creating" ? (
          <button type="button" onClick={() => finish(true)} className="rounded-full px-3 py-1.5 text-[13.5px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
            Set up later
          </button>
        ) : (
          <span className="w-[104px]" />
        )}
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-x-hidden overflow-y-auto px-6 py-10">
        <div key={step} className="w-full max-w-[880px] [animation:hugz-step_620ms_cubic-bezier(0.2,0.9,0.2,1)_both]">
          {step === "hello" && <Hello onNext={() => go("name")} />}
          {step === "name" && (
            <NameStep
              name={name}
              about={about}
              tone={tone}
              onName={setName}
              onAbout={setAbout}
              onTone={setTone}
              onBack={() => go("hello")}
              onNext={() => go("profession")}
            />
          )}
          {step === "profession" && (
            <ProfessionStep
              name={name}
              professions={professions}
              selected={professionId}
              onChoose={(id) => {
                pickProfession(id);
                window.setTimeout(() => go("team"), 260);
              }}
              onOtherDone={(text) => {
                pickProfession("other");
                finish(false, text);
              }}
              onBack={() => go("name")}
            />
          )}
          {step === "team" && profession && (
            <TeamStep
              profession={profession}
              kept={kept}
              onToggle={(n) => setKept((k) => (k.includes(n) ? k.filter((x) => x !== n) : [...k, n]))}
              onBack={() => go("profession")}
              onCreate={() => finish()}
            />
          )}
          {step === "creating" && <Creating profession={profession} kept={kept} name={name} done={created !== null} />}
          {error && <p className="mt-6 text-center text-[14px] text-coral">{error}</p>}
        </div>
      </main>
    </div>
  );
}

function Glow() {
  const blobs = [
    { c: "var(--color-grape)", l: "-8%", t: "-12%", d: "0s" },
    { c: "var(--color-sky)", l: "55%", t: "-6%", d: "-6s" },
    { c: "var(--color-mint)", l: "24%", t: "58%", d: "-12s" },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {blobs.map((b) => (
        <i
          key={b.l}
          className="absolute h-[56vw] w-[56vw] rounded-full opacity-[0.12] [animation:hugz-aurora_18s_ease-in-out_infinite]"
          style={{ left: b.l, top: b.t, animationDelay: b.d, background: `radial-gradient(closest-side, ${b.c}, transparent)` }}
        />
      ))}
    </div>
  );
}

function Typed({ lines, onDone }: { lines: string[]; onDone?: () => void }) {
  const full = lines.join("\n");
  const [count, setCount] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    if (count >= full.length) {
      doneRef.current?.();
      return;
    }
    const ch = full[count];
    const t = window.setTimeout(() => setCount((c) => c + 1), ch === "\n" ? 380 : ch === "." || ch === "!" ? 160 : 26);
    return () => window.clearTimeout(t);
  }, [count, full]);
  const shown = full.slice(0, count).split("\n");
  return (
    <>
      {shown.map((l, i) => (
        <span key={i} className={`block ${i === 0 ? "font-display text-[clamp(34px,5vw,52px)] font-extrabold leading-[1.05] tracking-tight" : "mt-3 text-[19px] text-muted"}`}>
          {l}
          {i === shown.length - 1 && count < full.length && <i className="ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[0.12em] animate-pulse bg-fg" />}
        </span>
      ))}
    </>
  );
}

const ORBIT = [
  { c: "coral", s: "pill" },
  { c: "sun", s: "arch" },
  { c: "mint", s: "squircle" },
  { c: "sky", s: "circle" },
  { c: "grape", s: "egg" },
  { c: "pink", s: "tilt" },
] as const;

function Hello({ onNext }: { onNext: () => void }) {
  const [typed, setTyped] = useState(false);
  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative h-[260px] w-[260px]">
        {ORBIT.map((o, i) => {
          const a = (i / ORBIT.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <span
              key={o.c}
              className="hugz-drop absolute"
              style={{ left: 130 + Math.cos(a) * 112 - 22, top: 130 + Math.sin(a) * 112 - 22, animationDelay: `${300 + i * 90}ms` }}
            >
              <span className="hugz-float block" style={{ animationDelay: `${-i * 900}ms` }}>
                <Mascot color={o.c} shape={o.s} size={44} />
              </span>
            </span>
          );
        })}
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 [animation:hugz-pop_900ms_cubic-bezier(0.3,1.6,0.5,1)_both]">
          <Mascot logo size={120} mood={typed ? "happy" : "idle"} />
        </span>
      </div>
      <div className="mt-8 min-h-[150px] max-w-[560px]">
        <Typed lines={HELLO} onDone={() => setTyped(true)} />
      </div>
      <div className={`mt-6 transition-all duration-500 ${typed ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}>
        <Primary onClick={onNext} autoFocus={typed}>
          Let&apos;s go
        </Primary>
      </div>
    </div>
  );
}

function NameStep({
  name,
  about,
  tone,
  onName,
  onAbout,
  onTone,
  onBack,
  onNext,
}: {
  name: string;
  about: string;
  tone: string;
  onName: (v: string) => void;
  onAbout: (v: string) => void;
  onTone: (v: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [extraOpen, setExtraOpen] = useState(about.length > 0);
  useEffect(() => {
    if (!name) ref.current?.focus();
  }, [name]);
  return (
    <form
      className="mx-auto flex max-w-[560px] flex-col items-center text-center"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onNext();
      }}
    >
      <Mascot logo size={84} />
      <h1 className="mt-6 font-display text-[clamp(32px,4.5vw,46px)] font-extrabold leading-tight tracking-tight">What should I call you?</h1>
      <input
        ref={ref}
        value={name}
        onChange={(e) => onName(e.target.value)}
        maxLength={40}
        placeholder="Your first name"
        aria-label="Your name"
        className="mt-8 w-full border-b-2 border-line bg-transparent pb-3 text-center font-display text-[36px] font-bold tracking-tight placeholder:text-faint/60 focus:border-fg/70 focus:outline-none"
      />
      <div className="mt-9 flex w-full flex-col gap-5">
        <div className="hugz-rise text-center" style={{ animationDelay: "120ms" }}>
          <span className="mb-3 block text-[13.5px] text-muted">How should I write for you?</span>
          <div className="flex flex-wrap justify-center gap-2">
            {TONES.map((option) => {
              const on = tone === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onTone(option)}
                  className={`h-10 rounded-full border px-4 text-[14px] transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96] ${
                    on ? "border-transparent bg-[#f2f2f3] font-semibold text-ink" : "border-line bg-surface/70 text-fg/85 hover:border-[#3a3a42] hover:bg-surface-2"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
        {extraOpen ? (
          <textarea
            autoFocus
            value={about}
            onChange={(e) => onAbout(e.target.value)}
            maxLength={300}
            rows={2}
            placeholder="Anything else? For example: I live in Pune."
            className="hugz-rise w-full resize-none rounded-2xl border-[1.5px] border-line bg-black/40 px-4 py-3 text-[15px] placeholder:text-faint focus:border-fg/60 focus:outline-none"
          />
        ) : (
          <button type="button" onClick={() => setExtraOpen(true)} className="self-center px-1 text-[13.5px] text-muted transition-colors hover:text-fg">
            + Add something else
          </button>
        )}
      </div>
      <Nav onBack={onBack}>
        <Primary type="submit" disabled={!name.trim()}>
          Continue
        </Primary>
      </Nav>
    </form>
  );
}

function ProfessionStep({
  name,
  professions,
  selected,
  onChoose,
  onOtherDone,
  onBack,
}: {
  name: string;
  professions: Profession[];
  selected: string | null;
  onChoose: (id: string) => void;
  onOtherDone: (text: string) => void;
  onBack: () => void;
}) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [other, setOther] = useState("");
  const pill = "flex h-14 items-center gap-3 rounded-full border pl-2.5 pr-6 text-[16px] font-medium transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96]";
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="font-display text-[clamp(30px,4.2vw,44px)] font-extrabold leading-tight tracking-tight">
        What do you do, {name.trim() || "friend"}?
      </h1>
      <p className="mt-3 text-[16px] text-muted">Pick one. I&apos;ll set up a team for it.</p>
      <div className="mt-10 flex max-w-[760px] flex-wrap justify-center gap-3">
        {professions.map((p, i) => {
          const on = selected === p.id;
          const lead = p.team[0];
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChoose(p.id)}
              className={`hugz-rise ${pill} ${on ? "border-transparent bg-[#f2f2f3] text-ink" : "border-line bg-surface/80 hover:-translate-y-0.5 hover:border-[#3a3a42] hover:bg-surface-2"}`}
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <span className={on ? "hugz-hop" : ""}>
                <Mascot color={lead.color} shape={lead.shape} size={36} />
              </span>
              {p.label}
            </button>
          );
        })}
        {otherOpen ? (
          <form
            className={`hugz-rise ${pill} border-fg/50 bg-surface-2 pr-2`}
            onSubmit={(e) => {
              e.preventDefault();
              if (other.trim()) onOtherDone(other.trim());
            }}
          >
            <input
              autoFocus
              value={other}
              onChange={(e) => setOther(e.target.value)}
              maxLength={40}
              placeholder="What do you do?"
              aria-label="What do you do?"
              className="w-[200px] bg-transparent pl-3 text-[16px] placeholder:text-faint focus:outline-none"
            />
            <button type="submit" disabled={!other.trim()} aria-label="Done" className="grid h-10 w-10 place-items-center rounded-full bg-[#f2f2f3] text-ink transition-opacity disabled:opacity-30">
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setOtherOpen(true)}
            className={`hugz-rise ${pill} border-dashed border-line pl-6 text-muted hover:border-[#3a3a42] hover:text-fg`}
            style={{ animationDelay: `${professions.length * 35}ms` }}
          >
            Something else
          </button>
        )}
      </div>
      <Nav onBack={onBack} />
    </div>
  );
}

function TeamStep({
  profession,
  kept,
  onToggle,
  onBack,
  onCreate,
}: {
  profession: Profession;
  kept: string[];
  onToggle: (name: string) => void;
  onBack: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="flex flex-col items-center text-center">
      <h1 className="font-display text-[clamp(30px,4.2vw,44px)] font-extrabold leading-tight tracking-tight">Meet your team</h1>
      <p className="mt-3 text-[16px] text-muted">Your {profession.label.toLowerCase()} starter team. Keep the ones you want.</p>
      <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {profession.team.map((h, i) => {
          const on = kept.includes(h.name);
          const tint = isHugColor(h.color) ? HUG_COLORS[h.color].fill : "#fff";
          return (
            <button
              key={h.name}
              type="button"
              onClick={() => onToggle(h.name)}
              aria-pressed={on}
              className={`hugz-drop flex items-start gap-4 rounded-[24px] border p-5 text-left transition-[border-color,background-color,opacity] duration-200 ${
                on ? "border-line bg-surface-2" : "border-line bg-surface/50 opacity-55"
              }`}
              style={{ animationDelay: `${120 + i * 120}ms`, boxShadow: on ? `inset 0 0 0 1px ${tint}33` : undefined }}
            >
              <Mascot color={h.color} shape={h.shape} size={52} />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-semibold">{h.name}</span>
                <span className="mt-0.5 block text-[14px] leading-snug text-muted">{h.blurb}</span>
                {h.schedule && (
                  <span className="mt-2 inline-block rounded-full bg-surface-3 px-2.5 py-1 font-mono text-[11px] text-muted">{h.schedule}</span>
                )}
              </span>
              <span className={`mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${on ? "border-mint bg-mint" : "border-line"}`}>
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
      <Nav onBack={onBack}>
        <Primary onClick={onCreate} disabled={kept.length === 0}>
          {kept.length ? `Create my team (${kept.length})` : "Pick at least one"}
        </Primary>
      </Nav>
    </div>
  );
}

function Creating({ profession, kept, name, done }: { profession: Profession | null; kept: string[]; name: string; done: boolean }) {
  const team = profession ? profession.team.filter((h) => kept.includes(h.name)) : [];
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-end gap-4">
        {team.length > 0 ? (
          team.map((h, i) => (
            <span key={h.name} className="hugz-drop" style={{ animationDelay: `${i * 140}ms` }}>
              <span className={done ? "hugz-hop block" : "block [animation:hugz-bob_1.4s_ease-in-out_infinite]"} style={{ animationDelay: `${i * 90}ms` }}>
                <Mascot color={h.color} shape={h.shape} size={68} mood={done ? "happy" : "idle"} />
              </span>
            </span>
          ))
        ) : (
          <Mascot logo size={96} mood={done ? "happy" : "idle"} />
        )}
      </div>
      <h1 className="mt-10 font-display text-[clamp(30px,4.2vw,44px)] font-extrabold leading-tight tracking-tight">
        {done ? (team.length ? "Your team is ready" : `You're all set, ${name.trim() || "friend"}`) : team.length ? `Setting up ${team.length} Hugz…` : "Getting things ready…"}
      </h1>
      <p className="mt-3 text-[16px] text-muted">
        {done ? "Say hi to each one, or tell them their first errand." : "Giving everyone a job and a schedule."}
      </p>
    </div>
  );
}

function Nav({ onBack, children }: { onBack: () => void; children?: React.ReactNode }) {
  return (
    <div className="mt-10 flex items-center gap-3">
      <button type="button" onClick={onBack} className="h-12 rounded-full px-5 text-[15px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
        Back
      </button>
      {children}
    </div>
  );
}

function Primary({
  children,
  onClick,
  disabled,
  type = "button",
  autoFocus,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <button
      ref={ref}
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="flex h-12 items-center gap-2.5 rounded-full bg-[#f2f2f3] px-7 text-[16px] font-semibold text-ink transition-[background-color,transform,opacity] hover:bg-white active:scale-[0.97] disabled:opacity-40"
    >
      <span className="flex gap-1" aria-hidden>
        <i className="h-2 w-2 rounded-full bg-coral" />
        <i className="h-2 w-2 rounded-full bg-sun" />
        <i className="h-2 w-2 rounded-full bg-mint" />
      </span>
      {children}
    </button>
  );
}
