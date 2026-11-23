import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";
import catalog from "./providers.json";

export type ProviderKind = "anthropic" | "openai" | "google" | "openrouter" | "compatible" | "anthropic-compatible";

export type ProviderDef = {
  id: string;
  name: string;
  kind: ProviderKind;
  baseURL: string;
  env: string[];
  blurb: string;
  keysUrl: string;
  models: { id: string; name: string }[];
};

export type ProviderId = string;
export type KeyRing = Record<ProviderId, string>;
export type KeyInfo = Record<ProviderId, { last4: string }>;

export const PROVIDERS = catalog as ProviderDef[];
const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

const FALLBACK_DEFAULT = "anthropic/claude-opus-5-5";

export function isProviderId(value: string) {
  return BY_ID.has(value);
}

export function provider(id: ProviderId) {
  return BY_ID.get(id);
}

function parse(id: string) {
  const slash = id.indexOf("/");
  if (slash < 1) return null;
  const def = BY_ID.get(id.slice(0, slash));
  const model = id.slice(slash + 1);
  return def && model ? { def, model } : null;
}

function serverKey(def: ProviderDef) {
  return def.env.map((e) => process.env[e]).find(Boolean);
}

export function defaultModelId() {
  return process.env.HUGZ_DEFAULT_MODEL || FALLBACK_DEFAULT;
}

export function listModels(info: KeyInfo = {}) {
  const providers = PROVIDERS.map((p) => ({
    id: p.id,
    label: p.name,
    blurb: p.blurb,
    keysUrl: p.keysUrl,
    ready: Boolean(info[p.id] || serverKey(p)),
    source: info[p.id] ? ("yours" as const) : serverKey(p) ? ("hugz" as const) : null,
    last4: info[p.id]?.last4 ?? null,
  }));
  const ready = new Set(providers.filter((p) => p.ready).map((p) => p.id));
  const models = PROVIDERS.filter((p) => ready.has(p.id)).flatMap((p) =>
    p.models.map((m) => ({ id: `${p.id}/${m.id}`, label: m.name, provider: p.id, ready: true })),
  );
  return { defaultId: defaultModelId(), models, providers };
}

export class ModelSetupError extends Error {}

function build(def: ProviderDef, model: string, apiKey: string): LanguageModel {
  switch (def.kind) {
    case "anthropic":
      return createAnthropic({ apiKey })(model);
    case "anthropic-compatible":
      return createAnthropic({ apiKey, baseURL: def.baseURL })(model);
    case "openai":
      return createOpenAI({ apiKey })(model);
    case "google":
      return createGoogleGenerativeAI({ apiKey })(model);
    case "openrouter":
      return createOpenRouter({ apiKey })(model);
    case "compatible":
      return createOpenAICompatible({ name: def.id, baseURL: def.baseURL, apiKey })(model);
  }
}

export function resolveModel(id: string | null | undefined, ring: KeyRing = {}): LanguageModel {
  const keyFor = (def: ProviderDef) => ring[def.id] || serverKey(def);
  const wanted = parse(id || defaultModelId());
  if (wanted && keyFor(wanted.def)) return build(wanted.def, wanted.model, keyFor(wanted.def)!);

  if (!id) {
    const fallback = PROVIDERS.find((p) => keyFor(p) && p.models.length);
    if (fallback) return build(fallback, fallback.models[0].id, keyFor(fallback)!);
    throw new ModelSetupError("Connect an AI model to start. Open Settings → Models and add a key.");
  }
  if (!wanted) throw new ModelSetupError("This Hugz has a model Hugz doesn't know. Pick another one at the top.");
  throw new ModelSetupError(`${wanted.def.name} isn't connected. Add your key in Settings → Models, or pick another model.`);
}
