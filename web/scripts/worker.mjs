import { config } from "dotenv";

config({ path: ".env.local" });

const base = (process.env.HUGZ_URL || "http://localhost:3000").replace(/\/+$/, "");
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("Set CRON_SECRET in .env.local first.");
  process.exit(1);
}

async function tick() {
  try {
    const res = await fetch(`${base}/api/cron`, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
    const body = await res.json().catch(() => ({}));
    const started = body.started?.map((a) => a.name).join(", ");
    console.log(new Date().toLocaleTimeString(), res.status, started ? `started: ${started}` : "nothing due");
  } catch (err) {
    console.log(new Date().toLocaleTimeString(), "couldn't reach", base, err.message);
  }
}

console.log(`Waking ${base}/api/cron every minute. Ctrl+C to stop.`);
tick();
setInterval(tick, 60_000);
