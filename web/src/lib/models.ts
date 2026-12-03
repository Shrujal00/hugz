import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModelV4, LanguageModelV4CallOptions } from "@ai-sdk/provider";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import catalog from "./providers.json";
import { classify, modelTier, TIERS, type Tier } from "./auto";

export type ProviderKind = "anthropic" | "openai" | "google" | "openrouter" | "compatible" | "anthropic-compatible" | "router";

export type ProviderDef = {
  id: string;
  name: string;
  kind: ProviderKind;
  baseURL: string;
  env: string[];
  blurb: string;
  keysUrl: string;
  freeTier?: boolean;
  models: { id: string; name: string; free?: boolean }[];
};

export type ModelMode = "free" | "free-first" | "any";
export const MODEL_MODES: ModelMode[] = ["free", "free-first", "any"];
export type ModelPrefs = { mode?: ModelMode; favourites?: string[] };

export type ProviderId = string;
export type KeyRing = Record<ProviderId, string[]>;
export type KeyInfo = Record<ProviderId, { last4: string[] }>;

export const ROUTER_ID = "hugz-router";

const ROUTER: ProviderDef = {
  id: ROUTER_ID,
  name: "Hugz Router",
  kind: "router",
  baseURL: "",
  env: ["HUGZ_ROUTER_URL"],
  blurb: "Your own model accounts behind one link: 114 providers, 786 models, 211 free. Picks the best free model that has quota left.",
  keysUrl: "https://github.com/Shrujal00/hugz/tree/main/router",
  freeTier: true,
  models: [
    { id: "auto", name: "Router auto (free models)", free: true },
    { id: "auto-any", name: "Router auto (free first, then paid)" },
  ],
};

export const PROVIDERS = [ROUTER, ...(catalog as ProviderDef[])];
const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

export const AUTO_ID = "auto";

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

function serverKeys(def: ProviderDef): string[] {
  if (def.kind === "router") {
    const url = process.env.HUGZ_ROUTER_URL;
    const token = process.env.HUGZ_ROUTER_TOKEN;
    return url && token ? [JSON.stringify({ url, token })] : [];
  }
  const k = def.env.map((e) => process.env[e]).find(Boolean);
  return k ? [k] : [];
}

export function defaultModelId() {
  return process.env.HUGZ_DEFAULT_MODEL || "";
}

export function isFreeModel(id: string) {
  const p = parse(id);
  return Boolean(p?.def.models.find((m) => m.id === p.model)?.free);
}

export function labelFor(id: string) {
  const p = parse(id);
  if (!p) return id;
  return p.def.models.find((m) => m.id === p.model)?.name ?? p.model;
}

export function listModels(info: KeyInfo = {}) {
  const providers = PROVIDERS.map((p) => {
    const mine = info[p.id]?.last4 ?? [];
    const server = serverKeys(p).length > 0;
    return {
      id: p.id,
      label: p.name,
      blurb: p.blurb,
      keysUrl: p.keysUrl,
      ready: Boolean(mine.length || server),
      source: mine.length ? ("yours" as const) : server ? ("hugz" as const) : null,
      last4: mine[0] ?? null,
      keys: mine,
      freeTier: Boolean(p.freeTier),
      freeModels: p.models.filter((m) => m.free).length,
    };
  });
  const ready = new Set(providers.filter((p) => p.ready).map((p) => p.id));
  const models = PROVIDERS.filter((p) => ready.has(p.id)).flatMap((p) =>
    p.models.map((m) => ({ id: `${p.id}/${m.id}`, label: m.name, provider: p.id, ready: true, tier: modelTier(m.id, m.name), free: Boolean(m.free) })),
  );
  return { defaultId: AUTO_ID, models, providers, freeReady: models.some((m) => m.free) };
}

export class ModelSetupError extends Error {}

export function routerSecret(raw: string): { url: string; token: string } | null {
  try {
    const v = JSON.parse(raw);
    if (typeof v?.url === "string" && typeof v?.token === "string") return { url: v.url.replace(/\/+$/, ""), token: v.token };
  } catch {}
  return null;
}

function build(def: ProviderDef, model: string, apiKey: string): LanguageModelV4 {
  switch (def.kind) {
    case "anthropic":
      return createAnthropic({ apiKey })(model) as LanguageModelV4;
    case "anthropic-compatible":
      return createAnthropic({ apiKey, baseURL: def.baseURL })(model) as LanguageModelV4;
    case "openai":
      return createOpenAI({ apiKey })(model) as LanguageModelV4;
    case "google":
      return createGoogleGenerativeAI({ apiKey })(model) as LanguageModelV4;
    case "openrouter":
      return createOpenRouter({ apiKey })(model) as unknown as LanguageModelV4;
    case "compatible":
      return createOpenAICompatible({ name: def.id, baseURL: def.baseURL, apiKey })(model) as LanguageModelV4;
    case "router": {
      const s = routerSecret(apiKey);
      if (!s) throw new ModelSetupError("Hugz Router isn't set up right. Connect it again in Settings → Models.");
      return createOpenAICompatible({ name: ROUTER_ID, baseURL: `${s.url}/v1`, apiKey: s.token })(model) as LanguageModelV4;
    }
  }
}

export type Candidate = { id: string; label: string; tier: Tier; provider: string; keyIndex: number; free: boolean; make: () => LanguageModelV4 };

export type RunInfo = {
  auto: boolean;
  tier: Tier | null;
  why: string | null;
  used: Candidate | null;
  failures: { id: string; error: string }[];
};

function rotate<T>(list: T[]): T[] {
  if (list.length < 2) return list;
  const start = Math.floor(Math.random() * list.length);
  return [...list.slice(start), ...list.slice(0, start)];
}

function keysFor(def: ProviderDef, ring: KeyRing) {
  const mine = ring[def.id] ?? [];
  return mine.length ? rotate(mine) : serverKeys(def);
}

function expand(def: ProviderDef, model: string, name: string, tier: Tier, ring: KeyRing): Candidate[] {
  const free = Boolean(def.models.find((m) => m.id === model)?.free);
  return keysFor(def, ring).map((key, keyIndex) => ({
    id: `${def.id}/${model}`,
    label: name,
    tier,
    provider: def.id,
    keyIndex,
    free,
    make: () => build(def, model, key),
  }));
}

export function autoCandidates(tier: Tier, ring: KeyRing, prefs: ModelPrefs = {}): Candidate[] {
  const mode = prefs.mode ?? "free";
  const favourites = prefs.favourites ?? [];
  const ready = PROVIDERS.filter((p) => keysFor(p, ring).length && p.models.length);
  const preferred = defaultModelId().split("/")[0];
  ready.sort((a, b) => {
    const score = (p: ProviderDef) => (ring[p.id]?.length ? 0 : 2) + (p.id === preferred ? 0 : 1);
    return score(a) - score(b);
  });
  const order = [tier, ...TIERS.filter((t) => TIERS.indexOf(t) > TIERS.indexOf(tier)), ...TIERS.filter((t) => TIERS.indexOf(t) < TIERS.indexOf(tier)).reverse()];
  const passes: boolean[] = mode === "free" ? [true] : mode === "free-first" ? [true, false] : [true, false];
  const out: Candidate[] = [];
  const push = (p: ProviderDef, m: { id: string; name: string }, tierOf: Tier) => {
    if (out.some((c) => c.id === `${p.id}/${m.id}`)) return;
    out.push(...expand(p, m.id, m.name, tierOf, ring).slice(0, 2));
  };
  for (const free of passes) {
    const allowed = (m: { free?: boolean }) => (mode === "any" ? true : Boolean(m.free) === free);
    for (const id of favourites) {
      const hit = parse(id);
      if (!hit || !keysFor(hit.def, ring).length) continue;
      const m = hit.def.models.find((x) => x.id === hit.model);
      if (m && allowed(m) && hit.def.kind !== "router") push(hit.def, m, modelTier(m.id, m.name));
    }
    for (const t of order) {
      for (const p of ready) {
        if (p.kind === "router") {
          if (t !== tier) continue;
          const m = p.models.find((x) => allowed(x));
          if (m) push(p, m, t);
          continue;
        }
        const m = p.models.find((x) => allowed(x) && modelTier(x.id, x.name) === t);
        if (m) push(p, m, modelTier(m.id, m.name));
      }
    }
    if (mode === "any") break;
  }
  return out.slice(0, 8);
}

export type ResolveOptions = { text?: string; tier?: Tier; failures?: number } & ModelPrefs;

export function resolveModel(id: string | null | undefined, ring: KeyRing = {}, opts: ResolveOptions = {}) {
  const pinned = id && id !== AUTO_ID ? parse(id) : null;
  if (id && id !== AUTO_ID && !pinned) throw new ModelSetupError("This Hugz has a model Hugz doesn't know. Pick another one at the top.");

  let candidates: Candidate[];
  const info: RunInfo = { auto: !pinned, tier: null, why: null, used: null, failures: [] };
  if (pinned) {
    const name = pinned.def.models.find((m) => m.id === pinned.model)?.name ?? pinned.model;
    candidates = expand(pinned.def, pinned.model, name, modelTier(pinned.model, name), ring);
    if (!candidates.length) throw new ModelSetupError(`${pinned.def.name} isn't connected. Add your key in Settings → Models, or pick another model.`);
    info.tier = candidates[0].tier;
  } else {
    const picked = opts.tier ? { tier: opts.tier, why: "you asked for it" } : classify(opts.text ?? "", { failures: opts.failures });
    info.tier = picked.tier;
    info.why = picked.why;
    candidates = autoCandidates(picked.tier, ring, { mode: opts.mode, favourites: opts.favourites });
    if (!candidates.length) {
      const anyReady = autoCandidates(picked.tier, ring, { mode: "any" }).length > 0;
      throw new ModelSetupError(
        anyReady && (opts.mode ?? "free") === "free"
          ? "None of your connected models are free. Add a free key (Groq, Gemini, Cerebras, Mistral or OpenRouter) in Settings → Models, or allow paid models there."
          : "Connect an AI model to start. Open Settings → Models and add a free key (Groq, Gemini, Cerebras, Mistral or OpenRouter take a minute).",
      );
    }
  }
  return { model: new FallbackModel(candidates, info), info };
}

function describe(err: unknown) {
  if (err && typeof err === "object") {
    const e = err as { statusCode?: number; message?: string };
    return `${e.statusCode ? `${e.statusCode} ` : ""}${e.message ?? "failed"}`.slice(0, 200);
  }
  return String(err).slice(0, 200);
}

function isAbort(err: unknown) {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
}

export class FallbackModel implements LanguageModelV4 {
  readonly specificationVersion = "v4" as const;
  readonly provider = "hugz";
  readonly modelId: string;
  readonly supportedUrls = {};
  private index = 0;
  private cache = new Map<number, LanguageModelV4>();

  constructor(
    private readonly candidates: Candidate[],
    readonly info: RunInfo,
  ) {
    this.modelId = info.auto ? AUTO_ID : candidates[0].id;
  }

  private model(i: number) {
    let m = this.cache.get(i);
    if (!m) {
      m = this.candidates[i].make();
      this.cache.set(i, m);
    }
    return m;
  }

  private async attempt<R>(run: (m: LanguageModelV4) => PromiseLike<R>, signal?: AbortSignal): Promise<R> {
    let last: unknown;
    for (let i = this.index; i < this.candidates.length; i++) {
      if (signal?.aborted) break;
      try {
        const out = await run(this.model(i));
        this.index = i;
        this.info.used = this.candidates[i];
        return out;
      } catch (err) {
        if (isAbort(err) || err instanceof ModelSetupError) throw err;
        last = err;
        this.info.failures.push({ id: this.candidates[i].id, error: describe(err) });
      }
    }
    throw last ?? new Error("No model could answer.");
  }

  doGenerate(options: LanguageModelV4CallOptions) {
    return this.attempt((m) => m.doGenerate(options), options.abortSignal);
  }

  doStream(options: LanguageModelV4CallOptions) {
    return this.attempt((m) => m.doStream(options), options.abortSignal);
  }
}

export function chipFor(info: RunInfo) {
  return {
    model: info.used?.id ?? null,
    modelLabel: info.used?.label ?? null,
    tier: info.used?.tier ?? info.tier,
    auto: info.auto,
    why: info.why,
    fellBack: info.failures.length,
  };
}

export type Chip = ReturnType<typeof chipFor>;
