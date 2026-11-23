# Hugz

AI agents that run your errands: email, forms, sheets and slides. Each Hugz has one job, works on its own, and calls you when it needs a person (a CAPTCHA, a sign-in, a payment).

Built for Homingo Hack Days, Edition 01 (Agents track, A3: a personal staff for everyone).

## What works today

- **Setup by chatting.** Tell the home Hugz a job in plain words; it asks what it needs and creates a dedicated Hugz with `createAgent`. No settings screens.
- **One Hugz per job,** each with its own chat, memory (`remember`) and color.
- **Any model.** Anthropic, OpenAI, Google and OpenRouter through the Vercel AI SDK. Pick a model per Hugz; Claude Opus 5.5 is the default.
- **It calls you.** `callUser` opens a full-screen incoming-call screen for steps only a person should do. The agent never tries to get around a CAPTCHA or security check.
- **Asks before risky actions.** `sendEmail` always waits for approval (AI SDK tool approvals). Approved emails are queued in an outbox; delivery isn't connected yet.
- **Reads the web** with `readWebpage` (Olostep when `OLOSTEP_API_KEY` is set, plain fetch otherwise).
- **Living mascots.** Every Hugz's eyes follow the cursor and blink, on one shared 60fps animation loop.

## Stack

| Part | Choice |
|---|---|
| Web app + API | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Agents | Vercel AI SDK 7 (`streamText`, tools, tool approvals, `useChat`) |
| Models | `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`, `@openrouter/ai-sdk-provider` |
| Accounts | Supabase Auth (email + password); the website uses cookies, the Linux app a Bearer token |
| Database | Supabase Postgres with Drizzle ORM; every row belongs to a user, RLS on, no public access |
| Linux app | Tauri 2 with the same React screens packed inside (built by Vite from `web/desktop-ui`) |
| Website | Static page assembled from `landing/` section files, served at `/`; waitlist form saves to the `waitlist` table |

## Run it locally

Requirements: Node 22 or newer, a Supabase project. For the Linux app also Rust and WebKitGTK 4.1.

```bash
cd web
npm install
cp .env.example .env.local      # Supabase URL, publishable key, DATABASE_URL, and a model API key
npm run db:push                 # creates the tables in Supabase
npm run dev                     # http://localhost:3000 (landing), /signup, /login and /app
```

In Supabase → Authentication → URL Configuration, add `http://localhost:3000/**` to the redirect URLs so email confirmation links work. For quick demos you can turn off "Confirm email".

### Connecting AI models

Nobody edits env files. Settings → Models (the sliders button next to Log out) offers:

- **Included**: any provider key set on the server (`ANTHROPIC_API_KEY`, …) works for every user.
- **Your own key**: Anthropic, OpenAI, Google or OpenRouter. Each key is checked live with the provider, then stored encrypted (AES-256-GCM with `HUGZ_SECRET_KEY`).
- **Connect with OpenRouter**: one-click OAuth (PKCE). The website redirects; the Linux app opens the browser and catches the reply on a temporary localhost port.
- **Claude Code on this computer** (Linux app, experimental): runs the user's own signed-in `claude` CLI with its built-in tools off and the Hugz tools served over MCP (`/api/mcp`). Approvals (calls, emails) hold the tool call open until the user answers. Hugz never reads Claude credentials. Anthropic asks apps to use API keys, so this stays opt-in and experimental, and it only works while the app is open.

### Linux app

```bash
cd desktop
npm install
npm run dev                     # opens the app; needs the web server above running
npm run build                   # .deb and .AppImage in desktop/src-tauri/target/release/bundle/
HUGZ_URL=https://your-hugz-server npm run build   # point the app at a hosted server
```

The website lives in `landing/`: `page.html` lists the sections in order, each section is a file in `landing/sections/`, styles are in `landing/styles/` and scripts in `landing/scripts/`. Run `npm run landing:build` in `web/` to assemble them into `web/public/landing.html`.

## Layout

```
landing/                    Website: page.html + sections/, styles/, scripts/ (npm run landing:build)
web/src/app/app/            The app at /app
web/src/app/(auth)/         Log in and sign up pages
web/src/app/api/            agents, chats, chat (agent endpoint), models, keys, connect, mcp, approvals, waitlist, health
web/src/proxy.ts            Session refresh, /app ↔ /login redirects, CORS for the Linux app
web/src/lib/auth.ts         requireUser(): cookie or Bearer token → Supabase user
web/src/lib/platform.ts     What differs between website and Linux app (API base, sign-in, navigation)
web/src/lib/agent/          Tools (tools.ts), prompts (prompts.ts), web reading (web.ts)
web/src/db/schema.ts        agents, chats, memories, outbox, waitlist (all per user)
web/src/components/         Auth screen, sidebar, chat, incoming call, Mascot (+ eye motion)
web/desktop-ui/             Linux app entry: splash, in-app router, Next.js shims (Vite)
desktop/src-tauri/          Tauri shell and app config
```

## Next up

1. Google connection for Gmail, Calendar and Sheets.
2. A worker with a queue and scheduler so Hugz run on their schedule without the app open.
3. The agent's own browser (Playwright or a hosted browser) with a live view in the chat.
4. Real calls: web push notifications, then an Android app that rings.
5. File outputs: `.xlsx`, `.docx`, `.pptx`.
6. Evals: a set of scripted tasks with a success rate, plus Keploy API tests.
