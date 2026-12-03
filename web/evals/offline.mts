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
  return { id, label: id, tier, provider: id.split("/")[0], keyIndex: 0, make: () => m };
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

const result = await runCases("Hugz offline evals", cases, "offline");
await closeBrowser(U, "eval");
server.close();
process.exit(result.rate === 1 ? 0 : 1);
