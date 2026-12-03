use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};

pub const MAX_ATTEMPTS: usize = 5;
pub const CATALOG_JSON: &str = include_str!("catalog.json");

#[derive(Deserialize, Clone, Debug)]
pub struct Catalog {
    pub generated: String,
    #[serde(default)]
    pub counts: Option<Value>,
    pub providers: Vec<Provider>,
}

#[derive(Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Provider {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub keys_url: String,
    pub secret: String,
    pub window: Window,
    pub requests: Option<u64>,
    pub tokens: Option<u64>,
    pub stream_usage: bool,
    #[serde(default)]
    pub keyless: bool,
    #[serde(default)]
    pub free: bool,
    #[serde(default)]
    pub terms: Option<String>,
    pub models: Vec<Model>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Model {
    pub id: String,
    pub context: u64,
    #[serde(default)]
    pub free: bool,
}

#[derive(Deserialize, Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Window {
    Minute,
    Day,
    Month,
    None,
}

const MINUTE: i64 = 60_000;
const DAY: i64 = 86_400_000;

fn days_to_civil(days: i64) -> (i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + if month <= 2 { 1 } else { 0 };
    (year, month)
}

fn civil_to_days(year: i64, month: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = if month > 2 { month - 3 } else { month + 9 };
    let doy = (153 * mp + 2) / 5;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

impl Window {
    pub fn start(self, now: i64) -> i64 {
        match self {
            Window::Minute => now - now.rem_euclid(MINUTE),
            Window::Day => now - now.rem_euclid(DAY),
            Window::Month => {
                let (y, m) = days_to_civil(now.div_euclid(DAY));
                civil_to_days(y, m) * DAY
            }
            Window::None => 0,
        }
    }

    pub fn next(self, now: i64) -> i64 {
        match self {
            Window::Minute => self.start(now) + MINUTE,
            Window::Day => self.start(now) + DAY,
            Window::Month => {
                let (y, m) = days_to_civil(now.div_euclid(DAY));
                let (ny, nm) = if m == 12 { (y + 1, 1) } else { (y, m + 1) };
                civil_to_days(ny, nm) * DAY
            }
            Window::None => now + 3_600_000,
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct ProviderState {
    #[serde(default)]
    pub cooldown_until: i64,
    #[serde(default)]
    pub window_start: i64,
    #[serde(default)]
    pub used_requests: u64,
    #[serde(default)]
    pub used_tokens: u64,
    #[serde(default)]
    pub disabled: Option<String>,
    #[serde(default)]
    pub skip_models: HashMap<String, i64>,
    #[serde(default)]
    pub last_error: Option<String>,
}

impl ProviderState {
    pub fn refresh(&mut self, window: Window, now: i64) {
        let start = window.start(now);
        if self.window_start != start {
            self.window_start = start;
            self.used_requests = 0;
            self.used_tokens = 0;
        }
        self.skip_models.retain(|_, until| *until > now);
    }

    pub fn left(&self, p: &Provider) -> f64 {
        let mut frac: f64 = 1.0;
        if let Some(r) = p.requests {
            frac = frac.min(1.0 - self.used_requests as f64 / r.max(1) as f64);
        }
        if let Some(t) = p.tokens {
            frac = frac.min(1.0 - self.used_tokens as f64 / t.max(1) as f64);
        }
        frac.max(0.0)
    }

    pub fn usable(&self, p: &Provider, now: i64) -> bool {
        self.disabled.is_none() && self.cooldown_until <= now && self.left(p) > 0.0
    }

    pub fn record(&mut self, tokens: u64) {
        self.used_requests += 1;
        self.used_tokens += tokens;
        self.last_error = None;
    }
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Attempt {
    pub provider: String,
    pub model: String,
}

#[derive(Debug, PartialEq)]
pub enum PlanError {
    NoProviders,
    AllBusy,
    UnknownModel(String),
}

impl PlanError {
    pub fn message(&self) -> String {
        match self {
            PlanError::NoProviders => "HugzRoute has no provider keys yet. Add a free key for at least one provider in Hugz.".into(),
            PlanError::AllBusy => "Every free model is resting or out of free quota right now. Try again in a minute, add another free provider, or allow paid models.".into(),
            PlanError::UnknownModel(m) => format!("HugzRoute doesn't know the model \"{m}\". Use \"auto\" or \"provider/model\"."),
        }
    }
}

pub fn is_auto(model: &str) -> bool {
    matches!(model, "" | "auto" | "hugz/auto" | "hugzroute/auto")
}

pub fn is_auto_any(model: &str) -> bool {
    matches!(model, "auto-any" | "hugz/auto-any" | "hugzroute/auto-any")
}

pub fn plan(
    catalog: &Catalog,
    keys: &HashSet<String>,
    states: &HashMap<String, ProviderState>,
    requested: &str,
    estimate: u64,
    now: i64,
) -> Result<Vec<Attempt>, PlanError> {
    let ready: Vec<&Provider> = catalog.providers.iter().filter(|p| keys.contains(&p.id)).collect();
    if ready.is_empty() {
        return Err(PlanError::NoProviders);
    }
    let paid_ok = is_auto_any(requested);
    if !is_auto(requested) && !paid_ok {
        let (pid, model) = requested.split_once('/').ok_or_else(|| PlanError::UnknownModel(requested.into()))?;
        if !ready.iter().any(|p| p.id == pid) {
            return Err(PlanError::UnknownModel(requested.into()));
        }
        return Ok(vec![Attempt { provider: pid.into(), model: model.into() }]);
    }
    let fresh = ProviderState::default();
    let mut ranked: Vec<(usize, f64, &Provider)> = ready
        .iter()
        .enumerate()
        .filter_map(|(i, p)| {
            let mut s = states.get(&p.id).cloned().unwrap_or_else(|| fresh.clone());
            s.refresh(p.window, now);
            s.usable(p, now).then(|| (i, s.left(p), *p))
        })
        .collect();
    ranked.sort_by(|a, b| {
        let low = |x: f64| x < 0.1;
        b.2.free.cmp(&a.2.free).then(low(a.1).cmp(&low(b.1))).then(a.0.cmp(&b.0))
    });
    let attempts: Vec<Attempt> = ranked
        .iter()
        .filter_map(|(_, _, p)| {
            let skip = states.get(&p.id).map(|s| &s.skip_models);
            p.models
                .iter()
                .find(|m| (paid_ok || m.free) && m.context >= estimate && skip.is_none_or(|s| !s.get(&m.id).is_some_and(|u| *u > now)))
                .map(|m| Attempt { provider: p.id.clone(), model: m.id.clone() })
        })
        .take(MAX_ATTEMPTS)
        .collect();
    if attempts.is_empty() {
        Err(PlanError::AllBusy)
    } else {
        Ok(attempts)
    }
}

#[derive(Debug, PartialEq, Clone)]
pub enum Outcome {
    RateLimited(i64),
    OutOfQuota,
    BadKey,
    ModelUnsupported,
    ContextTooLong,
    Down,
    Client,
}

impl Outcome {
    pub fn label(&self) -> &'static str {
        match self {
            Outcome::RateLimited(_) => "rate limited",
            Outcome::OutOfQuota => "out of free quota",
            Outcome::BadKey => "key refused",
            Outcome::ModelUnsupported => "model not available",
            Outcome::ContextTooLong => "message too long for this model",
            Outcome::Down => "provider down",
            Outcome::Client => "request rejected",
        }
    }
}

pub fn classify(status: u16, body: &str, retry_after: Option<&str>) -> Outcome {
    let b = body.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| b.contains(w));
    let context = has(&["context length", "context_length", "maximum context", "too many tokens", "prompt is too long", "reduce the length", "context window"]);
    let quota = has(&["quota", "insufficient", "credits", "billing", "exceeded your", "daily limit", "monthly limit", "free tier", "tokens per day", "requests per day"]);
    let unsupported = has(&["model_not_found", "does not exist", "not supported", "not found", "unknown model", "invalid model", "no endpoints", "decommissioned", "deprecated"]);
    match status {
        429 if quota => Outcome::OutOfQuota,
        429 => Outcome::RateLimited(retry_after.and_then(|r| r.trim().parse::<f64>().ok()).map_or(60, |s| s.ceil() as i64).clamp(5, 3600)),
        402 => Outcome::OutOfQuota,
        401 | 403 if quota => Outcome::OutOfQuota,
        401 | 403 => Outcome::BadKey,
        404 => Outcome::ModelUnsupported,
        400 | 413 | 422 if context => Outcome::ContextTooLong,
        400 | 422 if unsupported && b.contains("model") => Outcome::ModelUnsupported,
        408 | 425 | 500..=599 => Outcome::Down,
        _ => Outcome::Client,
    }
}

pub fn apply(state: &mut ProviderState, provider: &Provider, model: &str, outcome: &Outcome, now: i64) {
    state.refresh(provider.window, now);
    state.last_error = Some(outcome.label().into());
    match outcome {
        Outcome::RateLimited(secs) => state.cooldown_until = now + secs * 1000,
        Outcome::OutOfQuota => state.cooldown_until = provider.window.next(now),
        Outcome::BadKey => state.disabled = Some("The provider refused the key. Add a new key in Hugz.".into()),
        Outcome::ModelUnsupported => {
            state.skip_models.insert(model.into(), now + DAY);
        }
        Outcome::Down => state.cooldown_until = now + 60_000,
        Outcome::ContextTooLong | Outcome::Client => {}
    }
}

pub fn estimate_tokens(body: &Value) -> u64 {
    let chars = body.get("messages").map_or(0, |m| m.to_string().len()) + body.get("tools").map_or(0, |t| t.to_string().len());
    (chars as u64) / 4
}

pub fn usage_tokens(v: &Value) -> Option<u64> {
    let u = v.get("usage")?;
    u.get("total_tokens").and_then(Value::as_u64).or_else(|| {
        let p = u.get("prompt_tokens").and_then(Value::as_u64).unwrap_or(0);
        let c = u.get("completion_tokens").and_then(Value::as_u64).unwrap_or(0);
        (p + c > 0).then_some(p + c)
    })
}

#[derive(Default)]
pub struct UsageScanner {
    pending: Vec<u8>,
    total: Option<u64>,
}

impl UsageScanner {
    pub fn feed(&mut self, chunk: &[u8]) {
        self.pending.extend_from_slice(chunk);
        while let Some(pos) = self.pending.iter().position(|b| *b == b'\n') {
            let line: Vec<u8> = self.pending.drain(..=pos).collect();
            self.line(&line);
        }
        if self.pending.len() > 1 << 20 {
            self.pending.clear();
        }
    }

    fn line(&mut self, line: &[u8]) {
        let text = String::from_utf8_lossy(line);
        let Some(data) = text.trim().strip_prefix("data:") else { return };
        let data = data.trim();
        if !data.contains("\"usage\"") {
            return;
        }
        if let Ok(v) = serde_json::from_str::<Value>(data) {
            if let Some(t) = usage_tokens(&v) {
                self.total = Some(t);
            }
        }
    }

    pub fn finish(mut self) -> Option<u64> {
        let rest = std::mem::take(&mut self.pending);
        self.line(&rest);
        self.total
    }
}

pub fn upstream_body(body: &Value, model: &str, provider: &Provider) -> Value {
    let mut out = body.clone();
    out["model"] = Value::String(model.into());
    let streaming = out.get("stream").and_then(Value::as_bool).unwrap_or(false);
    if streaming && provider.stream_usage && out.get("stream_options").is_none() {
        out["stream_options"] = serde_json::json!({ "include_usage": true });
    }
    out
}

pub const WORKERS_AI: &str = "workers-ai";

pub fn workers_ai_input(body: &Value) -> Value {
    let mut input = serde_json::json!({ "messages": body.get("messages").cloned().unwrap_or(Value::Array(vec![])) });
    for key in ["tools", "max_tokens", "temperature", "top_p", "response_format"] {
        if let Some(v) = body.get(key).filter(|v| !v.is_null()) {
            input[key] = v.clone();
        }
    }
    if input.get("max_tokens").is_none() {
        if let Some(v) = body.get("max_completion_tokens").filter(|v| !v.is_null()) {
            input["max_tokens"] = v.clone();
        }
    }
    input
}

pub fn workers_ai_to_openai(model: &str, out: &Value) -> Value {
    if out.get("choices").is_some_and(Value::is_array) {
        let mut chat = out.clone();
        chat["model"] = Value::String(model.into());
        return chat;
    }
    let content = match out.get("response") {
        Some(Value::String(s)) => Value::String(s.clone()),
        Some(Value::Null) | None => Value::Null,
        Some(other) => Value::String(other.to_string()),
    };
    let calls: Vec<Value> = out
        .get("tool_calls")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .enumerate()
                .map(|(i, c)| {
                    let f = c.get("function").unwrap_or(c);
                    let args = match f.get("arguments") {
                        Some(Value::String(s)) => s.clone(),
                        Some(v) => v.to_string(),
                        None => "{}".into(),
                    };
                    serde_json::json!({
                        "id": c.get("id").and_then(Value::as_str).map(String::from).unwrap_or_else(|| format!("call_{i}")),
                        "type": "function",
                        "function": { "name": f.get("name").cloned().unwrap_or(Value::Null), "arguments": args }
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    let mut message = serde_json::json!({ "role": "assistant", "content": content });
    if !calls.is_empty() {
        message["tool_calls"] = Value::Array(calls.clone());
    }
    let mut chat = serde_json::json!({
        "id": "chatcmpl-workers-ai",
        "object": "chat.completion",
        "model": model,
        "choices": [{ "index": 0, "message": message, "finish_reason": if calls.is_empty() { "stop" } else { "tool_calls" } }]
    });
    if let Some(u) = out.get("usage") {
        chat["usage"] = u.clone();
    }
    chat
}

pub fn chat_to_sse(chat: &Value) -> String {
    let choice = &chat["choices"][0];
    let message = &choice["message"];
    let mut delta = serde_json::json!({ "role": "assistant" });
    if let Some(c) = message.get("content").filter(|c| !c.is_null()) {
        delta["content"] = c.clone();
    }
    if let Some(calls) = message.get("tool_calls").and_then(Value::as_array) {
        delta["tool_calls"] = Value::Array(
            calls.iter().enumerate().map(|(i, c)| { let mut c = c.clone(); c["index"] = Value::from(i); c }).collect(),
        );
    }
    let chunk = |choices: Value, extra: Option<(&str, Value)>| {
        let mut c = serde_json::json!({ "id": chat["id"], "object": "chat.completion.chunk", "model": chat["model"], "choices": choices });
        if let Some((k, v)) = extra {
            c[k] = v;
        }
        format!("data: {c}\n\n")
    };
    let mut out = chunk(serde_json::json!([{ "index": 0, "delta": delta, "finish_reason": choice["finish_reason"] }]), None);
    if let Some(u) = chat.get("usage") {
        out += &chunk(serde_json::json!([]), Some(("usage", u.clone())));
    }
    out + "data: [DONE]\n\n"
}

pub fn workers_ai_error(message: &str) -> (u16, String) {
    let m = message.to_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| m.contains(w));
    if has(&["4006", "neuron", "daily free allocation", "allocation"]) {
        (429, format!("Workers AI daily limit reached for today: {message}"))
    } else if has(&["5035", "paid plan", "workers paid", "5007", "no such model", "not found"]) {
        (404, format!("model not supported on this plan: {message}"))
    } else if has(&["context", "too many tokens", "too long"]) {
        (400, format!("context window too small: {message}"))
    } else if has(&["3040", "capacity", "429", "too many requests"]) {
        (429, message.to_string())
    } else {
        (500, message.to_string())
    }
}

pub fn token_matches(given: &str, expected: &str) -> bool {
    if expected.len() < 16 || given.len() != expected.len() {
        return false;
    }
    given.bytes().zip(expected.bytes()).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0
}

pub fn catalog() -> &'static Catalog {
    static CATALOG: std::sync::OnceLock<Catalog> = std::sync::OnceLock::new();
    CATALOG.get_or_init(|| serde_json::from_str(CATALOG_JSON).expect("catalog.json is valid"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: i64 = 1_795_900_000_000;

    fn keys(ids: &[&str]) -> HashSet<String> {
        ids.iter().map(|s| s.to_string()).collect()
    }

    fn provider(cat: &Catalog, id: &str) -> Provider {
        cat.providers.iter().find(|p| p.id == id).unwrap().clone()
    }

    #[test]
    fn workers_ai_native_output_becomes_openai() {
        let out = serde_json::json!({ "response": null, "tool_calls": [{ "name": "webSearch", "arguments": { "query": "rent" } }], "usage": { "prompt_tokens": 9, "completion_tokens": 4, "total_tokens": 13 } });
        let chat = workers_ai_to_openai("@cf/zai-org/glm-4.7-flash", &out);
        assert_eq!(chat["choices"][0]["finish_reason"], "tool_calls");
        assert_eq!(chat["choices"][0]["message"]["tool_calls"][0]["function"]["name"], "webSearch");
        assert_eq!(chat["choices"][0]["message"]["tool_calls"][0]["function"]["arguments"], "{\"query\":\"rent\"}");
        let sse = chat_to_sse(&chat);
        assert!(sse.ends_with("data: [DONE]\n\n"));
        assert!(sse.contains("\"index\":0") && sse.contains("\"total_tokens\":13"));
        let mut scan = UsageScanner::default();
        scan.feed(sse.as_bytes());
        assert_eq!(scan.finish(), Some(13));
        let text = workers_ai_to_openai("m", &serde_json::json!({ "response": "Hi!" }));
        assert_eq!(text["choices"][0]["message"]["content"], "Hi!");
        assert_eq!(text["choices"][0]["finish_reason"], "stop");
        let passthrough = workers_ai_to_openai("m", &serde_json::json!({ "choices": [{ "message": { "content": "ok" } }] }));
        assert_eq!(passthrough["choices"][0]["message"]["content"], "ok");
    }

    #[test]
    fn workers_ai_errors_map_to_outcomes() {
        let (code, text) = workers_ai_error("AiError: 5035: This model is only available on the Workers Paid plan");
        assert_eq!(classify(code, &text, None), Outcome::ModelUnsupported);
        let (code, text) = workers_ai_error("AiError: 4006: you have used up your daily free allocation of 10,000 neurons");
        assert_eq!(classify(code, &text, None), Outcome::OutOfQuota);
        let (code, _) = workers_ai_error("network hiccup");
        assert_eq!(code, 500);
        let input = workers_ai_input(&serde_json::json!({ "model": "auto", "messages": [{ "role": "user", "content": "hi" }], "stream": true, "max_completion_tokens": 50 }));
        assert!(input.get("stream").is_none() && input.get("model").is_none());
        assert_eq!(input["max_tokens"], 50);
    }

    #[test]
    fn catalog_loads_with_models() {
        let cat = catalog();
        assert!(cat.providers.len() >= 4);
        assert!(cat.providers.iter().all(|p| !p.models.is_empty() && p.base_url.starts_with("https://") && p.secret.starts_with("KEY_")));
    }

    #[test]
    fn windows_line_up_with_calendar() {
        let t = 1_795_900_000_000;
        assert_eq!(Window::Day.start(t) % DAY, 0);
        assert_eq!(Window::Minute.next(t) - Window::Minute.start(t), MINUTE);
        let start = Window::Month.start(t);
        let (y, m) = days_to_civil(start / DAY);
        assert_eq!(civil_to_days(y, m) * DAY, start);
        let next = Window::Month.next(t);
        assert!(next > t && (next - start) / DAY >= 28 && (next - start) / DAY <= 31);
        assert_eq!(Window::Month.start(civil_to_days(2026, 12) * DAY + 5), civil_to_days(2026, 12) * DAY);
        assert_eq!(Window::Month.next(civil_to_days(2026, 12) * DAY + 5), civil_to_days(2027, 1) * DAY);
    }

    #[test]
    fn auto_uses_providers_in_order_one_model_each() {
        let cat = catalog();
        let ids: Vec<&str> = cat.providers.iter().take(3).map(|p| p.id.as_str()).collect();
        let a = plan(&cat, &keys(&ids), &HashMap::new(), "auto", 100, NOW).unwrap();
        assert_eq!(a.iter().map(|x| x.provider.as_str()).collect::<Vec<_>>(), ids);
        assert_eq!(a[0].model, cat.providers[0].models[0].id);
    }

    #[test]
    fn no_keys_and_unknown_models_explain_themselves() {
        let cat = catalog();
        assert_eq!(plan(&cat, &keys(&[]), &HashMap::new(), "auto", 1, NOW), Err(PlanError::NoProviders));
        let first = cat.providers[0].id.clone();
        assert!(matches!(plan(&cat, &keys(&[&first]), &HashMap::new(), "nope/x", 1, NOW), Err(PlanError::UnknownModel(_))));
        assert!(matches!(plan(&cat, &keys(&[&first]), &HashMap::new(), "gpt", 1, NOW), Err(PlanError::UnknownModel(_))));
    }

    #[test]
    fn pinned_model_is_used_exactly() {
        let cat = catalog();
        let a = plan(&cat, &keys(&["groq"]), &HashMap::new(), "groq/some-new-model", 1, NOW).unwrap();
        assert_eq!(a, vec![Attempt { provider: "groq".into(), model: "some-new-model".into() }]);
    }

    #[test]
    fn cooling_disabled_and_spent_providers_are_skipped() {
        let cat = catalog();
        let ids: Vec<String> = cat.providers.iter().take(3).map(|p| p.id.clone()).collect();
        let mut states = HashMap::new();
        states.insert(ids[0].clone(), ProviderState { cooldown_until: NOW + 10_000, ..Default::default() });
        states.insert(ids[1].clone(), ProviderState { disabled: Some("bad key".into()), ..Default::default() });
        let k = keys(&ids.iter().map(String::as_str).collect::<Vec<_>>());
        let a = plan(&cat, &k, &states, "auto", 1, NOW).unwrap();
        assert_eq!(a.len(), 1);
        assert_eq!(a[0].provider, ids[2]);
        let p2 = provider(&cat, &ids[2]);
        if p2.requests.is_some() || p2.tokens.is_some() {
            states.insert(ids[2].clone(), ProviderState { window_start: p2.window.start(NOW), used_requests: u64::MAX / 2, used_tokens: u64::MAX / 2, ..Default::default() });
            assert_eq!(plan(&cat, &k, &states, "auto", 1, NOW), Err(PlanError::AllBusy));
        }
    }

    #[test]
    fn old_windows_reset_and_low_quota_goes_last() {
        let cat = catalog();
        let groq = provider(&cat, "groq");
        let mut s = ProviderState { window_start: 1, used_requests: 999, used_tokens: 1, ..Default::default() };
        s.refresh(groq.window, NOW);
        assert_eq!((s.used_requests, s.used_tokens), (0, 0));
        let mut states = HashMap::new();
        states.insert("cerebras".to_string(), ProviderState { window_start: Window::Day.start(NOW), used_requests: 14_000, ..Default::default() });
        let a = plan(&cat, &keys(&["cerebras", "groq"]), &states, "auto", 1, NOW).unwrap();
        assert_eq!(a[0].provider, "groq");
        assert_eq!(a[1].provider, "cerebras");
    }

    #[test]
    fn long_prompts_pick_models_with_room() {
        let cat = catalog();
        let p = cat.providers.iter().find(|p| p.models.iter().map(|m| m.context).collect::<HashSet<_>>().len() > 1).unwrap();
        let small = p.models.iter().map(|m| m.context).min().unwrap();
        let a = plan(&cat, &keys(&[&p.id]), &HashMap::new(), "auto", small + 1, NOW).unwrap();
        assert!(p.models.iter().find(|m| m.id == a[0].model).unwrap().context > small);
    }

    #[test]
    fn skipped_models_fall_through_to_the_next() {
        let cat = catalog();
        let p = cat.providers.iter().find(|p| p.models.len() > 1).unwrap();
        let mut s = ProviderState::default();
        s.skip_models.insert(p.models[0].id.clone(), NOW + 1000);
        let mut states = HashMap::new();
        states.insert(p.id.clone(), s);
        let a = plan(&cat, &keys(&[&p.id]), &states, "auto", 1, NOW).unwrap();
        assert_eq!(a[0].model, p.models[1].id);
    }

    #[test]
    fn errors_are_classified() {
        assert_eq!(classify(429, "slow down", Some("12")), Outcome::RateLimited(12));
        assert_eq!(classify(429, "slow down", None), Outcome::RateLimited(60));
        assert_eq!(classify(429, "slow down", Some("99999")), Outcome::RateLimited(3600));
        assert_eq!(classify(429, "You exceeded your current quota", None), Outcome::OutOfQuota);
        assert_eq!(classify(402, "", None), Outcome::OutOfQuota);
        assert_eq!(classify(401, "invalid api key", None), Outcome::BadKey);
        assert_eq!(classify(403, "insufficient credits", None), Outcome::OutOfQuota);
        assert_eq!(classify(404, "", None), Outcome::ModelUnsupported);
        assert_eq!(classify(400, "The model `x` does not exist", None), Outcome::ModelUnsupported);
        assert_eq!(classify(400, "This model's maximum context length is 8192 tokens", None), Outcome::ContextTooLong);
        assert_eq!(classify(413, "Request too large: reduce the length", None), Outcome::ContextTooLong);
        assert_eq!(classify(503, "", None), Outcome::Down);
        assert_eq!(classify(400, "messages[0].role is required", None), Outcome::Client);
    }

    #[test]
    fn outcomes_update_state() {
        let cat = catalog();
        let p = provider(&cat, "groq");
        let mut s = ProviderState::default();
        apply(&mut s, &p, "m", &Outcome::RateLimited(30), NOW);
        assert_eq!(s.cooldown_until, NOW + 30_000);
        apply(&mut s, &p, "m", &Outcome::OutOfQuota, NOW);
        assert_eq!(s.cooldown_until, Window::Day.next(NOW));
        apply(&mut s, &p, "m", &Outcome::ModelUnsupported, NOW);
        assert!(s.skip_models.contains_key("m"));
        apply(&mut s, &p, "m", &Outcome::BadKey, NOW);
        assert!(s.disabled.is_some());
        assert_eq!(s.last_error.as_deref(), Some("key refused"));
    }

    #[test]
    fn usage_is_read_from_bodies_and_streams() {
        assert_eq!(usage_tokens(&serde_json::json!({"usage": {"total_tokens": 42}})), Some(42));
        assert_eq!(usage_tokens(&serde_json::json!({"usage": {"prompt_tokens": 10, "completion_tokens": 5}})), Some(15));
        assert_eq!(usage_tokens(&serde_json::json!({"choices": []})), None);
        let mut sc = UsageScanner::default();
        sc.feed(b"data: {\"choices\":[{\"delta\":{\"content\":\"hi\"}}]}\n\ndata: {\"choices\":[],\"usa");
        sc.feed(b"ge\":{\"prompt_tokens\":7,\"completion_tokens\":3}}\n\ndata: [DONE]\n\n");
        assert_eq!(sc.finish(), Some(10));
        let mut tail = UsageScanner::default();
        tail.feed(b"data: {\"usage\":{\"total_tokens\":9}}");
        assert_eq!(tail.finish(), Some(9));
    }

    #[test]
    fn upstream_body_swaps_model_and_asks_for_usage() {
        let cat = catalog();
        let groq = provider(&cat, "groq");
        let body = serde_json::json!({"model": "auto", "stream": true, "messages": []});
        let out = upstream_body(&body, "real-model", &groq);
        assert_eq!(out["model"], "real-model");
        assert_eq!(out["stream_options"]["include_usage"], true);
        let mistral = provider(&cat, "mistral");
        assert!(upstream_body(&body, "x", &mistral).get("stream_options").is_none());
    }

    #[test]
    fn tokens_compare_safely() {
        assert!(token_matches("abcdefghijklmnopqrstuvwx", "abcdefghijklmnopqrstuvwx"));
        assert!(!token_matches("abcdefghijklmnopqrstuvwX", "abcdefghijklmnopqrstuvwx"));
        assert!(!token_matches("short", "short"));
        assert!(!token_matches("", "abcdefghijklmnopqrstuvwx"));
    }

    #[test]
    fn auto_uses_only_free_models_unless_paid_is_allowed() {
        let cat = catalog();
        let paid = cat.providers.iter().find(|p| !p.free).unwrap().id.clone();
        assert_eq!(plan(&cat, &keys(&[&paid]), &HashMap::new(), "auto", 1, NOW), Err(PlanError::AllBusy));
        let a = plan(&cat, &keys(&[&paid, "groq"]), &HashMap::new(), "auto", 1, NOW).unwrap();
        assert!(a.iter().all(|x| x.provider == "groq"));
        let b = plan(&cat, &keys(&[&paid, "groq"]), &HashMap::new(), "auto-any", 1, NOW).unwrap();
        assert_eq!(b[0].provider, "groq");
        assert_eq!(b.last().unwrap().provider, paid);
        let pinned = plan(&cat, &keys(&[&paid]), &HashMap::new(), &format!("{paid}/x"), 1, NOW).unwrap();
        assert_eq!(pinned[0].provider, paid);
    }

    #[test]
    fn catalog_has_every_omniroute_provider_we_can_call() {
        let cat = catalog();
        assert!(cat.providers.len() >= 100);
        assert!(cat.providers.iter().filter(|p| p.free).count() >= 30);
        let ids: HashSet<&str> = cat.providers.iter().map(|p| p.id.as_str()).collect();
        assert_eq!(ids.len(), cat.providers.len());
        let secrets: HashSet<&str> = cat.providers.iter().map(|p| p.secret.as_str()).collect();
        assert_eq!(secrets.len(), cat.providers.len());
    }
}