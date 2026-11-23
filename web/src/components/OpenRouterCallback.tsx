"use client";

import { useEffect, useState } from "react";
import { api, OPENROUTER_PENDING } from "@/lib/platform";
import { Mascot } from "./Mascot";

export function OpenRouterCallback() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const pending = JSON.parse(sessionStorage.getItem(OPENROUTER_PENDING) ?? "null") as { verifier: string; state: string } | null;
    sessionStorage.removeItem(OPENROUTER_PENDING);

    const fail = (msg: string) => queueMicrotask(() => setError(msg));
    if (!code) return fail("OpenRouter didn't send Hugz a sign-in. You can try again from Settings → Models.");
    if (!pending || pending.state !== params.get("state")) return fail("This sign-in link is out of date. Start again from Settings → Models.");

    api("/api/connect/openrouter", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, verifier: pending.verifier }),
    })
      .then(async (res) => {
        if (res.ok) return window.location.replace("/app?connected=openrouter");
        const body: { error?: string } = await res.json().catch(() => ({}));
        setError(body.error ?? "OpenRouter didn't confirm the connection. Try again.");
      })
      .catch(() => setError("Couldn't reach Hugz. Check your connection and try again."));
  }, []);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-bg px-6 text-center">
      <div className={error ? "" : "[animation:hugz-bob_1.6s_ease-in-out_infinite]"}>
        <Mascot logo size={88} mood={error ? "idle" : "happy"} />
      </div>
      <div className="hugz-rise">
        <h1 className="font-display text-[30px] font-extrabold tracking-tight">
          {error ? "That didn't work" : "Connecting OpenRouter"}
        </h1>
        <p className="mx-auto mt-2 max-w-[360px] text-[15px] leading-relaxed text-muted">
          {error ?? "One moment while Hugz saves your connection."}
        </p>
      </div>
      {error && (
        <a href="/app" className="rounded-full bg-[#f2f2f3] px-5 py-3 text-[15px] font-semibold text-ink hover:bg-white">
          Back to Hugz
        </a>
      )}
    </div>
  );
}
