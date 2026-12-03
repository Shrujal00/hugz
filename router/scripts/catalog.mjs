import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OMNI = process.argv[2];
if (!OMNI || !existsSync(join(OMNI, "open-sse/config/providers/registry"))) {
  console.error("Use: node scripts/catalog.mjs <path to an OmniRoute checkout>\nSee README.md for the two git commands.");
  process.exit(1);
}

const TUNED = {
  cerebras: { name: "Cerebras", keysUrl: "https://cloud.cerebras.ai", window: "day", requests: 14400, tokens: 1000000, streamUsage: true },
  groq: { name: "Groq", keysUrl: "https://console.groq.com/keys", window: "day", requests: 1000, tokens: 500000, streamUsage: true },
  gemini: { id: "google", name: "Gemini (AI Studio)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", keysUrl: "https://aistudio.google.com/apikey", window: "day", requests: 250, tokens: null, streamUsage: true },
  mistral: { name: "Mistral", keysUrl: "https://console.mistral.ai/api-keys", window: "month", requests: null, tokens: 1000000000, streamUsage: false, freeAll: true },
  sambanova: { name: "SambaNova", keysUrl: "https://cloud.sambanova.ai/apis", window: "minute", requests: 20, tokens: null, streamUsage: true },
  nvidia: { name: "NVIDIA NIM", keysUrl: "https://build.nvidia.com", window: "minute", requests: 40, tokens: null, streamUsage: true },
  openrouter: { name: "OpenRouter", keysUrl: "https://openrouter.ai/keys", window: "day", requests: 50, tokens: null, streamUsage: true },
  cohere: { name: "Cohere", baseUrl: "https://api.cohere.ai/compatibility/v1", keysUrl: "https://dashboard.cohere.com/api-keys", window: "month", requests: 1000, tokens: null, streamUsage: false },
  xai: { name: "xAI", baseUrl: "https://api.x.ai/v1", keysUrl: "https://console.x.ai", window: "none", requests: null, tokens: null, streamUsage: true },
  moonshot: { name: "Moonshot (Kimi)", baseUrl: "https://api.moonshot.ai/v1", keysUrl: "https://platform.moonshot.ai/console/api-keys", window: "none", requests: null, tokens: null, streamUsage: true },
  glm: { name: "Z.ai (GLM)", baseUrl: "https://api.z.ai/api/paas/v4", keysUrl: "https://z.ai/manage-apikey/apikey-list", window: "day", requests: null, tokens: null, streamUsage: true },
  pollinations: { name: "Pollinations", baseUrl: "https://text.pollinations.ai/openai", keysUrl: "https://auth.pollinations.ai", window: "none", requests: null, tokens: null, streamUsage: false },
};

const SKIP = new Set(["llm7", "bluesminds", "api-airforce"]);
const WEB_OR_LOGIN = /(-web|-cli|-desktop|-code|copilot|codex|cursor|kiro|antigravity|agy|auggie|devin|cline|kilocode|trae|qoder|codebuddy|workbuddy|gitlab-duo|lmarena|huggingchat|playground|chatgpt|claude|gemini-cli|opencode)/;

const WINDOW_OF = { "recurring-daily": "day", "recurring-monthly": "month", "recurring-credit": "month", keyless: "none", "recurring-uncapped": "none", "one-time-initial": "none" };

function field(src, key) {
  return src.match(new RegExp(`\\n\\s*${key}:\\s*"([^"]*)"`))?.[1] ?? null;
}

function registry() {
  const dir = join(OMNI, "open-sse/config/providers/registry");
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => {
      const src = readdirSync(join(dir, d.name))
        .filter((f) => f.endsWith(".ts"))
        .map((f) => readFileSync(join(dir, d.name, f), "utf8"))
        .join("\n");
      const start = src.search(/:\s*RegistryEntry\s*=\s*\{/);
      const head = start >= 0 ? src.slice(start) : src;
      const seen = new Set();
      const models = [];
      for (const m of src.matchAll(/\{\s*id:\s*"([^"]+)"(?:,\s*name:\s*"([^"]*)")?([^{}]*)\}/g)) {
        if (seen.has(m[1]) || m[1] === d.name) continue;
        seen.add(m[1]);
        const ctx = (m[3] ?? "").match(/contextLength:\s*([\d_]+)/)?.[1];
        models.push({ id: m[1], context: ctx ? Number(ctx.replaceAll("_", "")) : null });
      }
      return {
        id: field(head, "id") ?? d.name,
        format: field(head, "format") ?? "openai",
        executor: field(head, "executor") ?? "default",
        baseUrl: field(head, "baseUrl"),
        authType: field(head, "authType") ?? "apikey",
        name: field(head, "name") ?? field(head, "displayName"),
        models,
      };
    });
}

function freeRows() {
  const src = readFileSync(join(OMNI, "open-sse/config/freeModelCatalog.data.ts"), "utf8");
  const rows = [];
  for (const m of src.matchAll(/\{\s*provider:\s*"([^"]+)",\s*modelId:\s*"([^"]+)"[^\n]*?freeType:\s*"([^"]+)"[^\n]*?tos:\s*"([^"]+)"([^\n]*)/g)) {
    if (m[3] === "discontinued" || m[4] === "avoid") continue;
    rows.push({ provider: m[1], model: m[2], freeType: m[3], tos: m[4], hardStop: /hardStopGuaranteed:\s*true/.test(m[5]) });
  }
  return rows;
}

function routable(p) {
  if (SKIP.has(p.id) || WEB_OR_LOGIN.test(p.id)) return false;
  if (TUNED[p.id]) return true;
  if (p.format !== "openai" || p.executor !== "default") return false;
  if (!["apikey", "none", "optional"].includes(p.authType)) return false;
  return Boolean(p.baseUrl?.startsWith("https://") && /\/chat(\/completions)?\/?$/.test(p.baseUrl));
}

const titleCase = (id) => id.split(/[-_]/).map((w) => (w.length <= 3 && w !== "api" ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ");
const host = (url) => new URL(url).origin;

const dev = await (await fetch("https://models.dev/api.json")).json();
const devModel = (pid, mid) => dev[pid]?.models?.[mid] ?? Object.values(dev).find((p) => p.models?.[mid])?.models?.[mid];

const free = freeRows();
const freeBy = new Map();
for (const r of free) freeBy.set(r.provider, [...(freeBy.get(r.provider) ?? []), r]);

const providers = [];
for (const p of registry().filter(routable)) {
  const t = TUNED[p.id] ?? {};
  const rows = freeBy.get(p.id) ?? [];
  const freeIds = new Set(rows.map((r) => r.model));
  const ids = [...new Set([...p.models.map((m) => m.id), ...freeIds])];
  const models = ids
    .map((id) => {
      const known = p.models.find((m) => m.id === id);
      const d = devModel(t.id ?? p.id, id);
      if (d && d.tool_call === false) return null;
      if (/(embed|rerank|whisper|tts|speech|transcri|moderation|image|dall-e|flux|sdxl|stable-diffusion|veo|sora|music|lyria)/i.test(id)) return null;
      return { id, context: known?.context ?? d?.limit?.context ?? 32768, ...(freeIds.has(id) || t.freeAll ? { free: true } : {}) };
    })
    .filter(Boolean)
    .sort((a, b) => Number(Boolean(b.free)) - Number(Boolean(a.free)));
  if (!models.length) continue;
  const firstFree = rows[0];
  const base = (t.baseUrl ?? p.baseUrl).replace(/\/chat\/completions\/?$/, "").replace(/\/chat\/?$/, "");
  const id = t.id ?? p.id;
  providers.push({
    id,
    name: t.name ?? p.name ?? titleCase(p.id),
    baseUrl: base,
    keysUrl: t.keysUrl ?? host(base),
    secret: `KEY_${id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`,
    keyless: p.authType === "none",
    window: t.window ?? (firstFree ? WINDOW_OF[firstFree.freeType] ?? "none" : "none"),
    requests: t.requests ?? null,
    tokens: t.tokens ?? null,
    streamUsage: t.streamUsage ?? false,
    free: rows.length > 0 || Boolean(t.freeAll),
    terms: t.freeAll ? "caution" : rows.length ? (rows.some((r) => r.tos === "ok") ? "ok" : rows[0].tos) : "paid",
    models,
  });
}

providers.push({
  id: "workers-ai",
  name: "Cloudflare Workers AI",
  baseUrl: "https://api.cloudflare.com/client/v4/accounts/your-account/ai/v1",
  keysUrl: "https://dash.cloudflare.com/?to=/:account/ai/workers-ai",
  secret: "KEY_WORKERS_AI",
  keyless: true,
  window: "day",
  requests: null,
  tokens: 400000,
  streamUsage: false,
  free: true,
  terms: "ok",
  models: [
    ["@cf/zai-org/glm-4.7-flash", 131072], ["@cf/google/gemma-4-26b-a4b-it", 256000], ["@cf/openai/gpt-oss-20b", 128000],
    ["@cf/meta/llama-4-scout-17b-16e-instruct", 131000], ["@cf/openai/gpt-oss-120b", 128000], ["@cf/mistralai/mistral-small-3.1-24b-instruct", 128000],
    ["@cf/qwen/qwen3.8-27b", 262144], ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", 24000],
  ].map(([id, context]) => ({ id, context, free: true })),
});

const order = Object.keys(TUNED).map((k) => TUNED[k].id ?? k);
providers.sort((a, b) => {
  const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
  if (ia >= 0 || ib >= 0) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  if (a.free !== b.free) return a.free ? -1 : 1;
  return a.id.localeCompare(b.id);
});

const counts = {
  providers: providers.length,
  freeProviders: providers.filter((p) => p.free).length,
  models: providers.reduce((n, p) => n + p.models.length, 0),
  freeModels: providers.reduce((n, p) => n + p.models.filter((m) => m.free).length, 0),
  distinctModels: new Set(providers.flatMap((p) => p.models.map((m) => m.id.split("/").pop().replace(/:free$/, "")))).size,
};

writeFileSync(new URL("../src/catalog.json", import.meta.url), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: "OmniRoute (MIT) provider registry and free-tier catalog, models.dev", counts, providers }, null, 2) + "\n");
console.log(JSON.stringify(counts));
