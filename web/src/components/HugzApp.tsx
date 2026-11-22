"use client";

import { useCallback, useEffect, useState } from "react";
import { ChatPane } from "./ChatPane";
import { Mascot } from "./Mascot";
import type { AgentRow, ModelsInfo } from "./types";

const LAST_CHAT_KEY = "hugz:last-chat";
const DB_ERROR = "Can't reach the database. Start it with npm run db:up, then reload.";

async function fetchAgents(): Promise<AgentRow[]> {
  const res = await fetch("/api/agents", { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: { agents: AgentRow[] } = await res.json();
  return data.agents;
}

export function HugzApp() {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [models, setModels] = useState<ModelsInfo | null>(null);
  const [selected, setSelected] = useState<string>("home");
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshAgents = useCallback(async () => {
    try {
      const rows = await fetchAgents();
      setAgents(rows);
      setLoadError(null);
      return rows;
    } catch {
      setLoadError(DB_ERROR);
      return [];
    }
  }, []);

  useEffect(() => {
    // Initial load: state is set in the callbacks once the requests resolve.
    let last = "home";
    try {
      last = localStorage.getItem(LAST_CHAT_KEY) ?? "home";
    } catch {}
    fetchAgents()
      .then((rows) => {
        setAgents(rows);
        setSelected(rows.some((a) => a.id === last) ? last : "home");
      })
      .catch(() => setLoadError(DB_ERROR));
    fetch("/api/models", { cache: "no-store" })
      .then((r) => r.json())
      .then(setModels)
      .catch(() => {});
  }, []);

  const select = (id: string) => {
    setSelected(id);
    try {
      localStorage.setItem(LAST_CHAT_KEY, id);
    } catch {}
  };

  const current = agents.find((a) => a.id === selected) ?? null;
  const noProvider = models && !models.providers.some((p) => p.ready);

  return (
    <div className="flex h-dvh flex-col bg-bg text-fg md:flex-row">
      <aside className="flex shrink-0 flex-col border-line bg-[#060607] md:w-[280px] md:border-r">
        <div className="flex items-center gap-2.5 px-5 pb-3 pt-5">
          <Mascot logo size={30} />
          <span className="font-display text-[22px] font-extrabold tracking-tight">hugz</span>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible" aria-label="Your Hugz">
          <SidebarRow active={selected === "home"} onClick={() => select("home")}>
            <Mascot logo size={34} />
            <RowText title="Hugz" sub="Set up a new Hugz" />
          </SidebarRow>

          <p className="hidden px-3 pb-1.5 pt-4 font-mono text-[11px] uppercase tracking-[0.08em] text-faint md:block">
            Your Hugz
          </p>
          {agents.map((a) => (
            <SidebarRow key={a.id} active={selected === a.id} onClick={() => select(a.id)}>
              <Mascot color={a.color} shape={a.shape} size={34} />
              <RowText title={a.name} sub={a.schedule ?? a.job} />
            </SidebarRow>
          ))}
          {agents.length === 0 && !loadError && (
            <p className="hidden px-3 py-2 text-[13px] leading-relaxed text-faint md:block">
              No Hugz yet. Describe a job to Hugz and it will set one up.
            </p>
          )}
        </nav>

        {noProvider && (
          <div className="mx-4 mb-4 mt-auto hidden rounded-xl border border-sun/30 bg-sun/10 p-3 text-[13px] leading-relaxed md:block">
            No AI model is connected. Add an API key to <code className="font-mono text-[12px]">web/.env.local</code> and
            restart the server.
          </div>
        )}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {loadError ? (
          <div className="m-auto max-w-sm p-6 text-center text-muted">{loadError}</div>
        ) : (
          <ChatPane
            key={selected}
            chatId={selected}
            agent={current}
            models={models}
            onAgentsChanged={refreshAgents}
            onSelect={select}
          />
        )}
      </main>
    </div>
  );
}

function SidebarRow({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex min-w-0 shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors md:w-full ${
        active ? "bg-surface-2" : "hover:bg-surface"
      }`}
    >
      {children}
    </button>
  );
}

function RowText({ title, sub }: { title: string; sub: string }) {
  return (
    <span className="min-w-0">
      <span className="block text-sm font-semibold">{title}</span>
      <span className="hidden max-w-[180px] truncate text-[12.5px] text-muted md:block">{sub}</span>
    </span>
  );
}
