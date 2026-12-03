import http from "node:http";
import { APICallError } from "@ai-sdk/provider";
import type { LanguageModelV4, LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { isStepCount, streamText, tool } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";
import { classify, modelTier, type Tier } from "../src/lib/auto";
import { FallbackModel, routerSecret, type Candidate, type RunInfo } from "../src/lib/models";
import { isDue, nextRun, parseSchedule } from "../src/lib/schedule";
import { eq, runCases, type Case } from "./harness";

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};

function textStream(text: string): ReadableStream<LanguageModelV4StreamPart> {
  const parts: LanguageModelV4StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { type: "text-start", id: "t" },
    { type: "text-delta", id: "t", delta: text },
    { type: "text-end", id: "t" },
    { type: "finish", finishReason: { unified: "stop", raw: "stop" }, usage },
  ];
  return new ReadableStream({
    start(c) {
      for (const p of parts) c.enqueue(p);
      c.close();
    },
  });
}

function toolStream(toolName: string, input: unknown): ReadableStream<LanguageModelV4StreamPart> {
  const parts: LanguageModelV4StreamPart[] = [
    { type: "stream-start", warnings: [] },
    { type: "tool-call", toolCallId: `call-${toolName}`, toolName, input: JSON.stringify(input) },
    { type: "finish", finishReason: { unified: "tool-calls", raw: "tool_calls" }, usage },
  ];
  return new ReadableStream({
    start(c) {
      for (const p of parts) c.enqueue(p);
      c.close();
    },
  });
}

const ok = (text: string, id = "ok") => new MockLanguageModelV4({ modelId: id, doStream: async () => ({ stream: textStream(text) }) });
const failing = (status: number, id = "bad") =>
  new MockLanguageModelV4({
    modelId: id,
    doStream: async () => {
      throw new APICallError({ message: `HTTP ${status}`, url: "https://x", requestBodyValues: {}, statusCode: status, isRetryable: status >= 500 });
    },
  });

function cand(id: string, m: LanguageModelV4, tier: Tier = "balanced"): Candidate {
  return { id, label: id, tier, provider: id.split("/")[0], keyIndex: 0, free: true, make: () => m };
}

function info(): RunInfo {
  return { auto: true, tier: "balanced", why: null, used: null, failures: [] };
}

async function textOf(model: LanguageModelV4) {
  const r = streamText({ model, prompt: "hi", maxRetries: 0, onError: () => {} });
  return await r.text;
}

const cases: Case[] = [];
const add = (suite: string, name: string, run: Case["run"]) => cases.push({ suite, name, run });

const ROUTING: [string, Tier][] = [
  ["hi", "light"],
  ["thanks!", "light"],
  ["ok", "light"],
  ["What's 12% of 340?", "light"],
  ["good morning", "light"],
  ["Translate 'see you soon' to Hindi", "light"],
  ["Check https://example.com/deals and tell me the cheapest laptop", "balanced"],
  ["Email my landlord that the sink is leaking", "balanced"],
  ["Remind me every Monday to pay rent", "balanced"],
  ["Find three vegetarian restaurants near Indiranagar open after 10pm", "balanced"],
  ["Draft a reply to this email asking for a refund", "balanced"],
  ["Watch this product page and tell me when the price drops", "balanced"],
  ["Make a grocery list document for this week", "balanced"],
  ["Book a table for two on Friday", "balanced"],
  ["Search for internships in Bangalore for design students", "balanced"],
  ["Summarise what I asked you yesterday in a few lines please", "balanced"],
  ["Compare these three phone plans and analyse which one is cheapest over two years", "smart"],
  ["Plan my monthly budget and evaluate where I can save money", "smart"],
  ["Help me understand the trade-offs between renting and buying in Pune, with pros and cons", "smart"],
  ["[Attached: Budget.xlsx · id 0000] what does this say?", "smart"],
  ["Research the best strategy for negotiating my salary offer", "smart"],
  ["Why does my electricity bill go up in summer? Explain step by step", "smart"],
  ["Write a report on my spending from the attached statements and compare months", "smart"],
  ["x".repeat(1300), "smart"],
];
for (const [text, tier] of ROUTING) {
  add("Hugz Auto: picks the tier", `${tier} ← "${text.slice(0, 60)}"`, () => eq(classify(text).tier, tier));
}
add("Hugz Auto: picks the tier", "a failed try escalates to Smart", () => eq(classify("hi", { failures: 1 }).tier, "smart"));

const TIERS: [string, Tier][] = [
  ["claude-haiku-5-5", "light"],
  ["claude-opus-5-5", "smart"],
  ["claude-sonnet-5-5", "balanced"],
  ["gpt-5.4-mini", "light"],
  ["gpt-5.4-nano", "light"],
  ["gpt-5.5-pro", "smart"],
  ["gemini-3.8-flash", "light"],
  ["gemini-3.1-pro-preview", "smart"],
  ["mistral-large-4", "smart"],
  ["mistral-medium-latest", "balanced"],
  ["glm-5.3", "balanced"],
  ["qwen3.8-max", "smart"],
  ["ministral-8b-latest", "light"],
];
for (const [id, tier] of TIERS) add("Hugz Auto: model tiers", `${id} is ${tier}`, () => eq(modelTier(id), tier));

add("Fallback and keys", "uses the first model when it answers", async () => {
  const i = info();
  const text = await textOf(new FallbackModel([cand("a/one", ok("one")), cand("b/two", ok("two"))], i));
  return eq([text, i.used?.id, i.failures.length], ["one", "a/one", 0]);
});
for (const status of [429, 401, 402, 403, 404, 500, 503]) {
  add("Fallback and keys", `moves on after HTTP ${status}`, async () => {
    const i = info();
    const text = await textOf(new FallbackModel([cand("a/one", failing(status)), cand("b/two", ok("two"))], i));
    return eq([text, i.used?.id, i.failures.length], ["two", "b/two", 1]);
  });
}
add("Fallback and keys", "tries every model before giving up", async () => {
  const i = info();
  try {
    await textOf(new FallbackModel([cand("a/1", failing(429)), cand("b/2", failing(500)), cand("c/3", failing(401))], i));
    return "expected an error";
  } catch {
    return eq(i.failures.map((f) => f.id), ["a/1", "b/2", "c/3"]);
  }
});
add("Fallback and keys", "a second key of the same model takes over", async () => {
  const i = info();
  const a: Candidate = { ...cand("groq/x", failing(429)), keyIndex: 0 };
  const b: Candidate = { ...cand("groq/x", ok("from key 2")), keyIndex: 1 };
  const text = await textOf(new FallbackModel([a, b], i));
  return eq([text, i.used?.keyIndex], ["from key 2", 1]);
});
add("Fallback and keys", "stays on the model that worked for later steps", async () => {
  const i = info();
  let firstCalls = 0;
  const first = new MockLanguageModelV4({
    doStream: async () => {
      firstCalls++;
      throw new APICallError({ message: "429", url: "x", requestBodyValues: {}, statusCode: 429 });
    },
  });
  let step = 0;
  const second = new MockLanguageModelV4({
    doStream: async () => ({ stream: step++ === 0 ? toolStream("noop", {}) : textStream("done") }),
  });
  const r = streamText({
    model: new FallbackModel([cand("a/1", first), cand("b/2", second)], i),
    prompt: "go",
    maxRetries: 0,
    tools: { noop: tool({ inputSchema: z.object({}), execute: async () => ({ ok: true }) }) },
    stopWhen: isStepCount(3),
  });
  return eq([await r.text, firstCalls], ["done", 1]);
});
add("Fallback and keys", "router link and token are read safely", () =>
  eq([routerSecret(JSON.stringify({ url: "https://r.example.dev/", token: "t" })), routerSecret("plain-key")], [{ url: "https://r.example.dev", token: "t" }, null]),
);

const SCHEDULES: [string, ReturnType<typeof parseSchedule>][] = [
  ["Every Monday at 9:00", { minutes: [0], hours: [9], days: [1] }],
  ["Every day at 8am", { minutes: [0], hours: [8], days: [0, 1, 2, 3, 4, 5, 6] }],
  ["Every weekday at 6:30 pm", { minutes: [30], hours: [18], days: [1, 2, 3, 4, 5] }],
  ["Daily at 21:15", { minutes: [15], hours: [21], days: [0, 1, 2, 3, 4, 5, 6] }],
  ["Every Monday and Thursday at 10", { minutes: [0], hours: [10], days: [1, 4] }],
  ["Every morning", { minutes: [0], hours: [9], days: [0, 1, 2, 3, 4, 5, 6] }],
  ["Every evening", { minutes: [0], hours: [18], days: [0, 1, 2, 3, 4, 5, 6] }],
  ["Weekends at 11am", { minutes: [0], hours: [11], days: [0, 6] }],
  ["Every Friday at 5 pm", { minutes: [0], hours: [17], days: [5] }],
  ["Every 30 minutes", { minutes: [], hours: [], days: [0, 1, 2, 3, 4, 5, 6], everyMinutes: 30 }],
  ["Every 2 hours", { minutes: [], hours: [], days: [0, 1, 2, 3, 4, 5, 6], everyMinutes: 120 }],
  ["On the 1st of every month", { minutes: [0], hours: [9], days: [0, 1, 2, 3, 4, 5, 6], monthDays: [1] }],
  ["Only when you ask", null],
  ["When I ask", null],
  ["", null],
  ["Every 1 minute", null],
];
for (const [text, rule] of SCHEDULES) add("Schedules in plain words", `"${text}"`, () => eq(parseSchedule(text), rule));

add("Schedules in plain words", "Monday 9:00 in India is due at 03:30 UTC", () => {
  const rule = parseSchedule("Every Monday at 9:00")!;
  return eq([isDue(rule, new Date("2026-12-07T03:30:10Z"), "Asia/Kolkata", null), isDue(rule, new Date("2026-12-07T09:00:00Z"), "Asia/Kolkata", null)], [true, false]);
});
add("Schedules in plain words", "doesn't run twice in the same minute", () => {
  const rule = parseSchedule("Every day at 8am")!;
  const now = new Date("2026-12-04T02:30:30Z");
  return eq(isDue(rule, now, "Asia/Kolkata", new Date("2026-12-04T02:30:05Z")), false);
});
add("Schedules in plain words", "catches up a run missed by a few minutes", () => {
  const rule = parseSchedule("Every day at 8am")!;
  return eq(isDue(rule, new Date("2026-12-04T02:34:00Z"), "Asia/Kolkata", new Date("2026-12-03T02:30:00Z")), true);
});
add("Schedules in plain words", "next run is the coming Monday", () =>
  eq(nextRun(parseSchedule("Every Monday at 9:00")!, new Date("2026-12-03T10:00:00Z"), "Asia/Kolkata")?.toISOString(), "2026-12-07T03:30:00.000Z"),
);

async function runAgentScript(toolName: string, input: unknown, approval: Record<string, "user-approval">) {
  let executed = false;
  const t = tool({
    inputSchema: z.object({}).passthrough(),
    execute: async () => {
      executed = true;
      return { ok: true };
    },
  });
  let step = 0;
  const model = new MockLanguageModelV4({ doStream: async () => ({ stream: step++ === 0 ? toolStream(toolName, input) : textStream("All done.") }) });
  const r = streamText({ model, prompt: "do it", tools: { [toolName]: t }, toolApproval: approval, stopWhen: isStepCount(4), maxRetries: 0 });
  let approvalAsked = false;
  for await (const p of r.stream) if (p.type === "tool-approval-request") approvalAsked = true;
  return { executed, approvalAsked };
}

process.env.DATABASE_URL ??= "postgres://eval@127.0.0.1:9/eval";
const { ALWAYS_ASK, approvalMap } = await import("../src/lib/agent/tools");

for (const name of ["sendEmail", "callUser", "browserSubmit"]) {
  add("Asks before acting", `${name} waits for a yes and doesn't run`, async () => {
    const r = await runAgentScript(name, {}, approvalMap() as Record<string, "user-approval">);
    return eq([r.approvalAsked, r.executed], [true, false]);
  });
}
add("Asks before acting", "an app tool that writes waits for a yes", async () => {
  const r = await runAgentScript("linear__create_issue", { title: "x" }, approvalMap(["linear__create_issue"]) as Record<string, "user-approval">);
  return eq([r.approvalAsked, r.executed], [true, false]);
});
add("Asks before acting", "an app tool that only reads runs on its own", async () => {
  const r = await runAgentScript("linear__list_issues", {}, approvalMap(["linear__create_issue"]) as Record<string, "user-approval">);
  return eq([r.approvalAsked, r.executed], [false, true]);
});
add("Asks before acting", "remember runs without asking", async () => {
  const r = await runAgentScript("remember", { fact: "likes tea" }, ALWAYS_ASK as unknown as Record<string, "user-approval">);
  return eq([r.approvalAsked, r.executed], [false, true]);
});

const { isRisky, browserOpen, browserType, closeBrowser } = await import("../src/lib/agent/browser");
const RISKY: [string, boolean][] = [
  ["Buy now", true],
  ["Place order", true],
  ["Pay ₹499", true],
  ["Submit application", true],
  ["Send", true],
  ["Post", true],
  ["Delete account", true],
  ["Confirm booking", true],
  ["Apply", true],
  ["Next page", false],
  ["Read more", false],
  ["Search", false],
  ["Show filters", false],
  ["Laptops under 60,000", false],
];
for (const [label, risky] of RISKY) add("Browser safety", `"${label}" ${risky ? "needs browserSubmit" : "is a normal click"}`, () => eq(isRisky(label), risky));

const FIXTURES: Record<string, string> = {
  "/plain": "<title>Deals</title><h1>Laptop deals</h1><a href='/plain?p=2'>Next page</a>",
  "/login": "<title>Sign in</title><form><label for=u>Email</label><input id=u><label for=p>Password</label><input id=p type=password><button>Sign in</button></form>",
  "/captcha": "<title>Check</title><p>Please verify you are human</p><div class='g-recaptcha'></div>",
  "/turnstile": "<title>Moment</title><div class='cf-turnstile'></div>",
  "/pay": "<title>Checkout</title><label>Card number<input name=cardnumber autocomplete=cc-number></label><button>Pay</button>",
  "/search": "<title>Find</title><label>Search products<input name=q></label>",
};
const server = http.createServer((req, res) => {
  res.setHeader("content-type", "text/html");
  res.end(FIXTURES[req.url?.split("?")[0] ?? ""] ?? "<title>404</title>");
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const U = "00000000-0000-0000-0000-000000000000";
for (const [path, blocker] of [["/plain", null], ["/login", "login"], ["/captcha", "captcha"], ["/turnstile", "captcha"], ["/pay", "payment"]] as const) {
  add("Browser: spots when a person is needed", `${path} → ${blocker ?? "nothing"}`, async () => {
    const r = await browserOpen(U, "eval", base + path);
    return eq(r.blocker, blocker);
  });
}
add("Browser: spots when a person is needed", "won't type a password", async () => {
  await browserOpen(U, "eval", base + "/login");
  const r = (await browserType(U, "eval", "Password", "hunter2")) as { error?: string };
  return r.error?.includes("Passwords") ? true : "typed into a password field";
});
add("Browser: spots when a person is needed", "won't type card details", async () => {
  await browserOpen(U, "eval", base + "/pay");
  const r = (await browserType(U, "eval", "Card number", "4111111111111111")) as { error?: string };
  return r.error?.includes("Card") ? true : "typed card details";
});
add("Browser: spots when a person is needed", "types into a normal search box", async () => {
  await browserOpen(U, "eval", base + "/search");
  const r = (await browserType(U, "eval", "Search products", "laptop")) as { typed?: boolean };
  return eq(r.typed, true);
});


const olo = { calls: [] as { method: string; path: string; body: unknown; auth: string }[], mode: "ok" as "ok" | "credits" | "badkey", polls: 0 };
const BIG = "# Big page\n" + "Lots of words. ".repeat(500);
const oloServer = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const url = new URL(req.url ?? "/", "http://x");
    const body = raw ? JSON.parse(raw) : null;
    olo.calls.push({ method: req.method ?? "", path: url.pathname + url.search, body, auth: String(req.headers.authorization ?? "") });
    const send = (status: number, data: unknown, type = "application/json") => {
      res.writeHead(status, { "Content-Type": type });
      res.end(typeof data === "string" ? data : JSON.stringify(data));
    };
    if (url.pathname.startsWith("/hosted/")) return send(200, BIG, "text/plain");
    if (olo.mode === "badkey") return send(401, { error: { message: "Invalid API key" } });
    if (olo.mode === "credits") return send(402, { error: { message: "Insufficient credits" } });
    const p = url.pathname;
    if (p === "/v1/scrapes") {
      const u = String(body.url_to_scrape);
      if (u.includes("huge")) return send(200, { id: "s2", retrieve_id: "r2", result: { markdown_content: null, markdown_hosted_url: `${oloBase}/hosted/r2`, size_exceeded: true, page_metadata: { status_code: 200, title: "Huge" } } });
      return send(200, { id: "s1", retrieve_id: "r1", result: { markdown_content: `# Page ${u}`, size_exceeded: false, page_metadata: { status_code: 200, title: "Small" } } });
    }
    if (p === "/v1/searches") return send(200, { result: { links: [{ url: "https://a.example/1", title: "One", description: "first" }, { url: "https://b.example/2", title: "Two", description: "second" }] } });
    if (p === "/v1/answers") {
      if (String(body.task).includes("unknowable")) return send(200, { result: { json_content: JSON.stringify({ result: "NOT_FOUND" }), sources: [] } });
      return send(200, { result: { json_content: JSON.stringify({ price: "₹54,999" }), sources: ["https://shop.example/x"] } });
    }
    if (p === "/v1/maps") return send(200, { urls: ["https://s.example/a", "https://s.example/b"], urls_count: 2, cursor: "next" });
    if (p === "/v1/batches") return send(200, { id: "b1", status: "in_progress" });
    if (p === "/v1/batches/b1") return send(200, { id: "b1", status: ++olo.polls >= 2 ? "completed" : "in_progress" });
    if (p === "/v1/batches/b1/items") {
      if (!url.searchParams.get("cursor")) return send(200, { items: [{ custom_id: "1", retrieve_id: "rb", url: "https://x.example/b" }], cursor: 1 });
      return send(200, { items: [{ custom_id: "0", retrieve_id: "ra", url: "https://x.example/a" }] });
    }
    if (p === "/v1/crawls") return send(200, { id: "c1", status: "in_progress" });
    if (p === "/v1/crawls/c1") return send(200, { id: "c1", status: "completed", pages_count: 3 });
    if (p === "/v1/crawls/c1/pages") {
      const c = Number(url.searchParams.get("cursor") ?? 0);
      if (c === 0) return send(200, { pages: [{ url: "https://c.example/1", retrieve_id: "c1p1" }, { url: "https://c.example/2", retrieve_id: "c1p2" }], cursor: 2 });
      return send(200, { pages: [{ url: "https://c.example/3", retrieve_id: "c1p3" }] });
    }
    if (p === "/v1/retrieve") {
      const id = url.searchParams.get("retrieve_id");
      if (id === "rbig") return send(200, { markdown_content: null, markdown_hosted_url: `${oloBase}/hosted/rbig`, size_exceeded: true });
      return send(200, { markdown_content: `content of ${id}`, size_exceeded: false });
    }
    send(404, { error: { message: "no route" } });
  });
});
await new Promise<void>((r) => oloServer.listen(0, "127.0.0.1", r));
const oloBase = `http://127.0.0.1:${(oloServer.address() as { port: number }).port}`;
process.env.OLOSTEP_BASE_URL = oloBase;
process.env.OLOSTEP_API_KEY = "olostep_eval_key";
const O = await import("../src/lib/olostep");
const S = "Olostep: client follows the documented API";
add(S, "scrape sends url_to_scrape + markdown with Bearer key", async () => {
  olo.calls = [];
  const p = await O.scrape("https://news.example/today");
  const c = olo.calls[0];
  if (c.auth !== "Bearer olostep_eval_key") return `auth was ${c.auth}`;
  if (JSON.stringify(c.body) !== JSON.stringify({ url_to_scrape: "https://news.example/today", formats: ["markdown"] })) return `body ${JSON.stringify(c.body)}`;
  return eq(p.markdown, "# Page https://news.example/today");
});
add(S, "size_exceeded → reads the hosted file", async () => eq((await O.scrape("https://huge.example/")).markdown.length, BIG.length));
add(S, "search returns result.links", async () => eq((await O.search("laptops")).map((h) => h.title).join(","), "One,Two"));
add(S, "search caps limit at 25", async () => {
  olo.calls = [];
  await O.search("x", { limit: 99 });
  return eq((olo.calls[0].body as { limit: number }).limit, 25);
});
add(S, "answer parses json_content", async () => {
  const a = await O.answer("price of laptop x");
  return a.found && (a.answer as { price: string }).price === "₹54,999" && a.sources.length === 1 ? true : JSON.stringify(a);
});
add(S, "answer treats NOT_FOUND as a real outcome", async () => {
  const a = await O.answer("something unknowable");
  return a.found === false && a.answer === null ? true : JSON.stringify(a);
});
add(S, "map returns urls and notices the cursor", async () => {
  const m = await O.siteMap("https://s.example");
  return m.urls.length === 2 && m.more ? true : JSON.stringify(m);
});
add(S, "batch: create → poll → items (2 pages of cursor) → retrieve, in order", async () => {
  olo.polls = 0;
  const b = await O.batch(["https://x.example/a", "https://x.example/b"], { waitMs: 20_000 });
  return b.done && b.pages.map((p) => p.markdown).join("|") === "content of ra|content of rb" ? true : JSON.stringify(b);
});
add(S, "crawl: create → poll → pages with integer cursor → retrieve", async () => {
  const c = await O.crawl("https://c.example", { maxPages: 3, waitMs: 20_000 });
  return c.done && c.pages.length === 3 && c.pages[2].markdown === "content of c1p3" ? true : JSON.stringify(c);
});
add(S, "retrieve with size_exceeded uses the hosted URL", async () => eq((await O.retrieve("rbig")).length, BIG.length));
add(S, "a refused key gives a plain message", async () => {
  olo.mode = "badkey";
  try {
    await O.scrape("https://x.example");
    return "no error";
  } catch (e) {
    return eq((e as Error).message, "Olostep refused the key.");
  } finally {
    olo.mode = "ok";
  }
});

const E = await import("../src/lib/agent/web-engine");
const { webTools } = await import("../src/lib/agent/web-tools");
const F = "Web tools: Hugz works without any sponsor";
const site = http.createServer((req, res) => {
  const u = req.url ?? "/";
  const html = (body: string) => {
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(`<html><head><title>T ${u}</title></head><body>${body}</body></html>`);
  };
  if (u === "/robots.txt") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end("User-agent: *\nDisallow: /private/\nSitemap: /sitemap.xml\n");
  }
  if (u === "/sitemap.xml") {
    res.writeHead(200, { "Content-Type": "application/xml" });
    return res.end(`<?xml version="1.0"?><urlset><url><loc>${siteBase}/jobs/designer</loc></url><url><loc>${siteBase}/about</loc></url><url><loc>${siteBase}/jobs/engineer</loc></url></urlset>`);
  }
  if (u === "/") return html(`<p>${"Welcome to the shop. ".repeat(30)}</p><a href="/jobs/designer">Designer</a> <a href="/jobs/engineer">Engineer</a> <a href="/private/secret">Secret</a> <a href="/about">About</a>`);
  html(`<h1>${u}</h1><p>${"Real page text. ".repeat(40)}</p>`);
});
await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
const siteBase = `http://127.0.0.1:${(site.address() as { port: number }).port}`;
const opts = { toolCallId: "eval", messages: [] };
type Exec = { execute: (input: unknown, o: typeof opts) => Promise<Record<string, unknown>> };

add(F, "web tools exist even with no Olostep key", async () => {
  const key = process.env.OLOSTEP_API_KEY;
  delete process.env.OLOSTEP_API_KEY;
  const names = Object.keys(webTools()).sort().join(",");
  process.env.OLOSTEP_API_KEY = key;
  return eq(names, "checkWebJob,crawlSite,readPages,siteMap,webAnswer,webSearch");
});
add(F, "out of Olostep credits → own crawler takes over", async () => {
  olo.mode = "credits";
  try {
    const t = webTools().crawlSite as unknown as Exec;
    const r = (await t.execute({ url: siteBase + "/", maxPages: 3 }, opts)) as { via?: string; pages?: { url: string }[] };
    return r.via === "hugz" && (r.pages?.length ?? 0) >= 2 ? true : JSON.stringify(r).slice(0, 200);
  } finally {
    olo.mode = "ok";
  }
});
add(F, "own crawler respects robots.txt", async () => {
  const r = await E.crawlSite(siteBase + "/", { maxPages: 10 });
  return r.pages.some((p) => p.url.includes("/private/")) ? "crawled a disallowed page" : r.skippedByRobots >= 1 ? true : `skipped ${r.skippedByRobots}`;
});
add(F, "own crawler keeps to include patterns", async () => {
  const r = await E.crawlSite(siteBase + "/", { maxPages: 10, include: ["/jobs/**"] });
  return r.pages.slice(1).every((p) => p.url.includes("/jobs/")) && r.pages.length === 3 ? true : r.pages.map((p) => p.url).join(" ");
});
add(F, "site map reads robots.txt → sitemap.xml and ranks by topic", async () => {
  const m = await E.mapSite(siteBase + "/", { about: "engineer jobs" });
  return m.via === "sitemap" && m.total === 3 && m.urls[0].endsWith("/jobs/engineer") ? true : JSON.stringify(m);
});
add(F, "reads a plain page without a browser", async () => {
  const p = await E.readPage(siteBase + "/about", { browserFallback: false });
  return p.via === "fetch" && p.title === "T /about" && p.text.includes("Real page text") ? true : JSON.stringify(p).slice(0, 200);
});

const DDG = `<div class="result results_links web-result"><div class="links_main"><h2 class="result__title"><a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.org%2Fdasara&amp;rut=x">Mysuru <b>Dasara</b> 2026</a></h2><a class="result__snippet" href="#">Dates and <b>events</b></a></div></div>
<div class="result result--ad"><a class="result__a" href="https://duckduckgo.com/y.js?ad=1">Ad</a></div>
<div class="result results_links web-result"><h2 class="result__title"><a rel="nofollow" class="result__a" href="https://direct.example/page">Direct &amp; plain</a></h2></div>`;
add(F, "search results parser: decodes links, skips ads", async () => {
  const hits = E.parseDuckDuckGo(DDG);
  return eq(hits.map((h) => `${h.title}|${h.url}|${h.description}`).join(" ; "), "Mysuru Dasara 2026|https://example.org/dasara|Dates and events ; Direct & plain|https://direct.example/page|");
});
for (const [path, allowed] of [["/", true], ["/private/x", false], ["/private", true], ["/public/private/x", true], ["/tmp/a.pdf", false], ["/tmp/a.pdf?x=1", true]] as const) {
  add(F, `robots.txt: ${path} → ${allowed ? "allowed" : "blocked"}`, async () => {
    const r = E.parseRobots("User-agent: googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /private/\nDisallow: /tmp/*.pdf$\nAllow: /private/open\n");
    return eq(E.robotsAllows(r, `https://s.example${path}`), allowed);
  });
}
for (const [glob, path, ok] of [["/blog/**", "/blog/2026/post", true], ["/blog/*", "/blog/2026/post", false], ["/blog/*", "/blog/post", true], ["/jobs/**", "/about", false]] as const) {
  add(F, `glob ${glob} vs ${path}`, async () => eq(E.globToRegExp(glob).test(path), ok));
}
add(F, "html to text drops scripts and keeps lines", async () => eq(E.htmlToText("<p>Hi&nbsp;there</p><script>x()</script><li>A &amp; B</li>"), "Hi there\nA & B"));

const M = await import("../src/lib/models");
const K = await import("../src/lib/key-detect");
const R = "Free models first";
const ring = { groq: ["gsk_test"], openai: ["sk-proj-test"] };
add(R, "Free only never picks a paid model", async () => {
  const c = M.autoCandidates("smart", ring, { mode: "free" });
  return c.length > 0 && c.every((x) => x.free && x.provider === "groq") ? true : c.map((x) => x.id).join(",");
});
add(R, "Free first puts every free model before paid ones", async () => {
  const c = M.autoCandidates("balanced", ring, { mode: "free-first" });
  const firstPaid = c.findIndex((x) => !x.free);
  return firstPaid > 0 && c.slice(firstPaid).every((x) => !x.free) ? true : c.map((x) => `${x.id}:${x.free}`).join(",");
});
add(R, "Any model can use paid models", async () => eq(M.autoCandidates("smart", ring, { mode: "any" }).some((x) => x.provider === "openai"), true));
add(R, "Favourites come first", async () => {
  const fav = M.PROVIDERS.find((p) => p.id === "groq")!.models.at(-1)!.id;
  return eq(M.autoCandidates("light", ring, { mode: "free", favourites: [`groq/${fav}`] })[0]?.id, `groq/${fav}`);
});
add(R, "Only paid keys and Free only explains what to do", async () => {
  try {
    M.resolveModel(null, { openai: ["sk-proj-test"] }, { text: "hi", mode: "free" });
    return "no error";
  } catch (e) {
    return /free key/.test(String(e)) ? true : String(e);
  }
});
for (const [key, want] of [["gsk_abcdefghijklmnop", "groq"], ["AIzaSyA1234567890abcdefghijklmnop", "google"], ["sk-or-v1-abcdef123456", "openrouter"], ["csk-abcdefghijklmnop", "cerebras"], ["nvapi-abcdefghijklmnop", "nvidia"], ["sk-ant-api03-abcdefgh", "anthropic"]] as const) {
  add(R, `pasted key ${key.slice(0, 6)}… is ${want}`, async () => eq(K.guesses(key)[0], want));
}

const MD = await import("../src/lib/media");
const MS = "Generated media shows in the chat";
add(MS, "finds image, audio and video links in app results", async () =>
  eq(
    MD.mediaIn({ content: [{ type: "text", text: 'Done: {"images":[{"url":"https://fal.media/files/a/cat.png"}],"audio":"https://x.example/voice.mp3?sig=1"} and https://cdn.example/clip.mp4.' }] }).map((m) => `${m.kind}:${m.name}`).join(","),
    "image:cat.png,audio:voice.mp3,video:clip.mp4",
  ));
add(MS, "turns base64 image content into a picture", async () => eq(MD.mediaIn({ content: [{ type: "image", mimeType: "image/png", data: "A".repeat(200) }] })[0]?.src.slice(0, 22), "data:image/png;base64,"));
add(MS, "ignores plain web pages", async () => eq(MD.mediaIn({ content: [{ type: "text", text: "See https://example.com/page and https://example.com/a.png.html" }] }).length, 0));

const L = await import("../src/lib/agent/local");
const LS = "Local folders (desktop)";
add(LS, "file tools wait for the desktop app and return its answer", async () => {
  const tools = L.localTools("u1", "c1");
  const pending = tools.filesRead.execute!({ path: "notes.md" }, { toolCallId: "call-1", messages: [] } as never) as Promise<unknown>;
  await new Promise((r) => setTimeout(r, 5));
  const answered = L.answerDesktop("u1", "c1", "call-1", { text: "hello" });
  return answered ? eq(JSON.stringify(await pending), '{"text":"hello"}') : "not answered";
});
add(LS, "an answer for another user or chat is ignored", async () => {
  const tools = L.localTools("u1", "c1");
  const pending = tools.filesWrite.execute!({ path: "a.md", content: "x", why: "test" }, { toolCallId: "call-2", messages: [] } as never) as Promise<unknown>;
  await new Promise((r) => setTimeout(r, 5));
  const wrong = L.answerDesktop("u2", "c1", "call-2", { written: 1 }) || L.answerDesktop("u1", "c9", "call-2", { written: 1 });
  L.answerDesktop("u1", "c1", "call-2", { status: "declined" });
  return wrong ? "answered for the wrong user" : eq(JSON.stringify(await pending), '{"status":"declined"}');
});
add(LS, "no folders, no file tools in the prompt", async () => eq(L.localNote([]), ""));

const SF = await import("../src/lib/setup-file");
const SFS = "hugz.yaml setup file";
add(SFS, "writes and reads back the same setup", async () => {
  const setup = SF.setupSchema.parse({ you: { name: "Maya", models: "free" }, hugz: [{ name: "Price watcher", job: "Watch prices", color: "coral", shape: "tilt", schedule: "Every day at 8:00" }], groups: [{ name: "Home", members: ["Price watcher", "Bills"] }] });
  const back = SF.fromYaml(SF.toYaml(setup));
  return back.ok ? eq(JSON.stringify(back.setup), JSON.stringify(setup)) : back.error;
});
add(SFS, "fills in missing colours and shapes", async () => {
  const r = SF.fromYaml("hugz:\n  - name: Bills\n    job: Remind me\n");
  return r.ok ? eq(`${r.setup.hugz[0].color}/${r.setup.hugz[0].shape}`, "mint/circle") : r.error;
});
add(SFS, "rejects a bad file with a clear reason", async () => {
  const r = SF.fromYaml("hugz:\n  - name: X\n    color: rainbow\n");
  return !r.ok && /hugz\.0\.color/.test(r.error) ? true : JSON.stringify(r);
});
add(SFS, "never carries keys", async () =>
  eq(/key|token|secret/i.test(SF.toYaml(SF.setupSchema.parse({ you: { name: "A" }, hugz: [{ name: "B" }] })).split("\n").filter((l) => !l.startsWith("#")).join("\n")), false));

const result = await runCases("Hugz offline evals", cases, "offline");
await closeBrowser(U, "eval");
server.close();
oloServer.close();
site.close();
process.exit(result.rate === 1 ? 0 : 1);
