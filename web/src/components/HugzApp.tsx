"use client";

import { useCallback, useEffect, useState } from "react";
import { api, platform } from "@/lib/platform";
import { supabaseReady } from "@/lib/supabase/env";
import { ChatPane } from "./ChatPane";
import { GroupPane } from "./GroupPane";
import { GroupSheet } from "./GroupSheet";
import { HugzSheet } from "./HugzSheet";
import { ModelsSettings } from "./ModelsSettings";
import { AppsSheet } from "./AppsSheet";
import { Onboarding } from "./Onboarding";
import type { Profession } from "@/lib/professions";
import { Mascot } from "./Mascot";
import type { AgentRow, GroupRow, ModelMode, ModelsInfo } from "./types";

const LAST_CHAT_KEY = "hugz:last-chat";
const DB_ERROR = "Hugz can't reach its servers right now. Check your connection and try again in a moment.";

async function fetchAgents(): Promise<AgentRow[]> {
  const res = await api("/api/agents");
  if (res.status === 401) {
    platform().go("/login");
    return [];
  }
  if (!res.ok) {
    const body: { error?: string } = await res.json().catch(() => ({}));
    throw new Error(body.error ?? DB_ERROR);
  }
  const data: { agents: AgentRow[] } = await res.json();
  return data.agents;
}

export function HugzApp() {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [models, setModels] = useState<ModelsInfo | null>(null);
  const [selected, setSelected] = useState<string>("home");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [me, setMe] = useState<{ name: string; email: string } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState<false | "models" | "you">(false);
  const [defaultMode, setDefaultMode] = useState<ModelMode>("free");
  const [appsOpen, setAppsOpen] = useState<{ ok: boolean; text: string } | null | false>(false);
  const [engine, setEngine] = useState(0);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [hugzSheet, setHugzSheet] = useState<"new" | AgentRow | null>(null);
  const [groupSheet, setGroupSheet] = useState<"new" | GroupRow | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [onboarding, setOnboarding] = useState<{ name: string; professions: Profession[] } | null>(null);

  const refreshAgents = useCallback(async () => {
    try {
      const rows = await fetchAgents();
      setAgents(rows);
      setLoadError(null);
      return rows;
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : DB_ERROR);
      return [];
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        setHugzSheet("new");
      } else if (key === "g") {
        e.preventDefault();
        setGroupSheet("new");
      } else if (key === ",") {
        e.preventDefault();
        setSettingsOpen("models");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("app_connected") || q.has("app_error")) {
      const ok = q.has("app_connected");
      const text = ok ? `${q.get("app_connected")} is connected. Every Hugz can use it now.` : (q.get("app_error") ?? "The sign-in didn't finish.");
      window.history.replaceState(null, "", "/app");
      queueMicrotask(() => setAppsOpen({ ok, text }));
    }
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("connected")) {
      window.history.replaceState(null, "", "/app");
      queueMicrotask(() => setSettingsOpen("models"));
    }
    let last = "home";
    try {
      last = localStorage.getItem(LAST_CHAT_KEY) ?? "home";
    } catch {}
    const loadGroups = api("/api/groups")
      .then((r) => (r.ok ? r.json() : { groups: [] }))
      .then((d: { groups?: GroupRow[] }) => d.groups ?? [])
      .catch(() => [] as GroupRow[]);
    api("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { profile: { name: string; onboardedAt: string | null; timezone?: string | null } | null; professions: Profession[] } | null) => {
        if (d && !d.profile?.onboardedAt) setOnboarding({ name: d.profile?.name ?? "", professions: d.professions });
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (d && timezone && d.profile?.timezone !== timezone) {
          void api("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ timezone }) });
        }
      })
      .catch(() => {});
    Promise.all([fetchAgents(), loadGroups])
      .then(([rows, groupRows]) => {
        setAgents(rows);
        setGroups(groupRows);
        const known = rows.some((a) => a.id === last) || groupRows.some((g) => `group:${g.id}` === last);
        setSelected(known ? last : "home");
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : DB_ERROR));
    if (supabaseReady) {
      platform()
        .supabase()
        .auth.getUser()
        .then(({ data }) => {
          if (!data.user) return;
          const name = typeof data.user.user_metadata?.name === "string" ? data.user.user_metadata.name : "";
          setMe((m) => ({ name: m?.name || name, email: data.user.email ?? "" }));
        })
        .catch(() => {});
      api("/api/profile")
        .then((r) => r.json())
        .then((d) => {
          if (d?.profile?.name) setMe((m) => ({ name: d.profile.name, email: m?.email ?? "" }));
          if (d?.profile?.modelMode) setDefaultMode(d.profile.modelMode);
        })
        .catch(() => {});
    }
    api("/api/models")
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

  const logOut = async () => {
    if (supabaseReady) await platform().supabase().auth.signOut();
    try {
      localStorage.removeItem(LAST_CHAT_KEY);
    } catch {}
    platform().go("/login");
  };

  const current = agents.find((a) => a.id === selected) ?? null;
  const currentGroup = selected.startsWith("group:") ? (groups.find((g) => `group:${g.id}` === selected) ?? null) : null;
  const usingClaudeCode = Boolean(platform().claudeCode?.enabled());
  const noProvider = models && !usingClaudeCode && !models.providers.some((p) => p.ready);

  if (onboarding) {
    return (
      <Onboarding
        initialName={onboarding.name || me?.name || ""}
        professions={onboarding.professions}
        onDone={(created) => {
          setOnboarding(null);
          refreshAgents();
          select(created[0]?.id ?? "home");
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-bg text-fg md:flex-row">
      <aside className="flex shrink-0 flex-col border-line bg-[#060607] md:w-[280px] md:border-r">
        <div className="relative flex items-center gap-2.5 px-5 pb-3 pt-5">
          <Mascot logo size={30} />
          <span className="flex-1 font-display text-[22px] font-extrabold tracking-tight">hugz</span>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="New"
            aria-expanded={menuOpen}
            title="New Hugz (Ctrl+N)"
            className={`grid h-9 w-9 place-items-center rounded-full transition-[background-color,transform] duration-200 ${
              menuOpen ? "rotate-45 bg-surface-3" : "bg-surface-2 hover:bg-surface-3"
            }`}
          >
            <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
          </button>
          {menuOpen && (
            <>
              <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-4 top-[60px] z-40 w-56 overflow-hidden rounded-2xl border border-line bg-surface-2 p-1.5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] [animation:hugz-sheet_240ms_cubic-bezier(0.2,0.9,0.2,1)_both]">
                <MenuItem
                  label="New Hugz"
                  hint="Ctrl N"
                  icon={<Mascot color="mint" shape="squircle" size={22} alive={false} />}
                  onClick={() => {
                    setMenuOpen(false);
                    setHugzSheet("new");
                  }}
                />
                <MenuItem
                  label="New group"
                  hint="Ctrl G"
                  icon={<span className="grid h-[22px] w-[22px] place-items-center rounded-md bg-surface-3 text-[13px] font-bold text-muted">#</span>}
                  onClick={() => {
                    setMenuOpen(false);
                    setGroupSheet("new");
                  }}
                />
              </div>
            </>
          )}
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible" aria-label="Your Hugz">
          <SidebarRow active={selected === "home"} onClick={() => select("home")}>
            <Mascot logo size={34} />
            <RowText title="Hugz" sub="Set up a new Hugz" />
          </SidebarRow>

          <p className="hidden px-3 pb-1.5 pt-4 font-mono text-[11px] uppercase tracking-[0.08em] text-faint md:block">
            Your Hugz
          </p>
          {agents.map((a, i) => (
            <SidebarRow key={a.id} active={selected === a.id} onClick={() => select(a.id)} delay={60 + i * 45}>
              <Mascot color={a.color} shape={a.shape} size={34} />
              <RowText title={a.name} sub={a.job ? (a.schedule ?? a.job) : "New — tell it its job"} />
            </SidebarRow>
          ))}
          {agents.length === 0 && !loadError && (
            <button
              type="button"
              onClick={() => setHugzSheet("new")}
              className="mx-1 hidden rounded-xl border border-dashed border-line px-3 py-3 text-left text-[13px] leading-relaxed text-faint transition-colors hover:border-[#3a3a42] hover:text-muted md:block"
            >
              No Hugz yet. Make one, or describe a job to Hugz above.
            </button>
          )}

          {(groups.length > 0 || agents.length > 1) && (
            <p className="hidden px-3 pb-1.5 pt-4 font-mono text-[11px] uppercase tracking-[0.08em] text-faint md:flex md:items-center md:justify-between">
              Groups
              <button type="button" onClick={() => setGroupSheet("new")} className="rounded-md px-1.5 text-[14px] leading-none text-faint hover:text-fg" aria-label="New group">
                +
              </button>
            </p>
          )}
          {groups.map((g, i) => {
            const people = agents.filter((a) => g.memberIds.includes(a.id));
            return (
              <SidebarRow key={g.id} active={selected === `group:${g.id}`} onClick={() => select(`group:${g.id}`)} delay={60 + (agents.length + i) * 45}>
                <span className="relative grid h-[34px] w-[34px] shrink-0 place-items-center">
                  {people.slice(0, 3).map((p, k) => (
                    <span key={p.id} className="absolute" style={{ left: k * 7, top: k % 2 ? 9 : 2 }}>
                      <Mascot color={p.color} shape={p.shape} size={20} alive={false} />
                    </span>
                  ))}
                </span>
                <RowText title={`# ${g.name}`} sub={people.map((p) => p.name).join(", ")} />
              </SidebarRow>
            );
          })}
        </nav>

        {noProvider && (
          <button
            type="button"
            onClick={() => setSettingsOpen("models")}
            className="hugz-rise group mx-4 mb-3 mt-auto hidden rounded-2xl border border-line bg-surface p-4 text-left transition-colors hover:border-[#34343c] md:block"
          >
            <span className="flex gap-1.5" aria-hidden>
              <i className="h-2 w-2 rounded-full bg-coral" />
              <i className="h-2 w-2 rounded-full bg-sun" />
              <i className="h-2 w-2 rounded-full bg-mint" />
            </span>
            <span className="mt-3 block text-[14.5px] font-semibold">Get free AI</span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted">
              Your Hugz need an AI to think. A free key takes three clicks.
            </span>
            <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold text-mint">
              Set up free AI <span className="transition-transform group-hover:translate-x-0.5">→</span>
            </span>
          </button>
        )}

        {me && (
          <div className={`${noProvider ? "" : "md:mt-auto"} hidden border-t border-line p-3 md:block`}>
            <button
              type="button"
              onClick={() => setSettingsOpen("you")}
              title="Your name, details and defaults"
              className="group flex w-full items-center gap-3 rounded-[18px] p-2 text-left transition-colors hover:bg-surface-2"
            >
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[conic-gradient(from_200deg,#2ee6a6,#3da9ff,#9b7bff,#ff6fcf,#ffc53d,#2ee6a6)] p-[2px]">
                <span className="grid h-full w-full place-items-center rounded-full bg-surface-3 font-display text-[16px] font-bold uppercase">
                  {(me.name || me.email).slice(0, 1)}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{me.name || "You"}</span>
                <span className="block truncate text-[12px] text-muted">{me.email}</span>
              </span>
              <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-faint transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-fg" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M6 3.5L10.5 8 6 12.5" />
              </svg>
            </button>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <FooterTile
                label="Models"
                onClick={() => setSettingsOpen("models")}
                dot={noProvider ? "bg-coral" : "bg-mint"}
                icon={
                  <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 2.8l1.7 4.1 4.4.4-3.4 2.9 1 4.3L10 12.2l-3.7 2.3 1-4.3-3.4-2.9 4.4-.4z" />
                  </svg>
                }
              />
              <FooterTile
                label="Apps"
                onClick={() => setAppsOpen(null)}
                icon={
                  <svg viewBox="0 0 20 20" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth={1.6}>
                    <rect x="3" y="3" width="5.5" height="5.5" rx="1.6" />
                    <rect x="11.5" y="3" width="5.5" height="5.5" rx="1.6" />
                    <rect x="3" y="11.5" width="5.5" height="5.5" rx="1.6" />
                    <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="2.75" />
                  </svg>
                }
              />
              <FooterTile
                label="Log out"
                onClick={logOut}
                icon={
                  <svg viewBox="0 0 20 20" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 4H5.5A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8M12.5 6.5L16 10l-3.5 3.5M16 10H8" />
                  </svg>
                }
              />
            </div>
          </div>
        )}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {loadError ? (
          <div className="m-auto max-w-sm p-6 text-center text-muted">{loadError}</div>
        ) : currentGroup ? (
          <GroupPane
            key={currentGroup.id}
            group={currentGroup}
            agents={agents}
            onEdit={() => setGroupSheet(currentGroup)}
            onDeleted={() => {
              setGroups((list) => list.filter((g) => g.id !== currentGroup.id));
              select("home");
            }}
          />
        ) : (
          <ChatPane
            key={`${selected}:${engine}`}
            chatId={selected}
            agent={current}
            models={models}
            onAgentsChanged={refreshAgents}
            onSelect={select}
            onEdit={current ? () => setHugzSheet(current) : undefined}
            onOpenSettings={() => setSettingsOpen("models")}
            defaultMode={defaultMode}
          />
        )}
      </main>

      {hugzSheet && (
        <HugzSheet
          agent={hugzSheet === "new" ? null : hugzSheet}
          onClose={() => setHugzSheet(null)}
          onSaved={(agent) => {
            const isNew = hugzSheet === "new";
            setHugzSheet(null);
            setAgents((list) => (isNew ? [...list, agent] : list.map((a) => (a.id === agent.id ? agent : a))));
            if (isNew) select(agent.id);
          }}
        />
      )}

      {groupSheet && (
        <GroupSheet
          agents={agents}
          group={groupSheet === "new" ? null : groupSheet}
          onClose={() => setGroupSheet(null)}
          onNewHugz={() => {
            setGroupSheet(null);
            setHugzSheet("new");
          }}
          onSaved={(group) => {
            const isNew = groupSheet === "new";
            setGroupSheet(null);
            setGroups((list) => (isNew ? [...list, group] : list.map((g) => (g.id === group.id ? group : g))));
            select(`group:${group.id}`);
          }}
        />
      )}

      {appsOpen !== false && <AppsSheet flash={appsOpen} onClose={() => setAppsOpen(false)} />}

      {settingsOpen && (
        <ModelsSettings
          key={settingsOpen}
          initialTab={settingsOpen}
          onProfileSaved={(p) => setMe((m) => ({ name: p.name, email: m?.email ?? "" }))}
          onModeChange={setDefaultMode}
          models={models}
          onChange={setModels}
          onClose={() => setSettingsOpen(false)}
          onEngineChange={() => setEngine((n) => n + 1)}
        />
      )}
    </div>
  );
}

function SidebarRow({
  active,
  onClick,
  children,
  delay = 0,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      style={{ animationDelay: `${delay}ms` }}
      className={`hugz-rise flex min-w-0 shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors md:w-full ${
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

function MenuItem({ label, hint, icon, onClick }: { label: string; hint: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium transition-colors hover:bg-surface-3">
      {icon}
      <span className="flex-1">{label}</span>
      <kbd className="font-mono text-[11px] text-faint">{hint}</kbd>
    </button>
  );
}

function FooterTile({ label, icon, onClick, dot }: { label: string; icon: React.ReactNode; onClick: () => void; dot?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex flex-col items-center gap-1 rounded-[14px] border border-line bg-surface py-2.5 text-muted transition-[color,background-color,border-color,transform] hover:-translate-y-0.5 hover:border-[#34343c] hover:bg-surface-2 hover:text-fg active:translate-y-0"
    >
      {dot && <i className={`absolute right-2.5 top-2 h-1.5 w-1.5 rounded-full ${dot}`} />}
      {icon}
      <span className="text-[11.5px] font-medium">{label}</span>
    </button>
  );
}
