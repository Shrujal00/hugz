import { createClient } from "@supabase/supabase-js";
import { Channel, invoke } from "@tauri-apps/api/core";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthCard } from "@/components/AuthCard";
import { HugzApp } from "@/components/HugzApp";
import { api, setPlatform } from "@/lib/platform";
import { openRouterAuthUrl, pkcePair, randomToken } from "@/lib/pkce";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { claudeCodeControls } from "./claude-code";
import { navigate, useRoute } from "./router";
import "./app.css";

const API = window.__HUGZ_API__;

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "hugz-desktop-auth" },
});

const accessToken = async () => (await supabase.auth.getSession()).data.session?.access_token ?? null;

setPlatform({
  kind: "desktop",
  apiBase: API,
  siteUrl: () => API,
  supabase: () => supabase,
  authHeaders: async (): Promise<Record<string, string>> => {
    const token = await accessToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  },
  go: navigate,
  claudeCode: claudeCodeControls(API, accessToken),
  openExternal: (url) => void invoke("open_url", { url }),
  connectOpenRouter: async () => {
    const { verifier, challenge } = await pkcePair();
    const state = randomToken(16);
    const onPort = new Channel<number>();
    onPort.onmessage = (port) =>
      void invoke("open_url", { url: openRouterAuthUrl(`http://localhost:${port}/callback`, challenge, state) });
    const target = await invoke<string>("oauth_listen", { onPort });
    const params = new URL(target, "http://localhost").searchParams;
    const code = params.get("code");
    if (!code || params.get("state") !== state) throw new Error("OpenRouter didn't finish the sign-in. Try again.");
    const res = await api("/api/connect/openrouter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, verifier }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "OpenRouter didn't confirm the connection. Try again.");
    return body;
  },
});

supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") navigate("/login");
});

function Root() {
  const route = useRoute();
  if (route === "/app") return <HugzApp />;
  return <AuthCard key={route} mode={route === "/signup" ? "signup" : "login"} />;
}

let mounted = false;
async function mount() {
  if (mounted) return;
  mounted = true;
  const { data } = await supabase.auth.getSession();
  navigate(data.session ? "/app" : "/login");
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
}

window.hugzMount = mount;
if (window.hugzMountPending) mount().then(window.hugzMountPending);
