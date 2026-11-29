#!/bin/sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
WORK="$(mktemp -d)"
MOCK=18765
PORT=8788
M="http://127.0.0.1:$MOCK"
cleanup() { kill "$MOCK_PID" "$DEV_PID" 2>/dev/null || true; rm -rf "$WORK"; }
trap cleanup EXIT INT TERM
cd "$ROOT"
: > "$WORK/calls.log"
python3 -I tests/mock.py "$MOCK" "$WORK/calls.log" &
MOCK_PID=$!
npx wrangler d1 migrations apply hugz-router --local --persist-to "$WORK/state" > /dev/null
npx wrangler dev --port "$PORT" --ip 127.0.0.1 --persist-to "$WORK/state" \
  --var ROUTER_TOKEN:test-token-0123456789abcdef \
  --var KEY_CEREBRAS:k1 --var KEY_GROQ:k2 --var KEY_GOOGLE:k3 --var KEY_MISTRAL:k4 \
  --var "BASE_CEREBRAS:$M/down" --var "BASE_GROQ:$M/limited" --var "BASE_GOOGLE:$M/ok" --var "BASE_MISTRAL:$M/badkey" \
  > "$WORK/dev.log" 2>&1 &
DEV_PID=$!
i=0
until curl -s -o /dev/null "http://127.0.0.1:$PORT/health"; do
  i=$((i + 1)); [ "$i" -gt 120 ] && { cat "$WORK/dev.log"; exit 1; }
  sleep 1
done
python3 -I tests/scenarios.py "http://127.0.0.1:$PORT" "$WORK/calls.log"
