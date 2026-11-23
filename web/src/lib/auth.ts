import "server-only";
import { createClient as createTokenClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_SETUP_MESSAGE, SUPABASE_URL, supabaseReady } from "./supabase/env";
import { createClient } from "./supabase/server";

export type SignedInUser = { id: string; email: string };

export async function requireUser(): Promise<{ user: SignedInUser; error?: never } | { user?: never; error: Response }> {
  if (!supabaseReady) {
    console.error("Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
    return { error: Response.json({ error: SUPABASE_SETUP_MESSAGE }, { status: 503 }) };
  }

  const bearer = (await headers()).get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const { data } = bearer
    ? await createTokenClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      }).auth.getClaims(bearer)
    : await (await createClient()).auth.getClaims();

  const claims = data?.claims;
  if (!claims?.sub) return { error: Response.json({ error: "Please log in again." }, { status: 401 }) };
  return { user: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" } };
}
