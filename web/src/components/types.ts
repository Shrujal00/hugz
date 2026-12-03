export type AgentRow = {
  id: string;
  name: string;
  job: string;
  color: string;
  shape: string;
  model: string | null;
  modelMode?: "free" | "free-first" | "any" | null;
  lastRun?: { status: "running" | "done" | "needs-you" | "failed" | string; summary: string; at: string } | null;
  nextRunAt?: string | null;
  schedule: string | null;
  createdAt: string;
};

export type ModelsInfo = {
  defaultId: string;
  models: { id: string; label: string; provider: string; ready: boolean; tier?: "light" | "balanced" | "smart"; free?: boolean }[];
  freeReady?: boolean;
  providers: {
    id: string;
    label: string;
    blurb: string;
    keysUrl: string;
    ready: boolean;
    source: "yours" | "hugz" | null;
    last4: string | null;
    keys?: string[];
    freeTier?: boolean;
    freeModels?: number;
  }[];
};

export type ModelMode = "free" | "free-first" | "any";

export type GroupRow = { id: string; name: string; memberIds: string[]; createdAt: string };

export type GroupToolCall = { id: string; name: string; input: unknown; output?: unknown; state: "running" | "done" | "denied" | "error" };
export type GroupEntry = { id: string; author: string; text: string; tools: GroupToolCall[]; at: string };

export type Chip = {
  model: string | null;
  modelLabel: string | null;
  tier: "light" | "balanced" | "smart" | null;
  auto: boolean;
  why: string | null;
  fellBack: number;
};
