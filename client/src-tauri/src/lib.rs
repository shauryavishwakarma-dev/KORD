#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

fn match_known_game(proc_name: &str) -> Option<&'static str> {
    let lower = proc_name.trim().to_ascii_lowercase();
    let known: &[(&str, &str)] = &[
        ("fastclient", "Fast Client"),
        ("fast-client", "Fast Client"),
        ("fast client", "Fast Client"),
        ("valorant", "Valorant"),
        ("cs2", "Counter-Strike 2"),
        ("csgo", "Counter-Strike 2"),
        ("minecraft", "Minecraft"),
        ("league of legends", "League of Legends"),
        ("fortnite", "Fortnite"),
        ("gta5", "Grand Theft Auto V"),
        ("roblox", "Roblox"),
        ("eldenring", "Elden Ring"),
        ("r5apex", "Apex Legends"),
        ("cyberpunk2077", "Cyberpunk 2077"),
        ("dota2", "Dota 2"),
        ("overwatch", "Overwatch 2"),
        ("genshinimpact", "Genshin Impact"),
        ("terraria", "Terraria"),
        ("stardewvalley", "Stardew Valley"),
        ("rocketleague", "Rocket League"),
        ("hollow_knight", "Hollow Knight"),
        ("spotify", "Spotify"),
        ("obs64", "OBS Studio"),
        ("obs", "OBS Studio"),
    ];
    for (needle, label) in known {
        if lower.contains(needle) {
            return Some(label);
        }
    }
    None
}

#[tauri::command]
fn detect_running_game() -> Option<String> {
    #[cfg(target_os = "linux")]
    {
        if let Ok(entries) = std::fs::read_dir("/proc") {
            for entry in entries.flatten() {
                let name = entry.file_name();
                if !name.to_string_lossy().chars().all(|c| c.is_ascii_digit()) {
                    continue;
                }
                let comm_path = entry.path().join("comm");
                if let Ok(comm) = std::fs::read_to_string(comm_path) {
                    if let Some(game) = match_known_game(&comm) {
                        return Some(game.to_string());
                    }
                }
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        if let Ok(output) = std::process::Command::new("tasklist")
            .args(["/FO", "CSV", "/NH"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
        {
            let text = String::from_utf8_lossy(&output.stdout);
            for line in text.lines() {
                if let Some(first) = line.split(',').next() {
                    let proc_name = first.trim_matches('"');
                    if let Some(game) = match_known_game(proc_name) {
                        return Some(game.to_string());
                    }
                }
            }
        }
    }

    None
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![detect_running_game])
        .setup(|app| {
            #[cfg(desktop)]
            {
                let open_item = MenuItem::with_id(app, "open", "Open Kord", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

                let mut tray_builder = TrayIconBuilder::new()
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "open" => {
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                    });

                if let Some(icon) = app.default_window_icon().cloned() {
                    tray_builder = tray_builder.icon(icon);
                }

                tray_builder.build(app)?;
            }

            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Kord");
}
