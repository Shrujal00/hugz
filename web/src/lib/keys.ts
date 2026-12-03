import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, providerKeys } from "@/db";
import { provider, routerSecret, type KeyInfo, type KeyRing, type ProviderDef, type ProviderId } from "./models";

function secretKey() {
  const raw = process.env.HUGZ_SECRET_KEY;
  if (!raw) throw new Error("HUGZ_SECRET_KEY is not set");
  return createHash("sha256").update(raw).digest();
}

export function encrypt(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}

export function decrypt(sealed: string) {
  const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", secretKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
}

const MAX_KEYS = 5;

function openSecret(sealed: string): string[] {
  const plain = decrypt(sealed);
  try {
    const v = JSON.parse(plain);
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string");
  } catch {}
  return [plain];
}

function tail(key: string) {
  return (routerToken(key) ?? key).slice(-4);
}

function routerToken(key: string) {
  try {
    const v = JSON.parse(key);
    return typeof v?.token === "string" ? (v.token as string) : null;
  } catch {
    return null;
  }
}

export async function keyInfo(userId: string): Promise<KeyInfo> {
  const rows = await db
    .select({ provider: providerKeys.provider, last4: providerKeys.last4 })
    .from(providerKeys)
    .where(eq(providerKeys.userId, userId));
  return Object.fromEntries(rows.map((r) => [r.provider, { last4: r.last4.split(",").filter(Boolean) }]));
}

export async function keyRing(userId: string): Promise<KeyRing> {
  const rows = await db.select().from(providerKeys).where(eq(providerKeys.userId, userId));
  const ring: KeyRing = {};
  for (const r of rows) {
    try {
      ring[r.provider] = openSecret(r.secret);
    } catch {}
  }
  return ring;
}

async function keysOf(userId: string, provider: ProviderId) {
  const row = await db.query.providerKeys.findFirst({ where: and(eq(providerKeys.userId, userId), eq(providerKeys.provider, provider)) });
  if (!row) return [];
  try {
    return openSecret(row.secret);
  } catch {
    return [];
  }
}

async function writeKeys(userId: string, provider: ProviderId, keys: string[]): Promise<void> {
  if (!keys.length) return deleteKey(userId, provider);
  const values = {
    userId,
    provider,
    secret: encrypt(keys.length === 1 ? keys[0] : JSON.stringify(keys)),
    last4: keys.map(tail).join(","),
    createdAt: new Date(),
  };
  await db
    .insert(providerKeys)
    .values(values)
    .onConflictDoUpdate({ target: [providerKeys.userId, providerKeys.provider], set: values });
}

export async function saveKey(userId: string, provider: ProviderId, key: string, opts: { add?: boolean } = {}) {
  const existing = opts.add ? await keysOf(userId, provider) : [];
  const keys = [key, ...existing.filter((k) => k !== key)].slice(0, MAX_KEYS);
  await writeKeys(userId, provider, keys);
}

export async function deleteKey(userId: string, provider: ProviderId, last4?: string): Promise<void> {
  if (last4) {
    const keys = await keysOf(userId, provider);
    const rest = keys.filter((k) => tail(k) !== last4);
    if (rest.length && rest.length !== keys.length) return writeKeys(userId, provider, rest);
  }
  await db.delete(providerKeys).where(and(eq(providerKeys.userId, userId), eq(providerKeys.provider, provider)));
}

export function probeKey(def: ProviderDef, key: string) {
  switch (def.kind) {
    case "anthropic":
      return fetch("https://api.anthropic.com/v1/models?limit=1", {
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
      });
    case "anthropic-compatible":
      return fetch(`${def.baseURL}/models`, { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
    case "google":
      return fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(key)}`);
    case "openrouter":
      return fetch("https://openrouter.ai/api/v1/key", { headers: { Authorization: `Bearer ${key}` } });
    case "openai":
      return fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
    case "compatible":
      return fetch(`${def.baseURL}/models`, { headers: { Authorization: `Bearer ${key}` } });
    case "router": {
      const s = routerSecret(key);
      if (!s) return Promise.resolve(new Response(null, { status: 400 }));
      return fetch(`${s.url}/v1/models`, { headers: { Authorization: `Bearer ${s.token}` } });
    }
  }
}

export async function verifyKey(id: ProviderId, key: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const def = provider(id);
  if (!def) return { ok: false, error: "Hugz doesn't support that provider." };
  try {
    const res = await probeKey(def, key);
    if (res.ok || res.status === 404 || res.status === 405) return { ok: true };
    if (res.status === 401 || res.status === 403 || res.status === 400) {
      return { ok: false, error: `${def.name} didn't accept that key. Check you copied all of it.` };
    }
    if (res.status === 429) return { ok: false, error: `${def.name} says this key is over its limit right now.` };
    return { ok: false, error: `${def.name} couldn't check the key just now. Try again in a moment.` };
  } catch {
    return { ok: false, error: `Couldn't reach ${def.name}. Check your connection and try again.` };
  }
}
