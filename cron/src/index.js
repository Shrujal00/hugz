export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(wake(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/tick") return new Response("hugz-cron is running. It wakes your Hugz server every minute.\n");
    if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) return new Response("Not allowed\n", { status: 401 });
    return wake(env);
  },
};

async function wake(env) {
  if (!env.HUGZ_URL || !env.CRON_SECRET) return new Response("Set HUGZ_URL and CRON_SECRET\n", { status: 500 });
  const res = await fetch(`${env.HUGZ_URL.replace(/\/+$/, "")}/api/cron`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.CRON_SECRET}` },
  });
  const body = await res.text();
  console.log(res.status, body.slice(0, 300));
  return new Response(body, { status: res.status, headers: { "content-type": "application/json" } });
}
