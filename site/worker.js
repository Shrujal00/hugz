const OK = { ok: true, message: "You're on the list. We'll email you when Hugz is ready." };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function waitlist(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send an email address." }, { status: 400 });
  }
  const email = String(body?.email ?? "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) return Response.json({ error: "That email doesn't look right. Check it and try again." }, { status: 400 });
  if (body?.company) return Response.json(OK);
  const source = String(body?.source ?? "website").slice(0, 40);
  const country = request.cf?.country ?? null;
  await env.DB.prepare("INSERT INTO waitlist (email, source, country) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING").bind(email, source, country).run();
  return Response.json(OK);
}

async function media(request, env) {
  const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
  if (res.status !== 200) return res;
  const headers = new Headers(res.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=86400");
  if (!range || (!range[1] && !range[2])) return new Response(res.body, { status: 200, headers });
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  let end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/waitlist") {
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
      return waitlist(request, env);
    }
    if (url.pathname === "/login" || url.pathname === "/signup" || url.pathname.startsWith("/app")) {
      return Response.redirect(new URL("/#download", url), 302);
    }
    if (url.pathname.startsWith("/media/") && /\.(mp4|webm)$/.test(url.pathname)) return media(request, env);
    return env.ASSETS.fetch(request);
  },
};
