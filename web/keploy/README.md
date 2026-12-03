# Keploy API tests

`test-set-0/` holds 20 API tests in Keploy's format, recorded from the real Hugz server:
health, the cron endpoint and its secret, every signed-in API refusing strangers, waitlist checks, and CORS preflight.

```bash
npm run test:api:record   # record again from a running server (npm run dev)
npm run test:api          # replay them against a running server
keploy test -c "npm run start" --delay 15   # or replay with the Keploy CLI
```

The cron secret is never written into the files: tests use `{{CRON_SECRET}}` and read it from `.env.local` when they run.
