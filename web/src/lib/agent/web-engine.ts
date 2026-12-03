import "server-only";
import { BrowserUnavailable, renderPage } from "./browser";

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 HugzAgent/0.1";

export type Hit = { url: string; title: string; description: string };
export type Read = { url: string; title: string | null; text: string; links: string[]; status: number; via: "fetch" | "browser"; blocked?: string };

export function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

function titleOf(html: string) {
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return t ? htmlToText(t).slice(0, 200) : null;
}

export function linksOf(html: string, base: string) {
  const out = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1].replace(/&amp;/g, "&"), base);
      if (u.protocol === "http:" || u.protocol === "https:") {
        u.hash = "";
        out.add(u.toString());
      }
    } catch {}
  }
  return [...out];
}

async function get(url: string, accept = "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5") {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "en-IN,en;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
  return { status: res.status, url: res.url || url, type: res.headers.get("content-type") ?? "", body: res.ok ? await res.text() : "" };
}

const thin = (text: string, html: string) => text.length < 400 && /<script/i.test(html);

export async function readPage(url: string, opts: { browserFallback?: boolean } = {}): Promise<Read> {
  let r: Awaited<ReturnType<typeof get>> | null = null;
  try {
    r = await get(url);
  } catch {}
  if (r && r.status < 400 && r.body) {
    const text = /html|xml/.test(r.type) || /<html/i.test(r.body) ? htmlToText(r.body) : r.body;
    if (!thin(text, r.body) || opts.browserFallback === false) return { url: r.url, title: titleOf(r.body), text, links: linksOf(r.body, r.url), status: r.status, via: "fetch" };
  }
  if (opts.browserFallback !== false) {
    try {
      const p = await renderPage(url);
      return { url: p.url, title: p.title, text: p.text, links: p.links, status: 200, via: "browser", ...(p.blocker ? { blocked: p.blocker } : {}) };
    } catch (err) {
      if (!(err instanceof BrowserUnavailable) && !r) throw err;
    }
  }
  return { url, title: null, text: "", links: [], status: r?.status ?? 0, via: "fetch" };
}

async function pool<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await run(items[i]);
      }
    }),
  );
  return out;
}

export async function readMany(urls: string[]): Promise<Read[]> {
  return pool(urls, 5, (u) => readPage(u).catch((): Read => ({ url: u, title: null, text: "", links: [], status: 0, via: "fetch" })));
}

function ddgTarget(href: string) {
  try {
    const u = new URL(href, "https://duckduckgo.com");
    const real = u.searchParams.get("uddg");
    if (real) return real;
    if (u.hostname.endsWith("duckduckgo.com")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function parseDuckDuckGo(html: string): Hit[] {
  const hits: Hit[] = [];
  const blocks = html.split(/<div[^>]+class="[^"]*\bresult\b[^"]*"/i).slice(1);
  for (const b of blocks) {
    if (/result--ad\b/.test(b.slice(0, 200))) continue;
    const a = b.match(/<a[^>]+class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) ?? b.match(/<a[^>]+href="([^"]+)"[^>]+class="[^"]*result__a[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
    if (!a) continue;
    const url = ddgTarget(a[1].replace(/&amp;/g, "&"));
    if (!url || /duckduckgo\.com\/y\.js/.test(url)) continue;
    const snip = b.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(a|div|td)>/i)?.[1] ?? "";
    hits.push({ url, title: htmlToText(a[2]), description: htmlToText(snip) });
  }
  return hits;
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};
const onSite = (u: string, sites: string[]) => sites.some((s) => hostOf(u) === s.replace(/^www\./, "") || hostOf(u).endsWith(`.${s.replace(/^www\./, "")}`));

export async function searchWeb(query: string, opts: { limit?: number; onlySites?: string[]; skipSites?: string[] } = {}): Promise<{ hits: Hit[]; via: string }> {
  const limit = opts.limit ?? 8;
  const q = opts.onlySites?.length ? `${query} ${opts.onlySites.map((s) => `site:${s}`).join(" OR ")}` : query;
  const finish = (hits: Hit[], via: string) => {
    const seen = new Set<string>();
    const clean = hits.filter((h) => {
      if (seen.has(h.url)) return false;
      seen.add(h.url);
      if (opts.skipSites?.length && onSite(h.url, opts.skipSites)) return false;
      if (opts.onlySites?.length && !onSite(h.url, opts.onlySites)) return false;
      return true;
    });
    return { hits: clean.slice(0, limit), via };
  };

  const searx = process.env.SEARXNG_URL?.replace(/\/+$/, "");
  if (searx) {
    try {
      const r = await get(`${searx}/search?q=${encodeURIComponent(q)}&format=json`, "application/json");
      const data = JSON.parse(r.body) as { results?: { url: string; title?: string; content?: string }[] };
      const hits = (data.results ?? []).map((x) => ({ url: x.url, title: x.title ?? x.url, description: x.content ?? "" }));
      if (hits.length) return finish(hits, "searxng");
    } catch {}
  }

  try {
    const r = await get(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&kl=in-en`);
    const hits = parseDuckDuckGo(r.body);
    if (hits.length) return finish(hits, "duckduckgo");
  } catch {}

  try {
    const p = await renderPage(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`);
    const parsed = parseDuckDuckGo(p.html);
    if (parsed.length) return finish(parsed, "browser");
    const hits = p.links
      .map((l) => ddgTarget(l))
      .filter((u): u is string => Boolean(u) && !/duckduckgo\.com/.test(u!))
      .map((u) => ({ url: u, title: hostOf(u), description: "" }));
    if (hits.length) return finish(hits, "browser");
  } catch {}
  return { hits: [], via: "none" };
}

export async function answerFromWeb(question: string) {
  const { hits, via } = await searchWeb(question, { limit: 6 });
  const pages = (await readMany(hits.slice(0, 3).map((h) => h.url))).filter((p) => p.text.length > 200 && !p.blocked);
  return {
    found: pages.length > 0,
    answer: null,
    sources: pages.map((p) => p.url),
    pages: pages.map((p) => ({ url: p.url, title: p.title, text: p.text.slice(0, 3500) })),
    via,
    note: pages.length ? "Answer from these pages in your own words and name the sources. If they don't answer it, say so." : "Nothing useful came up.",
  };
}

export function globToRegExp(glob: string) {
  const esc = glob.replace(/[.+^${}()|[\]\\?]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*");
  return new RegExp(`^${esc}$`);
}

export function pathAllowed(url: string, include?: string[], exclude?: string[]) {
  let path = "/";
  try {
    path = new URL(url).pathname;
  } catch {
    return false;
  }
  if (exclude?.some((g) => globToRegExp(g).test(path))) return false;
  if (include?.length) return include.some((g) => globToRegExp(g).test(path));
  return true;
}

type Robots = { disallow: string[]; allow: string[]; sitemaps: string[] };
const robotsCache = new Map<string, { at: number; robots: Robots }>();

export function parseRobots(txt: string): Robots {
  const robots: Robots = { disallow: [], allow: [], sitemaps: [] };
  let applies = false;
  let sawAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "sitemap") robots.sitemaps.push(val);
    else if (key === "user-agent") {
      if (sawAgent) applies = false;
      sawAgent = false;
      if (val === "*" || /hugz/i.test(val)) applies = true;
    } else {
      sawAgent = true;
      if (!applies) continue;
      if (key === "disallow" && val) robots.disallow.push(val);
      if (key === "allow" && val) robots.allow.push(val);
    }
  }
  return robots;
}

export function robotsAllows(robots: Robots, url: string) {
  const path = (() => {
    try {
      const u = new URL(url);
      return u.pathname + u.search;
    } catch {
      return "/";
    }
  })();
  const match = (rule: string) => globToRegExp(rule.endsWith("$") ? rule.slice(0, -1) : `${rule.replace(/\*$/, "")}**`).test(path);
  const allow = robots.allow.filter(match).sort((a, b) => b.length - a.length)[0];
  const deny = robots.disallow.filter(match).sort((a, b) => b.length - a.length)[0];
  if (!deny) return true;
  return Boolean(allow && allow.length >= deny.length);
}

async function robotsFor(origin: string) {
  const hit = robotsCache.get(origin);
  if (hit && Date.now() - hit.at < 3_600_000) return hit.robots;
  let robots: Robots = { disallow: [], allow: [], sitemaps: [] };
  try {
    const r = await get(`${origin}/robots.txt`, "text/plain");
    if (r.status < 400) robots = parseRobots(r.body);
  } catch {}
  robotsCache.set(origin, { at: Date.now(), robots });
  return robots;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/).filter((w) => w.length > 2);

function rank(urls: string[], about?: string) {
  if (!about) return urls;
  const want = new Set(words(about));
  const score = (u: string) => words(decodeURIComponent(u)).filter((w) => want.has(w)).length;
  return urls.map((u, i) => ({ u, s: score(u), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.u);
}

export async function mapSite(start: string, opts: { about?: string; include?: string[]; exclude?: string[]; limit?: number } = {}) {
  const origin = new URL(start).origin;
  const robots = await robotsFor(origin);
  const found = new Set<string>();
  const sitemaps = [...new Set([...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`])];
  const seenMaps = new Set<string>();
  while (sitemaps.length && seenMaps.size < 8 && found.size < 5000) {
    const sm = sitemaps.shift()!;
    if (seenMaps.has(sm)) continue;
    seenMaps.add(sm);
    try {
      const r = await get(sm, "application/xml,text/xml;q=0.9,*/*;q=0.5");
      if (r.status >= 400 || !/<(urlset|sitemapindex)/i.test(r.body)) continue;
      const locs = [...r.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
      if (/<sitemapindex/i.test(r.body)) sitemaps.push(...locs);
      else locs.forEach((l) => found.add(l));
    } catch {}
  }
  let via = "sitemap";
  if (found.size === 0) {
    via = "links";
    const page = await readPage(start);
    page.links.filter((l) => new URL(l).origin === origin).forEach((l) => found.add(l));
  }
  const urls = rank(
    [...found].filter((u) => {
      try {
        return new URL(u).hostname.endsWith(new URL(origin).hostname.replace(/^www\./, "")) && pathAllowed(u, opts.include, opts.exclude);
      } catch {
        return false;
      }
    }),
    opts.about,
  );
  return { urls: urls.slice(0, opts.limit ?? 100), total: urls.length, via };
}

export async function crawlSite(start: string, opts: { maxPages: number; about?: string; include?: string[]; exclude?: string[]; maxDepth?: number }) {
  let origin = new URL(start).origin;
  let robots = await robotsFor(origin);
  const maxDepth = opts.maxDepth ?? 3;
  const seen = new Set<string>([start]);
  let frontier: string[] = [start];
  const pages: { url: string; title: string | null; text: string }[] = [];
  const skipped: string[] = [];
  for (let depth = 0; depth <= maxDepth && frontier.length && pages.length < opts.maxPages; depth++) {
    const batch = frontier.filter((u) => {
      if (robotsAllows(robots, u)) return true;
      skipped.push(u);
      return false;
    });
    const room = opts.maxPages - pages.length;
    const take = rank(batch, opts.about).slice(0, Math.max(room, 0));
    const read = await pool(take, 4, (u) => readPage(u, { browserFallback: depth === 0 }).catch(() => null));
    const next: string[] = [];
    for (const p of read) {
      if (!p) continue;
      if (depth === 0) {
        const landed = new URL(p.url).origin;
        if (landed !== origin) {
          origin = landed;
          robots = await robotsFor(origin);
        }
      }
      seen.add(p.url);
      if (p.text && !pages.some((x) => x.url === p.url) && (depth === 0 || pathAllowed(p.url, opts.include, opts.exclude))) pages.push({ url: p.url, title: p.title, text: p.text });
      for (const l of p.links) {
        const clean = l.split("#")[0];
        if (seen.has(clean)) continue;
        try {
          if (new URL(clean).origin !== origin) continue;
        } catch {
          continue;
        }
        if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|mp4|mp3|css|js)(\?|$)/i.test(clean)) continue;
        seen.add(clean);
        if (pathAllowed(clean, opts.include, opts.exclude) || !opts.include?.length) next.push(clean);
      }
    }
    frontier = next;
  }
  return { pages: pages.slice(0, opts.maxPages), skippedByRobots: skipped.length };
}
