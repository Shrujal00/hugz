import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";

config({ path: ".env.local" });

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
const env = readFileSync(".env.local", "utf8");
let email = env.match(/^HUGZ_DEMO_EMAIL=(.+)$/m)?.[1];
let password = env.match(/^HUGZ_DEMO_PASSWORD=(.+)$/m)?.[1];

if (!email || !password) {
  email = process.argv[2] || "maya@hugz.dev";
  password = "Demo-" + randomBytes(9).toString("base64url");
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: "Maya" } } });
  if (error) {
    console.error(`Sign-up failed: ${error.message}`);
    process.exit(1);
  }
  appendFileSync(".env.local", `\nHUGZ_DEMO_EMAIL=${email}\nHUGZ_DEMO_PASSWORD=${password}\n`);
  console.log(data.session ? "Demo account ready." : "Demo account made. Supabase wants the email confirmed: confirm it in Supabase → Authentication → Users.");
}

const { data, error } = await sb.auth.signInWithPassword({ email, password });
console.log(error ? `Sign-in: ${error.message}` : `Signed in as ${email} (${data.user.id}). Password is in .env.local as HUGZ_DEMO_PASSWORD.`);
