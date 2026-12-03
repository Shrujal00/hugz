import "server-only";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

type Session = { context: BrowserContext; page: Page; used: number; owner: string };

type Shot = { owner: string; data: Buffer; at: number };

const g = globalThis as unknown as {
  hugzBrowser?: Promise<Browser> | null;
  hugzSessions?: Map<string, Session>;
  hugzShots?: Map<string, Shot>;
  hugzSweeper?: ReturnType<typeof setInterval>;
};
const sessions = (g.hugzSessions ??= new Map());
const shots = (g.hugzShots ??= new Map());

const IDLE_MS = 10 * 60_000;
const MAX_SHOTS = 300;
const TEXT_LIMIT = 8000;

const CHROME_PATHS = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome-stable",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean) as string[];

export class BrowserUnavailable extends Error {}

async function launch(): Promise<Browser> {
  const cdp = process.env.BROWSER_CDP_URL;
  if (cdp) return chromium.connectOverCDP(cdp);
  const executablePath = CHROME_PATHS.find((p) => existsSync(p));
  if (!executablePath) throw new BrowserUnavailable("No browser is set up on the Hugz server. Set BROWSER_CDP_URL or install Chrome.");
  return chromium.launch({ executablePath, headless: process.env.BROWSER_HEADFUL !== "1" });
}

async function browser() {
  if (!g.hugzBrowser) {
    g.hugzBrowser = launch().catch((err) => {
      g.hugzBrowser = null;
      throw err;
    });
  }
  const b = await g.hugzBrowser;
  if (!b.isConnected()) {
    g.hugzBrowser = null;
    return browser();
  }
  return b;
}

function sweep() {
  const now = Date.now();
  for (const [key, s] of sessions) {
    if (now - s.used > IDLE_MS) {
      sessions.delete(key);
      void s.context.close().catch(() => {});
    }
  }
  if (shots.size > MAX_SHOTS) {
    const old = [...shots.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, shots.size - MAX_SHOTS);
    for (const [id] of old) shots.delete(id);
  }
}
g.hugzSweeper ??= setInterval(sweep, 60_000);

async function session(userId: string, chatId: string) {
  const key = `${userId}:${chatId}`;
  let s = sessions.get(key);
  if (!s || s.page.isClosed()) {
    const context = await (await browser()).newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 HugzAgent/0.1",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    s = { context, page, used: Date.now(), owner: userId };
    sessions.set(key, s);
  }
  s.used = Date.now();
  return s;
}

export function getShot(id: string, userId: string) {
  const s = shots.get(id);
  return s && s.owner === userId ? s.data : null;
}

export async function closeBrowser(userId: string, chatId: string) {
  const key = `${userId}:${chatId}`;
  const s = sessions.get(key);
  sessions.delete(key);
  await s?.context.close().catch(() => {});
}

export type Blocker = "captcha" | "login" | "payment" | null;

async function detectBlocker(page: Page): Promise<Blocker> {
  return page
    .evaluate(String.raw`(() => {
      const html = document.documentElement.innerHTML.slice(0, 400_000).toLowerCase();
      const text = (document.body?.innerText ?? "").slice(0, 20_000).toLowerCase();
      const frames = [...document.querySelectorAll("iframe")].map((f) => (f.getAttribute("src") ?? "").toLowerCase());
      const captcha =
        frames.some((s) => /recaptcha|hcaptcha|turnstile|challenges\.cloudflare\.com|arkoselabs|funcaptcha/.test(s)) ||
        /g-recaptcha|h-captcha|cf-turnstile|cf-challenge/.test(html) ||
        /verify you are (a )?human|are you a robot|i'm not a robot|complete the security check|checking your browser/.test(text);
      if (captcha) return "captcha";
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const card = [...document.querySelectorAll("input")].some(
        (i) => visible(i) && /cc-number|cc-csc|cc-exp|card.?number|cardnumber|cvv|cvc/.test((i.autocomplete + " " + i.name + " " + i.id).toLowerCase()),
      );
      if (card || frames.some((s) => /js\.stripe\.com|checkout|payment|braintree|razorpay|paypal/.test(s))) return "payment";
      const password = [...document.querySelectorAll('input[type="password"]')].some(visible);
      if (password) return "login";
      return null;
    })()`)
    .catch(() => null) as Promise<Blocker>;
}

async function snapshot(page: Page, owner: string) {
  const data = await page.screenshot({ type: "jpeg", quality: 55, scale: "css" }).catch(() => null);
  if (!data) return null;
  const id = randomUUID();
  shots.set(id, { owner, data, at: Date.now() });
  return id;
}

type SummaryData = {
  title: string;
  text: string;
  links: { n: number; text: string; href: string }[];
  fields: { label: string; type: string }[];
  buttons: string[];
};

type PageSummary = {
  url: string;
  title: string;
  text: string;
  links: { n: number; text: string; href: string }[];
  fields: { label: string; type: string }[];
  buttons: string[];
  blocker: Blocker;
  shot: string | null;
  note?: string;
};

async function summarize(page: Page, owner: string, withText = true): Promise<PageSummary> {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page.waitForTimeout(600);
  const data = await page
    .evaluate<SummaryData>(String.raw`((limit) => {
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && st.visibility !== "hidden" && st.display !== "none";
      };
      const clean = (s) => (s ?? "").replace(/\s+/g, " ").trim();
      const links = [...document.querySelectorAll("a[href]")]
        .filter(visible)
        .map((a) => ({ text: clean(a.innerText || a.getAttribute("aria-label")), href: a.href }))
        .filter((l) => l.text && l.href.startsWith("http"))
        .slice(0, 40)
        .map((l, i) => ({ n: i + 1, ...l }));
      const labelFor = (el) => {
        const id = el.getAttribute("id");
        const byFor = id ? document.querySelector('label[for="' + CSS.escape(id) + '"]') : null;
        return clean(
          el.getAttribute("aria-label") ||
            byFor?.textContent ||
            el.closest("label")?.textContent ||
            el.getAttribute("placeholder") ||
            el.getAttribute("name") ||
            id,
        );
      };
      const fields = [...document.querySelectorAll("input, textarea, select")]
        .filter((el) => visible(el) && !["hidden", "submit", "button"].includes(el.type))
        .slice(0, 30)
        .map((el) => ({ label: labelFor(el), type: el.type || el.tagName.toLowerCase() }))
        .filter((f) => f.label);
      const buttons = [...document.querySelectorAll("button, input[type=submit], [role=button]")]
        .filter(visible)
        .map((b) => clean(b.innerText || b.value || b.getAttribute("aria-label")))
        .filter(Boolean)
        .slice(0, 30);
      return { title: document.title, text: clean(document.body?.innerText).slice(0, limit), links, fields, buttons };
    })(${TEXT_LIMIT})`)
    .catch(() => ({ title: "", text: "", links: [], fields: [], buttons: [] }));
  const blocker = await detectBlocker(page);
  return {
    url: page.url(),
    ...data,
    text: withText ? data.text : "",
    blocker,
    shot: await snapshot(page, owner),
    note: blocker
      ? `This page needs a person (${blocker}). Don't try to get around it: use callUser with kind "${blocker === "payment" ? "payment" : blocker}" and the page URL, then wait.`
      : undefined,
  };
}

const RISKY = /\b(buy|pay|purchase|order|checkout|place order|subscribe|donate|send|post|publish|submit|apply|confirm|delete|remove|cancel (my )?(order|subscription|account)|transfer|book now|reserve)\b/i;

export function isRisky(label: string) {
  return RISKY.test(label);
}

function safeUrl(raw: string) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error("Hugz only opens http and https pages.");
  const host = u.hostname;
  if (process.env.NODE_ENV === "production" && /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[?::1\]?$)/.test(host)) {
    throw new Error("Hugz doesn't open private network addresses.");
  }
  return u.toString();
}

export async function browserOpen(userId: string, chatId: string, url: string) {
  const { page } = await session(userId, chatId);
  const res = await page.goto(safeUrl(url), { waitUntil: "domcontentloaded", timeout: 25_000 });
  const out = await summarize(page, userId);
  if (res && res.status() >= 400) out.note = `${out.note ? `${out.note} ` : ""}The page returned HTTP ${res.status()}.`;
  return out;
}

export async function browserRead(userId: string, chatId: string) {
  const { page } = await session(userId, chatId);
  if (page.url() === "about:blank") return { error: "No page is open. Use browserOpen first." };
  return summarize(page, userId);
}

async function locate(page: Page, target: string) {
  const n = Number(target.replace(/^#/, ""));
  if (Number.isInteger(n) && n > 0) {
    const links = page.locator("a[href]:visible");
    const count = await links.count();
    let seen = 0;
    for (let i = 0; i < count && i < 200; i++) {
      const l = links.nth(i);
      const text = ((await l.innerText().catch(() => "")) || (await l.getAttribute("aria-label")) || "").trim();
      const href = (await l.getAttribute("href")) ?? "";
      if (!text) continue;
      if (!/^(https?:|\/|\.|[a-z0-9])/i.test(href)) continue;
      seen++;
      if (seen === n) return l;
    }
  }
  const candidates = [
    page.getByRole("link", { name: target, exact: false }),
    page.getByRole("button", { name: target, exact: false }),
    page.getByRole("tab", { name: target, exact: false }),
    page.getByRole("menuitem", { name: target, exact: false }),
    page.getByText(target, { exact: false }),
  ];
  for (const c of candidates) {
    const first = c.first();
    if ((await first.count()) && (await first.isVisible().catch(() => false))) return first;
  }
  return null;
}

export async function browserClick(userId: string, chatId: string, target: string, approved = false) {
  if (!approved && isRisky(target)) {
    return {
      error: `"${target}" could submit, buy, send or change something. Use browserSubmit for it, so the user approves first.`,
    };
  }
  const { page } = await session(userId, chatId);
  const el = await locate(page, target);
  if (!el) return { error: `Couldn't find "${target}" on the page. Read the page again and use the exact link text or number.` };
  const label = ((await el.innerText().catch(() => "")) || target).trim();
  if (!approved && isRisky(label)) {
    return { error: `"${label}" could submit, buy, send or change something. Use browserSubmit for it, so the user approves first.` };
  }
  await Promise.all([page.waitForLoadState("domcontentloaded").catch(() => {}), el.click({ timeout: 10_000 })]);
  return summarize(page, userId);
}

export async function browserType(userId: string, chatId: string, field: string, text: string) {
  const { page } = await session(userId, chatId);
  const options = [
    page.getByLabel(field, { exact: false }),
    page.getByPlaceholder(field, { exact: false }),
    page.getByRole("textbox", { name: field, exact: false }),
    page.getByRole("searchbox", { name: field, exact: false }),
    page.getByRole("combobox", { name: field, exact: false }),
    page.locator(`[name="${field.replace(/"/g, "")}"]`),
  ];
  for (const o of options) {
    const first = o.first();
    if ((await first.count()) && (await first.isVisible().catch(() => false))) {
      const type = (await first.getAttribute("type")) ?? "";
      if (type === "password") return { error: "Passwords are for the user only. Use callUser with kind login." };
      const auto = ((await first.getAttribute("autocomplete")) ?? "") + ((await first.getAttribute("name")) ?? "");
      if (/cc-|card|cvv|cvc/i.test(auto)) return { error: "Card details are for the user only. Use callUser with kind payment." };
      await first.fill(text, { timeout: 10_000 });
      return { typed: true, field, url: page.url(), shot: await snapshot(page, userId) };
    }
  }
  return { error: `Couldn't find a field called "${field}". Read the page and use a label from its fields list.` };
}

export async function browserPress(userId: string, chatId: string, key: "Enter" | "Escape" | "Tab" | "PageDown" | "PageUp") {
  const { page } = await session(userId, chatId);
  await page.keyboard.press(key);
  return summarize(page, userId, key === "Enter");
}

export async function renderPage(raw: string): Promise<{ url: string; title: string; text: string; links: string[]; html: string; blocker: Blocker }> {
  const url = safeUrl(raw);
  const context = await (await browser()).newContext({
    viewport: { width: 1280, height: 900 },
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 HugzAgent/0.1",
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20_000);
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
    const blocker = await detectBlocker(page);
    const data = (await page.evaluate(String.raw`(() => ({
      title: document.title || "",
      text: (document.body ? document.body.innerText : "").slice(0, 200000),
      links: [...document.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => h.indexOf("http") === 0).slice(0, 400),
      html: document.documentElement.outerHTML.slice(0, 600000),
    }))()`)) as { title: string; text: string; links: string[]; html: string };
    return { url: page.url(), title: data.title, text: data.text, links: data.links, html: data.html, blocker };
  } finally {
    await context.close().catch(() => {});
  }
}
