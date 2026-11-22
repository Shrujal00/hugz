"use client";

import { useEffect, useRef } from "react";
import { Mascot } from "./Mascot";

type Props = {
  agentName: string;
  color: string;
  shape: string;
  logo?: boolean;
  kind: string;
  title: string;
  detail: string;
  url?: string;
  onAnswer: () => void;
  onLater: () => void;
};

const KIND_LABEL: Record<string, string> = {
  captcha: "Needs you for a CAPTCHA",
  login: "Needs you to sign in",
  code: "Needs a one-time code",
  payment: "Needs you to confirm a payment",
  confirm: "Needs a quick yes or no",
  question: "Has a question",
};

/** Full-screen "incoming call" from a Hugz. The phone push and real ring come later; this is the in-app screen. */
export function IncomingCall({ agentName, color, shape, logo, kind, title, detail, url, onAnswer, onLater }: Props) {
  const answerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    answerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onLater();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onLater]);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="call-title"
      aria-describedby="call-detail"
      className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-[320px] rounded-[36px] border border-[#2c2838] bg-gradient-to-b from-[#17121f] to-[#0b0b0d] px-6 pb-7 pt-8 text-center shadow-[0_0_0_6px_#050505,0_30px_80px_-20px_rgba(0,0,0,.9)]">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Incoming · Hugz</p>
        <div className="relative mx-auto mb-5 mt-6 size-28">
          <span className="absolute -inset-2 rounded-full border-2 border-sun/60 [animation:hugz-ring_2s_ease-out_infinite]" />
          <span className="absolute -inset-2 rounded-full border-2 border-sun/60 [animation:hugz-ring_2s_ease-out_1s_infinite]" />
          <Mascot color={color} shape={shape} logo={logo} size="100%" className="relative" />
        </div>
        <h2 id="call-title" className="font-display text-xl font-bold">
          {agentName}
        </h2>
        <p className="mt-1 text-sm text-sun">{KIND_LABEL[kind] ?? "Needs you"}</p>
        <div id="call-detail" className="mt-4 rounded-2xl bg-surface-2 p-3 text-left text-sm leading-relaxed">
          <p className="font-semibold">{title}</p>
          <p className="mt-1 text-muted">{detail}</p>
          {url && (
            <a href={url} target="_blank" rel="noreferrer" className="mt-2 block truncate font-mono text-xs text-sky underline">
              {url}
            </a>
          )}
        </div>
        <div className="mt-6 flex justify-between px-4">
          <CallButton label="Later" onClick={onLater} className="bg-coral">
            <path d="M6 6l12 12M18 6L6 18" />
          </CallButton>
          <CallButton label="Done" onClick={onAnswer} className="bg-mint" buttonRef={answerRef}>
            <path d="M5 12l5 5 9-10" />
          </CallButton>
        </div>
        <p className="mt-4 text-xs text-faint">Do the step yourself, then tap Done.</p>
      </div>
    </div>
  );
}

function CallButton({
  label,
  onClick,
  className,
  buttonRef,
  children,
}: {
  label: string;
  onClick: () => void;
  className: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children: React.ReactNode;
}) {
  return (
    <span className="grid justify-items-center gap-1.5 text-xs text-muted">
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`grid size-16 place-items-center rounded-full transition-transform hover:scale-105 ${className}`}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {children}
        </svg>
      </button>
      {label}
    </span>
  );
}
