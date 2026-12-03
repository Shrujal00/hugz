import "server-only";
import { randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  auth,
  createMCPClient,
  type OAuthAuthorizationServerInformation,
  type OAuthClientInformation,
  type OAuthClientMetadata,
  type OAuthClientProvider,
  type OAuthTokens,
} from "@ai-sdk/mcp";
import type { ToolSet } from "ai";
import { and, eq } from "drizzle-orm";
import { connections, db, type Connection } from "@/db";
import { appById, type AppDef } from "./apps";
import { decrypt, encrypt } from "./keys";

type Blob = {
  token?: string;
  tokens?: OAuthTokens;
  client?: OAuthClientInformation;
  dynamic?: boolean;
  verifier?: string;
  server?: OAuthAuthorizationServerInformation;
};

function open(row: Pick<Connection, "secret">): Blob {
  try {
    return JSON.parse(decrypt(row.secret)) as Blob;
  } catch {
    return {};
  }
}

async function store(userId: string, app: string, url: string, blob: Blob, status: string, oauthState: string | null = null) {
  const values = { userId, app, url, secret: encrypt(JSON.stringify(blob)), status, oauthState, updatedAt: new Date() };
  await db
    .insert(connections)
    .values(values)
    .onConflictDoUpdate({ target: [connections.userId, connections.app], set: values });
}

class StoredProvider implements OAuthClientProvider {
  authorizeUrl: URL | null = null;
  private stateValue: string;

  constructor(
    private readonly userId: string,
    private readonly app: string,
    private readonly serverUrl: string,
    private readonly callback: string,
    readonly blob: Blob,
    state?: string,
  ) {
    this.stateValue = state ?? randomBytes(24).toString("base64url");
  }

  private persist(status = "pending") {
    return store(this.userId, this.app, this.serverUrl, this.blob, status, this.stateValue);
  }

  get redirectUrl() {
    return this.callback;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      client_name: "Hugz",
      client_uri: "https://github.com/Shrujal00/hugz",
      redirect_uris: [this.callback],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    } as OAuthClientMetadata;
  }

  state() {
    return this.stateValue;
  }

  tokens() {
    return this.blob.tokens;
  }

  async saveTokens(tokens: OAuthTokens) {
    this.blob.tokens = tokens;
    await store(this.userId, this.app, this.serverUrl, this.blob, "connected", null);
  }

  redirectToAuthorization(url: URL) {
    this.authorizeUrl = url;
  }

  async saveCodeVerifier(v: string) {
    this.blob.verifier = v;
    await this.persist();
  }

  codeVerifier() {
    if (!this.blob.verifier) throw new Error("The sign-in expired. Try connecting again.");
    return this.blob.verifier;
  }

  clientInformation() {
    return this.blob.client;
  }

  isClientInformationDynamicallyRegistered() {
    return Boolean(this.blob.dynamic);
  }

  async saveClientInformation(info: OAuthClientInformation) {
    this.blob.client = info;
    this.blob.dynamic = true;
    await this.persist();
  }

  authorizationServerInformation() {
    return this.blob.server;
  }

  async saveAuthorizationServerInformation(info: OAuthAuthorizationServerInformation) {
    this.blob.server = info;
    await this.persist();
  }

  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier") {
    if (scope === "all" || scope === "tokens") delete this.blob.tokens;
    if (scope === "all" || scope === "client") {
      delete this.blob.client;
      delete this.blob.dynamic;
    }
    if (scope === "all" || scope === "verifier") delete this.blob.verifier;
  }
}

export class ConnectError extends Error {}

function privateAddress(ip: string) {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v.startsWith("::ffff:")) return privateAddress(v.slice(7));
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
  }
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

const allowLocal = () => process.env.NODE_ENV !== "production";

export const guardedFetch: typeof fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input : input.url);
  if (url.protocol !== "https:" && !(allowLocal() && url.protocol === "http:")) throw new ConnectError("Only https links are allowed.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!allowLocal() && ips.some(privateAddress)) throw new ConnectError("That link points to a private network address.");
  return fetch(input, init);
};

function friendly(app: AppDef, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (/registration|register|client_id|invalid_client/i.test(msg))
    return `${app.name} doesn't let new apps sign in on their own yet. Paste a token instead, if ${app.name} offers one.`;
  if (/401|unauthori[sz]ed|forbidden|403/i.test(msg)) return `${app.name} didn't accept that. Check the token or sign in again.`;
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|timed? ?out/i.test(msg)) return `Couldn't reach ${app.name}. Check the link and your connection.`;
  return `${app.name} couldn't connect: ${msg.slice(0, 160)}`;
}

function transport(app: AppDef, url: string, blob: Blob, provider?: OAuthClientProvider) {
  return {
    type: app.transport,
    url,
    redirect: "follow" as const,
    fetch: guardedFetch,
    ...(blob.token ? { headers: { Authorization: `Bearer ${blob.token}` } } : {}),
    ...(provider && !blob.token ? { authProvider: provider } : {}),
  };
}

async function probe(app: AppDef, url: string, blob: Blob, provider?: OAuthClientProvider) {
  const client = await createMCPClient({ transport: transport(app, url, blob, provider), name: "hugz" } as Parameters<typeof createMCPClient>[0]);
  try {
    const list = await client.listTools();
    return list.tools.length;
  } finally {
    await client.close().catch(() => {});
  }
}

export async function startConnect(
  userId: string,
  appId: string,
  origin: string,
  input: { url?: string; token?: string },
): Promise<{ status: "connected"; tools: number } | { status: "redirect"; authorizeUrl: string }> {
  const app = appById(appId);
  if (!app) throw new ConnectError("Hugz doesn't know that app.");
  if (app.soon) throw new ConnectError(app.soon);
  const url = (app.url || input.url || "").trim();
  if (!/^https:\/\/./.test(url) && !(process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)/.test(url))) {
    throw new ConnectError("Paste the server's full https:// link.");
  }

  if (input.token) {
    const blob: Blob = { token: input.token.trim() };
    try {
      const tools = await probe(app, url, blob);
      await store(userId, app.id, url, blob, "connected");
      return { status: "connected", tools };
    } catch (err) {
      throw new ConnectError(friendly(app, err));
    }
  }

  if (app.auth === "token") throw new ConnectError(`Paste your ${app.name} token.`);

  const provider = new StoredProvider(userId, app.id, url, `${origin}/api/connections/callback`, {});
  try {
    const result = await auth(provider, { serverUrl: url, fetchFn: guardedFetch });
    if (result === "AUTHORIZED") {
      const tools = await probe(app, url, provider.blob, provider);
      return { status: "connected", tools };
    }
    if (!provider.authorizeUrl) throw new Error("no sign-in page");
    return { status: "redirect", authorizeUrl: provider.authorizeUrl.toString() };
  } catch (err) {
    if (app.auth === "url") {
      try {
        const tools = await probe(app, url, {});
        await store(userId, app.id, url, {}, "connected");
        return { status: "connected", tools };
      } catch {}
    }
    throw new ConnectError(friendly(app, err));
  }
}

export async function finishConnect(userId: string, state: string, code: string, origin: string, iss?: string) {
  const row = await db.query.connections.findFirst({
    where: and(eq(connections.userId, userId), eq(connections.oauthState, state)),
  });
  if (!row) throw new ConnectError("This sign-in link expired. Start connecting again.");
  const app = appById(row.app)!;
  const provider = new StoredProvider(userId, row.app, row.url, `${origin}/api/connections/callback`, open(row), state);
  try {
    await auth(provider, { serverUrl: row.url, authorizationCode: code, callbackState: state, callbackIssuer: iss, fetchFn: guardedFetch });
    const tools = await probe(app, row.url, provider.blob, provider);
    return { app: row.app, tools };
  } catch (err) {
    throw new ConnectError(friendly(app, err));
  }
}

export async function listConnections(userId: string) {
  const rows = await db
    .select({ app: connections.app, url: connections.url, status: connections.status, updatedAt: connections.updatedAt })
    .from(connections)
    .where(eq(connections.userId, userId));
  return rows;
}

export async function removeConnection(userId: string, app: string) {
  await db.delete(connections).where(and(eq(connections.userId, userId), eq(connections.app, app)));
}

export type AppTools = { tools: ToolSet; ask: string[]; close: () => Promise<void>; notes: string[] };

export async function appTools(userId: string, origin = process.env.HUGZ_URL ?? "http://localhost:3000"): Promise<AppTools> {
  const rows = await db.query.connections.findMany({ where: and(eq(connections.userId, userId), eq(connections.status, "connected")) });
  const clients: { close: () => Promise<void> }[] = [];
  const tools: ToolSet = {};
  const ask: string[] = [];
  const notes: string[] = [];
  await Promise.all(
    rows.map(async (row) => {
      const app = appById(row.app);
      if (!app) return;
      const blob = open(row);
      const provider = blob.token ? undefined : new StoredProvider(userId, row.app, row.url, `${origin}/api/connections/callback`, blob);
      try {
        const client = await createMCPClient({ transport: transport(app, row.url, blob, provider), name: "hugz" } as Parameters<typeof createMCPClient>[0]);
        clients.push(client);
        const defs = await client.listTools();
        const set = client.toolsFromDefinitions(defs);
        for (const def of defs.tools.slice(0, 40)) {
          const t = (set as ToolSet)[def.name];
          if (!t) continue;
          const name = `${app.id}__${def.name}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
          tools[name] = { ...t, description: `[${app.name}] ${typeof t.description === "string" ? t.description : def.name}` } as ToolSet[string];
          const readOnly = def.annotations?.readOnlyHint === true && def.annotations?.destructiveHint !== true;
          if (!readOnly) ask.push(name);
        }
      } catch {
        notes.push(`${app.name} is connected but didn't answer just now.`);
      }
    }),
  );
  return {
    tools,
    ask,
    notes,
    close: async () => {
      await Promise.all(clients.map((c) => c.close().catch(() => {})));
    },
  };
}
