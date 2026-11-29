import json, sys, time, urllib.request, urllib.error
BASE, CALLS = sys.argv[1], sys.argv[2]
TOKEN = "test-token-0123456789abcdef"
fails = 0
def ok(c, m):
    global fails
    print("PASS" if c else "FAIL", m)
    if not c: fails += 1
def req(method, path, body=None, token=TOKEN, raw=False):
    r = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    r.add_header("Content-Type", "application/json")
    if token: r.add_header("Authorization", "Bearer " + token)
    try:
        resp = urllib.request.urlopen(r, timeout=30)
        data = resp.read().decode()
        return resp.status, dict(resp.headers), (data if raw else json.loads(data))
    except urllib.error.HTTPError as e:
        data = e.read().decode()
        try: return e.code, dict(e.headers), json.loads(data)
        except Exception: return e.code, dict(e.headers), data
def calls():
    return [json.loads(l) for l in open(CALLS)]
msg = {"messages": [{"role": "user", "content": "hi"}]}

s, _, h = req("GET", "/health", token=None)
ok(s == 200 and h["providers"] == 4, f"health is public and counts 4 connected providers ({h})")
ok(req("GET", "/v1/models", token=None)[0] == 401, "no token is refused")
ok(req("GET", "/v1/models", token="x" * 27)[0] == 401, "wrong token is refused")
s, _, m = req("GET", "/v1/models")
ids = [x["id"] for x in m["data"]]
ok(s == 200 and ids[0] == "auto" and any(i.startswith("google/") for i in ids) and not any(i.startswith("nvidia/") for i in ids), "models list has auto plus connected providers only")

open(CALLS, "w").close()
s, hd, r = req("POST", "/v1/chat/completions", {"model": "auto", **msg})
order = [c["mode"] for c in calls()]
ok(s == 200 and r["choices"][0]["message"]["content"] == "Hello from ok", "auto falls back until a provider answers")
ok(order == ["down", "limited", "ok"], f"tried down → limited → ok in catalog order ({order})")
ok(hd.get("x-hugz-provider") == "google" and hd.get("x-hugz-attempts") == "3", f"tells Hugz who answered ({hd.get('x-hugz-provider')}, {hd.get('x-hugz-attempts')} attempts)")
ok(all(c["auth"] in ("Bearer k1", "Bearer k2", "Bearer k3") for c in calls()), "each provider gets its own key")

_, _, st = req("GET", "/v1/status")
P = {p["id"]: p for p in st["providers"]}
now = time.time() * 1000
ok(P["cerebras"]["resting_until"] and 50_000 < P["cerebras"]["resting_until"] - now < 61_000 and P["cerebras"]["last_error"] == "provider down", "down provider rests ~60 s")
ok(P["groq"]["resting_until"] and 20_000 < P["groq"]["resting_until"] - now < 31_000, "rate-limited provider rests for its Retry-After (30 s)")
ok(P["google"]["requests"]["used"] == 1 and P["google"]["tokens"]["used"] == 42, "answer counted: 1 request, 42 tokens")

open(CALLS, "w").close()
s, hd, _ = req("POST", "/v1/chat/completions", {"model": "auto", **msg})
ok(s == 200 and [c["mode"] for c in calls()] == ["ok"] and hd.get("x-hugz-attempts") == "1", "resting providers are skipped next time")

open(CALLS, "w").close()
s, hd, body = req("POST", "/v1/chat/completions", {"model": "auto", "stream": True, **msg}, raw=True)
words = "".join(json.loads(l[6:])["choices"][0]["delta"].get("content", "") for l in body.splitlines() if l.startswith("data: {") and json.loads(l[6:])["choices"])
ok(s == 200 and words == "Hi there!" and "data: [DONE]" in body, "streaming passes through untouched")
ok(calls()[0]["stream_options"] == {"include_usage": True}, "asks the provider for token usage in streams")
time.sleep(1.0)
_, _, st = req("GET", "/v1/status")
g = {p["id"]: p for p in st["providers"]}["google"]
ok(g["requests"]["used"] == 3 and g["tokens"]["used"] == 42 + 42 + 27, f"stream tokens counted after it finished ({g['tokens']['used']})")

open(CALLS, "w").close()
s, _, r = req("POST", "/v1/chat/completions", {"model": "auto", "messages": [{"content": "BADREQ"}]})
ok(s == 400 and [c["mode"] for c in calls()] == ["ok"], "a broken request is returned as-is, no fallback")

s, _, r = req("POST", "/v1/chat/completions", {"model": "google/gemini-custom", **msg})
ok(s == 200 and calls()[-1]["model"] == "gemini-custom", "pinned provider/model is used exactly")
s, _, r = req("POST", "/v1/chat/completions", {"model": "mistral/mistral-small", **msg})
ok(s == 503 and r["error"]["attempts"][0]["problem"] == "key refused", "pinned bad key reports the problem")
_, _, st = req("GET", "/v1/status")
ok({p["id"]: p for p in st["providers"]}["mistral"]["disabled"], "a refused key turns that provider off")
s, _, r = req("POST", "/v1/chat/completions", {"model": "nvidia/x", **msg})
ok(s == 400 and "doesn't know" in r["error"]["message"], "unconnected provider gives a clear 400")
s, _, r = req("POST", "/v1/chat/completions", {"model": "gpt-9", **msg})
ok(s == 400, "bare unknown model gives 400")
s, _, r = req("POST", "/v1/chat/completions", "not json")
ok(s == 400, "non-chat body gives 400")
ok(req("GET", "/nope")[0] == 404, "unknown path is 404")
print("ALL PASSED" if not fails else f"{fails} FAILED")
