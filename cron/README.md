# hugz-cron

A tiny Cloudflare Worker that wakes the Hugz server every minute, so scheduled Hugz run even while your laptop is closed.

- A Cron Trigger (`* * * * *`, free plan) calls `POST {HUGZ_URL}/api/cron` with `Authorization: Bearer {CRON_SECRET}`.
- The Hugz server finds the Hugz that are due (schedules are plain words like "Every Monday at 9:00", read in each user's time zone) and runs them.
- The work happens on the Hugz server, not in the Worker, so the free plan's 10 ms CPU limit is never a problem.
- Anything that needs you (an email to approve, a login, a CAPTCHA) waits in that Hugz's chat.

## Deploy

```bash
npm install
npx wrangler login
npx wrangler secret put CRON_SECRET     # the same value as CRON_SECRET on the Hugz server
# set HUGZ_URL in wrangler.toml to your Hugz server, then
npx wrangler deploy
```

## Without Cloudflare

Anything that can call a URL every minute works too, for example on the Hugz server itself:

```bash
cd web && npm run worker      # calls /api/cron every minute
```
