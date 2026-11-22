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
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Agents | Vercel AI SDK 7 (`streamText`, tools, tool approvals, `useChat`) |
| Models | `@ai-sdk/anthropic`, `@ai-sdk/openai`, `@ai-sdk/google`, `@openrouter/ai-sdk-provider` |
| Database | Postgres 18 (Docker) with Drizzle ORM |
| Landing page | Static HTML in `landing/`, served at `/` |

## Run it locally

Requirements: Node 22 or newer, Docker.

```bash
cd web
npm install
cp .env.example .env.local      # then add at least one model API key
npm run db:up                   # starts Postgres on port 5433
npm run db:push                 # creates the tables
npm run dev                     # http://localhost:3000 (landing) and /app
```

After editing `landing/index.html`, run `npm run landing:sync` to copy it into the app.

## Layout

```
landing/index.html          Landing page design source
web/src/app/app/            The app at /app
web/src/app/api/chat/       Agent endpoint: streams replies, runs tools, saves the chat
web/src/lib/agent/          Tools (tools.ts), prompts (prompts.ts), web reading (web.ts)
web/src/lib/models.ts       Model registry: "provider/model" ids, which keys are set
web/src/db/schema.ts        agents, chats, memories, outbox
web/src/components/         Sidebar, chat, incoming call, Mascot (+ eye motion)
```

## Next up

1. Sign-in (accounts per user) and Google connection for Gmail, Calendar and Sheets.
2. A worker with a queue and scheduler so Hugz run on their schedule without the app open.
3. The agent's own browser (Playwright or a hosted browser) with a live view in the chat.
4. Real calls: web push notifications, then an Android app that rings.
5. File outputs: `.xlsx`, `.docx`, `.pptx`.
6. Evals: a set of scripted tasks with a success rate, plus Keploy API tests.
