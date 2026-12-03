import "server-only";
import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { answer, batch, batchResult, crawl, crawlResult, OlostepError, olostepReady, search, siteMap } from "@/lib/olostep";
import { answerFromWeb, crawlSite as crawlOwn, mapSite, readMany, searchWeb } from "./web-engine";
import { readWebpage } from "./web";

const PER_PAGE = 4000;
const cut = (s: string, n = PER_PAGE) => (s.length > n ? `${s.slice(0, n)}\n…(${(s.length - n).toLocaleString("en-US")} more characters)` : s);

async function safe<T>(run: () => Promise<T>) {
  try {
    return await run();
  } catch (err) {
    if (err instanceof OlostepError) return { error: err.message };
    return { error: err instanceof Error ? err.message.split("\n")[0].slice(0, 200) : "The web step failed." };
  }
}

const url = z.url().describe("Full URL including https://");

async function either<T>(viaOlostep: () => Promise<T>, own: () => Promise<T>): Promise<T> {
  if (olostepReady()) {
    try {
      return await viaOlostep();
    } catch (err) {
      if (!(err instanceof OlostepError)) throw err;
    }
  }
  return own();
}

export function webTools(): ToolSet {
  return {
    webSearch: tool({
      description:
        "Search the web. Returns titles, links and short descriptions. Use it to find pages, news, prices, jobs or places; then read the best pages with readWebpage or readPages. Set withContent to also get each page's text in one go.",
      inputSchema: z.object({
        query: z.string().min(2).max(300),
        limit: z.number().int().min(1).max(25).optional(),
        onlySites: z.array(z.string()).max(10).optional().describe('Only these sites, as bare hosts like "amazon.in"'),
        skipSites: z.array(z.string()).max(10).optional(),
        withContent: z.boolean().optional(),
      }),
      execute: ({ query, limit, onlySites, skipSites, withContent }) =>
        safe(() =>
          either(
            async () => {
              const hits = await search(query, { limit, includeDomains: onlySites, excludeDomains: skipSites, withContent });
              return { query, via: "olostep", results: hits.map((h) => ({ ...h, ...(h.markdown ? { markdown: cut(h.markdown, 2500) } : {}) })) };
            },
            async () => {
              const { hits, via } = await searchWeb(query, { limit, onlySites, skipSites });
              if (!withContent) return { query, via, results: hits };
              const pages = await readMany(hits.slice(0, 5).map((h) => h.url));
              return { query, via, results: hits.map((h, i) => (pages[i]?.text ? { ...h, markdown: cut(pages[i].text, 2500) } : h)) };
            },
          ),
        ),
    }),

    webAnswer: tool({
      description:
        "Ask the web a factual question and get an answer with its sources. Good for facts that change: prices, opening hours, deadlines, who runs a company. Give fields to get the answer in that shape. If found is false, say you couldn't find it; don't guess.",
      inputSchema: z.object({
        question: z.string().min(5).max(600),
        fields: z.record(z.string(), z.string()).optional().describe('Optional shape of the answer, e.g. {"price": "price in rupees", "in_stock": "yes or no"}'),
      }),
      execute: ({ question, fields }) =>
        safe(() =>
          either(
            async () => ({ question, via: "olostep", ...(await answer(question, fields)) }),
            async () => ({ question, ...(await answerFromWeb(question)), ...(fields ? { wantedFields: fields } : {}) }),
          ),
        ),
    }),

    siteMap: tool({
      description: "List the pages of a website, optionally the ones most related to a topic. Use it to find the right page before reading.",
      inputSchema: z.object({
        url,
        about: z.string().max(200).optional().describe("Sort pages by this topic"),
        limit: z.number().int().min(1).max(200).optional(),
        include: z.array(z.string()).max(10).optional().describe('Glob patterns like "/blog/**"'),
        exclude: z.array(z.string()).max(10).optional(),
      }),
      execute: ({ url, about, limit, include, exclude }) =>
        safe(() =>
          either(
            async () => {
              const m = await siteMap(url, { searchQuery: about, topN: about ? (limit ?? 50) : undefined, include, exclude });
              return { url, via: "olostep", total: m.total, urls: m.urls.slice(0, limit ?? 100), more: m.more || m.urls.length > (limit ?? 100) };
            },
            async () => {
              const m = await mapSite(url, { about, include, exclude, limit: limit ?? 100 });
              return { url, via: m.via, total: m.total, urls: m.urls, more: m.total > m.urls.length };
            },
          ),
        ),
    }),

    readPages: tool({
      description:
        "Read several pages at once, e.g. comparing prices on 5 shops or checking a list of job posts. Returns each page's text. For one page use readWebpage.",
      inputSchema: z.object({ urls: z.array(z.url()).min(2).max(50) }),
      execute: ({ urls }) =>
        safe(async () => {
          const each = Math.max(1500, Math.floor(60_000 / urls.length));
          if (urls.length <= 5 || !olostepReady()) {
            const pages = await Promise.all(
              urls.map((u) =>
                readWebpage(u)
                  .then((p) => ({ url: u, ok: Boolean(p.text), text: cut(p.text, each), via: p.via, ...(p.note ? { note: p.note } : {}) }))
                  .catch((e: Error) => ({ url: u, ok: false, text: "", error: e.message })),
              ),
            );
            return { pages };
          }
          try {
            const r = await batch(urls);
            if (!r.done) return { jobId: r.id, kind: "batch", status: "still running", note: "Olostep is still reading. Call checkWebJob with this jobId in a minute." };
            return { via: "olostep", pages: r.pages.map((p) => ({ url: p.url, ok: p.ok, text: cut(p.markdown, each) })) };
          } catch (err) {
            if (!(err instanceof OlostepError)) throw err;
            const pages = await readMany(urls);
            return { pages: pages.map((p) => ({ url: p.url, ok: Boolean(p.text), text: cut(p.text, each), via: p.via })) };
          }
        }),
    }),

    crawlSite: tool({
      description:
        "Read many pages of one website by following its links, e.g. all job posts on a careers site or every product in a category. It respects the site's robots.txt. Keep maxPages small (default 10).",
      inputSchema: z.object({
        url,
        maxPages: z.number().int().min(1).max(30).optional(),
        about: z.string().max(200).optional().describe("Prefer pages about this"),
        include: z.array(z.string()).max(10).optional().describe('Only paths like "/jobs/**"'),
        exclude: z.array(z.string()).max(10).optional(),
      }),
      execute: ({ url, maxPages, about, include, exclude }) =>
        safe(async () => {
          const n = maxPages ?? 10;
          const each = Math.max(1500, Math.floor(60_000 / n));
          return either(
            async () => {
              const r = await crawl(url, { maxPages: n, searchQuery: about, include, exclude, waitMs: 100_000 });
              const pages = r.pages.map((p) => ({ url: p.url, text: cut(p.markdown, each) }));
              if (!r.done) return { jobId: r.id, kind: "crawl", status: "still running", pagesSoFar: pages, note: "Call checkWebJob with this jobId in a minute for the rest." };
              return { via: "olostep", pagesCount: r.pagesCount, pages };
            },
            async () => {
              const r = await crawlOwn(url, { maxPages: n, about, include, exclude });
              return { via: "hugz", pagesCount: r.pages.length, skippedByRobots: r.skippedByRobots, pages: r.pages.map((p) => ({ url: p.url, text: cut(p.text, each) })) };
            },
          );
        }),
    }),

    checkWebJob: tool({
      description: "Check on a readPages or crawlSite job that said it was still running, and get its pages.",
      inputSchema: z.object({ jobId: z.string().min(3).max(80), kind: z.enum(["batch", "crawl"]) }),
      execute: ({ jobId, kind }) =>
        safe(async () => {
          const r = kind === "batch" ? await batchResult(jobId) : await crawlResult(jobId);
          if (!r.done && r.pages.length === 0) return { jobId, status: "still running" };
          return { jobId, status: r.done ? "done" : "still running", pages: r.pages.map((p) => ({ url: p.url, text: cut(p.markdown, 2500) })) };
        }),
    }),
  };
}
