export type Media = { kind: "image" | "audio" | "video"; src: string; name: string };

const MEDIA_EXT: [RegExp, Media["kind"]][] = [
  [/\.(png|jpe?g|webp|gif|avif)(\?|#|$)/i, "image"],
  [/\.(mp3|wav|ogg|m4a|aac|flac)(\?|#|$)/i, "audio"],
  [/\.(mp4|webm|mov|m4v)(\?|#|$)/i, "video"],
];

function kindOfMime(mime: unknown): Media["kind"] | null {
  if (typeof mime !== "string") return null;
  return mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio" : mime.startsWith("video/") ? "video" : null;
}

export function mediaIn(output: unknown): Media[] {
  const found: Media[] = [];
  const seen = new Set<string>();
  const add = (kind: Media["kind"], src: string, name?: string) => {
    if (seen.has(src) || found.length >= 12) return;
    seen.add(src);
    const fallback = `${kind === "image" ? "image" : kind === "audio" ? "audio" : "video"}-${found.length + 1}`;
    found.push({ kind, src, name: name || src.split("?")[0].split("/").pop() || fallback });
  };
  const walk = (v: unknown, depth: number) => {
    if (depth > 6 || v == null) return;
    if (typeof v === "string") {
      for (const m of v.matchAll(/https?:\/\/[^\s"'<>)\]]+/g)) {
        const url = m[0].replace(/[.,;]+$/, "");
        const hit = MEDIA_EXT.find(([re]) => re.test(url));
        if (hit) add(hit[1], url);
      }
      if (v.startsWith("{") || v.startsWith("[")) {
        try {
          walk(JSON.parse(v), depth + 1);
        } catch {}
      }
      return;
    }
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    if (typeof v === "object") {
      const o = v as Record<string, unknown>;
      const kind = kindOfMime(o.mimeType ?? o.mediaType ?? o.contentType);
      if (kind && typeof o.data === "string" && o.data.length > 100) add(kind, `data:${o.mimeType ?? o.mediaType};base64,${o.data}`, `${kind}-${found.length + 1}`);
      if (kind && typeof o.uri === "string" && /^https?:/.test(o.uri)) add(kind, o.uri, typeof o.name === "string" ? o.name : undefined);
      if (kind && typeof o.url === "string" && /^https?:/.test(o.url)) add(kind, o.url, typeof o.name === "string" ? o.name : undefined);
      for (const x of Object.values(o)) walk(x, depth + 1);
    }
  };
  walk(output, 0);
  return found;
}
