use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{Manager, RunEvent, State};

trait SemJanela {
    fn creation_flags_sem_janela(&mut self) -> &mut Self;
}
impl SemJanela for Command {
    fn creation_flags_sem_janela(&mut self) -> &mut Self {
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            self.creation_flags(0x0800_0000);
        }
        self
    }
}

struct Backend {
    token: String,
    child: Mutex<Option<Child>>,
}

#[tauri::command]
fn obter_token(state: State<Backend>) -> String {
    state.token.clone()
}

/// Sobe a API local. Prefere o executável empacotado ao lado do app; em desenvolvimento usa o Python do projeto.
fn iniciar_backend(token: &str) -> Option<Child> {
    let exe = std::env::current_exe().ok()?;
    let ao_lado = exe.parent()?.join("irfacil-backend.exe");
    let mut cmd = if ao_lado.exists() {
        Command::new(ao_lado)
    } else {
        let raiz = std::env::var("IRFACIL_ROOT")
            .unwrap_or_else(|_| concat!(env!("CARGO_MANIFEST_DIR"), "/../../..").to_string());
        let py = std::env::var("IRFACIL_PYTHON")
            .unwrap_or_else(|_| format!("{raiz}/.venv/Scripts/python.exe"));
        let mut c = Command::new(py);
        c.args(["-m", "app.backend.serve"]).current_dir(raiz);
        c
    };
    cmd.env("IRFACIL_TOKEN", token)
        .env("IRFACIL_PARENT_PID", std::process::id().to_string())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // sem janela de console
    }
    cmd.spawn().ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let token = uuid::Uuid::new_v4().simple().to_string() + &uuid::Uuid::new_v4().simple().to_string();
    let child = iniciar_backend(&token);
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(Backend { token, child: Mutex::new(child) })
        .invoke_handler(tauri::generate_handler![obter_token])
        .build(tauri::generate_context!())
        .expect("erro ao montar o aplicativo")
        .run(|app, evento| {
            if let RunEvent::Exit = evento {
                if let Some(mut c) = app.state::<Backend>().child.lock().unwrap().take() {
                    // O executável empacotado tem processo pai e filho: encerra a árvore inteira.
                    let _ = Command::new("taskkill")
                        .args(["/PID", &c.id().to_string(), "/T", "/F"])
                        .creation_flags_sem_janela()
                        .status();
                    let _ = c.kill();
                }
            }
        });
}
