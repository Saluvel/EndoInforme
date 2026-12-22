// Comandos del dictado local para la página (fuente/features/voznativa.js). La lógica está en desktop/voz.
// Los modelos viven en <carpeta de datos de la app>/voz y se descargan solo cuando el médico activa el dictado local.
use endo_voz::dictado::{Evento, Motor};
use endo_voz::interprete::Interprete;
use endo_voz::modelos::{self, Pieza, Progreso};
use endo_voz::oido::{Oido, Vad};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex, OnceLock};
use tauri::{AppHandle, Manager};

struct Descarga { prog: Arc<Progreso>, estado: String, error: String }

fn motor() -> &'static Mutex<Motor> { static M: OnceLock<Mutex<Motor>> = OnceLock::new(); M.get_or_init(|| Mutex::new(Motor::new())) }
fn ia() -> &'static Mutex<Option<Interprete>> { static I: OnceLock<Mutex<Option<Interprete>>> = OnceLock::new(); I.get_or_init(|| Mutex::new(None)) }
fn descargas() -> &'static Mutex<HashMap<String, Descarga>> { static D: OnceLock<Mutex<HashMap<String, Descarga>>> = OnceLock::new(); D.get_or_init(|| Mutex::new(HashMap::new())) }
fn cargado() -> &'static Mutex<String> { static C: OnceLock<Mutex<String>> = OnceLock::new(); C.get_or_init(|| Mutex::new(String::new())) }

fn carpeta(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map(|d| d.join("voz")).map_err(|e| e.to_string())
}
fn gpu() -> bool { cfg!(target_os = "macos") }
fn err<E: ToString>(e: E) -> String { e.to_string() }

/// Memoria RAM total en GB (Mac: sysctl; Windows: lo calcula la página con navigator.deviceMemory)
fn memoria_gb() -> u64 {
    #[cfg(target_os = "macos")]
    {
        if let Ok(o) = std::process::Command::new("/usr/sbin/sysctl").args(["-n", "hw.memsize"]).output() {
            if let Ok(b) = String::from_utf8_lossy(&o.stdout).trim().parse::<u64>() { return (b + (1 << 29)) >> 30; }
        }
    }
    0
}

/// Qué hay, qué falta y qué se recomienda para este equipo
#[tauri::command]
pub fn voz_info(app: AppHandle) -> Result<Value, String> {
    let dir = carpeta(&app)?;
    let piezas: Vec<Value> = modelos::catalogo().iter().map(|p| json!({
        "id": p.id, "tipo": p.tipo, "nombre": p.nombre, "bytes": p.bytes, "licencia": p.licencia, "nota": p.nota,
        "presente": modelos::presente(&dir, p), "disponible": p.sha256.len() == 64, "archivo": modelos::nombre_en_url(p),
    })).collect();
    let nucleos = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
    // Apple Silicon (Metal) o un PC con 6+ núcleos: el oído grande. Si no, el liviano.
    // turbo solo con la GPU de un Mac Apple Silicon: sin GPU (Windows/Intel) tarda ~50 s por frase en 4 núcleos
    // (banco de CI); small tarda ~4-10 s. Con 12+ núcleos turbo puede ser aceptable.
    let rec = if (cfg!(target_os = "macos") && std::env::consts::ARCH == "aarch64") || nucleos >= 12 { "oido-turbo" } else { "oido-small" };
    let m = motor().lock().map_err(err)?;
    Ok(json!({
        "piezas": piezas, "recomendado": rec, "nucleos": nucleos, "memoria_gb": memoria_gb(), "gpu": gpu(), "os": std::env::consts::OS, "arch": std::env::consts::ARCH,
        "cargado": cargado().lock().map(|c| c.clone()).unwrap_or_default(), "escuchando": m.escuchando(),
        "ia": ia().lock().map(|i| i.is_some()).unwrap_or(false),
    }))
}

/// Empieza a descargar (en segundo plano) las piezas pedidas. El avance se lee con voz_progreso.
#[tauri::command]
pub fn voz_descargar(app: AppHandle, ids: Vec<String>) -> Result<(), String> {
    let dir = carpeta(&app)?;
    let cat = modelos::catalogo();
    let lista: Vec<Pieza> = ids.iter().filter_map(|id| cat.iter().find(|p| &p.id == id).cloned()).collect();
    if lista.len() != ids.len() { return Err("Pieza desconocida".into()); }
    let mut d = descargas().lock().map_err(err)?;
    for p in lista {
        if d.get(&p.id).map(|x| x.estado == "bajando").unwrap_or(false) { continue; }
        let prog = Arc::new(Progreso::default());
        d.insert(p.id.clone(), Descarga { prog: prog.clone(), estado: "bajando".into(), error: String::new() });
        let dir = dir.clone();
        std::thread::spawn(move || {
            let r = modelos::descargar(&dir, &p, prog);
            if let Ok(mut d) = descargas().lock() {
                if let Some(x) = d.get_mut(&p.id) {
                    match r { Ok(_) => x.estado = "listo".into(), Err(e) => { x.estado = "error".into(); x.error = e; } }
                }
            }
        });
    }
    Ok(())
}

#[tauri::command]
pub fn voz_progreso() -> Value {
    let d = match descargas().lock() { Ok(d) => d, Err(_) => return json!({}) };
    let mut o = serde_json::Map::new();
    for (k, x) in d.iter() {
        o.insert(k.clone(), json!({ "estado": x.estado, "error": x.error, "bytes": x.prog.bytes.load(Ordering::Relaxed), "total": x.prog.total.load(Ordering::Relaxed) }));
    }
    Value::Object(o)
}

#[tauri::command]
pub fn voz_cancelar() {
    if let Ok(d) = descargas().lock() { for x in d.values() { x.prog.cancelar.store(true, Ordering::Relaxed); } }
}

/// Borra modelos descargados (libera espacio). Descarga de memoria lo que se borre.
#[tauri::command]
pub fn voz_borrar(app: AppHandle, ids: Vec<String>) -> Result<(), String> {
    let dir = carpeta(&app)?;
    for p in modelos::catalogo().iter().filter(|p| ids.contains(&p.id)) {
        if p.tipo == "oido" || p.tipo == "vad" {
            if let Ok(mut m) = motor().lock() { m.detener(); if let Ok(mut o) = m.oido.lock() { *o = None; } if let Ok(mut v) = m.vad.lock() { *v = None; } }
            if let Ok(mut c) = cargado().lock() { c.clear(); }
        }
        if p.tipo == "ia" || p.tipo == "motor-ia" { if let Ok(mut i) = ia().lock() { *i = None; } }
        modelos::borrar(&dir, p);
        if let Ok(mut d) = descargas().lock() { d.remove(&p.id); }
    }
    Ok(())
}

/// Plan B (redes de hospital que cortan descargas grandes): abre en el navegador la dirección de la pieza.
/// Solo direcciones del catálogo compilado en la app: la página no puede pedir otra.
#[tauri::command]
pub fn voz_abrir_pieza(id: String) -> Result<(), String> {
    let p = modelos::catalogo().into_iter().find(|p| p.id == id).ok_or("Pieza desconocida")?;
    if !p.url.starts_with("https://") || p.url.chars().any(|c| c.is_whitespace() || "\"'&|^%`<>".contains(c)) { return Err("URL no permitida".into()); }
    #[cfg(target_os = "windows")]
    let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &p.url]).spawn();
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&p.url).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(&p.url).spawn();
    r.map(|_| ()).map_err(err)
}

/// «Chrome como micrófono»: arranca el puente local (127.0.0.1) y, si `abrir` y Chrome aún no está conectado, abre su
/// página en el navegador predeterminado. El audio que llega de ahí va a Whisper mientras se dicta con `externo`.
#[tauri::command]
pub fn voz_puente(app: AppHandle, abrir: Option<bool>) -> Result<Value, String> {
    let p = endo_voz::puente::iniciar(std::sync::Arc::new(|m: Vec<f32>| match motor().lock() { Ok(mo) => { mo.audio(m); mo.externo_activo() } Err(_) => false }))?;
    let conectado = p.conectado();
    if abrir.unwrap_or(false) && !conectado {
        let url = p.url();
        #[cfg(target_os = "windows")]
        let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
        #[cfg(target_os = "macos")]
        let r = std::process::Command::new("open").arg(&url).spawn();
        #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
        let r = std::process::Command::new("xdg-open").arg(&url).spawn();
        r.map_err(err)?;
        // cuando el navegador ya manda audio, EndoInforme vuelve al frente para dictar ahí (hasta 2 min de espera)
        std::thread::spawn(move || {
            for _ in 0..240 {
                std::thread::sleep(std::time::Duration::from_millis(500));
                if p.conectado() { if let Some(w) = app.webview_windows().values().next() { let _ = w.unminimize(); let _ = w.set_focus(); } break; }
            }
        });
    }
    Ok(json!({ "conectado": conectado, "puerto": p.puerto }))
}

/// Edge como micrófono sin pestaña: Edge (firmado por Microsoft) escucha sin ventana y le pasa el audio al puente local.
/// Respeta el permiso de Edge: la primera vez abre una ventanita para que el médico dé «Permitir»; después usa ese
/// mismo permiso sin ventana. Windows muestra el ícono del micrófono mientras escucha y la app avisa en pantalla.
#[tauri::command]
pub async fn voz_oculto(desacoplado: Option<bool>) -> Result<Value, String> {
    let des = desacoplado.unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        use endo_voz::puente as pu;
        let p = pu::iniciar(std::sync::Arc::new(|m: Vec<f32>| match motor().lock() { Ok(mo) => { mo.audio(m); mo.externo_activo() } Err(_) => false }))?;
        if p.conectado() { return Ok(json!({ "conectado": true })); }
        // 1) sin ventana, con el permiso ya dado
        pu::abrir_oculto(&p.url(), false, des)?;
        if pu::esperar_audio(p, 12_000) { return Ok(json!({ "conectado": true })); }
        // 2) primera vez: ventanita de Edge para «Permitir» (hasta 90 s), luego otra vez sin ventana
        pu::abrir_oculto(&(p.url() + "&v=1"), true, des)?;
        if !pu::esperar_audio(p, 90_000) { pu::cerrar_oculto(); return Err("Edge no entregó audio (¿no se dio «Permitir»?)".to_string()); }
        pu::abrir_oculto(&p.url(), false, des)?;
        if pu::esperar_audio(p, 12_000) { return Ok(json!({ "conectado": true, "permiso": true })); }
        // si Edge no recuerda el permiso sin ventana, se queda la ventanita (minimizable) escuchando
        pu::abrir_oculto(&(p.url() + "&v=1"), true, des)?;
        if pu::esperar_audio(p, 30_000) { return Ok(json!({ "conectado": true, "ventana": true })); }
        pu::cerrar_oculto();
        Err("Edge no entregó audio".to_string())
    }).await.map_err(err)?
}

/// Diagnóstico: antivirus que Windows tiene registrados (para saber qué bloquea el micrófono en un PC). Solo lectura.
#[tauri::command]
pub async fn voz_seguridad() -> String {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        return tauri::async_runtime::spawn_blocking(|| {
            std::process::Command::new("powershell.exe").creation_flags(0x0800_0000)
                .args(["-NoProfile", "-NonInteractive", "-Command", "(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct).displayName -join ', '"])
                .output().ok().map(|o| String::from_utf8_lossy(&o.stdout).trim().chars().take(200).collect()).unwrap_or_default()
        }).await.unwrap_or_default();
    }
    #[cfg(not(windows))]
    String::new()
}

/// «Ya lo bajé»: busca en Descargas las piezas bajadas con el navegador, revisa su SHA-256 y las instala.
/// Lento (lee cientos de MB), por eso async. Devuelve las que quedaron instaladas y los errores de las demás.
#[tauri::command]
pub async fn voz_importar(app: AppHandle, ids: Vec<String>) -> Result<Value, String> {
    let dir = carpeta(&app)?;
    let bajadas = app.path().download_dir().map_err(err)?;
    let cat = modelos::catalogo();
    let lista: Vec<Pieza> = ids.iter().filter_map(|id| cat.iter().find(|p| &p.id == id).cloned()).collect();
    tauri::async_runtime::spawn_blocking(move || {
        let (mut ok, mut errores) = (Vec::new(), serde_json::Map::new());
        for p in lista {
            if modelos::presente(&dir, &p) { ok.push(p.id.clone()); continue; }
            match modelos::importar(&dir, &p, &bajadas) {
                Ok(_) => {
                    if let Ok(mut d) = descargas().lock() { d.remove(&p.id); }
                    ok.push(p.id.clone());
                }
                Err(e) => { errores.insert(p.id.clone(), Value::String(e)); }
            }
        }
        json!({ "ok": ok, "errores": errores, "carpeta": bajadas.to_string_lossy() })
    }).await.map_err(err)
}

/// Carga el oído (y Silero VAD si está) en memoria. Tarda unos segundos la primera vez.
#[tauri::command]
pub async fn voz_cargar(app: AppHandle, oido: String) -> Result<Value, String> {
    let dir = carpeta(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        if cargado().lock().map(|c| *c == oido).unwrap_or(false) { return Ok(json!({ "modelo": oido })); }
        let p = modelos::pieza(&oido).filter(|p| p.tipo == "oido").ok_or("Modelo de voz desconocido")?;
        if !modelos::presente(&dir, &p) { return Err("El modelo de voz aún no está descargado".to_string()); }
        let t0 = std::time::Instant::now();
        let o = Oido::cargar(&modelos::ruta(&dir, &p), gpu())?;
        let vad = modelos::catalogo().into_iter().find(|p| p.tipo == "vad").filter(|p| modelos::presente(&dir, p)).and_then(|p| Vad::cargar(&modelos::ruta(&dir, &p)).ok());
        let con_vad = vad.is_some();
        let m = motor().lock().map_err(err)?;
        *m.oido.lock().map_err(err)? = Some(o);
        *m.vad.lock().map_err(err)? = vad;
        *cargado().lock().map_err(err)? = oido.clone();
        Ok(json!({ "modelo": oido, "vad": con_vad, "ms": t0.elapsed().as_millis() as u64 }))
    }).await.map_err(err)?
}

#[tauri::command]
pub fn voz_iniciar(pausa_ms: Option<u32>, externo: Option<bool>) -> Result<(), String> {
    let mut m = motor().lock().map_err(err)?;
    if let Some(p) = pausa_ms { m.ajustes.pausa_ms = p.clamp(400, 3000); }
    m.iniciar_con(externo.unwrap_or(false))
}

/// Trozo de audio del micrófono de la página (16 kHz mono), cuando el micrófono nativo no abrió (Windows)
#[tauri::command]
pub fn voz_audio(muestras: Vec<f32>) {
    if muestras.len() > 64_000 { return; }
    if let Ok(m) = motor().lock() { m.audio(muestras); }
}

#[tauri::command]
pub fn voz_cortar() { if let Ok(m) = motor().lock() { m.cortar(); } }

#[tauri::command]
pub fn voz_detener() {
    if let Ok(mut m) = motor().lock() { m.detener(); }
    let v = endo_voz::puente::vuelta(); // suelta el micrófono del navegador oculto (sin trabar la ventana)
    if v > 0 { std::thread::spawn(move || endo_voz::puente::cerrar_oculto_si(v)); }
}

/// Lo que pasó desde la última vez (textos transcritos, estado del micrófono, errores)
#[tauri::command]
pub fn voz_eventos() -> Vec<Evento> { motor().lock().map(|m| m.eventos()).unwrap_or_default() }

/// Vocabulario extra para Whisper (palabras que el médico corrigió en este equipo). Máximo ~300 caracteres.
#[tauri::command]
pub fn voz_pista(texto: String) {
    let t: String = texto.chars().filter(|c| !c.is_control()).take(300).collect();
    if let Ok(m) = motor().lock() { if let Ok(mut p) = m.pista.lock() { *p = t; } }
}

/// Arranca el intérprete (Qwen3 con llama.cpp). Tarda de 5 a 60 s la primera vez según el disco.
#[tauri::command]
pub async fn ia_iniciar(app: AppHandle) -> Result<(), String> {
    let dir = carpeta(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut g = ia().lock().map_err(err)?;
        if let Some(i) = g.as_mut() { if i.vivo() { return Ok(()); } }
        let cat = modelos::catalogo();
        let mot = cat.iter().find(|p| p.tipo == "motor-ia").ok_or("El intérprete no está disponible para este sistema")?;
        let mo = cat.iter().find(|p| p.tipo == "ia").ok_or("Falta el modelo del intérprete")?;
        if !modelos::presente(&dir, mot) || !modelos::presente(&dir, mo) { return Err("El intérprete aún no está descargado".to_string()); }
        let exe = if cfg!(target_os = "windows") { "llama-server.exe" } else { "llama-server" };
        let srv = modelos::buscar(&modelos::ruta(&dir, mot), exe).ok_or("No se encontró llama-server en el motor descargado")?;
        *g = Some(Interprete::iniciar(&srv, &modelos::ruta(&dir, mo), gpu())?);
        Ok(())
    }).await.map_err(err)?
}

/// Una pregunta al intérprete con su JSON Schema (la respuesta solo puede ser lo que el esquema permite)
#[tauri::command]
pub async fn ia_preguntar(prompt: String, esquema: Value, max: Option<u32>) -> Result<Value, String> {
    if prompt.len() > 60_000 { return Err("Pregunta demasiado larga".into()); }
    tauri::async_runtime::spawn_blocking(move || {
        let g = ia().lock().map_err(err)?;
        let i = g.as_ref().ok_or("El intérprete no está iniciado")?;
        i.preguntar(&prompt, &esquema, max.unwrap_or(160))
    }).await.map_err(err)?
}

#[tauri::command]
pub fn ia_detener() { if let Ok(mut g) = ia().lock() { *g = None; } }

/// Al cerrar la app: soltar micrófono y cerrar el intérprete
pub fn cerrar() {
    if let Ok(mut m) = motor().lock() { m.detener(); }
    endo_voz::puente::cerrar_oculto();
    if let Ok(mut g) = ia().lock() { *g = None; }
}
