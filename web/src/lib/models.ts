import "server-only";
import { anthropic } from "@ai-sdk/anthropic";
import { google } from "@ai-sdk/google";
import { openai } from "@ai-sdk/openai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";

/**
 * Model ids are "provider/model". Any model a provider serves works; the catalog
 * is just what the model picker suggests. OpenRouter ids keep their own slash:
 * "openrouter/meta-llama/llama-4-maverick".
 */
const PROVIDERS = {
  anthropic: { env: "ANTHROPIC_API_KEY", label: "Anthropic" },
  openai: { env: "OPENAI_API_KEY", label: "OpenAI" },
  google: { env: "GOOGLE_GENERATIVE_AI_API_KEY", label: "Google" },
  openrouter: { env: "OPENROUTER_API_KEY", label: "OpenRouter" },
} as const;

type ProviderId = keyof typeof PROVIDERS;

const CATALOG: { id: string; label: string }[] = [
  { id: "anthropic/claude-opus-5-5", label: "Claude Opus 5.5" },
  { id: "anthropic/claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
  { id: "anthropic/claude-haiku-5-5", label: "Claude Haiku 5.5" },
  { id: "openai/gpt-6-astra", label: "GPT-6 Astra" },
];

const FALLBACK_DEFAULT = "anthropic/claude-opus-5-5";

function parse(id: string): { provider: ProviderId; model: string } | null {
  const slash = id.indexOf("/");
  if (slash < 1) return null;
  const provider = id.slice(0, slash);
  const model = id.slice(slash + 1);
  if (!(provider in PROVIDERS) || !model) return null;
  return { provider: provider as ProviderId, model };
}

function hasKey(provider: ProviderId) {
  return Boolean(process.env[PROVIDERS[provider].env]);
}

export function defaultModelId() {
  return process.env.HUGZ_DEFAULT_MODEL || FALLBACK_DEFAULT;
}

/** What the model picker shows. `ready` is false when that provider has no API key. */
export function listModels() {
  return {
    defaultId: defaultModelId(),
    models: CATALOG.map((m) => ({ ...m, ready: hasKey(parse(m.id)!.provider) })),
    providers: (Object.keys(PROVIDERS) as ProviderId[]).map((p) => ({
      id: p,
      label: PROVIDERS[p].label,
      ready: hasKey(p),
    })),
  };
}

export class ModelSetupError extends Error {}

export function resolveModel(id: string | null | undefined): LanguageModel {
  const modelId = id || defaultModelId();
  const parsed = parse(modelId);
  if (!parsed) {
    throw new ModelSetupError(`"${modelId}" isn't a model id. Use provider/model, like ${FALLBACK_DEFAULT}.`);
  }
  if (!hasKey(parsed.provider)) {
    const { env, label } = PROVIDERS[parsed.provider];
    throw new ModelSetupError(`${label} isn't connected. Add ${env} to web/.env.local and restart the server.`);
  }
  switch (parsed.provider) {
    case "anthropic":
      return anthropic(parsed.model);
    case "openai":
      return openai(parsed.model);
    case "google":
      return google(parsed.model);
    case "openrouter":
      return createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY })(parsed.model);
  }
}
