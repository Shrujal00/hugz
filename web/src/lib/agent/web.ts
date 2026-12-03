import "server-only";
import { OlostepError, olostepReady, scrape } from "@/lib/olostep";
import { readPage } from "./web-engine";

const MAX_CHARS = 20_000;

export type WebRead = { url: string; text: string; via: string; title?: string | null; note?: string };

export async function readWebpage(url: string): Promise<WebRead> {
  if (olostepReady()) {
    try {
      const page = await scrape(url);
      if (page.markdown.trim()) return { ...cap(url, page.markdown, "olostep"), title: page.title };
    } catch (err) {
      if (!(err instanceof OlostepError)) throw err;
    }
  }
  const page = await readPage(url);
  if (page.blocked) {
    return { url, text: "", via: page.via, note: `This page needs a person (${page.blocked}). Use callUser instead of retrying.` };
  }
  if (!page.text) {
    if (page.status === 403 || page.status === 429 || page.status === 503) {
      return { url, text: "", via: page.via, note: `The site refused the request (HTTP ${page.status}). It may need a person: call the user instead of retrying.` };
    }
    return { url, text: "", via: page.via, note: page.status ? `The page returned HTTP ${page.status}.` : "The page couldn't be loaded." };
  }
  return { ...cap(page.url, page.text, page.via), title: page.title };
}

function cap(url: string, text: string, via: string) {
  if (text.length <= MAX_CHARS) return { url, text, via };
  return {
    url,
    text: text.slice(0, MAX_CHARS),
    via,
    note: `Only the first ${MAX_CHARS.toLocaleString("en-US")} of ${text.length.toLocaleString("en-US")} characters are included.`,
  };
}
