import "server-only";

const BASE = () => (process.env.OLOSTEP_BASE_URL || "https://api.olostep.com").replace(/\/+$/, "");
const TIMEOUT_MS = 70_000;

export class OlostepError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function olostepReady() {
  return Boolean(process.env.OLOSTEP_API_KEY?.trim());
}

type Query = Record<string, string | number | string[] | undefined>;

async function call<T>(method: "GET" | "POST", path: string, opts: { body?: unknown; query?: Query; timeoutMs?: number } = {}): Promise<T> {
  const key = process.env.OLOSTEP_API_KEY?.trim();
  if (!key) throw new OlostepError("Olostep isn't set up on this server.", 0);
  const url = new URL(`${BASE()}/v1${path}`);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v === undefined) continue;
    if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, x));
    else url.searchParams.set(k, String(v));
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS),
    });
  } catch (err) {
    const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new OlostepError(timeout ? "Olostep took too long to answer." : "Couldn't reach Olostep.", 0);
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) throw new OlostepError(explain(res.status, data), res.status);
  return data as T;
}

function explain(status: number, data: unknown) {
  const d = (data ?? {}) as { error?: { message?: string; code?: string } | string; message?: string };
  const raw = typeof d.error === "string" ? d.error : (d.error?.message ?? d.message ?? "");
  if (status === 401 || status === 403) return "Olostep refused the key.";
  if (status === 402) return "Olostep is out of credits.";
  if (status === 429) return "Olostep is busy (rate limit). Try again in a minute.";
  if (status === 404) return raw || "Olostep couldn't find that.";
  if (status >= 500) return raw ? `Olostep had a problem: ${raw}` : "Olostep had a problem on its side.";
  return raw || `Olostep said no (HTTP ${status}).`;
}

function parseJson(value: unknown) {
  if (typeof value !== "string") return value ?? null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

async function hosted(url: string | null | undefined) {
  if (!url) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
  return res?.ok ? res.text() : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type ScrapeResult = {
  id: string;
  retrieve_id?: string;
  result?: {
    markdown_content?: string | null;
    text_content?: string | null;
    html_content?: string | null;
    json_content?: string | null;
    markdown_hosted_url?: string | null;
    screenshot_hosted_url?: string | null;
    links_on_page?: string[] | null;
    size_exceeded?: boolean;
    page_metadata?: { status_code?: number; title?: string };
  };
  credits_consumed?: number;
};

export type Page = { url: string; title: string | null; markdown: string; status: number | null; retrieveId: string | null; screenshot: string | null; links: string[] };

export async function scrape(url: string, opts: { country?: string; waitMs?: number; screenshot?: boolean; links?: boolean } = {}): Promise<Page> {
  const data = await call<ScrapeResult>("POST", "/scrapes", {
    body: {
      url_to_scrape: url,
      formats: opts.screenshot ? ["markdown", "screenshot"] : ["markdown"],
      ...(opts.country ? { country: opts.country } : {}),
      ...(opts.waitMs ? { wait_before_scraping: opts.waitMs } : {}),
    },
  });
  const r = data.result ?? {};
  const markdown = (r.size_exceeded ? await hosted(r.markdown_hosted_url) : null) ?? r.markdown_content ?? r.text_content ?? "";
  return {
    url,
    title: r.page_metadata?.title ?? null,
    markdown,
    status: r.page_metadata?.status_code ?? null,
    retrieveId: data.retrieve_id ?? null,
    screenshot: r.screenshot_hosted_url ?? null,
    links: opts.links ? (r.links_on_page ?? []).slice(0, 60) : [],
  };
}

export type SearchHit = { url: string; title: string; description: string; markdown?: string };

export async function search(query: string, opts: { limit?: number; includeDomains?: string[]; excludeDomains?: string[]; withContent?: boolean } = {}): Promise<SearchHit[]> {
  const data = await call<{ result?: { links?: { url: string; title?: string; description?: string; markdown_content?: string | null }[]; size_exceeded?: boolean; json_hosted_url?: string | null } }>(
    "POST",
    "/searches",
    {
      body: {
        query,
        limit: Math.min(Math.max(opts.limit ?? 8, 1), 25),
        ...(opts.includeDomains?.length ? { include_domains: opts.includeDomains } : {}),
        ...(opts.excludeDomains?.length ? { exclude_domains: opts.excludeDomains } : {}),
        ...(opts.withContent ? {} : { fast_mode: true }),
      },
    },
  );
  let links = data.result?.links ?? [];
  if (data.result?.size_exceeded && data.result.json_hosted_url) {
    const full = parseJson(await hosted(data.result.json_hosted_url)) as { links?: typeof links } | null;
    if (full?.links) links = full.links;
  }
  return links.map((l) => ({
    url: l.url,
    title: l.title ?? l.url,
    description: l.description ?? "",
    ...(opts.withContent && l.markdown_content ? { markdown: l.markdown_content } : {}),
  }));
}

export type Answer = { found: boolean; answer: unknown; sources: string[] };

export async function answer(task: string, jsonFormat?: Record<string, unknown> | string): Promise<Answer> {
  const data = await call<{ result?: { json_content?: string | null; json_hosted_url?: string | null; sources?: string[] } }>("POST", "/answers", {
    body: { task, ...(jsonFormat ? { json_format: jsonFormat } : {}) },
    timeoutMs: 120_000,
  });
  const raw = data.result?.json_content ?? (await hosted(data.result?.json_hosted_url));
  const parsed = parseJson(raw);
  const found = !isNotFound(parsed);
  return { found, answer: found ? parsed : null, sources: data.result?.sources ?? [] };
}

function isNotFound(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim().toUpperCase() === "NOT_FOUND" || v.trim() === "";
  if (Array.isArray(v)) return v.length === 0 || v.every(isNotFound);
  if (typeof v === "object") {
    const vals = Object.values(v as Record<string, unknown>);
    return vals.length === 0 || vals.every(isNotFound);
  }
  return false;
}

export async function siteMap(url: string, opts: { searchQuery?: string; topN?: number; include?: string[]; exclude?: string[] } = {}) {
  const data = await call<{ urls?: string[]; urls_count?: number; cursor?: string | null }>("POST", "/maps", {
    body: {
      url,
      ...(opts.searchQuery ? { search_query: opts.searchQuery } : {}),
      ...(opts.topN ? { top_n: opts.topN } : {}),
      ...(opts.include?.length ? { include_urls: opts.include } : {}),
      ...(opts.exclude?.length ? { exclude_urls: opts.exclude } : {}),
    },
  });
  return { urls: data.urls ?? [], total: data.urls_count ?? data.urls?.length ?? 0, more: Boolean(data.cursor) };
}

export async function retrieve(retrieveId: string): Promise<string> {
  const data = await call<{ markdown_content?: string | null; markdown_hosted_url?: string | null; size_exceeded?: boolean }>("GET", "/retrieve", {
    query: { retrieve_id: retrieveId, formats: ["markdown"] },
  });
  if (data.size_exceeded) return (await hosted(data.markdown_hosted_url)) ?? "";
  return data.markdown_content ?? (await hosted(data.markdown_hosted_url)) ?? "";
}

async function poll<T extends { status?: string }>(path: string, deadline: number, every = 2500): Promise<T> {
  for (;;) {
    const info = await call<T>("GET", path);
    if (info.status === "completed" || Date.now() + every > deadline) return info;
    await sleep(every);
  }
}

export type BatchPage = { url: string; markdown: string; ok: boolean };

export async function batch(urls: string[], opts: { waitMs?: number; country?: string } = {}): Promise<{ id: string; done: boolean; pages: BatchPage[] }> {
  const items = urls.map((url, i) => ({ custom_id: String(i), url }));
  const created = await call<{ id: string; status?: string }>("POST", "/batches", { body: { items, ...(opts.country ? { country: opts.country } : {}) } });
  const info = await poll<{ status?: string }>(`/batches/${created.id}`, Date.now() + (opts.waitMs ?? 90_000));
  if (info.status !== "completed") return { id: created.id, done: false, pages: [] };
  return { id: created.id, done: true, pages: await batchPages(created.id, urls) };
}

export async function batchResult(id: string): Promise<{ id: string; done: boolean; pages: BatchPage[] }> {
  const info = await call<{ status?: string }>("GET", `/batches/${id}`);
  if (info.status !== "completed") return { id, done: false, pages: [] };
  return { id, done: true, pages: await batchPages(id, null) };
}

async function batchPages(id: string, order: string[] | null): Promise<BatchPage[]> {
  const items: { custom_id: string; retrieve_id?: string; url: string }[] = [];
  let cursor: number | undefined;
  for (let guard = 0; guard < 20; guard++) {
    const page = await call<{ items?: typeof items; cursor?: number | null }>("GET", `/batches/${id}/items`, { query: { cursor, limit: 100 } });
    items.push(...(page.items ?? []));
    if (page.cursor === undefined || page.cursor === null) break;
    cursor = page.cursor;
  }
  const pages = await Promise.all(
    items.map(async (it) => {
      const markdown = it.retrieve_id ? await retrieve(it.retrieve_id).catch(() => "") : "";
      return { url: it.url, markdown, ok: Boolean(markdown), idx: Number(it.custom_id) };
    }),
  );
  const sorted = order ? pages.sort((a, b) => a.idx - b.idx) : pages;
  return sorted.map(({ url, markdown, ok }) => ({ url, markdown, ok }));
}

export type CrawlPage = { url: string; markdown: string };

export async function crawl(
  startUrl: string,
  opts: { maxPages: number; include?: string[]; exclude?: string[]; searchQuery?: string; maxDepth?: number; waitMs?: number },
): Promise<{ id: string; done: boolean; pagesCount: number; pages: CrawlPage[] }> {
  const created = await call<{ id: string }>("POST", "/crawls", {
    body: {
      start_url: startUrl,
      max_pages: opts.maxPages,
      ...(opts.include?.length ? { include_urls: opts.include } : {}),
      ...(opts.exclude?.length ? { exclude_urls: opts.exclude } : {}),
      ...(opts.searchQuery ? { search_query: opts.searchQuery } : {}),
      ...(opts.maxDepth ? { max_depth: opts.maxDepth } : {}),
    },
  });
  const info = await poll<{ status?: string; pages_count?: number }>(`/crawls/${created.id}`, Date.now() + (opts.waitMs ?? 120_000), 3000);
  const pages = await crawlPages(created.id, opts.maxPages);
  return { id: created.id, done: info.status === "completed", pagesCount: info.pages_count ?? pages.length, pages };
}

export async function crawlResult(id: string, max = 30) {
  const info = await call<{ status?: string; pages_count?: number }>("GET", `/crawls/${id}`);
  const pages = await crawlPages(id, max);
  return { id, done: info.status === "completed", pagesCount: info.pages_count ?? pages.length, pages };
}

async function crawlPages(id: string, max: number): Promise<CrawlPage[]> {
  const list: { url: string; retrieve_id?: string }[] = [];
  let cursor = 0;
  for (let guard = 0; guard < 20 && list.length < max; guard++) {
    const page = await call<{ pages?: typeof list; cursor?: number | null }>("GET", `/crawls/${id}/pages`, { query: { cursor, limit: 25 } });
    const got = page.pages ?? [];
    list.push(...got);
    if (page.cursor === undefined || page.cursor === null || got.length === 0) break;
    cursor = page.cursor;
  }
  return Promise.all(list.slice(0, max).map(async (p) => ({ url: p.url, markdown: p.retrieve_id ? await retrieve(p.retrieve_id).catch(() => "") : "" })));
}
