# HugzRoute

One OpenAI-compatible endpoint in front of your own free model accounts. Written in Rust, runs as a Cloudflare Worker on the free plan.

- `POST /v1/chat/completions` with `"model": "auto"` (best free model available right now) or `"provider/model"` (pinned, no fallback). Streaming passes straight through.
- `GET /v1/models` lists `auto` plus every model of the providers you connected.
- `GET /v1/status` shows each provider's free quota used, rest time and last problem.
- `GET /health` is public and says only that the router is up.
- Every route except `/health` needs `Authorization: Bearer <ROUTER_TOKEN>`.

## How "auto" picks

1. Providers you have a key for, in catalog order (fastest first), skipping any that are resting, switched off or out of free quota. Providers with under 10% of their free quota left go last.
2. One model per provider: the newest tool-capable model whose context window fits the request.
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

## Free providers

`src/catalog.json` is built by `npm run catalog` from [models.dev](https://models.dev) (tool-capable models only) and the free tiers listed in `scripts/catalog.mjs`: Cerebras, Groq, Gemini (AI Studio), Mistral, SambaNova, NVIDIA NIM, OpenRouter free models and Cohere. Free limits are each provider's own published numbers and change often; they only decide the order, and real 429s always win.

## Develop

```bash
npm install
npm test        # cargo test: routing, windows, error reading, usage counting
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
