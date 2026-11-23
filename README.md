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
34 providers with official logos, one-click OpenRouter, or your own Claude Code. Keys are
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
| ✅ | Approvals that wait for you: calls and emails never happen without a yes | Web, desktop |
| ✅ | 34 model providers, keys checked live and encrypted (AES-256-GCM) | Web, desktop |
| ✅ | Connect with OpenRouter in one click (OAuth with PKCE) | Web |
| ✅ | Claude Code on your computer (experimental, opt-in) through an MCP bridge | Desktop |
| ✅ | Memory per Hugz, reading web pages, an outbox for approved emails | Server |
| ✅ | Animated onboarding: your name, what you do, and a starter team of Hugz for 9 professions | Web, desktop |
| ✅ | Native Qt/QML desktop app with animated splash, mascots and icon set | Linux |
| ✅ | Website with live demos, waitlist that saves to the database | Web |
| 🔜 | **Hugz Auto**: Light / Balanced / Smart routing with a model chip on every reply | |
| 🔜 | **Hugz Router**: practically unlimited free models from your own free accounts | [notes](docs/HUGZ_ROUTER.md) |
| 🔜 | One-click apps: Slack, Linear, Notion, GitHub, Google, your own n8n | |
| 🔜 | Voice, images and video: ElevenLabs, Higgsfield, fal, Replicate | |
| 🔜 | Folder access with permission, a browser of its own, scheduled Hugz | |
| 🔜 | Windows and macOS builds | |

The full checklist lives in [TASKS.md](TASKS.md).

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
- **Approvals hold the call.** `callUser` and `sendEmail` wait on the server until you tap Approve or Later. The same approval works for the web app, the desktop app, groups and Claude Code.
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
  src/app/api/              agents, chat, agent (native streaming), groups, keys, connect, mcp, approvals, waitlist
  src/lib/agent/            tools, prompts, group orchestration, approvals, MCP server
  src/lib/models.ts         provider registry built on src/lib/providers.json
  src/components/           chat, groups, New Hugz, Models, auth screens, mascot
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
