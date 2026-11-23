mod claude;
mod oauth;

#[cfg(target_os = "linux")]
fn fix_webkit_rendering() {
    for (key, value) in [
        ("WEBKIT_DISABLE_DMABUF_RENDERER", "1"),
        ("__NV_DISABLE_EXPLICIT_SYNC", "1"),
    ] {
        if std::env::var_os(key).is_none() {
            unsafe { std::env::set_var(key, value) };
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "linux")]
    fix_webkit_rendering();

    tauri::Builder::default()
        .manage(claude::Runs::default())
        .invoke_handler(tauri::generate_handler![
            oauth::oauth_listen,
            oauth::open_url,
            claude::claude_status,
            claude::claude_login,
            claude::claude_run,
            claude::claude_cancel
        ])
        .run(tauri::generate_context!())
        .expect("error while running Hugz");
}
