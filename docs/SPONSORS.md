# Homingo Hack Days partners: integration plan

Every partner shows in **Apps → Homingo Hack Days partners** (top of the list) and in the
"Powered by" strip at the top of the website. Partners with an official MCP server connect in one click.
Partners without one are placeholders until they ship one. As with every app, reading never asks;
anything that posts, moves, spends or changes something asks first.

Checked 3 December 2026 against each partner's own docs.

## Status

| Partner | What they give us | How Hugz connects | Status |
|---|---|---|---|
| **n8n** (automation) | 1 month n8n Cloud Pro per team (claim by 9 Dec) | Your own workflow's MCP Server Trigger link | ✅ Built |
| **Keploy** (testing) | Badges for the top 3 (team must star the repo) | 20 recorded API tests, `npm run test:api` | ✅ Built |
| **Olostep** (web data) | 5,000 credits; **"Best use of Olostep"** prize: $100 + 1M credits | Built into Hugz's web tools with the server key (scrapes, searches, answers, maps, batches, crawls, retrieve), plus the official MCP app for your own account | ✅ Built |
| **Crustdata** (agent data) | 5,000+ credits (~$1,500), valid until 6 Dec | Official MCP `https://mcp.crustdata.com/mcp`, one-click sign-in | ✅ App added |
| **Bitsbee Ops** (AI orchestration) | 2 months free (form) | Official MCP `https://api.homingo.co.in/ops/mcp`, one-click sign-in | ✅ App added |
| **Hooks by Bitsbee** (Instagram) | 1 month Pro, includes the MCP connector | Official MCP `https://api.homingo.co.in/mcp`, one-click sign-in | ✅ App added |
| **Cyberwave** (physical AI) | €50 credits via the Hack Days link; **"Best use of Cyberwave"** prize: €100 credits | Official MCP `https://mcp.cyberwave.com/mcp`, API key | ✅ App added |
| **Bitsbee Tree** (link in bio) | 2 months Pro | No MCP server yet | Placeholder |
| **Homingo Learn** (courses) | 2 AI-agent courses free | No MCP server yet | Placeholder |
| **.xyz** (domains) | Free .xyz for a year, top 350 after judging | No MCP server | Placeholder |

## What each partner adds to Hugz

Every partner is optional. Hugz does each of these jobs on its own; a partner makes it faster or richer when connected.

1. **Olostep: better reading and search** (prize track) ✅
   - With `OLOSTEP_API_KEY` set, `readWebpage`, `webSearch`, `webAnswer`, `siteMap`, `readPages` and `crawlSite` go through Olostep first. If Olostep fails or runs out of credits, Hugz uses its own engine (search, page reading with a real browser when needed, sitemaps, a robots.txt-respecting crawler).
   - Tested against the live API and with 11 offline cases against a fake Olostep server.
   - Starter Hugz "Price watcher": every morning, checks 5 product pages and messages you when one drops.
   - To qualify: post a short clip on LinkedIn or X and tag Olostep.
2. **Crustdata: people and company lookups**
   - Starter Hugz "Job scout" for the Student and Job seeker teams: every Monday, lists companies hiring for your role, with recent funding and the right person to write to. Drafting the email still asks first.
   - Starter Hugz "Lead finder" for the Founder and Sales teams.
   - Credits end 6 Dec, so record the demo clip before then.
3. **Bitsbee Ops: your phone as the remote**
   - A Hugz connected to Ops checks your Ops board on its schedule, picks up tasks you pinned from your phone, does them, and posts the report back.
   - Decisions you'd normally see as an approval card in Hugz can also go to Ops as one-tap cards.
   - Demo: pin "find 3 PG rooms under ₹9,000 near college" on the phone; a Hugz picks it up and reports.
4. **Hooks: Instagram on autopilot, with a yes first**
   - Creator team: a Hugz drafts the week's posts and captions, then schedules them in Hooks. Every schedule waits for your approval.
5. **Cyberwave: Hugz for the physical world** (prize track)
   - A Hugz reads a robot's camera frame and status from its digital twin on a schedule, and reports.
   - Any move or command always asks first.
   - Demo with Cyberwave's simulated twin (no hardware needed). Sign up through the Hack Days link for the €50 credits.
6. **n8n**: already works. Next: two ready-made workflow templates, "Save my receipts to Sheets" and "Post my Hugz report to Slack", linked from the n8n app.
7. **Keploy**: already works. Next: run the tests on every push with GitHub Actions, and star the Keploy repo (needed for the badges).
8. **Bitsbee Tree, Homingo Learn, .xyz**:
   - Placeholders now.
   - Tree: once it ships an API, a Hugz can keep your link-in-bio page in step with what you post.
   - .xyz: put the website on a hugz .xyz address if we win a domain.
   - Learn: link the "Build and ship an AI agent + MCP server" course from the README's credits.

## Order (deadline 6 Dec, 11:59 pm IST)

1. Done today: the apps above, the "Powered by" strip, and this plan.
2. ✅ Olostep inside every web tool, Hugz's own engine as the fallback, and the "Price watcher" starter.
3. Next: the "Job scout" starter on Crustdata. Credits run out on the 6th.
4. Next: the Cyberwave starter with a simulated twin. Prize track.
5. Next: the Bitsbee Ops demo flow.
6. Next: the Hooks starter for the Creator team.
7. If time is left: Keploy in GitHub Actions, and the n8n templates.

## Things only you can do

- Claim the codes on the Hack Days dashboard:
  - Crustdata
  - Hooks Pro
  - Bitsbee Tree Pro
  - the n8n coupon (by 9 Dec)
  - Homingo Learn
- Fill in the Bitsbee Ops form with your Hack Days email.
- Sign up to Cyberwave through the Hack Days link (bit.ly/4eQ4rK5).
- Get the Olostep promo code.
- Star github.com/keploy/keploy from the team account.
- After the demo: post on LinkedIn or X and tag Olostep, for its prize.
