import "server-only";

const MAX_CHARS = 20_000;

/**
 * Reads a page as text for the agent. Uses Olostep (renders JavaScript) when a key
 * is set, otherwise a plain fetch. Never tries to get around bot checks: a blocked
 * page is reported back so the agent can call the user.
 */
export async function readWebpage(url: string): Promise<{ url: string; text: string; via: string; note?: string }> {
  const key = process.env.OLOSTEP_API_KEY;
  if (key) {
    const res = await fetch("https://api.olostep.com/v1/scrapes", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url_to_scrape: url, formats: ["markdown"] }),
    });
    if (res.ok) {
      const data = await res.json();
      const markdown: string | undefined = data?.result?.markdown_content ?? data?.markdown_content;
      if (markdown) return cap(url, markdown, "olostep");
    }
    // Fall through to a plain fetch if Olostep fails.
  }

  const res = await fetch(url, {
    headers: { "User-Agent": "HugzAgent/0.1 (+https://hugz.app)", Accept: "text/html,text/plain;q=0.9" },
    redirect: "follow",
  });
  if (res.status === 403 || res.status === 429 || res.status === 503) {
    return {
      url,
      text: "",
      via: "fetch",
      note: `The site refused the request (HTTP ${res.status}). It may need a person: call the user instead of retrying.`,
    };
  }
  if (!res.ok) return { url, text: "", via: "fetch", note: `The page returned HTTP ${res.status}.` };
  const html = await res.text();
  return cap(url, htmlToText(html), "fetch");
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

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}
