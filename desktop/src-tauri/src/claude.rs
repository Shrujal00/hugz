use std::collections::HashMap;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
pub struct Runs(Mutex<HashMap<String, Arc<Mutex<Child>>>>);

const DROPPED_ENV: [&str; 7] = [
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "ANTHROPIC_BASE_URL",
    "ANTHROPIC_FOUNDRY_API_KEY",
    "CLAUDE_CODE_USE_BEDROCK",
    "CLAUDE_CODE_USE_VERTEX",
    "CLAUDE_CODE_USE_FOUNDRY",
];

fn find_claude() -> Option<PathBuf> {
    if let Some(custom) = std::env::var_os("HUGZ_CLAUDE_PATH").map(PathBuf::from).filter(|p| p.is_file()) {
        return Some(custom);
    }
    let mut dirs: Vec<PathBuf> = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).collect()).unwrap_or_default();
    if let Some(home) = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from) {
        for d in [".local/bin", ".claude/local", "bin", ".npm-global/bin", ".bun/bin", ".volta/bin", ".local/share/mise/shims"] {
            dirs.push(home.join(d));
        }
    }
    dirs.extend(["/usr/local/bin", "/opt/homebrew/bin", "/usr/bin"].map(PathBuf::from));
    let names: &[&str] = if cfg!(windows) { &["claude.exe", "claude.cmd"] } else { &["claude"] };
    dirs.iter().flat_map(|d| names.iter().map(move |n| d.join(n))).find(|p| p.is_file())
}

fn command(path: &PathBuf) -> Command {
    let mut cmd = Command::new(path);
    for key in DROPPED_ENV {
        cmd.env_remove(key);
    }
    cmd.env("DISABLE_AUTOUPDATER", "1")
        .env("DISABLE_TELEMETRY", "1")
        .env("DISABLE_ERROR_REPORTING", "1")
        .env("MCP_TOOL_TIMEOUT", "900000")
        .env("MCP_TIMEOUT", "30000");
    cmd
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ClaudeStatus {
    installed: bool,
    version: Option<String>,
    logged_in: bool,
    auth_method: Option<String>,
}

#[tauri::command]
pub async fn claude_status() -> ClaudeStatus {
    tauri::async_runtime::spawn_blocking(|| {
        let Some(path) = find_claude() else {
            return ClaudeStatus { installed: false, version: None, logged_in: false, auth_method: None };
        };
        let version = command(&path)
            .arg("--version")
            .output()
            .ok()
            .map(|o| String::from_utf8_lossy(&o.stdout).split_whitespace().next().unwrap_or("").to_string())
            .filter(|v| !v.is_empty());
        let auth: serde_json::Value = command(&path)
            .args(["auth", "status"])
            .output()
            .ok()
            .and_then(|o| serde_json::from_slice(&o.stdout).ok())
            .unwrap_or_default();
        ClaudeStatus {
            installed: true,
            version,
            logged_in: auth["loggedIn"].as_bool().unwrap_or(false),
            auth_method: auth["authMethod"].as_str().map(String::from),
        }
    })
    .await
    .unwrap_or(ClaudeStatus { installed: false, version: None, logged_in: false, auth_method: None })
}

#[tauri::command]
pub async fn claude_login() -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(|| {
        let path = find_claude().ok_or("Claude Code isn't installed on this computer.")?;
        let status = command(&path).args(["auth", "login"]).stdin(Stdio::null()).status().map_err(|e| e.to_string())?;
        if status.success() { Ok(()) } else { Err("Claude didn't finish signing in.".to_string()) }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn claude_run(
    app: AppHandle,
    runs: State<'_, Runs>,
    run_id: String,
    args: Vec<String>,
    prompt: String,
    on_line: Channel<String>,
) -> Result<i32, String> {
    let path = find_claude().ok_or("Claude Code isn't installed on this computer.")?;
    let cwd = app.path().app_data_dir().map_err(|e| e.to_string())?.join("claude-code");
    std::fs::create_dir_all(&cwd).map_err(|e| e.to_string())?;

    let mut child = command(&path)
        .args(&args)
        .current_dir(&cwd)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;

    let mut stdin = child.stdin.take().ok_or("no stdin")?;
    let stdout = child.stdout.take().ok_or("no stdout")?;
    let mut stderr = child.stderr.take().ok_or("no stderr")?;
    let child = Arc::new(Mutex::new(child));
    runs.0.lock().map_err(|e| e.to_string())?.insert(run_id.clone(), child.clone());

    std::thread::spawn(move || {
        let _ = stdin.write_all(prompt.as_bytes());
    });
    let stderr_text = std::thread::spawn(move || {
        let mut buf = String::new();
        let _ = stderr.read_to_string(&mut buf);
        buf
    });

    let result = tauri::async_runtime::spawn_blocking(move || {
        for line in BufReader::new(stdout).lines() {
            match line {
                Ok(l) if !l.trim().is_empty() => {
                    if on_line.send(l).is_err() {
                        break;
                    }
                }
                Ok(_) => {}
                Err(_) => break,
            }
        }
        loop {
            if let Ok(mut c) = child.lock() {
                if let Ok(Some(status)) = c.try_wait() {
                    return status.code().unwrap_or(-1);
                }
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    })
    .await
    .map_err(|e| e.to_string());

    runs.0.lock().map_err(|e| e.to_string())?.remove(&run_id);
    let code = result?;
    if code == 0 {
        return Ok(0);
    }
    let err = stderr_text.join().unwrap_or_default();
    let tail: Vec<&str> = err.lines().rev().take(4).collect();
    Err(tail.into_iter().rev().collect::<Vec<_>>().join("\n"))
}

#[tauri::command]
pub fn claude_cancel(runs: State<'_, Runs>, run_id: String) -> Result<(), String> {
    if let Some(child) = runs.0.lock().map_err(|e| e.to_string())?.get(&run_id) {
        let _ = child.lock().map_err(|e| e.to_string())?.kill();
    }
    Ok(())
}
