use crate::core::*;
use futures_util::{stream, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use std::cell::RefCell;
use std::collections::{HashMap, HashSet};
use std::rc::Rc;
use worker::wasm_bindgen::JsValue;
use worker::*;

const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Deserialize)]
struct Row {
    provider: String,
    data: String,
}

fn now() -> i64 {
    Date::now().as_millis() as i64
}

fn error(status: u16, message: &str, extra: Value) -> Result<Response> {
    let mut body = json!({ "error": { "message": message, "type": "hugzroute_error" } });
    if let Value::Object(map) = extra {
        for (k, v) in map {
            body["error"][k] = v;
        }
    }
    Ok(Response::from_json(&body)?.with_status(status))
}

fn key_for(env: &Env, p: &Provider) -> Option<String> {
    if p.id == WORKERS_AI {
        return env.ai("AI").ok().map(|_| "binding".into());
    }
    env.secret(&p.secret).ok().map(|s| s.to_string()).filter(|s| !s.trim().is_empty())
}

fn base_for(env: &Env, p: &Provider) -> String {
    env.var(&format!("BASE_{}", p.id.to_uppercase())).map(|v| v.to_string()).unwrap_or_else(|_| p.base_url.clone())
}

async fn load(db: &D1Database) -> Result<HashMap<String, ProviderState>> {
    let rows: Vec<Row> = db.prepare("SELECT provider, data FROM provider_state").all().await?.results()?;
    Ok(rows.into_iter().filter_map(|r| serde_json::from_str(&r.data).ok().map(|s| (r.provider, s))).collect())
}

async fn save(db: &D1Database, provider: &str, state: &ProviderState) -> Result<()> {
    db.prepare("INSERT INTO provider_state (provider, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(provider) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
        .bind(&[provider.into(), serde_json::to_string(state)?.into(), JsValue::from_f64(now() as f64)])?
        .run()
        .await?;
    Ok(())
}

fn authorized(req: &Request, env: &Env) -> std::result::Result<(), Result<Response>> {
    let Ok(expected) = env.secret("ROUTER_TOKEN").map(|s| s.to_string()) else {
        return Err(error(503, "This HugzRoute has no ROUTER_TOKEN yet. Set it up from Hugz.", json!({})));
    };
    let given = req.headers().get("Authorization").ok().flatten().unwrap_or_default();
    let given = given.strip_prefix("Bearer ").unwrap_or("");
    if token_matches(given, &expected) {
        Ok(())
    } else {
        Err(error(401, "Wrong or missing HugzRoute token.", json!({})))
    }
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, ctx: Context) -> Result<Response> {
    let path = req.path();
    if req.method() == Method::Get && path == "/health" {
        let cat = catalog();
        let ready = cat.providers.iter().filter(|p| key_for(&env, p).is_some()).count();
        return Response::from_json(&json!({ "ok": true, "name": "HugzRoute", "version": VERSION, "providers": ready, "catalog": cat.generated }));
    }
    if let Err(resp) = authorized(&req, &env) {
        return resp;
    }
    match (req.method(), path.as_str()) {
        (Method::Get, "/v1/models") => models(&env),
        (Method::Get, "/v1/status") => status(&env).await,
        (Method::Post, "/v1/chat/completions") => chat(req, env, ctx).await,
        _ => error(404, "HugzRoute only serves /v1/chat/completions, /v1/models, /v1/status and /health.", json!({})),
    }
}

fn models(env: &Env) -> Result<Response> {
    let cat = catalog();
    let mut data = vec![
        json!({ "id": "auto", "object": "model", "owned_by": "hugzroute", "free": true }),
        json!({ "id": "auto-any", "object": "model", "owned_by": "hugzroute", "free": false }),
    ];
    for p in cat.providers.iter().filter(|p| key_for(env, p).is_some()) {
        for m in &p.models {
            data.push(json!({ "id": format!("{}/{}", p.id, m.id), "object": "model", "owned_by": p.id, "context_length": m.context, "free": m.free }));
        }
    }
    Response::from_json(&json!({ "object": "list", "data": data }))
}

async fn status(env: &Env) -> Result<Response> {
    let cat = catalog();
    let states = load(&env.d1("DB")?).await?;
    let t = now();
    let list: Vec<Value> = cat
        .providers
        .iter()
        .map(|p| {
            let mut s = states.get(&p.id).cloned().unwrap_or_default();
            s.refresh(p.window, t);
            json!({
                "id": p.id, "name": p.name, "connected": key_for(env, p).is_some(), "window": p.window, "free": p.free, "terms": p.terms, "models": p.models.len(),
                "requests": { "used": s.used_requests, "limit": p.requests }, "tokens": { "used": s.used_tokens, "limit": p.tokens },
                "left": s.left(p), "resting_until": (s.cooldown_until > t).then_some(s.cooldown_until), "disabled": s.disabled, "last_error": s.last_error,
            })
        })
        .collect();
    Response::from_json(&json!({ "providers": list }))
}

async fn send(env: &Env, p: &Provider, key: &str, body: &Value) -> Result<Response> {
    if p.id == WORKERS_AI {
        return workers_ai(env, body).await;
    }
    let headers = Headers::new();
    if !(p.keyless && key.trim() == "none") {
        headers.set("Authorization", &format!("Bearer {key}"))?;
    }
    headers.set("Content-Type", "application/json")?;
    if p.id == "openrouter" {
        headers.set("HTTP-Referer", "https://hugz.app")?;
        headers.set("X-Title", "Hugz")?;
    }
    let mut init = RequestInit::new();
    init.with_method(Method::Post).with_headers(headers).with_body(Some(JsValue::from_str(&body.to_string())));
    let url = format!("{}/chat/completions", base_for(env, p).trim_end_matches('/'));
    Fetch::Request(Request::new_with_init(&url, &init)?).send().await
}

async fn workers_ai(env: &Env, body: &Value) -> Result<Response> {
    let model = body.get("model").and_then(Value::as_str).unwrap_or_default().to_string();
    let streaming = body.get("stream").and_then(Value::as_bool).unwrap_or(false);
    match env.ai("AI")?.run::<Value, Value>(&model, workers_ai_input(body)).await {
        Ok(out) => {
            let chat = workers_ai_to_openai(&model, &out);
            if streaming {
                let bytes = chat_to_sse(&chat).into_bytes();
                let mut resp = Response::from_stream(stream::once(async move { Ok::<Vec<u8>, Error>(bytes) }))?;
                resp.headers_mut().set("Content-Type", "text/event-stream; charset=utf-8")?;
                Ok(resp)
            } else {
                Response::from_json(&chat)
            }
        }
        Err(e) => {
            let (code, text) = workers_ai_error(&e.to_string());
            Ok(Response::from_json(&json!({ "error": { "message": text } }))?.with_status(code))
        }
    }
}

fn route_headers(resp: &mut Response, a: &Attempt, tried: usize) -> Result<()> {
    let h = resp.headers_mut();
    h.set("x-hugz-provider", &a.provider)?;
    h.set("x-hugz-model", &a.model)?;
    h.set("x-hugz-attempts", &tried.to_string())?;
    Ok(())
}

async fn chat(mut req: Request, env: Env, ctx: Context) -> Result<Response> {
    let body = match req.json::<Value>().await {
        Ok(b) if b.get("messages").is_some_and(Value::is_array) => b,
        _ => return error(400, "Send a JSON body in the OpenAI chat format, with a messages list.", json!({})),
    };
    let requested = body.get("model").and_then(Value::as_str).unwrap_or("auto").to_string();
    let streaming = body.get("stream").and_then(Value::as_bool).unwrap_or(false);
    let cat = catalog();
    let keys: HashMap<String, String> = cat.providers.iter().filter_map(|p| key_for(&env, p).map(|k| (p.id.clone(), k))).collect();
    let ready: HashSet<String> = keys.keys().cloned().collect();
    let db = env.d1("DB")?;
    let mut states = load(&db).await?;
    let t = now();
    let attempts = match plan(&cat, &ready, &states, &requested, estimate_tokens(&body), t) {
        Ok(a) => a,
        Err(e) => return error(if matches!(e, PlanError::UnknownModel(_)) { 400 } else { 503 }, &e.message(), json!({})),
    };

    let mut tried: Vec<Value> = Vec::new();
    for a in &attempts {
        let p = cat.providers.iter().find(|p| p.id == a.provider).expect("planned provider exists");
        let key = &keys[&p.id];
        let result = send(&env, p, key, &upstream_body(&body, &a.model, p)).await;
        let state = states.entry(p.id.clone()).or_default();
        let mut upstream = match result {
            Ok(r) => r,
            Err(e) => {
                apply(state, p, &a.model, &Outcome::Down, now());
                save(&db, &p.id, state).await?;
                tried.push(json!({ "provider": p.id, "model": a.model, "problem": Outcome::Down.label(), "detail": e.to_string() }));
                continue;
            }
        };
        let code = upstream.status_code();
        if (200..300).contains(&code) {
            state.refresh(p.window, now());
            if streaming {
                state.record(0);
                save(&db, &p.id, state).await?;
                let scanner = Rc::new(RefCell::new(Some(UsageScanner::default())));
                let (tx, rx) = futures_channel::oneshot::channel::<u64>();
                let tx = Rc::new(RefCell::new(Some(tx)));
                let feed = scanner.clone();
                let body_stream = upstream.stream()?.map(move |chunk| {
                    if let (Ok(bytes), Some(sc)) = (&chunk, feed.borrow_mut().as_mut()) {
                        sc.feed(bytes);
                    }
                    chunk
                });
                let done = stream::once(async move {
                    let total = scanner.borrow_mut().take().and_then(UsageScanner::finish).unwrap_or(0);
                    if let Some(tx) = tx.borrow_mut().take() {
                        let _ = tx.send(total);
                    }
                    Ok::<Vec<u8>, Error>(Vec::new())
                });
                let pid = p.id.clone();
                let window = p.window;
                let env2 = env.clone();
                ctx.wait_until(async move {
                    if let Ok(tokens) = rx.await {
                        if tokens == 0 {
                            return;
                        }
                        if let Ok(db) = env2.d1("DB") {
                            if let Ok(mut all) = load(&db).await {
                                let s = all.entry(pid.clone()).or_default();
                                s.refresh(window, now());
                                s.used_tokens += tokens;
                                let _ = save(&db, &pid, s).await;
                            }
                        }
                    }
                });
                let mut resp = Response::from_stream(body_stream.chain(done))?;
                resp.headers_mut().set("Content-Type", "text/event-stream; charset=utf-8")?;
                resp.headers_mut().set("Cache-Control", "no-cache")?;
                route_headers(&mut resp, a, tried.len() + 1)?;
                return Ok(resp);
            }
            let text = upstream.text().await?;
            let tokens = serde_json::from_str::<Value>(&text).ok().as_ref().and_then(usage_tokens).unwrap_or(0);
            state.record(tokens);
            save(&db, &p.id, state).await?;
            let mut resp = Response::ok(text)?;
            resp.headers_mut().set("Content-Type", "application/json")?;
            route_headers(&mut resp, a, tried.len() + 1)?;
            return Ok(resp);
        }
        let retry_after = upstream.headers().get("retry-after").ok().flatten();
        let text = upstream.text().await.unwrap_or_default();
        let outcome = classify(code, &text, retry_after.as_deref());
        if outcome == Outcome::Client {
            let mut resp = Response::ok(text)?.with_status(code);
            resp.headers_mut().set("Content-Type", "application/json")?;
            route_headers(&mut resp, a, tried.len() + 1)?;
            return Ok(resp);
        }
        apply(state, p, &a.model, &outcome, now());
        save(&db, &p.id, state).await?;
        tried.push(json!({ "provider": p.id, "model": a.model, "status": code, "problem": outcome.label() }));
    }
    error(503, "Every free model HugzRoute tried was busy or out of quota. Try again in a minute.", json!({ "attempts": tried }))
}
