# Hugz tasks

Tick a box when it's done (`- [x]`). Add new lines anywhere. Lines under **To decide** are still open questions.

Deadline: **6 Dec 2026, 11:59 pm IST** (public repo + README + demo video).

---

## Hugz principles (every change follows these)

1. **Free models first.** Get the best out of free models. Hugz gives people a new level of freedom: no bill, no server.
2. **Setup takes 2–3 clicks.** Get a key, paste it, done. Hugz works out the rest. Nothing confusing (not like OmniRoute).
3. **Hugz does it all on its own.** Sponsors and partners are optional extras. Nothing depends on them.
4. **Beautiful and simple.** Every screen is clear, calm and delightful. If it could confuse someone, it's not done.

## 🟢 Live board (3 Dec, Claude is working)

| ✅ Done today | 🔨 In progress | ⏭️ Up next |
|---|---|---|
| Hugz Auto: Light / Balanced / Smart, fallback, model chip, "Try a smarter model" (web + desktop) | Partner plan: `docs/SPONSORS.md` | Olostep inside reading and search + "Price watcher" starter (prize track) |
| HugzRoute with every OmniRoute provider it can call: 114 providers, 786 models, 211 free | | "Job scout" starter on Crustdata (credits end 6 Dec) |
| 127 providers and 700+ models across Hugz | | Cyberwave starter with a simulated twin (prize track) |
| Partner apps at the top of Apps: Olostep, Crustdata, Bitsbee Ops, Hooks (one-click sign-in), Cyberwave (key), n8n; Tree, Learn, .xyz as placeholders | | Bitsbee Ops demo flow, Hooks starter for creators |
| "Powered by" partner strip at the top of the website | | Live evals with a real model (needs a model key) |
| "Why Hugz": Dots, Muse, Grok Bot, Hermes on price; n8n shown as a partner | | Demo video + test account |
| Scheduler, Run now, Cloudflare cron Worker | | |
| Browser for Hugz, apps through official MCP servers | | |
| Evals 98/98, Keploy 20/20 | | |
| Repo is public: github.com/Shrujal00/hugz | | |

---

## Done

- [x] Website landing page with waitlist that saves emails
- [x] Accounts with email + password (Supabase), every user sees only their own Hugz
- [x] Data in Supabase: Hugz, chats, memories, outbox, groups, keys (cloud sync across web and desktop)
- [x] 34 model providers with official logos, keys checked live and stored encrypted
- [x] Connect with OpenRouter (one click)
- [x] Claude Code mode (experimental, desktop): uses the user's own signed-in `claude` app
- [x] Approvals that wait for you: calls and emails need a yes before they happen
- [x] New Hugz sheet: name, shape, colour, "Surprise me", edit later (web + desktop)
- [x] Group chats: tag Hugz with @name, Hugz hand work to each other (web + desktop)
- [x] Qt/QML desktop app: splash, sign-in, chat, groups, Models, New Hugz
- [x] Account menu at the bottom of the sidebar (Models, Keyboard shortcuts, Log out)
- [x] Hugz icon set, used across the desktop app
- [x] Smooth shape and colour switching animation in New Hugz

---

## Desktop app (Qt)

- [x] Connect with OpenRouter in the desktop Models screen (one click, PKCE, browser loopback)
- [x] Claude Code mode in the desktop app — Models → "Use your Claude plan": finds the `claude` CLI, signs in, then every Hugz thinks with Claude Code on your Pro/Max plan. Only Hugz tools (over MCP), no shell or file access; approvals and memory the same; chats saved
- [x] Pick a model per Hugz from the chat header (Auto by default)
- [ ] Install into the Omarchy launcher (`desktop/bin/install`, asks for your password)
- [x] Windows build — built and tested in CI on every push (windeployqt, download from the run)
- [x] macOS build — built and tested in CI on every push (macdeployqt .dmg, download from the run)
- [x] Remove the old Tauri app and the web/desktop-ui build

## First-time experience and onboarding

- [x] Animated onboarding: Hugz introduces itself, asks your name and what you do (web + desktop)
- [x] Profession presets that set up a starter team of Hugz (keep or skip each one; jobs and schedules preset)
  - [x] Marketer: Content, Creatives, Campaigns, Community
  - [x] Recruiter: Sourcing, Candidate inbox, Scorecards, Follow-ups
  - [x] Manager: Standups, 1:1s, Status report, Inbox
  - [x] Founder: Investors, Customers, Hiring, Finance
  - [x] Job seeker: Job hunt, Applications, Follow-ups, Interviews ("Hugz finds the jobs and hands you interviews")
    - Default: each application waits for your yes. If you ask for auto-apply, a setting lets Hugz apply on its own
    - [ ] Uses the auto-apply tools the team already has (to connect: what they are and how they're called)
    - Calls you for logins and CAPTCHAs; respects each job site's rules (some, like LinkedIn, forbid automated applying)
  - [x] Student: Learn anything, Flashcards, Quiz maker, Caffeine time, Deadlines, Internships
    - More ideas for later: Notes summariser (lecture notes or recordings into one page), Doubt solver (snap a photo of a question), Study planner (Pomodoro sessions around your timetable), Group project helper (splits tasks, chases teammates), Scholarships (finds them, fills forms with you), Assignment coach (explains and checks, doesn't write it for you)
  - [x] Office worker: Inbox, Meetings, Expenses, Reports
  - [x] Freelancer: Invoices, Clients, Taxes, Portfolio
  - [x] Parent: School, Family calendar, Bills, Groceries
- [x] Make each starter Hugz really do its job (needs connections, scheduler, browser) — schedule, web, browser and files work today; each Hugz shows "How I'll do this" with optional apps to connect and what's still coming (Gmail, Calendar)
- [x] Suggest connections for each profession ("Picked for you" at the top of Apps, with why)
- [x] Edit your name, profession and "about you" later in Settings — click your name at the bottom of the sidebar (You tab, with defaults)
- [x] To decide: which personal details we ask for, and which can be skipped — only a first name; profession and "about you" are optional; never phone, address or ID. All editable in Settings → You

## Connections (one click for everyone)

- [x] Slack (official MCP, token from your Slack app)
- [x] Linear (official MCP, one-click sign-in)
- [x] Notion (official MCP, one-click sign-in)
- [x] GitHub (official MCP, token)
- [ ] Google Calendar
- [ ] Google Drive / Sheets
- [ ] Gmail (needs Google's security review for real users; up to 100 test users before that)
- [x] Decided: use each app's official MCP server (no custom code per app)
- [x] Decided: every app, partner and browsing action that writes, posts, submits or buys asks first; reading never asks

## Local folder access (desktop)

- [x] Grant one folder by default, more only when you add them (`~/Hugz`; Account menu → Your folders)
- [x] Reading shows as a line in the chat
- [x] Writing, renaming and deleting ask first (approval card with a preview; deleting moves to the trash)
- [x] Sidebar shows when a Hugz is working in your files, with a preview of what it touched
- [x] To decide: allow "always allow writes in this folder" once you trust a Hugz? — Yes, opt-in per folder ("Trust"), off by default

## Creative powers (voice, images, video)

Connected through each provider's hosted MCP server where one exists. The user connects their own account in one click.

- [x] ElevenLabs (connect in Apps): voice (read replies aloud, voice notes, calls with a real voice), sound effects, music
  - Hosted MCP: `api.elevenlabs.io/v1/mcp` (their local server was retired in Aug 2026). Check which tools it really exposes: the docs mainly list agent tools
- [x] Higgsfield (connect in Apps, one-click sign-in): image and video generation (Sora, Veo, Kling and 30+ models), hosted MCP `mcp.higgsfield.ai/mcp`
- [x] fal.ai (connect in Apps): image, video and audio models, hosted MCP `mcp.fal.ai/mcp` (check which endpoint is current)
- [x] Replicate (connect in Apps): thousands of open models, hosted MCP `mcp.replicate.com`
- [x] Runway: video, hosted MCP reported at `mcp.runwayml.com/mcp` (sources conflict: check it still exists) — exists (OAuth), added to Apps
- [x] Also look at: Luma (no MCP found yet), Kling, Suno / Udio (music), Ideogram and Recraft (images with text), Stability, Black Forest Labs (Flux), HeyGen (talking avatars) — checked 3 Dec: HeyGen, Ideogram, Recraft (OAuth) and Stability (API key) have hosted MCP servers and are in Apps. No hosted MCP yet from Luma, Kling, Suno, Udio or Black Forest Labs
- [x] Show generated images, audio and video right in the chat, with download (images open full size)
- [x] Spending: generations cost credits on the user's account, so every generation asks first
- [x] Website: "Creative powers" section

## Browsing

- [x] Give Hugz a browser (Playwright + Chrome on the server, or any Chrome DevTools URL via `BROWSER_CDP_URL`, e.g. Cloudflare Browser Rendering)
- [x] Watch and take over the browser (status line, screenshot preview, "Take over in your browser")
- [x] Call the user for logins, CAPTCHAs and payments (never get around them)
- [x] To decide: reading pages only, or logged-in sessions too — reading and browsing on its own; for a login the Hugz calls you and you sign in yourself in the live view. Hugz never stores passwords

## Hugz router (free, practically unlimited models)

Design notes: `docs/HUGZ_ROUTER.md` (OmniRoute deep dive)

- [x] Deep dive OmniRoute: what to keep, what to drop
- [x] Small `router/` package in Rust, no dashboard: `/v1/chat/completions` (streaming), `/v1/models`, `/v1/status`, `/health`, private token
- [x] Free-tier catalog: 8 providers, tool-calling models only, built from models.dev (`npm run catalog`)
- [x] Fallback and error handling (rate limit, bad key, out of credits, unsupported model, context too long, provider down)
- [x] Quota tracking per provider (requests and tokens, per minute/day/month window, streams included)
- [x] Several keys per provider, used in turn
- [x] Keys entered only in the Hugz app, pushed to the router as secrets — done another way: every free provider from the router catalog is now in the Hugz app itself (68 providers, 44 free, 255 free models), so keys go in the app and Hugz routes them. Deploying the router stays optional
- [x] Host: Cloudflare Workers (free) — passes locally; deploy and check the 10 ms CPU limit on a real account — live on a real account; 190 KiB, 4 ms startup, median 4 ms CPU per request (only fresh instances go over 10 ms, none were stopped). Catalog now parsed once per instance
- [x] Cloudflare Workers AI as a built-in free provider in HugzRoute: no key at all (uses the Worker's AI binding, 10,000 free neurons a day), 8 tool-calling models, tools and streaming work, paid-only models skipped, daily limit handled
- [x] Host fallback: Vercel, then Render, then any Node host — decided: the router uses Cloudflare-only bindings (D1), so the fallback is Hugz itself (every free provider routes inside the app with no router) or `router/bin/local` on your own computer
- [x] Optional: run the router on the user's own computer — `router/bin/local`: keys in one file, prints the link and token to paste
- [x] "Hugz Router" provider in Settings → Models (paste link + token)
- [x] Pin favourite models (decided: yes, "auto" stays available) — star them in Settings → Models; Auto tries them first
- [x] Check small aggregators online: include NaraRouter and BazaarLink (free-only); skip LLM7, BluesMinds, api.airforce
- [x] Free or paid is the user's choice, switchable anytime and anywhere (per Hugz, per chat, everything); never forced — Free only (default) / Free first / Any, in Settings and per Hugz in the header
- Note: lightweight first; no borrowed logins from other apps and no "stealth" mode

## Running jobs (Hugz that work on a schedule)

- [x] Scheduler: run Hugz at their set times (for example every Monday 9:00)
- [x] A worker that runs scheduled Hugz while your laptop is closed (Cloudflare cron Worker in `cron/`)
- [x] Results and anything that needs you show up in the chat
- [x] Save Hugz setup as a `hugz.yaml` in the user's own GitHub (optional) — Settings → You → Export / Import (every Hugz, jobs, schedules, groups, defaults; never keys or chats). Put the file in GitHub by hand or ask a Hugz with GitHub connected
- [x] Decided: a Cloudflare Worker cron wakes the Hugz server every minute; the server runs the Hugz
- Note: GitHub Actions is meant for building software, so running Hugz jobs there could get accounts flagged

## Data and memory

- [x] Watch Supabase limits (free: 500 MB, 50K users; Pro $25: 8 GB, 100K users) — `npm run usage` (3 Dec: 12 MB, 7 users)
- [x] Better long-term memory (facts that change over time), maybe HydraDB — `remember` replaces an old fact when it changes; no extra service needed
- [x] To decide: is a memory upgrade needed for the hackathon? — No. Facts that replace old facts is enough

## Website

- [x] New sections: Make your own Hugz, Hugz that work together, Any model (Light / Balanced / Smart), More powers, Made for you
- [x] Creative powers section (voice, images, video)
- [x] Split the website into files: one file per section, plus styles and scripts (built into one page)
- [x] Website live on Cloudflare (free): https://hugz.cloudhostapp.workers.dev — `site/` Worker serves the pages and languages, waitlist in D1, video with range requests
- [ ] Later: move the website to React components
- [x] Say "Works with your n8n" until n8n licensing is confirmed (bundling n8n needs their paid Embed deal; ask license@n8n.io)

## Polish (everything refined 100%)

- [x] Walk through every screen on the web (desktop and phone widths) and fix the rough edges — fixed: phone chat header overflow, no account menu on phones, You tab showing the Models footer, cut-off "Get free key" labels
- [ ] Same walk-through for the desktop app
- [x] Mascots move differently per state: idle, working, waiting, needs you, done
- [x] Eyes show mood: looking down while working, wide when blocked, happy when done (plus sleepy between runs, worried when stuck)
- [x] Hover a Hugz in the sidebar to see what it's doing right now (peek card: state, last result, last and next run)
- [x] Sidebar animations (better than Grok Bot): live state line, pulsing dot when working or waiting on you, active marker, hover lift
- [x] Settings beyond Models in the account menu (add as they come) — two-row account footer: you, then Models / Apps / Log out

## Models

- [x] Later: recommend light models (Hugz is for errands, not coding) — Auto picks Light for quick errands and only goes up when the job needs it; tier dots in the model picker

## Hackathon submission

- [ ] Demo video with made-up data only (no real names, emails or messages)
- [x] A test account for the demo (your real email shows in the account menu) — Maya, maya@hugz.dev, `node scripts/demo-account.mjs`, password in `.env.local`
- [x] Public GitHub repo (https://github.com/Shrujal00/hugz)
- [x] README with screenshots, setup steps and what works
- [x] Evals: scripted tasks with a success rate (`npm run eval`, `npm run eval:live`)
- [x] Keploy API tests (hackathon partner): `web/keploy/`, `npm run test:api`
- [x] Commit the work so far

---

## Ideas and notes

- (add here)

---

## Translation (last)

- [x] Website: "Hugz speaks your language" section (48 languages, spots your browser's language)
- [ ] App in your language (web + desktop): every visible string translated, following your system or browser language automatically
  - Target: the standard 40 to 50 languages SaaS apps ship (English, Hindi, Hinglish, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu, Spanish, French, German, Portuguese, Italian, Dutch, Polish, Turkish, Russian, Ukrainian, Arabic, Hebrew, Persian, Chinese (Simplified and Traditional), Japanese, Korean, Vietnamese, Thai, Indonesian, Malay, Filipino, Swedish, Norwegian, Danish, Finnish, Czech, Romanian, Hungarian, Greek, Bulgarian, Croatian, Slovak, Swahili, Nepali, Sinhala)
  - Desktop: `qsTr()` strings to `src/i18n/<code>.json` (the Omarchy way); right-to-left layout for Arabic, Hebrew, Persian and Urdu
  - Web: one message file per language; dates and numbers through the locale
  - Generate the first drafts with a model, then have native speakers check the big ones
- [x] Website in your language: a version per language, picked automatically from the browser, with a switcher — `/hi` etc., picked from the browser on first visit, language menu in the footer, choice remembered. Hindi done by hand
- [ ] Fill the other 45 website languages: add one free key (Gemini or Groq) to `web/.env.local`, run `npm run landing:translate`, then `npm run landing:build`. Have native speakers check the big ones
- [x] Hugz always replies in the language you write in (works today through the model; add it to every prompt so it never slips)
