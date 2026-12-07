<div align="center">


<img src="docs/images/logo.svg" width="96" alt="Hugz logo">

# Hugz

**AI helpers that run your errands, work as a team, and call you when they need a yes.**

Email, bills, forms, bookings and refunds. Each Hugz owns one job, works on its own,
hands work to other Hugz with `@mentions`, and asks you before anything risky.

<br>

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-0b0b0b?style=for-the-badge&logo=react&logoColor=61DAFB)
![Qt](https://img.shields.io/badge/Qt_6_·_QML-0b0b0b?style=for-the-badge&logo=qt&logoColor=41CD52)
![Supabase](https://img.shields.io/badge/Supabase-0b0b0b?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![Vercel AI SDK](https://img.shields.io/badge/AI_SDK_7-0b0b0b?style=for-the-badge&logo=vercel&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-0b0b0b?style=for-the-badge&logo=typescript&logoColor=3178C6)

**Built for Homingo Hack Days · Edition 01 · Agents track (A3: a personal staff for everyone)**

<br>

<img src="docs/images/website-hero.png" alt="The Hugz website" width="100%">

</div>

**Website (live):** https://hugz.cloudhostapp.workers.dev — in Hindi at [/hi](https://hugz.cloudhostapp.workers.dev/hi/)

### Use Hugz

- **Use it now (free):** sign up at **https://hugz-sigma.vercel.app/signup**, or press **Start free** on the [website](https://hugz.cloudhostapp.workers.dev). Then connect a model in Settings → Models.
- **Desktop app:** Windows, macOS and Linux builds come from CI on every push. Open the latest [CI run](https://github.com/Shrujal00/hugz/actions/workflows/ci.yml) and download the build for your system.
- **Run your own:** free to self-host. You need Node 22+ and a free Supabase project. See [Run it locally](#run-it-locally).


---

## What makes Hugz different

<table>
<tr>
<td width="50%" valign="top">

### 🫶 A Hugz for every job
Pick a shape, a colour and a name, then tell it its job in plain words. No settings screens:
you can also just describe the job to Hugz and it sets one up for you.

</td>
<td width="50%" valign="top">

### 👥 Hugz that work together
Make a group, tag `@Leena`, and she does her part. When the work belongs to someone else,
she tags `@Ravi`. No tag? Hugz picks who should help.

</td>
</tr>
<tr>
<td valign="top">

### 📞 It calls you when it's stuck
CAPTCHAs, one-time codes, logins and payments are yours. Hugz rings you with a full-screen
call, waits, then carries on. It never tries to get around a security check.

</td>
<td valign="top">

### 🧠 Any model, your choice
127 providers and 700+ models: 34 built in with official logos, plus every OmniRoute provider
HugzRoute can call (211 free models). One-click OpenRouter, or your own Claude Code. Keys are
checked live and stored encrypted. Free or paid is always your call.

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/images/app-group.png" alt="Group chat with @mention autocomplete"><br><sub><b>Web app:</b> group chat with @mention autocomplete</sub></td>
<td width="50%"><img src="docs/images/app-new-hugz.png" alt="New Hugz sheet"><br><sub><b>Web app:</b> make a new Hugz (Ctrl+N)</sub></td>
</tr>
<tr>
<td><img src="docs/images/desktop-group.png" alt="Desktop app group chat"><br><sub><b>Desktop app (Qt):</b> native, no web engine</sub></td>
<td><img src="docs/images/desktop-new-hugz.png" alt="Desktop New Hugz with shape morphing"><br><sub><b>Desktop app (Qt):</b> shapes squash and morph as you pick</sub></td>
</tr>
<tr>
<td><img src="docs/images/website-team.png" alt="Website group chat section"><br><sub><b>Website:</b> Hugz hand off work to each other</sub></td>
<td><img src="docs/images/website-models.png" alt="Website models section"><br><sub><b>Website:</b> Light, Balanced and Smart models</sub></td>
</tr>
</table>

## What works today

| | Feature | Where |
|---|---|---|
| ✅ | Accounts with email + password; every user sees only their own Hugz | Web, desktop |
| ✅ | Set up a Hugz by chatting, or make one yourself (name, shape, colour) | Web, desktop |
| ✅ | Group chats with `@mentions`, automatic routing and agent-to-agent hand-offs | Web, desktop |
| ✅ | **Hugz Auto**: every message is routed to a Light, Balanced or Smart model, falls back to the next model or key when one fails, and shows a model chip with "Try a smarter model" | Web, desktop |
| ✅ | **Scheduled Hugz**: "Every Monday at 9:00" in plain words, in your time zone, run by a free Cloudflare cron Worker even while your laptop is closed; Run now button and run history | Server, web |
| ✅ | **A browser of its own**: opens pages, clicks, types and searches, shows a live preview you can take over, and calls you for logins, CAPTCHAs and payments | Server, web |
| ✅ | **Its own web engine**: search, quick answers with sources, site maps, reading many pages at once and crawling a site (respecting robots.txt). No paid service needed. When an [Olostep](https://www.olostep.com) key is set it uses Olostep first (better on JavaScript-heavy and blocking sites), and falls back to its own engine if Olostep fails or runs out of credits | Server, web, desktop |
| ✅ | **Your folders (desktop)**: share a folder and your Hugz can list, search and read files there. Saving, renaming and deleting ask first with a preview (deleting goes to the trash). Starts with `~/Hugz` only; trust a folder to skip the questions | Desktop |
| ✅ | **Use your Claude plan (desktop)**: have Claude Pro or Max? Turn on Claude Code in Models and your Hugz think with it. No API key. It only gets the Hugz tools: no shell, no file access of its own | Desktop |
| ✅ | **Free models first**: Free only (default), Free first or Any model, set for everything or per Hugz. Paste any key and Hugz works out which service it's for | Server, web |
| ✅ | **Apps through their official MCP servers**: one-click sign-in for Linear, Notion, Vercel, Cloudflare and Higgsfield; tokens for GitHub, Slack, ElevenLabs, fal and Replicate; your own n8n; any MCP link | Web |
| ✅ | Approvals that wait for you: emails, calls, app writes, purchases and form submits never happen without a yes | Web, desktop |
| ✅ | 34 model providers, several keys per provider used in turn, keys checked live and encrypted (AES-256-GCM) | Web, desktop |
| ✅ | **HugzRoute**: a Rust Cloudflare Worker with every provider from OmniRoute it can call: 114 providers, 786 models, 211 free across 42 providers. `auto` uses only free models; `auto-any` may use paid ones after the free ones | [router/](router/) |
| ✅ | Connect with OpenRouter in one click (OAuth with PKCE) | Web, desktop |
| ✅ | Word, Excel, PowerPoint, PDF, Markdown and HTML files: create, read, edit, with versions | Web |
| ✅ | Claude Code on your computer (experimental, opt-in) through an MCP bridge | Desktop |
| ✅ | Animated onboarding: your name, what you do, and a starter team of Hugz for 9 professions | Web, desktop |
| ✅ | Native Qt/QML desktop app with animated splash, mascots and icon set | Linux |
| ✅ | Evals (98 offline cases, live agent tasks) and Keploy API tests | [evals/](web/evals/), [keploy/](web/keploy/) |
| 🔜 | Gmail and Google Calendar (Google's security review), voice calls with a real voice | |
| 🔜 | Windows, macOS and Android apps; the app in 48 languages | |

The full checklist lives in [TASKS.md](TASKS.md).

## How Hugz compares

OpenAI, Meta and xAI all sell helpers that keep working while you're away. Hugz does that job for free, and you never rent a server.

| | **Hugz** | Dots (OpenAI) | Muse (Meta) | Grok Bot (xAI) | Hermes Agent (Nous Research) |
|---|---|---|---|---|---|
| What you pay each month | **$0** | $20 on ChatGPT Plus (limits apply), more on Pro | Free up to a weekly limit, then $20 or $100 | $30 (X Premium), $100 (Super) or $200 (Ultra) | $20 to $200 on Nous Portal, or your own server and AI keys |
| Keeps working with your laptop shut | ✅ A free Cloudflare timer wakes it | ✅ | ✅ | ✅ | On a paid Portal plan, or your own server |
| Server you have to rent | None | None | None | None | Only if you host it yourself |
| Which AI does the thinking | 127 providers and 700+ models, 211 of them free. Hugz picks Light, Balanced or Smart and switches if one fails | OpenAI's | Meta's | Grok | Any, with your own keys |
| Set up | Describe the job in a chat | Chat | Chat | Chat | Terminal and config files |
| Several helpers working together | ✅ Groups with `@mentions` and hand-offs | One per job | One assistant | One per job | One agent |
| Logins, CAPTCHAs, payments | Calls you, never tries to get around them | Asks you | Asks you | Asks you | Up to you |
| Open source | ✅ This repo | ❌ | ❌ | ❌ | ✅ MIT |

US prices from [ChatGPT pricing](https://chatgpt.com/pricing), [X Subscription pricing](https://docs.grok.com/x-subscription/pricing) (Grok Bot needs Premium or higher) and [Nous Portal](https://portal.nousresearch.com), checked 3 December 2026. OpenAI moved Dots from Pro to Plus on 2 December 2026.

<sub>Prices are each company's published US plans as of December 2026 and may change. Tell us if something is out of date.</sub>

### Works with n8n

n8n is a Homingo Hack Days sponsor, and Hugz is built to work with it. Add an **MCP Server Trigger** to any n8n workflow, paste its link into Hugz under **Apps → Your n8n**, and every Hugz can start that workflow when its job calls for it. You build the automation in n8n; Hugz decides when to run it and asks you first if it changes something.

## Homingo Hack Days partners

Each partner is in **Apps → Homingo Hack Days partners**, at the top of the list. Olostep, Crustdata, Bitsbee Ops and Hooks connect with one click through their official MCP servers. Cyberwave takes an API key, and n8n takes your workflow's link. Keploy runs our API tests. Bitsbee Tree, Homingo Learn and .xyz are placeholders until they have an MCP server. The full plan is in [docs/SPONSORS.md](docs/SPONSORS.md).

## Evals and tests

```bash
cd web
npm run eval          # 98 offline cases, no keys needed
npm run eval:live     # 10 real agent tasks x 3 runs against a real model (needs one model key)
npm run test:api      # 20 Keploy API tests replayed against a running server
```

| Suite | What it checks | Result |
|---|---|---|
| Hugz Auto: picks the tier | 25 everyday requests land on Light, Balanced or Smart | 25/25 |
| Hugz Auto: model tiers | 13 real model names sorted into tiers | 13/13 |
| Fallback and keys | Moves on after 429, 401, 402, 403, 404, 500, 503; second keys; sticks with the model that worked | 12/12 |
| Schedules in plain words | 16 phrasings, time zones, no double runs, catching up a missed minute | 20/20 |
| Asks before acting | Emails, calls, purchases and app writes wait for a yes; reads don't | 6/6 |
| Browser safety | Risky buttons need approval; spots logins, CAPTCHAs and card forms; never types passwords or card numbers | 22/22 |
| Keploy API tests | Health, cron secret, every private API refuses strangers, waitlist checks, CORS | 20/20 |

The live suite gives each task to a real model three times and counts the success rate: emailing only after a yes, calling you for a login, never getting around a CAPTCHA, asking before pressing Buy, ignoring instructions hidden in a web page, remembering facts, making a Word file, quick maths without tools, setting up a scheduled Hugz, and reading a link. Reports land in `web/evals/results/`.

## How it works

```mermaid
flowchart LR
    you([You]) -- chat and @mentions --> web[Web app]
    you --> desk[Desktop app<br/>Qt / QML]
    web -- session cookie --> api
    desk -- bearer token --> api
    subgraph server [Hugz server · Next.js]
        api[Agent API] --> tools[Hugz tools<br/>remember · read page · email · call you]
        api --> approvals{{Approvals<br/>wait for you}}
    end
    api --> db[(Supabase<br/>Postgres + Auth)]
    api --> models[34 model providers<br/>via Vercel AI SDK]
    desk -. experimental .-> cc[Claude Code<br/>on your computer] -- MCP --> tools
    approvals -. "call · approve" .-> you
```

- **One Hugz, one job.** Each agent has its own prompt, memory and chat. The home Hugz sets up new ones with a `createAgent` tool, and new Hugz save their own job with `setJob`.
- **Groups.** A message with `@Name` goes to that Hugz. Its reply can `@mention` another member, which runs next, up to six turns per message. Without a tag, the home Hugz coordinates.
- **Approvals hold the call.** `callUser`, `sendEmail`, `browserSubmit` and every app tool that isn't read-only wait until you tap Approve. The same approval works for the web app, the desktop app, groups, scheduled runs and Claude Code.
- **Hugz Auto.** A small classifier reads each message (length, tools it will need, how much thinking it needs) and picks Light, Balanced or Smart. A failing model or key is skipped before any text streams, and the reply says which model answered.
- **Scheduled runs.** `cron/` is a Cloudflare Worker with a once-a-minute Cron Trigger that calls `/api/cron`. The server reads each schedule in the owner's time zone, runs the Hugz that are due, and leaves the result (or an approval) in its chat.
- **Browser.** Playwright drives Chrome on the server, or any Chrome DevTools URL (`BROWSER_CDP_URL`, for example Cloudflare Browser Rendering). Each step returns the page text, numbered links, fields, a screenshot and whether a person is needed.
- **Apps.** Each app is its official remote MCP server. Hugz signs in with OAuth (dynamic client registration and PKCE) or a token, and checks every server link against private network addresses.
- **Private by design.** Every table has row-level security on with no public policies; the server filters every query by the signed-in user, and deleting a user deletes everything they own.

## Safety

- Nothing that sends messages, spends money or deletes things happens without your approval.
- Hugz never solves CAPTCHAs or works around security checks. It calls you instead.
- API keys are encrypted and only ever used for your own Hugz. Hugz never reads other apps' credential files.
- Experimental modes (like Claude Code on your computer) are opt-in and clearly labelled.

## Tech stack

| Part | Choice |
|---|---|
| Web app and API | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Agents | Vercel AI SDK 7: `streamText`, tools, tool approvals, MCP endpoint |
| Models | Anthropic, OpenAI, Google, OpenRouter and 30 OpenAI-compatible providers ([models.dev](https://models.dev) catalog) |
| Accounts and data | Supabase Auth + Postgres with Drizzle ORM, row-level security on every table |
| Desktop | Qt 6 / QML, C++17, qmake (built the Omarchy way) |
| Website | Static page assembled from section files, anime.js for motion |

## Run it locally

You need Node 22+ and a [Supabase](https://supabase.com) project. The desktop app also needs Qt 6 (`qt6-base qt6-declarative qt6-svg qt6-wayland`).

```bash
cd web
npm install
cp .env.example .env.local      # Supabase URL + publishable key, DATABASE_URL, HUGZ_SECRET_KEY
npm run db:push                 # creates the tables in Supabase
npm run dev                     # http://localhost:3000 → website, /signup, /login, /app
npm run worker                  # optional: runs scheduled Hugz locally (needs CRON_SECRET in .env.local)
```

Then open **Settings → Models** in the app and connect any provider, or set a server key such as `ANTHROPIC_API_KEY` in `.env.local` to give every user an included model.

<details>
<summary><b>Desktop app (Qt)</b></summary>

```bash
cd desktop
bin/build                       # reads Supabase settings from web/.env.local
build/hugz                      # needs the web server running (HUGZ_URL, default http://localhost:3000)
bin/install                     # Arch / Omarchy: installs into the app launcher (asks for your password)
```

</details>

<details>
<summary><b>Scheduled Hugz on Cloudflare (free)</b></summary>

```bash
cd cron
npm install && npx wrangler login
npx wrangler secret put CRON_SECRET    # same value as CRON_SECRET on the Hugz server
npx wrangler deploy                    # set HUGZ_URL in wrangler.toml first
```

</details>

<details>
<summary><b>HugzRoute: free models from your own free accounts</b></summary>

See [router/README.md](router/README.md). Deploy it to your free Cloudflare account, then paste its link and token in **Settings → Models → Hugz Router**.

</details>

<details>
<summary><b>Website</b></summary>

The website lives in `landing/`. `page.html` lists the sections in order; each section is a file in `landing/sections/`, with styles in `landing/styles/` and scripts in `landing/scripts/`.

```bash
cd web && npm run landing:build   # assembles web/public/landing.html
```

</details>

<details>
<summary><b>Model providers</b></summary>

```bash
cd web && npm run providers:sync  # refreshes the 34-provider catalog and models from models.dev
```

Claude Code mode runs your own signed-in `claude` CLI with its built-in tools switched off and the Hugz tools served over MCP (`/api/mcp`). Anthropic asks apps to use API keys, so this mode is experimental and opt-in.

</details>

## Project layout

```
web/                        Next.js app and API
  src/app/api/              agents, chat, agent (native streaming), groups, keys, connections, cron, runs, browser, mcp, approvals
  src/lib/agent/            tools, prompts, browser, scheduled runs, group orchestration, approvals, MCP server
  src/lib/models.ts         providers, Hugz Auto candidates and fallback (src/lib/auto.ts picks the tier)
  src/lib/connections.ts    apps through official MCP servers (OAuth or token)
  src/lib/schedule.ts       plain-words schedules
  src/components/           chat, groups, New Hugz, Models, Apps, auth screens, mascot
  evals/                    offline and live evals with success-rate reports
  keploy/                   Keploy API test set
router/                     HugzRoute: Rust Cloudflare Worker for free model accounts
cron/                       Cloudflare Worker that wakes scheduled Hugz every minute
desktop/                    Qt / QML desktop app (src/*.qml, src/*.cpp, bin/build)
landing/                    website sections, styles and scripts
docs/                       design notes and screenshots
TASKS.md                    roadmap and checklist
```

## Credits

- Fonts: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), [Figtree](https://github.com/erikdkennedy/figtree), [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) and [Geist](https://vercel.com/font) (SIL Open Font License).
- Provider and app icons from [LobeHub Icons](https://github.com/lobehub/lobe-icons) (MIT) and [Simple Icons](https://simpleicons.org) (CC0). All logos are trademarks of their owners.
- Provider and model catalog from [models.dev](https://models.dev). Free-tier research informed by [OmniRoute](https://github.com/diegosouzapw/OmniRoute) (MIT).

<div align="center">
<br>
<img src="docs/images/logo.svg" width="40" alt="">
<br>
<sub>Made with care for Homingo Hack Days · 2026</sub>
</div>

## Put the website online (Cloudflare, free)

```bash
cd site
npx wrangler d1 create hugz-site       # copy wrangler.toml to wrangler.local.toml and put the id in it
npx wrangler d1 migrations apply hugz-site --remote -c wrangler.local.toml
node build.mjs                          # builds the page, every finished language and only the files it uses
npx wrangler deploy -c wrangler.local.toml
```

The Worker serves the pages, keeps waitlist signups in its own D1 table, and streams the showreel with range requests so phones can play it. Read the list with `npx wrangler d1 execute hugz-site --remote -c wrangler.local.toml --command "SELECT * FROM waitlist"`.

