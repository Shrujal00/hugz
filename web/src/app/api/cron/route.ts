import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { dueAgents, runAgent } from "@/lib/agent/run";

export const maxDuration = 300; // Vercel Hobby limit

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1] ?? "";
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

async function handle(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ error: "Set CRON_SECRET to turn on scheduled Hugz." }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: "Not allowed." }, { status: 401 });
  const due = (await dueAgents()).slice(0, 10);
  after(() => Promise.allSettled(due.map((a) => runAgent(a.userId, a, "schedule"))));
  return Response.json({ at: new Date().toISOString(), started: due.map((a) => ({ id: a.id, name: a.name })) });
}

export const GET = handle;
export const POST = handle;
