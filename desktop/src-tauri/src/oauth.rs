use std::io::{BufRead, BufReader, ErrorKind, Write};
use std::net::TcpListener;
use std::time::{Duration, Instant};

use tauri::ipc::Channel;

const DONE_PAGE: &str = "<!doctype html><html><head><meta charset=\"utf-8\"><title>Hugz</title><style>html,body{height:100%;margin:0;background:#000;color:#f6f5f8;font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;text-align:center}h1{font-size:30px;margin:18px 0 6px;letter-spacing:-.02em}p{color:#9b9aa5;margin:0}</style></head><body><div><svg width=\"88\" height=\"88\" viewBox=\"0 0 100 100\"><circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"#f6f5f8\"/><rect x=\"31\" y=\"44\" width=\"9\" height=\"7\" rx=\"3.5\" fill=\"#0a0a0a\"/><rect x=\"60\" y=\"44\" width=\"9\" height=\"7\" rx=\"3.5\" fill=\"#0a0a0a\"/></svg><h1>You're connected</h1><p>You can close this tab and go back to Hugz.</p></div></body></html>";

fn respond(stream: &mut std::net::TcpStream, status: &str, body: &str) {
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
}

#[tauri::command]
pub async fn oauth_listen(on_port: Channel<u16>) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
        let port = listener.local_addr().map_err(|e| e.to_string())?.port();
        listener.set_nonblocking(true).map_err(|e| e.to_string())?;
        on_port.send(port).map_err(|e| e.to_string())?;

        let deadline = Instant::now() + Duration::from_secs(300);
        loop {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut line = String::new();
                    if BufReader::new(&stream).read_line(&mut line).is_err() {
                        continue;
                    }
                    let target = line.split_whitespace().nth(1).unwrap_or("").to_string();
                    if target.starts_with("/callback") {
                        respond(&mut stream, "200 OK", DONE_PAGE);
                        return Ok(target);
                    }
                    respond(&mut stream, "404 Not Found", "");
                }
                Err(e) if e.kind() == ErrorKind::WouldBlock => {
                    if Instant::now() > deadline {
                        return Err("The sign-in took too long. Try again.".to_string());
                    }
                    std::thread::sleep(Duration::from_millis(100));
                }
                Err(e) => return Err(e.to_string()),
            }
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only https links can be opened.".to_string());
    }
    #[cfg(target_os = "linux")]
    let mut command = std::process::Command::new("xdg-open");
    #[cfg(target_os = "macos")]
    let mut command = std::process::Command::new("open");
    #[cfg(target_os = "windows")]
    let mut command = {
        let mut c = std::process::Command::new("rundll32");
        c.arg("url.dll,FileProtocolHandler");
        c
    };
    command.arg(&url).spawn().map(|_| ()).map_err(|e| e.to_string())
}
