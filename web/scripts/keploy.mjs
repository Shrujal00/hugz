import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local" });

const BASE = (process.env.HUGZ_URL || "http://localhost:3000").replace(/\/+$/, "");
const DIR = "keploy/test-set-0/tests";
const SECRET = process.env.CRON_SECRET ?? "";

const CASES = [
  { name: "health", method: "GET", path: "/api/health" },
  { name: "cron-without-secret", method: "POST", path: "/api/cron" },
  { name: "cron-wrong-secret", method: "POST", path: "/api/cron", headers: { Authorization: "Bearer not-the-secret" } },
  { name: "cron-with-secret", method: "POST", path: "/api/cron", headers: { Authorization: "Bearer {{CRON_SECRET}}" }, noise: ["body.at", "body.started"] },
  { name: "models-needs-login", method: "GET", path: "/api/models" },
  { name: "agents-needs-login", method: "GET", path: "/api/agents" },
  { name: "chat-needs-login", method: "POST", path: "/api/chat", body: { id: "home", messages: [] } },
  { name: "agent-needs-login", method: "POST", path: "/api/agent", body: { chatId: "home", text: "hi" } },
  { name: "connections-needs-login", method: "GET", path: "/api/connections" },
  { name: "connect-app-needs-login", method: "POST", path: "/api/connections/linear", body: {} },
  { name: "runs-needs-login", method: "GET", path: "/api/agents/00000000-0000-0000-0000-000000000000/runs" },
  { name: "run-now-needs-login", method: "POST", path: "/api/agents/00000000-0000-0000-0000-000000000000/run" },
  { name: "browser-shot-needs-login", method: "GET", path: "/api/browser/shot/anything" },
  { name: "keys-needs-login", method: "PUT", path: "/api/keys/openrouter", body: { key: "sk-or-v1-000000000000" } },
  { name: "groups-needs-login", method: "GET", path: "/api/groups" },
  { name: "profile-needs-login", method: "GET", path: "/api/profile" },
  { name: "waitlist-bad-email", method: "POST", path: "/api/waitlist", body: { email: "not-an-email" } },
  { name: "waitlist-no-body", method: "POST", path: "/api/waitlist", raw: "{" },
  { name: "waitlist-bot-trap", method: "POST", path: "/api/waitlist", body: { email: "bot@example.com", company: "Spam Inc" } },
  { name: "preflight-from-unknown-origin", method: "OPTIONS", path: "/api/agents", headers: { Origin: "https://evil.example" } },
];

const fill = (v) => String(v).replaceAll("{{CRON_SECRET}}", SECRET);

function yamlString(s) {
  return JSON.stringify(s);
}

function toYaml(c, res, body, at) {
  const reqHeaders = { Accept: "*/*", ...(c.body || c.raw ? { "Content-Type": "application/json" } : {}), ...(c.headers ?? {}) };
  const reqBody = c.raw ?? (c.body ? JSON.stringify(c.body) : "");
  const respHeaders = { "Content-Type": res.headers.get("content-type") ?? "" };
  const noise = ["header.Date", "header.Vary", "header.Cache-Control", "header.Content-Length", ...(c.noise ?? [])];
  const curlHeaders = Object.entries(reqHeaders)
    .map(([k, v]) => `  --header '${k}: ${v}' \\`)
    .join("\n");
  return `version: api.keploy.io/v1beta1
kind: Http
name: ${c.name}
spec:
  metadata: {}
  req:
    method: ${c.method}
    proto_major: 1
    proto_minor: 1
    url: ${BASE}${c.path}
    header:
${Object.entries(reqHeaders)
  .map(([k, v]) => `      ${k}: ${yamlString(v)}`)
  .join("\n")}
    body: ${yamlString(reqBody)}
    timestamp: ${at}
  resp:
    status_code: ${res.status}
    header:
${Object.entries(respHeaders)
  .map(([k, v]) => `      ${k}: ${yamlString(v)}`)
  .join("\n")}
    body: ${yamlString(body)}
    status_message: ${yamlString(res.statusText)}
    proto_major: 0
    proto_minor: 0
    timestamp: ${at}
  objects: []
  assertions:
    noise:
${noise.map((n) => `      ${n}: []`).join("\n")}
  created: ${Math.floor(Date.parse(at) / 1000)}
curl: |
  curl --request ${c.method} \\
${curlHeaders}
  --url ${BASE}${c.path}${reqBody ? ` \\\n  --data '${reqBody}'` : ""}
`;
}

async function call(c) {
  const headers = Object.fromEntries(Object.entries({ Accept: "*/*", ...(c.body || c.raw ? { "Content-Type": "application/json" } : {}), ...(c.headers ?? {}) }).map(([k, v]) => [k, fill(v)]));
  const res = await fetch(`${BASE}${c.path}`, {
    method: c.method,
    headers,
    redirect: "manual",
    body: c.raw ?? (c.body ? JSON.stringify(c.body) : undefined),
  });
  return { res, body: await res.text() };
}

function parseYaml(text) {
  const get = (re) => text.match(re)?.[1];
  return {
    name: get(/^name: (.+)$/m),
    method: get(/^ {4}method: (.+)$/m),
    url: get(/^ {4}url: (.+)$/m),
    reqBody: JSON.parse(get(/^ {4}body: (.+)$/m) ?? '""'),
    reqHeaders: Object.fromEntries(
      [...(text.split("  req:")[1].split("  resp:")[0].match(/^ {6}[\w-]+: .+$/gm) ?? [])].map((l) => {
        const [, k, v] = l.match(/^ {6}([\w-]+): (.+)$/);
        return [k, JSON.parse(v)];
      }),
    ),
    status: Number(get(/^ {4}status_code: (\d+)$/m)),
    body: JSON.parse(text.split("  resp:")[1].match(/^ {4}body: (.+)$/m)?.[1] ?? '""'),
    noise: [...(text.split("noise:")[1]?.matchAll(/^ {6}([\w.-]+): \[\]$/gm) ?? [])].map((m) => m[1]),
  };
}

function stripNoise(body, noise) {
  try {
    const json = JSON.parse(body);
    for (const n of noise.filter((x) => x.startsWith("body."))) {
      const path = n.slice(5).split(".");
      let o = json;
      for (const p of path.slice(0, -1)) o = o?.[p];
      if (o && typeof o === "object") delete o[path.at(-1)];
    }
    return JSON.stringify(json);
  } catch {
    return body;
  }
}

async function record() {
  rmSync("keploy/test-set-0", { recursive: true, force: true });
  mkdirSync(DIR, { recursive: true });
  for (const [i, c] of CASES.entries()) {
    const { res, body } = await call(c);
    const at = new Date().toISOString();
    writeFileSync(`${DIR}/test-${String(i + 1).padStart(2, "0")}-${c.name}.yaml`, toYaml(c, res, body, at));
    console.log(`recorded ${c.name}: ${res.status}`);
  }
}

async function test() {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".yaml")).sort();
  let pass = 0;
  const lines = [];
  for (const f of files) {
    const t = parseYaml(readFileSync(`${DIR}/${f}`, "utf8"));
    const path = new URL(t.url).pathname + new URL(t.url).search;
    const res = await fetch(`${BASE}${path}`, {
      method: t.method,
      headers: Object.fromEntries(Object.entries(t.reqHeaders).map(([k, v]) => [k, fill(v)])),
      redirect: "manual",
      body: t.reqBody || undefined,
    });
    const body = await res.text();
    const okStatus = res.status === t.status;
    const okBody = stripNoise(body, t.noise) === stripNoise(t.body, t.noise);
    const ok = okStatus && okBody;
    if (ok) pass++;
    lines.push(`${ok ? "✅" : "❌"} ${t.name}${ok ? "" : `: status ${res.status} (want ${t.status})${okBody ? "" : `, body ${body.slice(0, 120)}`}`}`);
  }
  console.log(lines.join("\n"));
  console.log(`\nKeploy test-set-0: ${pass}/${files.length} passed`);
  process.exit(pass === files.length ? 0 : 1);
}

const mode = process.argv[2];
if (mode === "record") await record();
else if (mode === "test") await test();
else console.log("Use: node scripts/keploy.mjs record | test");
