"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/platform";
import { HUG_COLORS, isHugColor } from "@/lib/palette";
import { Mascot } from "./Mascot";
import type { AgentRow, GroupEntry, GroupRow, GroupToolCall } from "./types";

type StreamEvent =
  | { type: "turn-start"; id: string; author: string }
  | { type: "text-delta"; id: string; delta: string }
  | { type: "tool-call"; id: string; toolCallId: string; name: string; input: unknown }
  | { type: "tool-result"; id: string; toolCallId: string; output: unknown; state: GroupToolCall["state"] }
  | { type: "turn-end"; id: string }
  | { type: "error"; message: string }
  | { type: "done" };

const NEEDS_YOU = new Set(["callUser", "sendEmail"]);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function GroupPane({
  group,
  agents,
  onEdit,
  onDeleted,
}: {
  group: GroupRow;
  agents: AgentRow[];
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const members = useMemo(() => agents.filter((a) => group.memberIds.includes(a.id)), [agents, group.memberIds]);
  const [entries, setEntries] = useState<GroupEntry[] | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [suggest, setSuggest] = useState<{ query: string; index: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let live = true;
    api(`/api/groups/${group.id}`)
      .then((r) => r.json())
      .then((d: { entries?: GroupEntry[] }) => live && setEntries(d.entries ?? []))
      .catch(() => live && setEntries([]));
    inputRef.current?.focus();
    return () => {
      live = false;
    };
  }, [group.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [entries]);

  const update = (fn: (list: GroupEntry[]) => GroupEntry[]) => setEntries((list) => fn(list ?? []));
  const patchEntry = (id: string, fn: (e: GroupEntry) => GroupEntry) => update((list) => list.map((e) => (e.id === id ? fn(e) : e)));

  function apply(ev: StreamEvent) {
    if (ev.type === "turn-start") update((list) => [...list, { id: ev.id, author: ev.author, text: "", tools: [], at: new Date().toISOString() }]);
    else if (ev.type === "text-delta") patchEntry(ev.id, (e) => ({ ...e, text: e.text + ev.delta }));
    else if (ev.type === "tool-call")
      patchEntry(ev.id, (e) => ({ ...e, tools: [...e.tools, { id: ev.toolCallId, name: ev.name, input: ev.input, state: "running" }] }));
    else if (ev.type === "tool-result")
      patchEntry(ev.id, (e) => ({ ...e, tools: e.tools.map((t) => (t.id === ev.toolCallId ? { ...t, output: ev.output, state: ev.state } : t)) }));
    else if (ev.type === "error") setError(ev.message);
  }

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setError(null);
    setInput("");
    setSuggest(null);
    update((list) => [...list, { id: `local-${Date.now()}`, author: "user", text: t, tools: [], at: new Date().toISOString() }]);
    try {
      const res = await api(`/api/groups/${group.id}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: t }),
      });
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "Couldn't send. Try again.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";
        for (const chunk of chunks) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (line) apply(JSON.parse(line.slice(6)) as StreamEvent);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send. Try again.");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function decide(tool: GroupToolCall, approved: boolean) {
    setAnswered((s) => new Set(s).add(tool.id));
    await api("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId: `group:${group.id}`, approved, tool: tool.name }),
    }).catch(() => {});
  }

  async function remove() {
    const res = await api(`/api/groups/${group.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) onDeleted();
  }

  const options = useMemo(() => {
    if (!suggest) return [];
    const q = suggest.query.toLowerCase();
    const list: { id: string; name: string; agent: AgentRow | null }[] = members
      .filter((m) => m.name.toLowerCase().startsWith(q))
      .map((m) => ({ id: m.id, name: m.name, agent: m }));
    if ("all".startsWith(q) && members.length > 1) list.push({ id: "all", name: "all", agent: null });
    return list;
  }, [suggest, members]);

  const onInput = (value: string, caret: number) => {
    setInput(value);
    const match = value.slice(0, caret).match(/(?:^|\s)@([\p{L}\p{N}_-]*)$/u);
    setSuggest(match ? { query: match[1], index: 0 } : null);
  };

  const insert = (name: string) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? input.length;
    const before = input.slice(0, caret).replace(/@([\p{L}\p{N}_-]*)$/u, `@${name} `);
    const next = before + input.slice(caret);
    setInput(next);
    setSuggest(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const author = (id: string) => members.find((m) => m.id === id) ?? agents.find((a) => a.id === id) ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-5 py-3 md:px-8">
        <div className="flex">
          {members.slice(0, 4).map((m, i) => (
            <span key={m.id} className="-ml-2.5 rounded-full bg-bg p-0.5 first:ml-0" style={{ zIndex: 10 - i }}>
              <Mascot color={m.color} shape={m.shape} size={30} />
            </span>
          ))}
        </div>
        <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
          <span className="block truncate font-display text-[17px] font-bold"># {group.name}</span>
          <span className="block truncate text-[12.5px] text-muted">{members.map((m) => `@${m.name}`).join("  ")}</span>
        </button>
        <button type="button" onClick={onEdit} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-fg">
          Edit
        </button>
        <button type="button" onClick={remove} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-coral">
          Delete
        </button>
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6 md:px-8">
          {entries && entries.length === 0 && (
            <div className="hugz-rise mx-auto mt-10 flex max-w-sm flex-col items-center text-center">
              <div className="flex">
                {members.map((m, i) => (
                  <span key={m.id} className="hugz-drop -ml-3 first:ml-0" style={{ animationDelay: `${i * 90}ms` }}>
                    <Mascot color={m.color} shape={m.shape} size={56} />
                  </span>
                ))}
              </div>
              <h2 className="mt-5 font-display text-[26px] font-extrabold tracking-tight">Talk to the team</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
                Tag {members[0] ? `@${members[0].name}` : "a Hugz"} to give them a task. Without a tag, Hugz picks who should help. They tag each other to hand off work.
              </p>
            </div>
          )}

          {entries?.map((e) =>
            e.author === "user" ? (
              <div key={e.id} className="hugz-rise flex justify-end">
                <p className="max-w-[80%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-[#f2f2f3] px-4 py-2.5 text-[15px] leading-relaxed text-ink">
                  <Mentions text={e.text} members={members} dark />
                </p>
              </div>
            ) : (
              <Turn key={e.id} entry={e} agent={author(e.author)} members={members} answered={answered} onDecide={decide} />
            ),
          )}

          {error && <p className="rounded-2xl border border-coral/30 bg-coral/10 px-4 py-3 text-[14px] text-coral">{error}</p>}
        </div>
      </div>

      <form
        className="relative mx-auto w-full max-w-3xl px-4 pb-4 md:px-8 md:pb-6"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        {options.length > 0 && (
          <div className="absolute bottom-full left-4 right-4 mb-2 overflow-hidden rounded-2xl border border-line bg-surface-2 p-1.5 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] md:left-8 md:right-auto md:w-72">
            {options.map((o, i) => (
              <button
                key={o.id}
                type="button"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => insert(o.name)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[14px] ${i === suggest?.index ? "bg-surface-3" : "hover:bg-surface-3/60"}`}
              >
                {o.agent ? <Mascot color={o.agent.color} shape={o.agent.shape} size={24} alive={false} /> : <span className="grid h-6 w-6 place-items-center text-faint">@</span>}
                <span className="font-semibold">@{o.name}</span>
                {!o.agent && <span className="text-muted">everyone</span>}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-end gap-2 rounded-3xl border border-line bg-surface-2 p-2 pl-4 focus-within:border-[#4a4a55]">
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            placeholder={members[0] ? `Message the group… try @${members[0].name}` : "Message the group…"}
            onChange={(e) => onInput(e.target.value, e.target.selectionStart)}
            onKeyDown={(e) => {
              if (options.length && suggest) {
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  setSuggest({ ...suggest, index: (suggest.index + step + options.length) % options.length });
                  return;
                }
                if (e.key === "Enter" || e.key === "Tab") {
                  e.preventDefault();
                  insert(options[suggest.index].name);
                  return;
                }
                if (e.key === "Escape") return setSuggest(null);
              }
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed outline-none placeholder:text-faint [field-sizing:content]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="h-10 shrink-0 rounded-full bg-[#f2f2f3] px-4 text-[14px] font-semibold text-ink transition-opacity disabled:opacity-40"
          >
            {busy ? "…" : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}

function Turn({
  entry,
  agent,
  members,
  answered,
  onDecide,
}: {
  entry: GroupEntry;
  agent: AgentRow | null;
  members: AgentRow[];
  answered: ReadonlySet<string>;
  onDecide: (tool: GroupToolCall, approved: boolean) => void;
}) {
  const name = agent?.name ?? "Hugz";
  const color = agent && isHugColor(agent.color) ? HUG_COLORS[agent.color].fill : "#f6f5f8";
  const thinking = !entry.text && entry.tools.length === 0;
  return (
    <div className="hugz-rise flex gap-3">
      <div className="shrink-0 pt-0.5">{agent ? <Mascot color={agent.color} shape={agent.shape} size={32} /> : <Mascot logo size={32} />}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold" style={{ color }}>
          {name}
        </p>
        {thinking ? (
          <p className="mt-1 text-[14px] text-muted">
            thinking<span className="[animation:hugz-dot_1.2s_infinite]">.</span>
            <span className="[animation:hugz-dot_1.2s_.16s_infinite]">.</span>
            <span className="[animation:hugz-dot_1.2s_.32s_infinite]">.</span>
          </p>
        ) : (
          entry.text && (
            <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed text-fg">
              <Mentions text={entry.text} members={members} />
            </p>
          )
        )}
        {entry.tools.map((t) => (
          <ToolLine key={t.id} tool={t} answered={answered.has(t.id)} onDecide={onDecide} />
        ))}
      </div>
    </div>
  );
}

function ToolLine({ tool, answered, onDecide }: { tool: GroupToolCall; answered: boolean; onDecide: (tool: GroupToolCall, approved: boolean) => void }) {
  const input = (tool.input ?? {}) as Record<string, string>;
  const label =
    tool.name === "callUser"
      ? `Calling you: ${input.title ?? "needs you"}`
      : tool.name === "sendEmail"
        ? `Email to ${input.to ?? "someone"}: ${input.subject ?? ""}`
        : tool.name === "remember"
          ? `Remembered: ${input.fact ?? ""}`
          : tool.name === "readWebpage"
            ? `Reading ${input.url ?? "a page"}`
            : tool.name === "webSearch"
              ? `Searched the web: ${input.query ?? ""}`
              : tool.name === "webAnswer"
                ? `Looked up: ${input.question ?? ""}`
                : tool.name === "readPages" || tool.name === "crawlSite" || tool.name === "siteMap" || tool.name === "checkWebJob"
                  ? `Read the web${input.url ? `: ${input.url}` : ""}`
            : tool.name === "setJob"
              ? "Saved its job"
              : tool.name;

  if (NEEDS_YOU.has(tool.name) && tool.state === "running") {
    return (
      <div className="mt-2 rounded-2xl border border-sun/30 bg-sun/[0.07] p-3.5">
        <p className="text-[14px] font-semibold">{label}</p>
        {tool.name === "callUser" && input.detail && <p className="mt-1 text-[13.5px] text-muted">{input.detail}</p>}
        {tool.name === "sendEmail" && input.body && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-[13.5px] text-muted">{input.body}</p>}
        {answered ? (
          <p className="mt-2.5 text-[13px] text-muted">Sent your answer…</p>
        ) : (
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onDecide(tool, true)} className="rounded-full bg-mint px-4 py-2 text-[13.5px] font-semibold text-ink">
              {tool.name === "callUser" ? "I've done it" : "Approve"}
            </button>
            <button type="button" onClick={() => onDecide(tool, false)} className="rounded-full bg-surface-3 px-4 py-2 text-[13.5px] font-semibold">
              {tool.name === "callUser" ? "Later" : "Decline"}
            </button>
          </div>
        )}
      </div>
    );
  }

  const tone = tool.state === "denied" || tool.state === "error" ? "text-coral" : tool.state === "running" ? "text-muted" : "text-mint";
  return (
    <p className={`mt-1.5 flex items-center gap-2 text-[13px] ${tone}`}>
      <i className={`h-1.5 w-1.5 shrink-0 rounded-full bg-current ${tool.state === "running" ? "animate-pulse" : ""}`} />
      <span className="truncate">
        {tool.state === "denied" ? `You said no: ${label}` : label}
      </span>
    </p>
  );
}

function Mentions({ text, members, dark }: { text: string; members: AgentRow[]; dark?: boolean }) {
  if (members.length === 0) return <>{text}</>;
  const names = [...members.map((m) => m.name), "all"].sort((a, b) => b.length - a.length).map(escape);
  const parts = text.split(new RegExp(`(@(?:${names.join("|")})(?![\\p{L}\\p{N}_]))`, "giu"));
  return (
    <>
      {parts.map((part, i) => {
        if (!part.startsWith("@")) return <Fragment key={i}>{part}</Fragment>;
        const m = members.find((x) => `@${x.name}`.toLowerCase() === part.toLowerCase());
        const color = m && isHugColor(m.color) ? HUG_COLORS[m.color].fill : dark ? "#0a0a0a" : "#f6f5f8";
        return (
          <span key={i} className="rounded-md px-1 font-semibold" style={{ color: dark ? "#0a0a0a" : color, background: `${m && isHugColor(m.color) ? HUG_COLORS[m.color].fill : "#888888"}${dark ? "55" : "22"}` }}>
            {part}
          </span>
        );
      })}
    </>
  );
}
