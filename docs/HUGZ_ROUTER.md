# Hugz Router — notes from the OmniRoute deep dive

Status: **router built** in `router/` (Rust, Cloudflare Worker, D1). Tested locally: 14 unit tests and 23 end-to-end scenarios. Not yet deployed to Cloudflare or connected inside Hugz.

## What OmniRoute is, inside

- Source: [cheaperinference/OmniRoute](https://github.com/diegosouzapw/OmniRoute), MIT. About 1.1 GB checked out. The routing core is `open-sse/` (about 2,300 files).
- One OpenAI-compatible endpoint, `/v1/chat/completions`, in front of about 390 providers, with automatic fallback.
- The parts that matter for Hugz:
  - **Free-tier catalog** (`open-sse/config/freeModelCatalog.data.ts`): 465 hand-curated entries. Each one has its free type (monthly, daily, one-time credit, keyless), a documented token budget, and a **terms verdict** (`ok`, `caution`, `ambiguous`, `avoid`).
  - **Error handling and fallback** (`services/accountFallback.ts`, about 2,800 lines). It reads each error and decides what to do:
    - rate limit → cool down that key (honouring Retry-After)
    - bad key → disable it
    - credits used up → park it until the quota resets
    - model not supported → skip that model
    - prompt too long → move to a model with a bigger context window
    - provider down → circuit breaker, then a test request after 60 s
  - **Key rotation** (`services/apiKeyRotator.ts`): several keys per provider, used in turn.
  - **"auto" model** (`services/autoCombo/`): scores every candidate on quota left, health, cost, speed, task fit and stability. It also tries a random option 5% of the time to keep learning.
- The parts Hugz does **not** want:
  - **Dashboard**: the web UI, i18n, Electron app, analytics and leaderboards.
  - **Web scrapers** that pose as consumer sites: `chatgpt-web`, `claude-web`, `gemini-web`, `grok-web`, `deepseek-web`, `duckduckgo-web`, `perplexity-web`, `huggingchat`, `lmarena`, `t3-web`.
  - **Borrowed logins** from other apps: `kiro`, `antigravity`/`agy`, `cursor`, `codex`, `qoder`, `xkiro`, Copilot.
  - **Stealth**: TLS fingerprint spoofing and a MITM proxy.
  - **Extras**:
    - prompt compression (RTK, Caveman, LLMLingua ONNX)
    - semantic cache
    - memory
    - A2A and 110 MCP tools
    - image, video and audio generation
    - batch APIs
    - 22 routing strategies

## Free tiers worth using (OmniRoute's own data, "avoid" and scrapers removed)

Monthly budgets as documented by the providers. **Caution** means the provider's terms have conditions, usually personal or prototype use, which fits "each user brings their own account".

| Provider | Free type | Documented budget | Terms |
|---|---|---|---|
| Mistral | monthly | ~1B tokens | caution |
| Groq | daily | ~6M/month (per-model caps) | caution |
| SambaNova | daily | ~6M/month | caution |
| Cloudflare Workers AI | daily | ~30M/month | caution |
| Cohere | monthly | ~0.8M | caution |
| OpenRouter (free models) | daily | ~1.2M/month | caution |
| Hugging Face | monthly | ~0.2M | caution |
| Gemini (AI Studio) | rate-limited, no token cap | — | caution |
| NVIDIA NIM | rate-limited, no token cap | — | caution |
| Cerebras, DeepSeek, Hyperbolic, Nebius, Scaleway | one-time signup credit | — | ok / caution |

Small aggregators, checked online on 2026-11-23:

| Aggregator | Verdict | Why |
|---|---|---|
| NaraRouter (PT Nara Pemecut Digital, Indonesia) | include, after a sign-up check | Named company; 7M tokens/day, 15 req/min. The free plan showed "Out of stock". |
| BazaarLink (Taiwan) | include, free-only | Documented `auto:free` (~130–150 req/day). Bills at paid rates after the free quota if a balance exists. |
| LLM7.io | skip | Operator unnamed; its own terms say "educational and research-oriented". |
| BluesMinds | skip | Small free plan, catalog keeps changing, terms ambiguous. |
| api.airforce | skip | Disputed "free" wording, instability reports; domain flagged by a security vendor. |
- Not every free model supports **tool calling**, which every Hugz needs. Filter with models.dev's `tool_call` flag; Hugz already syncs models.dev.

## What a Hugz Router could be

- One small TypeScript package, `router/`, with no dashboard:
  - `POST /v1/chat/completions`, streaming, OpenAI format, with `model: "auto"` or a specific model
  - `GET /v1/models`
  - `GET /health`
  - a private token so only that user's Hugz can call it
- Logic kept from OmniRoute, simplified:
  1. Candidates = the user's connected free providers × their tool-capable models, minus anything cooling down or out of quota.
  2. Order by quota left, health, then speed. The user can pin favourites.
  3. Try them in order. Fall back only **before the first token streams**. After that, a failure ends the reply with a clear error.
  4. Classify errors as above: rate limit, bad key, out of credits, model unsupported, context too long, provider down.
  5. Count tokens from each response's `usage` against the provider's daily or monthly budget. Reset on the provider's schedule.
- **Keys** are entered only in the Hugz app. Hugz stores them encrypted and pushes them to the user's router as host secrets. Nothing is set up in Cloudflare or Vercel by hand.
- **Hosts**, using the same code through thin adapters:
  - Cloudflare Workers: free, 100K requests/day, 10 ms CPU/request. State in D1.
  - If Cloudflare doesn't work out: Vercel functions.
  - If Vercel doesn't work out either: Render.
  - Then any Node host.
  - Optional: run it on the user's own computer.
- **How Hugz uses it**: a new provider, "Hugz Router", with the user's router URL and token. Hugz's `resolveModel` already handles OpenAI-compatible providers.

## Must be proven by tests (skip whatever fails)

- [ ] A streamed reply passes through a Cloudflare Worker within the free 10 ms CPU limit (waiting on the provider shouldn't count)
- [ ] Fallback when the first provider returns 429, 401 or 5xx, before any token streams
- [ ] Quota counters survive and reset correctly in D1 (KV allows only 1,000 writes a day)
- [ ] Tool calls work end to end through the router for each kept provider
- [ ] Same tests on Vercel, then Render

## Decisions (2026-11-23)

- Users can **pin** favourite models. "auto" stays available.
- **Free or paid is the user's choice**, switchable anytime and anywhere (per Hugz, per chat, or for everything). Hugz never forces paid or free and never quietly falls back from one to the other.
- Lightweight first: the router runs in the user's own cloud. Running it on the user's computer is optional.
- Hosts: Cloudflare, then Vercel, then Render, then any Node host. Each must pass the tests above, or it's skipped.
- Keys go in only through the Hugz UI. No dashboard.
