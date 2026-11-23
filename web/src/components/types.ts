export type AgentRow = {
  id: string;
  name: string;
  job: string;
  color: string;
  shape: string;
  model: string | null;
  schedule: string | null;
  createdAt: string;
};

export type ModelsInfo = {
  defaultId: string;
  models: { id: string; label: string; provider: string; ready: boolean }[];
  providers: {
    id: string;
    label: string;
    blurb: string;
    keysUrl: string;
    ready: boolean;
    source: "yours" | "hugz" | null;
    last4: string | null;
  }[];
};

export type GroupRow = { id: string; name: string; memberIds: string[]; createdAt: string };

export type GroupToolCall = { id: string; name: string; input: unknown; output?: unknown; state: "running" | "done" | "denied" | "error" };
export type GroupEntry = { id: string; author: string; text: string; tools: GroupToolCall[]; at: string };
