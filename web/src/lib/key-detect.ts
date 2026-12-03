import "server-only";
import { probeKey } from "@/lib/keys";
import { provider, type ProviderId } from "@/lib/models";

const PREFIXES: [RegExp, ProviderId[]][] = [
  [/^sk-ant-/, ["anthropic"]],
  [/^sk-or-/, ["openrouter"]],
  [/^gsk_/, ["groq"]],
  [/^AIza[0-9A-Za-z_-]{20,}$/, ["google"]],
  [/^csk-/, ["cerebras"]],
  [/^nvapi-/, ["nvidia"]],
  [/^xai-/, ["xai"]],
  [/^hf_/, ["huggingface"]],
  [/^fw_/, ["fireworks-ai"]],
  [/^cpk_/, ["chutes"]],
  [/^up_/, ["upstage"]],
  [/^sk-proj-|^sk-svcacct-/, ["openai"]],
  [/^sk_/, ["novita-ai"]],
  [/^sk-[0-9a-f]{32}$/, ["deepseek", "moonshotai", "alibaba", "stepfun"]],
  [/^sk-/, ["openai", "deepseek", "moonshotai", "alibaba", "kilo", "opencode", "stepfun", "xiaomi"]],
  [/^[0-9A-Za-z]{32}$/, ["mistral", "togetherai", "deepinfra", "zai"]],
  [/^[0-9a-f]{32}\.[0-9A-Za-z]{16}$/, ["zai"]],
  [/^[0-9a-f]{64}$/, ["togetherai"]],
  [/^vck_/, ["vercel"]],
];

export const FREE_PICKS: { id: ProviderId; why: string }[] = [
  { id: "google", why: "Gemini Flash, free every day" },
  { id: "groq", why: "Very fast, free every day" },
  { id: "cerebras", why: "Fastest, free every day" },
  { id: "openrouter", why: "Dozens of free models, one click" },
  { id: "mistral", why: "Free plan, big monthly allowance" },
  { id: "nvidia", why: "Free models hosted by NVIDIA" },
];

export function guesses(key: string): ProviderId[] {
  const k = key.trim();
  for (const [re, ids] of PREFIXES) if (re.test(k)) return ids.filter((id) => provider(id));
  return ["mistral", "togetherai", "deepinfra", "zai", "deepseek"].filter((id) => provider(id));
}

export async function detectProvider(key: string): Promise<{ id: ProviderId } | { error: string }> {
  const ids = guesses(key);
  for (const id of ids) {
    const def = provider(id);
    if (!def) continue;
    try {
      const res = await probeKey(def, key.trim());
      if (res.ok) return { id };
      if (ids.length === 1) {
        if (res.status === 429) return { error: `${def.name} says this key is over its limit right now. Try again in a minute.` };
        return { error: `That looks like a ${def.name} key, but ${def.name} didn't accept it. Copy it again, all of it.` };
      }
    } catch {
      if (ids.length === 1) return { error: `Couldn't reach ${def.name}. Check your internet and try again.` };
    }
  }
  return { error: "Hugz couldn't tell which service that key is for. Pick the service below and paste it there." };
}
