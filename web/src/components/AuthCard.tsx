"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { platform } from "@/lib/platform";
import { SUPABASE_SETUP_MESSAGE, supabaseReady } from "@/lib/supabase/env";
import { Mascot } from "./Mascot";

type Mode = "login" | "signup";

const CREW = [
  { color: "coral", shape: "pill", x: 9, y: 16, size: 74, delay: 0 },
  { color: "sun", shape: "arch", x: 84, y: 12, size: 64, delay: 90 },
  { color: "mint", shape: "squircle", x: 6, y: 70, size: 66, delay: 180 },
  { color: "sky", shape: "circle", x: 88, y: 64, size: 78, delay: 270 },
  { color: "grape", shape: "egg", x: 20, y: 88, size: 52, delay: 360 },
  { color: "pink", shape: "tilt", x: 76, y: 88, size: 56, delay: 450 },
] as const;

const COPY = {
  login: {
    title: "Welcome back",
    lede: "Your Hugz missed you. Log in to see what they did.",
    button: "Log in",
    busy: "Logging in",
    switchText: "New to Hugz?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    title: "Meet your Hugz",
    lede: "Make an account and hand your first errand to Hugz.",
    button: "Create account",
    busy: "Creating your account",
    switchText: "Already have an account?",
    switchLink: "Log in",
    switchHref: "/login",
  },
} as const;

function friendly(code: string | undefined, message: string) {
  switch (code) {
    case "invalid_credentials":
      return "That email and password don't match. Try again.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in your inbox.";
    case "user_already_exists":
    case "email_exists":
      return "There's already an account with this email. Log in instead.";
    case "weak_password":
      return "Pick a stronger password: at least 8 characters.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many tries. Wait a minute, then try again.";
    case "signup_disabled":
      return "New sign-ups are paused right now.";
    default:
      return message || "Something went wrong. Try again.";
  }
}

export function AuthCard({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(supabaseReady ? null : SUPABASE_SETUP_MESSAGE);
  const [checkInbox, setCheckInbox] = useState(false);
  const [success, setSuccess] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const router = useRouter();
  const [tried, setTried] = useState(false);
  const linkExpired = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("link") === "expired",
    () => false,
  );
  const shownError = error ?? (linkExpired && !tried ? EXPIRED : null);

  const mood = success || checkInbox ? "happy" : passwordFocused && !showPassword ? "shut" : "idle";

  const fail = (msg: string) => {
    setError(msg);
    setShakeKey((k) => k + 1);
    setBusy(false);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !supabaseReady) return;
    setError(null);
    setTried(true);
    if (mode === "signup" && name.trim().length < 1) return fail("Tell us what to call you.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail("That email doesn't look right.");
    if (password.length < 8) return fail("Passwords need at least 8 characters.");

    setBusy(true);
    const supabase = platform().supabase();
    if (mode === "login") {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) return fail(friendly(err.code, err.message));
    } else {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { name: name.trim() },
          emailRedirectTo: `${platform().siteUrl()}/auth/confirm?next=/app`,
        },
      });
      if (err) return fail(friendly(err.code, err.message));
      if (!data.session) {
        if (data.user && data.user.identities?.length === 0) return fail(friendly("user_already_exists", ""));
        setBusy(false);
        setCheckInbox(true);
        return;
      }
    }
    setSuccess(true);
    window.setTimeout(() => {
      router.replace("/app");
      router.refresh();
    }, 650);
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-5 py-16">
      <Aurora />

      <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
        {CREW.map((c) => (
          <div
            key={c.color}
            className="hugz-drop absolute"
            style={{ left: `${c.x}%`, top: `${c.y}%`, animationDelay: `${c.delay}ms`, translate: "-50% -50%" }}
          >
            <div className="hugz-float" style={{ animationDelay: `${-c.delay * 7}ms`, animationDuration: `${6 + c.delay / 150}s` }}>
              <div className={success ? "hugz-hop" : undefined} style={{ animationDelay: `${c.delay / 3}ms` }}>
                <Mascot color={c.color} shape={c.shape} size={c.size} mood={mood} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <main className="relative z-10 w-full max-w-[420px]">
        <Link href="/" className="hugz-rise mx-auto mb-7 flex w-fit items-center gap-2.5" aria-label="Hugz home">
          <span className="font-display text-[24px] font-extrabold tracking-tight">hugz</span>
        </Link>

        <div className="hugz-rise flex justify-center" style={{ animationDelay: "80ms" }}>
          <div key={shakeKey} className={shakeKey ? "hugz-shake" : undefined}>
            <div className={success ? "hugz-squish" : undefined}>
              <Mascot logo size={112} mood={mood} title="Hugz" />
            </div>
          </div>
        </div>

        <div className="hugz-rise mt-5 text-center" style={{ animationDelay: "160ms" }}>
          <h1 className="font-display text-[38px] font-extrabold leading-[1.05] tracking-tight">
            {checkInbox ? "Check your inbox" : copy.title}
          </h1>
          <p className="mx-auto mt-3 max-w-[340px] text-balance text-[15.5px] leading-relaxed text-muted">
            {checkInbox ? (
              <>
                We sent a link to <b className="text-fg">{email.trim()}</b>. Tap it and you&apos;re in.
              </>
            ) : (
              copy.lede
            )}
          </p>
        </div>

        {checkInbox ? (
          <div className="hugz-rise mt-8 text-center" style={{ animationDelay: "240ms" }}>
            <button
              type="button"
              onClick={() => setCheckInbox(false)}
              className="text-[14.5px] text-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
            >
              Used the wrong email? Go back
            </button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            noValidate
            className="hugz-rise mt-8 rounded-[28px] border border-line bg-surface/70 p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6"
            style={{ animationDelay: "240ms" }}
          >
            <div className="flex flex-col gap-3">
              {mode === "signup" && (
                <Field label="Your first name">
                  <input
                    className={INPUT}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="given-name"
                    placeholder="Sam"
                    maxLength={40}
                  />
                </Field>
              )}
              <Field label="Email">
                <input
                  className={INPUT}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                  inputMode="email"
                />
              </Field>
              <Field label="Password">
                <div className="relative">
                  <input
                    className={`${INPUT} pr-[76px]`}
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                  />
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 h-9 -translate-y-1/2 rounded-full px-3.5 text-[13px] font-medium text-muted transition-colors hover:bg-surface-3 hover:text-fg"
                    aria-pressed={showPassword}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </Field>
            </div>

            <p className="min-h-[1.6em] px-1 pt-3 text-[14px] leading-snug text-coral" role="alert" aria-live="polite">
              {shownError}
            </p>

            <button
              type="submit"
              disabled={busy || success || !supabaseReady}
              className="group relative mt-1 flex h-[52px] w-full items-center justify-center gap-2.5 overflow-hidden rounded-full bg-[#f2f2f3] text-[16.5px] font-semibold text-ink transition-[transform,background-color] duration-200 hover:bg-white active:scale-[0.98] disabled:cursor-default disabled:opacity-70"
            >
              <span className="flex gap-1" aria-hidden>
                <i className="h-2 w-2 rounded-full bg-coral" />
                <i className="h-2 w-2 rounded-full bg-sun" />
                <i className="h-2 w-2 rounded-full bg-mint" />
              </span>
              {success ? "You're in" : busy ? <Busy text={copy.busy} /> : copy.button}
            </button>
          </form>
        )}

        <p className="hugz-rise mt-6 text-center text-[14.5px] text-muted" style={{ animationDelay: "320ms" }}>
          {copy.switchText}{" "}
          <Link href={copy.switchHref} className="font-semibold text-fg underline-offset-4 hover:underline">
            {copy.switchLink}
          </Link>
        </p>
      </main>
    </div>
  );
}

const EXPIRED = "That link has expired or was already used. Log in, or sign up again for a new one.";
const noSubscribe = () => () => {};

const INPUT =
  "h-[52px] w-full rounded-full border-[1.5px] border-line bg-black/40 px-5 text-[16px] text-fg placeholder:text-faint transition-[border-color,box-shadow] duration-200 focus:border-fg/70 focus:shadow-[0_0_0_4px_rgba(246,245,248,0.07)] focus:outline-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[13px] font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

function Busy({ text }: { text: string }) {
  return (
    <span className="flex items-center gap-1">
      {text}
      {[0, 1, 2].map((i) => (
        <i key={i} className="not-italic [animation:hugz-dot_1.2s_ease-in-out_infinite]" style={{ animationDelay: `${i * 160}ms` }}>
          .
        </i>
      ))}
    </span>
  );
}

function Aurora() {
  const blobs = [
    { c: "var(--color-grape)", l: "4%", t: "6%", d: "0s" },
    { c: "var(--color-sky)", l: "58%", t: "0%", d: "-6s" },
    { c: "var(--color-mint)", l: "30%", t: "52%", d: "-12s" },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {blobs.map((b) => (
        <i
          key={b.l}
          className="absolute h-[52vw] w-[52vw] rounded-full opacity-[0.13] [animation:hugz-aurora_18s_ease-in-out_infinite]"
          style={{ left: b.l, top: b.t, animationDelay: b.d, background: `radial-gradient(closest-side, ${b.c}, transparent)` }}
        />
      ))}
    </div>
  );
}
