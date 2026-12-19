// El «intérprete»: un modelo de lenguaje pequeño (Qwen3-4B, Apache 2.0) corriendo EN ESTE EQUIPO con llama.cpp
// (llama-server, MIT), escuchando solo en 127.0.0.1. Cada pregunta lleva un JSON Schema que llama.cpp convierte en
// gramática (GBNF): el modelo SOLO puede responder con campos y opciones que existen en la app. No escribe texto libre.
// Va en un proceso aparte (y no dentro de la app) porque whisper.cpp y llama.cpp traen cada uno su copia de ggml.
use serde_json::{json, Value};
use std::net::TcpListener;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

pub struct Interprete { hijo: Child, puerto: u16 }

fn puerto_libre() -> Result<u16, String> {
    let l = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    Ok(l.local_addr().map_err(|e| e.to_string())?.port())
}

impl Interprete {
    /// Arranca llama-server con el modelo. gpu: capas en la GPU (Metal en Mac; en Windows el motor de CPU ignora esto).
    pub fn iniciar(servidor: &Path, modelo: &Path, gpu: bool) -> Result<Interprete, String> {
        let puerto = puerto_libre()?;
        let hilos = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).clamp(2, 8).to_string();
        let p = puerto.to_string();
        let m = modelo.to_string_lossy().to_string();
        let mut c = Command::new(servidor);
        c.args(["-m", &m, "--host", "127.0.0.1", "--port", &p, "-c", "4096", "-t", &hilos, "-ngl", if gpu { "99" } else { "0" }, "--no-webui", "-np", "1"]);
        if let Some(d) = servidor.parent() { c.current_dir(d); }
        c.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            c.creation_flags(0x0800_0000);
        }
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            if let Ok(md) = std::fs::metadata(servidor) { let mut pm = md.permissions(); pm.set_mode(0o755); let _ = std::fs::set_permissions(servidor, pm); }
        }
        let hijo = c.spawn().map_err(|e| format!("No se pudo iniciar el intérprete: {e}"))?;
        let mut it = Interprete { hijo, puerto };
        // cargar 2,5 GB del disco puede tardar en un equipo lento
        let t0 = Instant::now();
        loop {
            if let Ok(Some(s)) = it.hijo.try_wait() { return Err(format!("El intérprete se cerró al iniciar ({s})")); }
            if let Ok(r) = ureq::get(&format!("http://127.0.0.1:{}/health", it.puerto)).call() { if r.status() == 200 { break; } }
            if t0.elapsed() > Duration::from_secs(180) { it.detener(); return Err("El intérprete no respondió a tiempo".into()); }
            std::thread::sleep(Duration::from_millis(400));
        }
        Ok(it)
    }

    pub fn vivo(&mut self) -> bool { matches!(self.hijo.try_wait(), Ok(None)) }

    /// Pregunta con salida restringida. prompt: texto completo (con la plantilla de chat). esquema: JSON Schema.
    pub fn preguntar(&self, prompt: &str, esquema: &Value, max_tokens: u32) -> Result<Value, String> {
        let cuerpo = json!({
            "prompt": prompt, "json_schema": esquema, "n_predict": max_tokens.min(512),
            "temperature": 0.0, "top_k": 1, "cache_prompt": true, "stream": false
        });
        let mut r = ureq::post(&format!("http://127.0.0.1:{}/completion", self.puerto))
            .config().timeout_global(Some(Duration::from_secs(60))).build()
            .send_json(&cuerpo).map_err(|e| format!("Intérprete: {e}"))?;
        let v: Value = r.body_mut().read_json().map_err(|e| format!("Intérprete: {e}"))?;
        let txt = v.get("content").and_then(|c| c.as_str()).unwrap_or("").trim().to_string();
        serde_json::from_str(&txt).map_err(|_| format!("Intérprete: respuesta no válida «{}»", txt.chars().take(120).collect::<String>()))
    }

    pub fn detener(&mut self) { let _ = self.hijo.kill(); let _ = self.hijo.wait(); }
}

impl Drop for Interprete { fn drop(&mut self) { self.detener(); } }
