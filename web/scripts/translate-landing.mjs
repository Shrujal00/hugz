import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LANGS, segments } from "./landing-i18n.mjs";

const PROVIDERS = [
  ["GOOGLE_GENERATIVE_AI_API_KEY", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-flash-latest"],
  ["GROQ_API_KEY", "https://api.groq.com/openai/v1/chat/completions", "openai/gpt-oss-120b"],
  ["CEREBRAS_API_KEY", "https://api.cerebras.ai/v1/chat/completions", "gpt-oss-120b"],
  ["MISTRAL_API_KEY", "https://api.mistral.ai/v1/chat/completions", "mistral-large-latest"],
  ["OPENROUTER_API_KEY", "https://openrouter.ai/api/v1/chat/completions", "openrouter/free"],
];

const env = { ...process.env };
const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile))
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.+)$/.exec(line.trim());
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }

const provider = PROVIDERS.find(([key]) => env[key]);
if (!provider) {
  console.log("Add one free key to web/.env.local first (any of these):");
  for (const [key] of PROVIDERS) console.log(`  ${key}=...`);
  console.log("Gemini: https://aistudio.google.com/apikey · Groq: https://console.groq.com/keys");
  process.exit(1);
}
const [keyName, url, defaultModel] = provider;
const model = env.TRANSLATE_MODEL || defaultModel;

const dir = new URL("../../landing/i18n/", import.meta.url);
mkdirSync(dir, { recursive: true });
const english = segments(readFileSync(new URL("../public/landing.html", import.meta.url), "utf8"));
const wanted = process.argv.slice(2);
const targets = LANGS.filter(([code]) => wanted.length === 0 || wanted.includes(code));
const KEEP = "Hugz, Hugz Auto, HugzRoute, Homingo, Hack Days, n8n, MCP, CAPTCHA, OTP, Ctrl+N, @mentions like @Leena, people's names, company and product names, prices, numbers and emoji";

async function ask(name, batch) {
  const numbered = Object.fromEntries(batch.map((s, i) => [String(i), s]));
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env[keyName]}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You translate the website of Hugz, a friendly app of AI helpers, into ${name}. Use short, plain, warm everyday words, the way a native speaker would say it, not a word-for-word translation. Keep these unchanged: ${KEEP}. Keep HTML entities like &amp; as they are. Keep the leading and trailing punctuation of each piece. The pieces are in page order and some are parts of one sentence. Reply with a JSON object with the same keys and the translated text as values, nothing else.`,
        },
        { role: "user", content: JSON.stringify(numbered) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "";
  const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  const out = {};
  batch.forEach((s, i) => {
    const t = typeof json[String(i)] === "string" ? json[String(i)].trim() : "";
    const digits = (x) => (x.match(/\d+/g) ?? []).join(",");
    if (t && digits(t) === digits(s)) out[s] = t;
  });
  return out;
}

console.log(`Translating ${english.length} strings with ${model} (${keyName.replace(/_API_KEY$|_GENERATIVE_AI_API_KEY$/, "").toLowerCase()})`);
for (const [code, , , name = code] of targets.map(([c, n, d]) => [c, n, d, new Intl.DisplayNames(["en"], { type: "language" }).of(c === "zh-tw" ? "zh-Hant" : c === "fil" ? "fil" : c)])) {
  const file = new URL(`${code}.json`, dir);
  const map = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const missing = english.filter((s) => !map[s]);
  if (missing.length === 0) {
    console.log(`${code}: done already`);
    continue;
  }
  for (let i = 0; i < missing.length; i += 60) {
    const batch = missing.slice(i, i + 60);
    try {
      Object.assign(map, await ask(name, batch));
    } catch (err) {
      console.log(`${code}: a batch failed (${err.message}). Run again to fill the gaps.`);
      if (/^429/.test(err.message)) await new Promise((r) => setTimeout(r, 20_000));
    }
    const ordered = Object.fromEntries(english.filter((s) => map[s]).map((s) => [s, map[s]]));
    writeFileSync(file, JSON.stringify(ordered, null, 1) + "\n");
  }
  console.log(`${code}: ${english.filter((s) => map[s]).length}/${english.length}`);
}
