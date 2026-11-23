"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChatTransport, UIMessage } from "ai";
import { openRouterAuthUrl, pkcePair, randomToken } from "./pkce";
import { createClient as createCookieClient } from "./supabase/client";

export type Route = "/app" | "/login" | "/signup";

export type Platform = {
  kind: "web" | "desktop";
  apiBase: string;
  siteUrl: () => string;
  supabase: () => SupabaseClient;
  authHeaders: () => Promise<Record<string, string>>;
  go: (to: Route) => void;
  openExternal: (url: string) => void;
  connectOpenRouter: () => Promise<unknown>;
  claudeCode?: ClaudeCodeControls;
};

export const OPENROUTER_PENDING = "hugz:openrouter";

export type ClaudeCodeStatus = { installed: boolean; version: string | null; loggedIn: boolean; authMethod: string | null };

export type ClaudeCodeChat = {
  transport: ChatTransport<UIMessage>;
  answer: (approvalId: string, approved: boolean) => Promise<void>;
};

export type ClaudeCodeControls = {
  status: () => Promise<ClaudeCodeStatus>;
  login: () => Promise<void>;
  enabled: () => boolean;
  setEnabled: (on: boolean) => void;
  chat: (chatId: string, modelId: string | null) => ClaudeCodeChat | null;
};

let cookieClient: SupabaseClient | null = null;

const web: Platform = {
  kind: "web",
  apiBase: "",
  siteUrl: () => window.location.origin,
  supabase: () => (cookieClient ??= createCookieClient()),
  authHeaders: async () => ({}),
  go: (to) => window.location.replace(to),
  openExternal: (url) => window.open(url, "_blank", "noopener,noreferrer"),
  connectOpenRouter: async () => {
    const { verifier, challenge } = await pkcePair();
    const state = randomToken(16);
    sessionStorage.setItem(OPENROUTER_PENDING, JSON.stringify({ verifier, state }));
    window.location.assign(openRouterAuthUrl(`${window.location.origin}/connect/openrouter`, challenge, state));
    return new Promise(() => {});
  },
};

let current: Platform = web;

export function setPlatform(p: Platform) {
  current = p;
}

export function platform(): Platform {
  return current;
}

export async function api(path: string, init: RequestInit = {}) {
  const p = current;
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(await p.authHeaders())) headers.set(k, v);
  return fetch(p.apiBase + path, { cache: "no-store", ...init, headers });
}
