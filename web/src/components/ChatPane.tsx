"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, platform } from "@/lib/platform";
import { ACCEPT, DocCard, DocChip, DocViewerProvider, attachmentLine, splitAttachments, uploadFile, type DocRef } from "./Files";
import { IncomingCall } from "./IncomingCall";
import { Mascot } from "./Mascot";
import { planFor } from "@/lib/capabilities";
import { mediaIn, type Media } from "@/lib/media";
import { ModelPicker } from "./ModelPicker";
import type { AgentRow, Chip, ModelMode, ModelsInfo } from "./types";

type Props = {
  chatId: string;
  agent: AgentRow | null;
  models: ModelsInfo | null;
  onAgentsChanged: () => Promise<AgentRow[]>;
  onSelect: (id: string) => void;
  onEdit?: () => void;
  onOpenSettings?: () => void;
  defaultMode?: ModelMode;
  onBusy?: (busy: boolean) => void;
  onOpenApps?: () => void;
};

export function ChatPane(props: Props) {
  const [initial, setInitial] = useState<UIMessage[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api(`/api/chats/${props.chatId}`)
      .then((r) => r.json())
      .then((d: { messages: UIMessage[] }) => !cancelled && setInitial(d.messages ?? []))
      .catch(() => !cancelled && setInitial([]));
    return () => {
      cancelled = true;
    };
  }, [props.chatId]);

  if (!initial) {
    return (
      <div className="m-auto">
        <Mascot logo size={56} className="[animation:hugz-bob_1.6s_ease-in-out_infinite]" />
      </div>
    );
  }
  return <Conversation {...props} initial={initial} />;
}

const HOME_STARTERS = [
  "Every Monday, put last week's receipts from my inbox into an expenses sheet",
  "Watch three laptops I like and tell me when one drops under $900",
  "Draft polite replies to emails from my landlord and ask me before sending",
];

function Conversation({ chatId, agent, models, onAgentsChanged, onSelect, onEdit, onOpenSettings, defaultMode, onBusy, onOpenApps, initial }: Props & { initial: UIMessage[] }) {
  const isHome = chatId === "home";
  const [input, setInput] = useState("");
  const [attached, setAttached] = useState<DocRef[]>([]);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [callDismissed, setCallDismissed] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const claudeCode = useMemo(() => platform().claudeCode?.chat(chatId, agent?.model ?? null) ?? null, [chatId, agent?.model]);
  const transport = useMemo(() => {
    if (claudeCode) return claudeCode.transport;
    const p = platform();
    return new DefaultChatTransport({ api: `${p.apiBase}/api/chat`, headers: () => p.authHeaders() });
  }, [claudeCode]);
  const { messages, sendMessage, status, error, clearError, addToolApprovalResponse, stop, regenerate, setMessages } = useChat({
    id: chatId,
    messages: initial,
    transport,
    sendAutomaticallyWhen: claudeCode ? undefined : lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: ({ messages: all }) => {
      if (claudeCode) {
        void api(`/api/chats/${chatId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: all }),
        });
      }
      if (isHome) onAgentsChanged();
    },
  });

  const answer = (id: string, approved: boolean) => {
    if (!claudeCode) return addToolApprovalResponse({ id, approved });
    setAnswered((prev) => new Set(prev).add(id));
    void claudeCode.answer(id, approved);
  };

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    onBusy?.(busy);
  }, [busy, onBusy]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const pendingCall = findPendingCall(messages);

  const send = (text: string) => {
    const t = [text.trim(), ...attached.map(attachmentLine)].filter(Boolean).join("\n");
    if (!t || busy || uploading) return;
    if (error) clearError();
    sendMessage({ text: t });
    setInput("");
    setAttached([]);
    setUploadError(null);
  };

  const addFiles = async (files: FileList | File[]) => {
    const list = Array.from(files).slice(0, 8);
    if (!list.length) return;
    setUploadError(null);
    setUploading((n) => n + list.length);
    await Promise.all(
      list.map(async (f) => {
        try {
          const doc = await uploadFile(f, chatId);
          setAttached((a) => [...a, doc]);
        } catch (e) {
          setUploadError(e instanceof Error ? e.message : "Couldn't upload that file.");
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    inputRef.current?.focus();
  };

  const name = agent?.name ?? "Hugz";
  const color = agent?.color ?? "mint";
  const shape = agent?.shape ?? "circle";

  return (
    <DocViewerProvider>
      <div
        className="relative flex min-h-0 flex-1 flex-col"
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          setDragging(false);
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragging(false);
          void addFiles(e.dataTransfer.files);
        }}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-3 z-30 grid place-items-center rounded-3xl border-2 border-dashed border-fg/40 bg-black/70 backdrop-blur-sm [animation:hugz-fade_150ms_ease-out]">
            <p className="font-display text-2xl font-bold">Drop files for {agent?.name ?? "Hugz"}</p>
          </div>
        )}
        <ChatHeader
          agent={agent}
          models={models}
          onAgentsChanged={onAgentsChanged}
          onSelect={onSelect}
          onEdit={onEdit}
          onOpenSettings={onOpenSettings}
          defaultMode={defaultMode}
          onRan={async () => {
            const r = await api(`/api/chats/${chatId}`);
            const d = (await r.json()) as { messages: UIMessage[] };
            if (d.messages) setMessages(d.messages);
          }}
        />

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-6 md:px-8">
            {messages.length === 0 && (
              <EmptyState isHome={isHome} agent={agent} onPick={(t) => send(t)} onOpenApps={onOpenApps} />
            )}

            {messages.map((m, i) => (
              <MessageView
                key={m.id}
                message={m}
                onSmarter={
                  !claudeCode && !busy && i === messages.length - 1 && m.role === "assistant" && (m.metadata as Chip | undefined)?.tier !== "smart"
                    ? () => {
                        if (error) clearError();
                        void regenerate({ body: { tier: "smart" } });
                      }
                    : undefined
                }
                onApprove={(id, approved) => !answered.has(id) && answer(id, approved)}
                onOpenAgent={onSelect}
              />
            ))}

            {status === "submitted" && (
              <div className="flex items-center gap-2.5 text-sm text-muted" aria-live="polite">
                {isHome ? <Mascot logo size={26} /> : <Mascot color={color} shape={shape} size={26} />}
                <span>
                  {name} is working
                  <Dots />
                </span>
              </div>
            )}

            {error && (
              <ErrorNote
                error={error}
                onSmarter={
                  claudeCode || busy
                    ? undefined
                    : () => {
                        clearError();
                        void regenerate({ body: { tier: "smart" } });
                      }
                }
              />
            )}
          </div>
        </div>

        <form
          className="mx-auto w-full max-w-3xl px-4 pb-4 md:px-8 md:pb-6"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          {(attached.length > 0 || uploading > 0 || uploadError) && (
            <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
              {attached.map((d) => (
                <DocChip key={d.id} doc={d} onRemove={() => setAttached((a) => a.filter((x) => x.id !== d.id))} />
              ))}
              {uploading > 0 && <span className="text-[13px] text-muted">Uploading {uploading > 1 ? `${uploading} files` : "a file"}…</span>}
              {uploadError && <span className="text-[13px] text-coral">{uploadError}</span>}
            </div>
          )}
          <div className="flex items-end gap-2 rounded-3xl border border-line bg-surface-2 p-2 pl-2 focus-within:border-[#4a4a55]">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              aria-label="Attach files"
              title="Attach Word, Excel, PowerPoint, PDF, Markdown or HTML"
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-3 hover:text-fg"
            >
              <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 11.5l-7.8 7.8a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8" />
              </svg>
            </button>
            <label htmlFor={`composer-${chatId}`} className="sr-only">
              Message {name}
            </label>
            <textarea
              id={`composer-${chatId}`}
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder={isHome ? "Describe a job for a new Hugz…" : `Message ${name}`}
              className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed outline-none placeholder:text-faint focus-visible:outline-none [field-sizing:content]"
            />
            {busy ? (
              <button type="button" onClick={stop} className="h-10 shrink-0 rounded-full bg-surface-3 px-4 text-sm font-semibold hover:bg-[#2a2a30]">
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={(!input.trim() && !attached.length) || uploading > 0}
                className="h-10 shrink-0 rounded-full bg-fg px-4 text-sm font-semibold text-ink transition-opacity disabled:opacity-30"
              >
                Send
              </button>
            )}
          </div>
        </form>

        {pendingCall && callDismissed !== pendingCall.approvalId && !answered.has(pendingCall.approvalId) && (
          <IncomingCall
            agentName={name}
            color={color}
            shape={shape}
            logo={isHome}
            kind={pendingCall.input?.kind ?? "confirm"}
            title={pendingCall.input?.title ?? "Needs you"}
            detail={pendingCall.input?.detail ?? ""}
            url={pendingCall.input?.url}
            onAnswer={() => answer(pendingCall.approvalId, true)}
            onLater={() => (claudeCode ? answer(pendingCall.approvalId, false) : setCallDismissed(pendingCall.approvalId))}
          />
        )}
      </div>
    </DocViewerProvider>
  );
}

type CallInput = { kind: string; title: string; detail: string; url?: string };

function findPendingCall(messages: UIMessage[]) {
  for (let i = messages.length - 1; i >= 0; i--) {
    for (const p of messages[i].parts) {
      if (isToolUIPart(p) && getToolName(p) === "callUser" && p.state === "approval-requested" && !p.approval.isAutomatic) {
        return { approvalId: p.approval.id, input: p.input as CallInput };
      }
    }
  }
  return null;
}

type RunsInfo = {
  runs: { id: string; status: string; summary: string; startedAt: string; trigger: string }[];
  understood: boolean;
  next: string | null;
  automatic: boolean;
};

function whenLabel(iso: string) {
  const d = new Date(iso);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (days === 0) return `today ${time}`;
  if (days === 1) return `tomorrow ${time}`;
  return `${d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} ${time}`;
}

function ChatHeader({
  agent,
  models,
  onAgentsChanged,
  onSelect,
  onEdit,
  onOpenSettings,
  defaultMode,
  onRan,
}: {
  agent: AgentRow | null;
  models: ModelsInfo | null;
  onAgentsChanged: () => Promise<AgentRow[]>;
  onSelect: (id: string) => void;
  onEdit?: () => void;
  onOpenSettings?: () => void;
  defaultMode?: ModelMode;
  onRan: () => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [runs, setRuns] = useState<RunsInfo | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const agentId = agent?.id;
  const schedule = agent?.schedule;
  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;
    api(`/api/agents/${agentId}/runs`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: RunsInfo | null) => !cancelled && setRuns(d))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [agentId, schedule, running]);

  const runNow = async () => {
    if (!agent || running) return;
    setRunning(true);
    setRunError(null);
    const res = await api(`/api/agents/${agent.id}/run`, { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      const body = res ? await res.json().catch(() => ({})) : {};
      setRunError(body.error ?? "Couldn't start the run.");
    }
    await onRan();
    setRunning(false);
  };

  const lastRun = runs?.runs[0];

  const setModel = async (model: string) => {
    if (!agent) return;
    setSaving(true);
    const mode = model.startsWith("mode:") ? model.slice(5) : null;
    await api(`/api/agents/${agent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode ? { model: null, modelMode: mode === "default" ? null : mode } : { model: model || null }),
    });
    await onAgentsChanged();
    setSaving(false);
  };

  const remove = async () => {
    if (!agent) return;
    await api(`/api/agents/${agent.id}`, { method: "DELETE" });
    await onAgentsChanged();
    onSelect("home");
  };

  return (
    <header className="flex min-h-16 items-center gap-2 border-b border-line px-4 py-3 sm:gap-3 md:px-8">
      <button
        type="button"
        onClick={onEdit}
        disabled={!onEdit}
        title={onEdit ? "Edit name, shape and colour" : undefined}
        className="group flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
      >
        {agent ? <Mascot color={agent.color} shape={agent.shape} size={38} /> : <Mascot logo size={38} />}
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-1.5 font-display text-lg font-bold leading-tight">
            <span className="truncate">{agent?.name ?? "Hugz"}</span>
            {onEdit && (
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-faint opacity-0 transition-opacity group-hover:opacity-100" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M10.5 3.5l2 2L6 12H4v-2z" />
              </svg>
            )}
          </span>
          <span className="block truncate text-[13px] text-muted">
            {agent ? (agent.job ? (agent.schedule ?? "Works when you ask") : "New — tell me my job") : "Tell me a job and I'll set up a Hugz for it"}
            {agent?.schedule && runs && (runs.understood ? (runs.next ? ` · next ${whenLabel(runs.next)}` : "") : " · I couldn't read this schedule")}
            {lastRun && lastRun.status === "needs-you" && <span className="text-sun"> · needs you</span>}
            {lastRun && lastRun.status === "failed" && <span className="text-coral" title={lastRun.summary}> · last run failed</span>}
          </span>
        </span>
      </button>

      {agent?.job && (
        <button
          type="button"
          onClick={runNow}
          disabled={running}
          title={runError ?? "Do the job now, like a scheduled run"}
          aria-label={running ? "Working" : "Run now"}
          className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] font-semibold transition-colors sm:px-3.5 ${
            runError ? "border-coral/50 text-coral" : "border-line text-fg hover:bg-surface-2"
          } disabled:opacity-70`}
        >
          {running ? (
            <span className="size-3 animate-spin rounded-full border-2 border-fg border-r-transparent" />
          ) : (
            <svg viewBox="0 0 16 16" className="size-3" fill="currentColor">
              <path d="M4 2.8v10.4a.6.6 0 00.9.5l8.4-5.2a.6.6 0 000-1L4.9 2.3a.6.6 0 00-.9.5z" />
            </svg>
          )}
          <span className="hidden sm:inline">{running ? "Working…" : "Run now"}</span>
        </button>
      )}

      {agent && models && (
        <ModelPicker
          models={models}
          value={agent.model ?? (agent.modelMode ? `mode:${agent.modelMode}` : "mode:default")}
          disabled={saving}
          defaultMode={defaultMode}
          onPick={setModel}
          onOpenSettings={onOpenSettings}
        />
      )}

      {agent &&
        (confirmDelete ? (
          <span className="flex items-center gap-2 text-[13px]">
            <span className="hidden text-muted sm:inline">Delete {agent.name} and its chat?</span>
            <button type="button" onClick={remove} className="rounded-full bg-coral px-3 py-1.5 font-semibold text-ink">
              Delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="rounded-full bg-surface-3 px-3 py-1.5">
              Keep
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label={`Delete ${agent.name}`}
            title={`Delete ${agent.name}`}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] text-muted hover:bg-surface-2 hover:text-fg sm:w-auto sm:px-3"
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4 sm:hidden" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.2a1 1 0 001 .8h3.8a1 1 0 001-.8l.6-8.2" />
            </svg>
            <span className="hidden sm:inline">Delete</span>
          </button>
        ))}
    </header>
  );
}

function EmptyState({ isHome, agent, onPick, onOpenApps }: { isHome: boolean; agent: AgentRow | null; onPick: (t: string) => void; onOpenApps?: () => void }) {
  const starters = isHome
    ? HOME_STARTERS
    : ["What can you do for me?", "Do your job now and show me the result", "What do you remember about me?"];
  return (
    <div className="flex flex-col items-center gap-5 py-12 text-center">
      {agent ? <Mascot color={agent.color} shape={agent.shape} size={112} /> : <Mascot logo size={112} />}
      <div>
        <h2 className="font-display text-3xl font-extrabold tracking-tight">
          {isHome ? "What should a Hugz do for you?" : `Hi, I'm ${agent?.name}`}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-muted">
          {isHome
            ? "Describe the job in plain words. I'll ask anything I need and set up a Hugz for it."
            : agent?.job.split("\n")[0]}
        </p>
      </div>
      <div className="flex w-full max-w-xl flex-col gap-2">
        {starters.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onPick(s)}
            className="rounded-2xl border border-line bg-surface px-4 py-3 text-left text-sm hover:border-[#3a3a42] hover:bg-surface-2"
          >
            {s}
          </button>
        ))}
      </div>
      {agent?.job && <JobPlan agent={agent} onOpenApps={onOpenApps} />}
    </div>
  );
}

function JobPlan({ agent, onOpenApps }: { agent: AgentRow; onOpenApps?: () => void }) {
  const plan = planFor(agent.job, agent.schedule);
  const [connected, setConnected] = useState<Set<string>>(new Set());
  const [logos, setLogos] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!plan.better.length) return;
    let live = true;
    api("/api/connections")
      .then((r) => r.json())
      .then((d: { connected?: { app: string }[]; apps?: { id: string; logo: string }[] }) => {
        if (!live) return;
        setConnected(new Set((d.connected ?? []).map((c) => c.app)));
        setLogos(Object.fromEntries((d.apps ?? []).map((a) => [a.id, a.logo])));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [plan.better.length]);
  return (
    <div className="w-full max-w-xl rounded-[22px] border border-line bg-surface p-5 text-left">
      <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">How I&apos;ll do this</p>
      <ul className="mt-3 flex flex-col gap-2">
        {plan.can.map((c) => (
          <li key={c} className="flex items-start gap-2.5 text-[14px]">
            <span className="mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-mint/15 text-[10px] text-mint">✓</span>
            {c}
          </li>
        ))}
        {plan.later.map((c) => (
          <li key={c} className="flex items-start gap-2.5 text-[13.5px] text-muted">
            <span className="mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-surface-3 text-[10px]">…</span>
            {c}
          </li>
        ))}
      </ul>
      {plan.better.length > 0 && (
        <>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Even better with (optional)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {plan.better.map((b) => {
              const on = connected.has(b.app);
              return (
                <button
                  key={b.app}
                  type="button"
                  disabled={on || !onOpenApps}
                  onClick={onOpenApps}
                  title={`${b.name}: ${b.why}`}
                  className={`flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-[13px] transition-colors ${on ? "border-mint/30 text-mint" : "border-line text-muted hover:border-fg/25 hover:text-fg"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {logos[b.app] ? <img src={logos[b.app]} alt="" className="h-5 w-5 rounded-md object-contain" /> : <span className="h-5 w-5 rounded-md bg-surface-3" />}
                  {on ? `${b.name} connected` : `${b.name}: ${b.why}`}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function MessageView({
  message,
  onApprove,
  onOpenAgent,
  onSmarter,
}: {
  message: UIMessage;
  onApprove: (approvalId: string, approved: boolean) => void;
  onOpenAgent: (id: string) => void;
  onSmarter?: () => void;
}) {
  if (message.role === "user" && (message.metadata as { run?: string } | undefined)?.run) {
    const run = (message.metadata as { run: string }).run;
    return (
      <div className="my-1 flex items-center gap-3 text-[12px] text-faint">
        <span className="h-px flex-1 bg-line" />
        <span>{run === "schedule" ? "⏰ Scheduled run" : "▶ Run now"}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    );
  }
  if (message.role === "user") {
    const { files, text } = splitAttachments(message.parts.map((p) => (p.type === "text" ? p.text : "")).join(""));
    return (
      <div className="flex max-w-[85%] flex-col items-end gap-1.5 self-end">
        {files.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5">
            {files.map((f) => (
              <DocChip key={f.id} doc={f} />
            ))}
          </div>
        )}
        {text && <div className="whitespace-pre-wrap rounded-2xl rounded-tr-md bg-fg px-4 py-2.5 text-[15px] leading-relaxed text-ink">{text}</div>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {message.parts.map((part, i) => {
        const key = `${message.id}-${i}`;
        if (part.type === "text") {
          if (!part.text.trim()) return null;
          return (
            <div key={key} className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-tl-md bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed">
              {part.text}
            </div>
          );
        }
        if (isToolUIPart(part)) {
          return <ToolView key={key} part={part} onApprove={onApprove} onOpenAgent={onOpenAgent} />;
        }
        return null;
      })}
      <ModelChip chip={message.metadata as Chip | undefined} onSmarter={onSmarter} />
    </div>
  );
}

const TIER_DOT: Record<string, string> = { light: "bg-sky", balanced: "bg-mint", smart: "bg-grape" };
const TIER_NAME: Record<string, string> = { light: "Light", balanced: "Balanced", smart: "Smart" };

function ModelChip({ chip, onSmarter }: { chip?: Chip; onSmarter?: () => void }) {
  if (!chip?.modelLabel && !onSmarter) return null;
  const tip = [
    chip?.auto ? `Hugz Auto picked ${chip.tier ? TIER_NAME[chip.tier] : "a model"}${chip.why ? ` because ${chip.why}` : ""}` : "You pinned this model",
    chip?.fellBack ? `${chip.fellBack} model${chip.fellBack > 1 ? "s" : ""} didn't answer, so Hugz moved on` : "",
    chip?.model ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="flex flex-wrap items-center gap-2 pl-1 [animation:hugz-fade_200ms_ease-out]">
      {chip?.modelLabel && (
        <span title={tip} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] text-muted">
          <span className={`size-1.5 rounded-full ${TIER_DOT[chip.tier ?? "balanced"] ?? "bg-mint"}`} />
          {chip.auto && <span className="font-semibold text-fg">Auto</span>}
          {chip.tier && <span>{TIER_NAME[chip.tier]}</span>}
          <span className="text-faint">·</span>
          <span className="max-w-[16rem] truncate">{chip.modelLabel}</span>
          {chip.fellBack > 0 && <span className="text-sun">↻{chip.fellBack}</span>}
        </span>
      )}
      {onSmarter && (
        <button
          type="button"
          onClick={onSmarter}
          className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          ✦ Try a smarter model
        </button>
      )}
    </div>
  );
}

type ToolPart = Extract<UIMessage["parts"][number], { toolCallId: string }>;

function ToolView({
  part,
  onApprove,
  onOpenAgent,
}: {
  part: ToolPart;
  onApprove: (approvalId: string, approved: boolean) => void;
  onOpenAgent: (id: string) => void;
}) {
  const name = getToolName(part);
  const input = (part.input ?? {}) as Record<string, string | undefined>;
  const output = (part.state === "output-available" ? part.output : undefined) as Record<string, unknown> | undefined;

  if (name === "createAgent") {
    if (part.state === "output-available" && output) {
      return (
        <button
          type="button"
          onClick={() => onOpenAgent(String(output.id))}
          className="flex max-w-sm items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left hover:border-[#3a3a42]"
        >
          <Mascot color={String(output.color)} shape={String(output.shape)} size={48} />
          <span className="min-w-0">
            <span className="block text-xs text-mint">New Hugz ready</span>
            <span className="block font-display text-lg font-bold">{String(output.name)}</span>
            <span className="block text-xs text-muted">Open chat →</span>
          </span>
        </button>
      );
    }
    return <Status tone="busy">Setting up {input.name ?? "a new Hugz"}…</Status>;
  }

  if (name === "createDocument" || name === "editDocument") {
    if (part.state === "output-available" && output?.id) {
      const changes = Array.isArray(output.changes) ? (output.changes as string[]).join(", ") : undefined;
      return (
        <DocCard
          doc={{ id: String(output.id), name: String(output.name), kind: String(output.kind), version: Number(output.version) }}
          title={name === "createDocument" ? "New file" : "Edited"}
          detail={changes}
        />
      );
    }
    if (part.state === "output-available" && output?.error) return <Status tone="bad">{String(output.error)}</Status>;
    if (part.state === "output-error") return <Status tone="bad">Couldn&apos;t finish that file</Status>;
    return <Status tone="busy">{name === "createDocument" ? `Making ${input.name ?? "a file"}…` : "Editing the file…"}</Status>;
  }

  if (name === "readDocument") {
    if (part.state === "output-available") return output?.error ? <Status tone="bad">{String(output.error)}</Status> : <Status tone="good">Read {String(output?.name ?? "the file")}</Status>;
    return <Status tone="busy">Reading the file…</Status>;
  }

  if (name === "listDocuments") {
    return <Status tone={part.state === "output-available" ? "good" : "busy"}>{part.state === "output-available" ? "Looked through your files" : "Looking through your files…"}</Status>;
  }

  if (name === "readWebpage") {
    const host = safeHost(input.url);
    if (part.state === "output-error") return <Status tone="bad">Couldn&apos;t read {host}</Status>;
    if (part.state === "output-available") {
      const note = output?.note ? ` · ${String(output.note)}` : "";
      return <Status tone={output?.text ? "good" : "bad"}>Read {host}{note}</Status>;
    }
    return <Status tone="busy">Reading {host}…</Status>;
  }

  if (WEB_TOOLS.has(name)) {
    return <WebToolView name={name} part={part} input={input} output={output} />;
  }

  if (name.includes("__")) {
    return <AppToolView name={name} part={part} onApprove={onApprove} />;
  }

  if (name.startsWith("browser")) {
    return <BrowserView name={name} part={part} input={input} output={output} onApprove={onApprove} />;
  }

  if (name === "remember") {
    if (part.state === "output-available") return <Status tone="good">Saved to memory: {input.fact}</Status>;
    return <Status tone="busy">Remembering…</Status>;
  }

  if (name === "callUser") {
    if (part.state === "approval-requested") return <Status tone="call">Calling you: {input.title}</Status>;
    if (part.state === "output-denied") return <Status tone="bad">You chose Later: {input.title}</Status>;
    if (part.state === "output-available" || part.state === "approval-responded") return <Status tone="good">You handled: {input.title}</Status>;
    return <Status tone="busy">Getting ready to call you…</Status>;
  }

  if (name === "sendEmail") {
    if (part.state === "approval-requested" && !part.approval.isAutomatic) {
      return (
        <div className="max-w-xl rounded-2xl border border-sun/30 bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-sun">Approve this email?</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">To</dt>
            <dd className="min-w-0 break-words">{input.to}</dd>
            <dt className="text-muted">Subject</dt>
            <dd className="min-w-0 break-words">{input.subject}</dd>
          </dl>
          <p className="mt-3 whitespace-pre-wrap rounded-xl bg-surface-2 p-3 text-sm leading-relaxed">{input.body}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onApprove(part.approval.id, true)} className="rounded-full bg-mint px-4 py-2 text-sm font-semibold text-ink">
              Approve
            </button>
            <button type="button" onClick={() => onApprove(part.approval.id, false)} className="rounded-full bg-surface-3 px-4 py-2 text-sm font-semibold">
              Decline
            </button>
          </div>
        </div>
      );
    }
    if (part.state === "output-denied") return <Status tone="bad">You declined the email to {input.to}</Status>;
    if (part.state === "output-available") return <Status tone="good">Email to {input.to} approved and queued</Status>;
    return <Status tone="busy">Drafting an email…</Status>;
  }

  return <Status tone="busy">{name}</Status>;
}

const WEB_TOOLS = new Set(["webSearch", "webAnswer", "siteMap", "readPages", "crawlSite", "checkWebJob"]);

type WebOut = {
  error?: string;
  results?: { url: string; title: string; description?: string }[];
  found?: boolean;
  answer?: unknown;
  sources?: string[];
  urls?: string[];
  total?: number;
  pages?: { url: string; ok?: boolean; text?: string }[];
  pagesCount?: number;
  status?: string;
  via?: string;
};

function WebToolView({ name, part, input, output }: { name: string; part: ToolPart; input: Record<string, unknown>; output: unknown }) {
  const out = (output ?? {}) as WebOut;
  const busy = part.state !== "output-available" && part.state !== "output-error";
  const host = safeHost(typeof input.url === "string" ? input.url : undefined);
  const busyText =
    name === "webSearch" ? `Searching the web for “${String(input.query ?? "")}”…`
    : name === "webAnswer" ? "Looking up the answer…"
    : name === "siteMap" ? `Mapping ${host}…`
    : name === "readPages" ? `Reading ${Array.isArray(input.urls) ? input.urls.length : "several"} pages…`
    : name === "crawlSite" ? `Reading pages on ${host}…`
    : "Checking on the web job…";
  if (busy) return <Status tone="busy">{busyText}</Status>;
  if (part.state === "output-error" || out.error) return <Status tone="bad">{out.error ?? "That web step failed."}</Status>;
  if (out.status === "still running" && !out.pages?.length) return <Status tone="busy">Olostep is still working on it…</Status>;

  const chip = out.via === "olostep" ? <span className="ml-1.5 rounded-full border border-line px-1.5 py-px text-[10.5px] text-faint">via Olostep</span> : null;
  const linkList = (items: { url: string; label: string; sub?: string }[]) => (
    <ul className="mt-1.5 flex max-w-xl flex-col gap-1 border-l border-line pl-3">
      {items.slice(0, 5).map((it) => (
        <li key={it.url} className="min-w-0 text-[13px] leading-snug">
          <a href={it.url} target="_blank" rel="noreferrer" className="block truncate text-fg/90 underline-offset-2 hover:underline">
            {it.label}
          </a>
          {it.sub && <span className="block truncate text-[12px] text-faint">{it.sub}</span>}
        </li>
      ))}
      {items.length > 5 && <li className="text-[12px] text-faint">+{items.length - 5} more</li>}
    </ul>
  );

  if (name === "webSearch") {
    const r = out.results ?? [];
    return (
      <div>
        <Status tone={r.length ? "good" : "bad"}>
          {r.length ? `Searched “${String(input.query ?? "")}”: ${r.length} results` : `Nothing found for “${String(input.query ?? "")}”`}
          {chip}
        </Status>
        {r.length > 0 && linkList(r.map((x) => ({ url: x.url, label: x.title || safeHost(x.url), sub: safeHost(x.url) })))}
      </div>
    );
  }
  if (name === "webAnswer") {
    if (!out.found) return <Status tone="bad">Couldn&apos;t find a reliable answer{chip}</Status>;
    const a = out.answer;
    if (a === null || a === undefined) {
      return (
        <div>
          <Status tone="good">
            Read {out.sources?.length ?? 0} sources for “{String(input.question ?? "")}”{chip}
          </Status>
          {(out.sources?.length ?? 0) > 0 && linkList((out.sources ?? []).map((u) => ({ url: u, label: safeHost(u) })))}
        </div>
      );
    }
    const text = typeof a === "string" ? a : Object.entries((a ?? {}) as Record<string, unknown>).map(([k, v]) => `${k.replace(/_/g, " ")}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join(" · ");
    return (
      <div>
        <Status tone="good">
          Found: {text.slice(0, 220)}
          {chip}
        </Status>
        {(out.sources?.length ?? 0) > 0 && linkList((out.sources ?? []).map((u) => ({ url: u, label: safeHost(u) })))}
      </div>
    );
  }
  if (name === "siteMap") {
    return (
      <Status tone={(out.urls?.length ?? 0) > 0 ? "good" : "bad"}>
        Mapped {host}: {out.total ?? out.urls?.length ?? 0} pages{chip}
      </Status>
    );
  }
  const pages = out.pages ?? [];
  const read = pages.filter((p) => p.ok !== false && (p.text ?? "").length > 0);
  return (
    <div>
      <Status tone={read.length ? "good" : "bad"}>
        {name === "crawlSite" ? `Read ${read.length} pages on ${host}` : `Read ${read.length} of ${pages.length} pages`}
        {out.status === "still running" ? " so far" : ""}
        {chip}
      </Status>
      {read.length > 0 && linkList(read.map((p) => ({ url: p.url, label: safeHost(p.url) + new URL(p.url).pathname })))}
    </div>
  );
}

function AppToolView({ name, part, onApprove }: { name: string; part: ToolPart; onApprove: (approvalId: string, approved: boolean) => void }) {
  const [app, ...rest] = name.split("__");
  const action = rest.join("__").replace(/[_-]+/g, " ");
  const appName = app.charAt(0).toUpperCase() + app.slice(1);
  if (part.state === "approval-requested" && !part.approval.isAutomatic) {
    return (
      <div className="max-w-xl rounded-2xl border border-sun/30 bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-sun">
          {appName}: {action}?
        </p>
        <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-surface-2 p-3 font-mono text-[12.5px] leading-relaxed text-muted">
          {JSON.stringify(part.input ?? {}, null, 2)}
        </pre>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => onApprove(part.approval.id, true)} className="rounded-full bg-mint px-4 py-2 text-sm font-semibold text-ink">
            Approve
          </button>
          <button type="button" onClick={() => onApprove(part.approval.id, false)} className="rounded-full bg-surface-3 px-4 py-2 text-sm font-semibold">
            Decline
          </button>
        </div>
      </div>
    );
  }
  if (part.state === "output-denied") return <Status tone="bad">You declined {appName}: {action}</Status>;
  if (part.state === "output-error") return <Status tone="bad">{appName} couldn&apos;t {action}</Status>;
  if (part.state === "output-available") {
    const media = mediaIn(part.output);
    if (!media.length) return <Status tone="good">{appName}: {action}</Status>;
    return (
      <div className="flex max-w-xl flex-col gap-2">
        <Status tone="good">
          {appName}: {action}
        </Status>
        <MediaGallery items={media} />
      </div>
    );
  }
  return <Status tone="busy">{appName}: {action}…</Status>;
}

function MediaGallery({ items }: { items: Media[] }) {
  const [zoom, setZoom] = useState<string | null>(null);
  const images = items.filter((m) => m.kind === "image");
  const rest = items.filter((m) => m.kind !== "image");
  return (
    <div className="flex flex-col gap-2">
      {images.length > 0 && (
        <div className={`grid gap-2 ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {images.map((m) => (
            <figure key={m.src} className="group relative overflow-hidden rounded-2xl border border-line bg-surface">
              <button type="button" onClick={() => setZoom(m.src)} className="block w-full" aria-label="View full size">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.src} alt="" loading="lazy" className="max-h-[420px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
              </button>
              <MediaDownload item={m} className="absolute bottom-2 right-2 opacity-0 transition-opacity group-hover:opacity-100" />
            </figure>
          ))}
        </div>
      )}
      {rest.map((m) => (
        <figure key={m.src} className="overflow-hidden rounded-2xl border border-line bg-surface p-2">
          {m.kind === "video" ? (
            <video src={m.src} controls playsInline preload="metadata" className="max-h-[420px] w-full rounded-xl bg-black" />
          ) : (
            <audio src={m.src} controls preload="metadata" className="w-full" />
          )}
          <figcaption className="mt-1.5 flex items-center justify-between gap-2 px-1.5 text-[12px] text-muted">
            <span className="truncate">{m.name}</span>
            <MediaDownload item={m} />
          </figcaption>
        </figure>
      ))}
      {zoom && (
        <button type="button" onClick={() => setZoom(null)} className="fixed inset-0 z-50 grid cursor-zoom-out place-items-center bg-black/85 p-6 [animation:hugz-fade_150ms_ease_both]" aria-label="Close">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-2xl" />
        </button>
      )}
    </div>
  );
}

function MediaDownload({ item, className = "" }: { item: Media; className?: string }) {
  return (
    <a
      href={item.src}
      download={item.name}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-[12px] font-semibold text-fg backdrop-blur hover:bg-black/90 ${className}`}
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10" />
      </svg>
      Download
    </a>
  );
}

const BLOCKER_LABEL: Record<string, string> = { captcha: "Needs you: CAPTCHA", login: "Needs you: sign in", payment: "Needs you: payment" };

function BrowserView({
  name,
  part,
  input,
  output,
  onApprove,
}: {
  name: string;
  part: ToolPart;
  input: Record<string, string | undefined>;
  output?: Record<string, unknown>;
  onApprove: (approvalId: string, approved: boolean) => void;
}) {
  const [big, setBig] = useState(false);
  if (name === "browserSubmit" && part.state === "approval-requested" && !part.approval.isAutomatic) {
    return (
      <div className="max-w-xl rounded-2xl border border-sun/30 bg-surface p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-sun">Press “{input.button}”?</p>
        <p className="mt-2 text-sm leading-relaxed">{input.what}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => onApprove(part.approval.id, true)} className="rounded-full bg-mint px-4 py-2 text-sm font-semibold text-ink">
            Yes, press it
          </button>
          <button type="button" onClick={() => onApprove(part.approval.id, false)} className="rounded-full bg-surface-3 px-4 py-2 text-sm font-semibold">
            No
          </button>
        </div>
      </div>
    );
  }
  if (name === "browserSubmit" && part.state === "output-denied") return <Status tone="bad">You said no to “{input.button}”</Status>;
  if (name === "browserClose") return <Status tone="good">Closed the browser</Status>;

  const busyText: Record<string, string> = {
    browserOpen: `Opening ${safeHost(input.url)}…`,
    browserRead: "Looking at the page…",
    browserClick: `Clicking “${input.target ?? ""}”…`,
    browserType: `Typing into “${input.field ?? ""}”…`,
    browserPress: `Pressing ${input.key ?? "a key"}…`,
    browserSubmit: `Pressing “${input.button ?? ""}”…`,
  };
  if (part.state === "output-error") return <Status tone="bad">The browser step failed</Status>;
  if (part.state !== "output-available") return <Status tone="busy">{busyText[name] ?? "Using the browser…"}</Status>;
  if (output?.error) return <Status tone="bad">{String(output.error)}</Status>;

  const url = typeof output?.url === "string" ? output.url : undefined;
  const title = typeof output?.title === "string" && output.title ? output.title : safeHost(url);
  const shot = typeof output?.shot === "string" ? `${platform().apiBase}/api/browser/shot/${output.shot}` : null;
  const blocker = typeof output?.blocker === "string" ? output.blocker : null;
  const done: Record<string, string> = {
    browserOpen: "Opened",
    browserRead: "Looked at",
    browserClick: `Clicked “${input.target ?? ""}” →`,
    browserType: `Typed into “${input.field ?? ""}” on`,
    browserPress: `Pressed ${input.key ?? ""} on`,
    browserSubmit: `Pressed “${input.button ?? ""}” →`,
  };

  return (
    <div className={`flex max-w-xl gap-3 rounded-2xl border bg-surface p-2.5 ${blocker ? "border-sun/40" : "border-line"}`}>
      {shot && (
        <button type="button" onClick={() => setBig((b) => !b)} className="shrink-0 overflow-hidden rounded-xl border border-line" title="Show a bigger preview">
          <img src={shot} alt={`Preview of ${title}`} className={`${big ? "w-[28rem]" : "w-28"} block bg-surface-2 transition-[width] duration-300`} />
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 py-0.5">
        <span className="flex items-center gap-1.5 text-[12px] text-muted">
          <span className="size-1.5 rounded-full bg-mint" />
          {done[name] ?? "Browser"} {safeHost(url)}
        </span>
        <span className="truncate text-sm font-semibold">{title}</span>
        <span className="flex flex-wrap items-center gap-2">
          {blocker && <span className="rounded-full bg-sun/15 px-2 py-0.5 text-[11.5px] font-semibold text-sun">{BLOCKER_LABEL[blocker] ?? "Needs you"}</span>}
          {url && (
            <button type="button" onClick={() => platform().openExternal(url)} className="text-[12px] text-muted underline-offset-4 hover:text-fg hover:underline">
              Take over in your browser ↗
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

function Status({ tone, children }: { tone: "busy" | "good" | "bad" | "call"; children: React.ReactNode }) {
  const dot = { busy: "bg-faint", good: "bg-mint", bad: "bg-coral", call: "bg-sun" }[tone];
  return (
    <div className={`flex items-center gap-2 text-[13px] ${tone === "call" ? "text-sun" : "text-muted"}`}>
      <span className={`size-1.5 shrink-0 rounded-full ${dot} ${tone === "busy" || tone === "call" ? "[animation:hugz-dot_1.2s_infinite]" : ""}`} />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

function Dots() {
  return (
    <span aria-hidden="true">
      <span className="[animation:hugz-dot_1.2s_infinite]">.</span>
      <span className="[animation:hugz-dot_1.2s_.2s_infinite]">.</span>
      <span className="[animation:hugz-dot_1.2s_.4s_infinite]">.</span>
    </span>
  );
}

function ErrorNote({ error, onSmarter }: { error: Error; onSmarter?: () => void }) {
  let text = error.message;
  try {
    const parsed = JSON.parse(error.message);
    if (parsed?.error) text = parsed.error;
  } catch {}
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm">
      <span className="min-w-0 flex-1">{text || "Something went wrong. Try again."}</span>
      {onSmarter && !/Settings → Models/.test(text) && (
        <button type="button" onClick={onSmarter} className="rounded-full bg-fg px-3 py-1.5 text-[13px] font-semibold text-ink">
          Try a smarter model
        </button>
      )}
    </div>
  );
}

function safeHost(url?: string) {
  try {
    return url ? new URL(url).host : "the page";
  } catch {
    return "the page";
  }
}
