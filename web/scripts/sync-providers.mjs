import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

const lobeDir = process.argv[2];

const PROVIDERS = [
  { id: "anthropic", kind: "anthropic", icon: "claude-color", blurb: "Claude Opus, Sonnet and Haiku", keys: "https://console.anthropic.com/settings/keys" },
  { id: "openai", kind: "openai", icon: "openai", blurb: "GPT models", keys: "https://platform.openai.com/api-keys" },
  { id: "google", kind: "google", icon: "gemini-color", blurb: "Gemini models", keys: "https://aistudio.google.com/apikey" },
  { id: "openrouter", kind: "openrouter", icon: "openrouter", blurb: "Hundreds of models with one key", keys: "https://openrouter.ai/keys" },
  { id: "xai", kind: "compatible", base: "https://api.x.ai/v1", icon: "grok", blurb: "Grok models", keys: "https://console.x.ai" },
  { id: "deepseek", kind: "compatible", icon: "deepseek-color", blurb: "DeepSeek chat and reasoning", keys: "https://platform.deepseek.com/api_keys" },
  { id: "mistral", kind: "compatible", base: "https://api.mistral.ai/v1", icon: "mistral-color", blurb: "Mistral and Codestral", keys: "https://console.mistral.ai/api-keys" },
  { id: "groq", kind: "compatible", base: "https://api.groq.com/openai/v1", icon: "groq", blurb: "Very fast open models", keys: "https://console.groq.com/keys" },
  { id: "nous", kind: "compatible", name: "Nous Portal", base: "https://inference-api.nousresearch.com/v1", icon: "nousresearch", blurb: "Hermes models by Nous Research", keys: "https://portal.nousresearch.com", models: [["Hermes-4-405B", "Hermes 4 405B"], ["Hermes-4-70B", "Hermes 4 70B"], ["Hermes-4.3-36B", "Hermes 4.3 36B"]] },
  { id: "moonshotai", kind: "compatible", name: "Kimi (Moonshot AI)", icon: "kimi-color", blurb: "Kimi models", keys: "https://platform.moonshot.ai/console/api-keys" },
  { id: "zai", kind: "compatible", name: "Z.ai (GLM)", icon: "zhipu-color", blurb: "GLM models", keys: "https://z.ai/manage-apikey/apikey-list" },
  { id: "minimax", kind: "anthropic-compatible", name: "MiniMax", icon: "minimax-color", blurb: "MiniMax models", keys: "https://platform.minimax.io/user-center/basic-information/interface-key" },
  { id: "alibaba", kind: "compatible", name: "Alibaba Qwen", icon: "qwen-color", blurb: "Qwen models on DashScope", keys: "https://modelstudio.console.alibabacloud.com" },
  { id: "togetherai", kind: "compatible", base: "https://api.together.xyz/v1", icon: "together-color", blurb: "Open models in the cloud", keys: "https://api.together.ai/settings/api-keys" },
  { id: "fireworks-ai", kind: "compatible", icon: "fireworks-color", blurb: "Fast open models", keys: "https://fireworks.ai/account/api-keys" },
  { id: "cerebras", kind: "compatible", base: "https://api.cerebras.ai/v1", icon: "cerebras-color", blurb: "Very fast inference", keys: "https://cloud.cerebras.ai" },
  { id: "deepinfra", kind: "compatible", base: "https://api.deepinfra.com/v1/openai", icon: "deepinfra-color", blurb: "Open models, low prices", keys: "https://deepinfra.com/dash/api_keys" },
  { id: "nvidia", kind: "compatible", name: "NVIDIA NIM", icon: "nvidia-color", blurb: "Models hosted by NVIDIA", keys: "https://build.nvidia.com" },
  { id: "huggingface", kind: "compatible", icon: "huggingface-color", blurb: "Inference Providers router", keys: "https://huggingface.co/settings/tokens" },
  { id: "vercel", kind: "compatible", base: "https://ai-gateway.vercel.sh/v1", icon: "vercel", blurb: "One key for many providers", keys: "https://vercel.com/dashboard/ai-gateway" },
  { id: "kilo", kind: "compatible", icon: "kilocode", blurb: "Gateway to hundreds of models", keys: "https://app.kilo.ai" },
  { id: "opencode", kind: "compatible", name: "OpenCode Zen", icon: "opencode", blurb: "Curated coding models", keys: "https://opencode.ai/auth" },
  { id: "novita-ai", kind: "compatible", icon: "novita-color", blurb: "Open models in the cloud", keys: "https://novita.ai/settings/key-management" },
  { id: "nebius", kind: "compatible", icon: "nebius", blurb: "Open models in the EU", keys: "https://tokenfactory.nebius.com" },
  { id: "venice", kind: "compatible", base: "https://api.venice.ai/api/v1", icon: "venice-color", blurb: "Private, uncensored models", keys: "https://venice.ai/settings/api" },
  { id: "chutes", kind: "compatible", icon: "chutes", blurb: "Decentralised open models", keys: "https://chutes.ai/app/api" },
  { id: "baseten", kind: "compatible", icon: "baseten", blurb: "Dedicated model APIs", keys: "https://app.baseten.co/settings/api_keys" },
  { id: "arcee", kind: "compatible", icon: "arcee-color", blurb: "Small, efficient models", keys: "https://chat.arcee.ai" },
  { id: "upstage", kind: "compatible", icon: "upstage-color", blurb: "Solar models", keys: "https://console.upstage.ai/api-keys" },
  { id: "ollama-cloud", kind: "compatible", icon: "ollama", blurb: "Big open models on Ollama's servers", keys: "https://ollama.com/settings/keys" },
  { id: "inception", kind: "compatible", icon: "inception", blurb: "Mercury diffusion models", keys: "https://platform.inceptionlabs.ai" },
  { id: "morph", kind: "compatible", icon: "morph-color", blurb: "Fast apply and code models", keys: "https://morphllm.com/dashboard" },
  { id: "xiaomi", kind: "compatible", name: "Xiaomi MiMo", icon: "xiaomimimo", blurb: "MiMo models", keys: "https://platform.xiaomimimo.com" },
  { id: "stepfun", kind: "compatible", icon: "stepfun-color", blurb: "Step models", keys: "https://platform.stepfun.com/interface-key" },
];

const MAX_MODELS = 40;

const FREE_TIER = {
  groq: () => true,
  cerebras: () => true,
  google: (id) => /flash|gemma/.test(id) && !/image|tts|live|audio/.test(id),
  mistral: () => true,
  nvidia: () => true,
  zai: (id) => /flash/i.test(id),
};

const isFree = (providerId, m) => (m.cost && Number(m.cost.input ?? 1) === 0 && Number(m.cost.output ?? 1) === 0) || /:free$/.test(m.id) || Boolean(FREE_TIER[providerId]?.(m.id));
const catalog = await (await fetch("https://models.dev/api.json")).json();

const out = PROVIDERS.map((p) => {
  const source = catalog[p.id] ?? {};
  const fromCatalog = Object.values(source.models ?? {})
    .filter((m) => m.tool_call && !m.status?.includes?.("deprecated"))
    .sort((a, b) => String(b.release_date ?? "").localeCompare(String(a.release_date ?? "")))
    .sort((a, b) => Number(isFree(p.id, b)) - Number(isFree(p.id, a)))
    .slice(0, MAX_MODELS)
    .map((m) => ({ id: m.id, name: m.name ?? m.id, ...(isFree(p.id, m) ? { free: true } : {}) }));
  const models = p.models ? p.models.map(([id, name]) => ({ id, name })) : fromCatalog;
  return {
    id: p.id,
    name: p.name ?? source.name ?? p.id,
    kind: p.kind,
    baseURL: (p.base ?? source.api ?? "").replace(/\/+$/, ""),
    env: source.env?.length ? source.env : [`${p.id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`],
    blurb: p.blurb,
    keysUrl: p.keys,
    ...(FREE_TIER[p.id] || models.some((m) => m.free) ? { freeTier: true } : {}),
    models,
  };
});

const ROUTER_SAME = { glm: "zai", "kilo-gateway": "kilo", gemini: "google", google: "google", moonshot: "moonshotai" };
const ROUTER_NAMES = { agnes: "Agnes AI", nara: "Nara", byteplus: "BytePlus", doubao: "Doubao (Volcengine)", sensenova: "SenseNova", ovhcloud: "OVHcloud", "free-ai": "Free AI", "freemodel-dev": "Freemodel", "inference-net": "Inference.net", "meganova-ai": "MegaNova AI", "naga-ac": "NagaAI", publicai: "PublicAI", "zylo-api": "Zylo AI", sealion: "SEA-LION", monsterapi: "MonsterAPI", modelscope: "ModelScope", sparkdesk: "iFlytek Spark", tokenharbor: "TokenHarbor", bazaarlink: "BazaarLink", dgrid: "DGrid" };
const routerCatalog = JSON.parse(readFileSync(new URL("../../router/src/catalog.json", import.meta.url), "utf8"));
const have = new Set(out.map((p) => p.id));
const added = [];
for (const r of routerCatalog.providers) {
  if (!r.free || r.keyless || have.has(r.id) || have.has(ROUTER_SAME[r.id])) continue;
  const name = ROUTER_NAMES[r.id] ?? r.name;
  const models = r.models
    .filter((m) => !/(embed|rerank|whisper|tts|image|vision-only)/i.test(m.id))
    .slice(0, MAX_MODELS)
    .map((m) => ({ id: m.id, name: (m.id.split("/").pop() ?? m.id).replace(/:free$/, ""), ...(m.free ? { free: true } : {}) }));
  if (!models.some((m) => m.free)) continue;
  out.push({
    id: r.id,
    name,
    kind: "compatible",
    baseURL: r.baseUrl.replace(/\/+$/, ""),
    env: [`${r.id.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`],
    blurb: `Free tier · ${models.filter((m) => m.free).length} free models`,
    keysUrl: r.keysUrl,
    freeTier: true,
    models,
  });
  added.push(r.id);
}

const logoDir = new URL("../public/logos/providers/", import.meta.url);
const TILE = ["#2ee6a6", "#3da9ff", "#9b7bff", "#ff6fcf", "#ffc53d", "#ff8a3d", "#ff5e57"];
for (const [i, id] of added.entries()) {
  const file = new URL(`${id}.svg`, logoDir);
  if (existsSync(file)) continue;
  const p = out.find((x) => x.id === id);
  const letters = p.name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "AI";
  writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="7" fill="${TILE[i % TILE.length]}"/><text x="12" y="16.2" text-anchor="middle" font-family="Figtree,Arial,sans-serif" font-size="${letters.length > 1 ? 10 : 12}" font-weight="700" fill="#0a0a0a">${letters}</text></svg>\n`);
}

writeFileSync(new URL("../src/lib/providers.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");

if (lobeDir) {
  for (const dir of ["../public/logos/providers/"]) {
    mkdirSync(new URL(dir, import.meta.url), { recursive: true });
    for (const p of PROVIDERS) {
      const file = `${lobeDir}/${p.icon}.svg`;
      if (!existsSync(file)) throw new Error(`missing logo ${file}`);
      const svg = readFileSync(file, "utf8").replace(/currentColor/g, "#f6f5f8").replace(/<title>.*?<\/title>/, "");
      writeFileSync(new URL(`${dir}${p.id}.svg`, import.meta.url), svg);
    }
  }
}

console.log(out.map((p) => `${p.id}: ${p.models.length} models, ${p.models.filter((m) => m.free).length} free`).join("\n"));
