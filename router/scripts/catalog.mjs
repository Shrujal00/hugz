import { writeFileSync } from "node:fs";

const FREE = [
  { id: "cerebras", name: "Cerebras", baseUrl: "https://api.cerebras.ai/v1", keysUrl: "https://cloud.cerebras.ai", window: "day", requests: 14400, tokens: 1000000, streamUsage: true, pick: () => true },
  { id: "groq", name: "Groq", baseUrl: "https://api.groq.com/openai/v1", keysUrl: "https://console.groq.com/keys", window: "day", requests: 1000, tokens: 500000, streamUsage: true, pick: (m) => !m.id.includes("safeguard") },
  { id: "google", name: "Gemini (AI Studio)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", keysUrl: "https://aistudio.google.com/apikey", window: "day", requests: 250, tokens: null, streamUsage: true, pick: (m) => /flash/.test(m.id) && !/image|tts|live|audio/.test(m.id) },
  { id: "mistral", name: "Mistral", baseUrl: "https://api.mistral.ai/v1", keysUrl: "https://console.mistral.ai/api-keys", window: "month", requests: null, tokens: 1000000000, streamUsage: false, pick: () => true },
  { id: "sambanova", name: "SambaNova", baseUrl: "https://api.sambanova.ai/v1", keysUrl: "https://cloud.sambanova.ai/apis", window: "minute", requests: 20, tokens: null, streamUsage: true, pick: () => true },
  { id: "nvidia", name: "NVIDIA NIM", baseUrl: "https://integrate.api.nvidia.com/v1", keysUrl: "https://build.nvidia.com", window: "minute", requests: 40, tokens: null, streamUsage: true, pick: () => true },
  { id: "openrouter", name: "OpenRouter (free models)", baseUrl: "https://openrouter.ai/api/v1", keysUrl: "https://openrouter.ai/keys", window: "day", requests: 50, tokens: null, streamUsage: true, pick: (m) => (m.cost?.input ?? 1) === 0 && (m.cost?.output ?? 1) === 0 },
  { id: "cohere", name: "Cohere", baseUrl: "https://api.cohere.ai/compatibility/v1", keysUrl: "https://dashboard.cohere.com/api-keys", window: "month", requests: 1000, tokens: null, streamUsage: false, pick: (m) => !m.id.startsWith("tiny-") },
];

const data = await (await fetch("https://models.dev/api.json")).json();
const providers = FREE.map(({ pick, ...p }) => {
  const models = Object.values(data[p.id]?.models ?? {})
    .filter((m) => m.tool_call && !String(m.status ?? "").includes("deprecated") && pick(m))
    .sort((a, b) => String(b.release_date ?? "").localeCompare(String(a.release_date ?? "")))
    .slice(0, 6)
    .map((m) => ({ id: m.id, context: m.limit?.context ?? 32768 }));
  return { ...p, secret: `KEY_${p.id.toUpperCase()}`, models };
}).filter((p) => p.models.length);

writeFileSync(new URL("../src/catalog.json", import.meta.url), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), providers }, null, 2) + "\n");
console.log(providers.map((p) => `${p.id}: ${p.models.length} models`).join("\n"));
