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
  models: { id: string; label: string; ready: boolean }[];
  providers: { id: string; label: string; ready: boolean }[];
};
