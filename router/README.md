# HugzRoute

One OpenAI-compatible endpoint in front of your own model accounts. Written in Rust, runs as a Cloudflare Worker on the free plan.

It knows every provider from [OmniRoute](https://github.com/diegosouzapw/OmniRoute) (MIT) that can be called with a normal API key over an OpenAI-style link: **114 providers and 786 models, 211 of them free across 42 providers**.

- `POST /v1/chat/completions` with `"model": "auto"` (free models only), `"auto-any"` (free first, then paid ones you have keys for) or `"provider/model"` (pinned, no fallback). Streaming passes straight through.
- `GET /v1/models` lists `auto` plus every model of the providers you connected.
- `GET /v1/status` shows each provider's free quota used, rest time and last problem.
- `GET /health` is public and says only that the router is up.
- Every route except `/health` needs `Authorization: Bearer <ROUTER_TOKEN>`.

## How "auto" picks

1. Providers you have a key for, free ones first, in catalog order (fastest first), skipping any that are resting, switched off or out of free quota. Providers with under 10% of their free quota left go last.
2. One model per provider: the first model whose context window fits the request. With `auto` it must be a free model; HugzRoute never moves you from free to paid on its own.
3. Tries up to 5. It only falls back **before** any text has streamed, so a reply is never stitched from two models.
4. Upstream errors are read and remembered:

| Upstream says | HugzRoute does |
|---|---|
| 429 rate limit | rests that provider for its `Retry-After` (5 s to 1 h) |
| 429 / 402 / 403 quota or credits | rests it until its free window resets |
| 401 / 403 bad key | switches it off until you add a new key |
| 404 or "model not found" | skips that model for a day |
| context too long | tries the next model |
| 5xx, timeout | rests it for 60 s |
| any other 4xx | returns the error as-is (the request itself is wrong) |

The response says who answered: `x-hugz-provider`, `x-hugz-model`, `x-hugz-attempts`.

## Providers and models

`src/catalog.json` is built from OmniRoute's provider registry and its hand-checked free-tier catalog, plus [models.dev](https://models.dev) for context sizes:

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/diegosouzapw/OmniRoute.git /tmp/omniroute
git -C /tmp/omniroute sparse-checkout set open-sse/config
npm run catalog -- /tmp/omniroute
```

The script only reads OmniRoute's files as text; it never runs their code.

- **Kept:** providers that take an API key (or none) and speak the OpenAI chat format.
- **Left out:** providers OmniRoute reaches by signing in as another app or a web page (Copilot, Cursor, Kiro, ChatGPT web and similar). That breaks those services' terms.
- **Left out:** free offers OmniRoute marks `avoid` or `discontinued`, embedding, image, audio and video models, and models.dev marks as unable to call tools.
- **Each provider carries** `free` (it has a free offer), `terms` (`ok`, `caution`, `ambiguous` or `paid`) and per-model `free`.
- **Keyless providers** (`"keyless": true`) are off until you set their secret to `none`, so nothing is sent anywhere you didn't choose.

Free limits change often; they only decide the order, and real 429s always win. Secrets are named `KEY_<PROVIDER>` with the id in capitals and `-` as `_`, for example `KEY_KILO_GATEWAY`.

## Free AI with no key: Cloudflare Workers AI

A deployed HugzRoute can use Cloudflare's own models through its `AI` binding: no key, nothing to sign up for beyond Cloudflare, 10,000 free neurons a day. It shows up as the "Cloudflare Workers AI" provider and is used like any other free provider (tool calling and streaming included). Paid-only models are skipped, and when the day's allowance runs out it waits until tomorrow.

## Develop

```bash
npm install
npm test        # cargo test: routing, free vs paid, windows, error reading, usage counting
npm run e2e     # runs the Worker locally against a fake provider and checks 23 scenarios
```

## Deploy (each user's own free Cloudflare account)

```bash
npx wrangler login
npx wrangler d1 create hugz-router          # put the id in wrangler.toml
npx wrangler d1 migrations apply hugz-router --remote
npx wrangler secret put ROUTER_TOKEN        # a long random string; Hugz uses it
npx wrangler secret put KEY_GROQ            # one per provider you have a free key for
npx wrangler deploy
```

Hugz will do these steps for you from Settings → Models.

## Run it on your own computer (optional)

No Cloudflare account needed. Good when Hugz also runs on your computer (the desktop app with a local server, or `npm run dev`).

```bash
router/bin/local      # first run makes ~/.config/hugz/router-keys: add your free keys there
router/bin/local      # second run starts HugzRoute and prints the link and token to paste into Hugz
```

Keys stay in that file (only you can read it). Usage and limits are kept in `~/.local/share/hugz/router`.

