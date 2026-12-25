// Ventana de escritorio que carga EndoInforme (un solo HTML, sin internet).
// Persistencia: las preferencias, plantillas, perfiles y clave (claves "endoinforme.*" del almacenamiento local)
// se guardan además en un archivo dentro de la carpeta de datos de la app, que sobrevive a cerrar/abrir y a
// actualizar de versión. Al abrir, ese archivo se inyecta antes de que cargue la página y restaura lo que falte.
// Nunca se guardan datos de pacientes (esos viven solo en memoria).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod firma;
mod voz;

use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

fn ruta_datos(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join("endoinforme-datos.json"))
}

#[tauri::command]
fn guardar_datos(app: AppHandle, datos: String) -> Result<(), String> {
    // solo JSON válido; escritura atómica (archivo temporal + renombrar) y respaldo del anterior
    serde_json::from_str::<serde_json::Value>(&datos).map_err(|e| e.to_string())?;
    let p = ruta_datos(&app).ok_or("sin carpeta de datos")?;
    if let Some(dir) = p.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    if p.exists() {
        let _ = fs::copy(&p, p.with_extension("json.bak"));
    }
    let tmp = p.with_extension("json.tmp");
    fs::write(&tmp, datos.as_bytes()).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

#[tauri::command]
fn info_app() -> serde_json::Value {
    let os = match std::env::consts::OS { "macos" => "macos", "windows" => "windows", o => o };
    serde_json::json!({ "version": env!("CARGO_PKG_VERSION"), "os": os, "arch": std::env::consts::ARCH, "auto": true, "firma": !firma::sin_clave() })
}

// Abre en el navegador del sistema SOLO descargas del repositorio oficial (actualizaciones)
#[tauri::command]
fn abrir_url(url: String) -> Result<(), String> {
    // Releases (sin caracteres especiales), o issue nuevo / correo SOLO a soporte (la misma dirección de features/reportar.js) (URL codificada: solo caracteres URL seguros, sin comillas ni shell)
    let rel = url.starts_with("https://github.com/Saluvel/EndoInforme/releases/")
        && !url.chars().any(|c| c.is_whitespace() || c == '"' || c == '\'' || c == '&' || c == '|' || c == '^' || c == '%' || c == '`');
    let enc = (url.starts_with("https://github.com/Saluvel/EndoInforme/issues/new?") || url.starts_with("mailto:endoinforme.soporte@gmail.com?"))
        && url.len() < 8000
        && url.chars().all(|c| c.is_ascii_alphanumeric() || "-._~:/?#@!$&()*+,;=%".contains(c));
    // literatura de «Metas de calidad»: solo doi.org, con los caracteres propios de un DOI
    let doi = url.starts_with("https://doi.org/10.") && url.len() < 200 && url.chars().all(|c| c.is_ascii_alphanumeric() || "-._:/()".contains(c));
    let ok = rel || enc || doi;
    if !ok {
        return Err("URL no permitida".into());
    }
    #[cfg(target_os = "windows")]
    let r = std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn();
    #[cfg(target_os = "macos")]
    let r = std::process::Command::new("open").arg(&url).spawn();
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let r = std::process::Command::new("xdg-open").arg(&url).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

// ---------- Actualizar en el lugar ("Actualizar y reiniciar") ----------
// Descarga el instalador del release oficial (solo github.com/Saluvel/EndoInforme), verifica su SHA-256
// (el que publica GitHub para ese archivo) y su FIRMA ed25519 (archivo .sig, clave pública compilada en la app:
// ver firma.rs), lo instala sobre la versión actual y reinicia la app. Sin firma válida no se instala nada.
// Los datos (usuarios, plantillas, ajustes, clave) viven en la carpeta de datos y no se tocan.
fn sh(cmd: &str, args: &[&str]) -> Result<(), String> {
    let mut c = std::process::Command::new(cmd);
    c.args(args);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // sin ventana de consola
    }
    let st = c.status().map_err(|e| format!("{}: {}", cmd, e))?;
    if st.success() { Ok(()) } else { Err(format!("{} terminó con error ({})", cmd, st)) }
}

// Proxy HTTPS (o HTTP) configurado en Ajustes del Sistema de macOS, como "host:puerto"
#[cfg(target_os = "macos")]
fn proxy_mac() -> Option<String> {
    let out = std::process::Command::new("scutil").arg("--proxy").output().ok()?;
    let txt = String::from_utf8_lossy(&out.stdout).to_string();
    let val = |k: &str| txt.lines().map(|l| l.trim()).find_map(|l| l.strip_prefix(k).and_then(|r| r.trim_start().strip_prefix(':')).map(|v| v.trim().to_string()));
    for (en, host, port) in [("HTTPSEnable", "HTTPSProxy", "HTTPSPort"), ("HTTPEnable", "HTTPProxy", "HTTPPort")] {
        if val(en).as_deref() == Some("1") {
            let h = val(host)?;
            let p = val(port).unwrap_or_else(|| "8080".into());
            if h.chars().all(|c| c.is_ascii_alphanumeric() || ".-".contains(c)) && p.chars().all(|c| c.is_ascii_digit()) {
                return Some(format!("http://{}:{}", h, p));
            }
        }
    }
    None
}

// Descarga una URL a `parcial` con curl (y, si falla, PowerShell en Windows o el proxy del sistema en Mac).
fn traer(url: &str, parcial: &PathBuf) -> Result<(), String> {
    let parc_s = parcial.to_string_lossy().to_string();
    #[cfg(target_os = "windows")]
    let curl = "curl.exe";
    #[cfg(not(target_os = "windows"))]
    let curl = "curl";
    let mut cargs: Vec<&str> = vec!["-fsSL", "--retry", "3", "--retry-delay", "3", "--proto", "=https", "--connect-timeout", "20", "--max-time", "900", "--speed-limit", "1000", "--speed-time", "60"];
    // Windows (curl con Schannel): en redes de hospital/clínica la revisión de revocación del certificado suele estar
    // bloqueada y la descarga falla. Se omite esa revisión: la autenticidad la garantiza la firma ed25519 (.sig).
    #[cfg(target_os = "windows")]
    cargs.push("--ssl-no-revoke");
    cargs.extend_from_slice(&["-o", &parc_s, url]);
    #[allow(unused_mut)]
    let mut r = sh(curl, &cargs);
    // Windows, plan B: PowerShell usa el proxy y los certificados configurados en Windows (redes con proxy de la clínica)
    #[cfg(target_os = "windows")]
    {
        if r.is_err() && !parc_s.contains('\'') {
            let _ = fs::remove_file(&parcial);
            let cmd = format!("$ProgressPreference='SilentlyContinue';[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12;$w=New-Object Net.WebClient;$w.Proxy=[Net.WebRequest]::GetSystemWebProxy();$w.Proxy.Credentials=[Net.CredentialCache]::DefaultNetworkCredentials;$w.DownloadFile('{}','{}')", url, parc_s);
            let r2 = sh("powershell", &["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", &cmd]);
            r = match (r, r2) { (_, Ok(())) => Ok(()), (Err(a), Err(b)) => Err(format!("{} · PowerShell: {}", a, b)), (Ok(()), Err(_)) => Ok(()) };
        }
    }
    // Mac, plan B: curl no usa el proxy configurado en Ajustes del Sistema; se lee con scutil y se reintenta con él
    #[cfg(target_os = "macos")]
    {
        if r.is_err() {
            if let Some(px) = proxy_mac() {
                let _ = fs::remove_file(&parcial);
                let mut c2: Vec<&str> = cargs.clone();
                let n = c2.len();
                c2.truncate(n - 3); // quita "-o", archivo y url para volver a ponerlos al final
                c2.extend_from_slice(&["--proxy", &px, "-o", &parc_s, url]);
                let r2 = sh(curl, &c2);
                r = match (r, r2) { (_, Ok(())) => Ok(()), (Err(a), Err(b)) => Err(format!("{} · con proxy del sistema: {}", a, b)), (Ok(()), Err(_)) => Ok(()) };
            }
        }
    }
    r.map_err(|e| { let _ = fs::remove_file(parcial); format!("No se pudo descargar: {}", e) })
}

// Descarga (o reutiliza si ya está bajado) el instalador del release oficial y su firma (.sig), y verifica
// SHA-256 + firma ed25519. Solo devuelve un `firma::Verificado`, que es lo único que instalar() acepta.
// Se usa en segundo plano al abrir la app, al actualizar y al instalar al cerrar (siempre vuelve a verificar).
fn bajar(url: &str, sha256: &str) -> Result<firma::Verificado, String> {
    let pre = "https://github.com/Saluvel/EndoInforme/releases/download/";
    let nombre = url.rsplit('/').next().unwrap_or("").to_string();
    let url_ok = url.starts_with(pre)
        && url[pre.len()..].chars().all(|c| c.is_ascii_alphanumeric() || "._-/".contains(c))
        && !url.contains("..")
        && (nombre.ends_with(".dmg") || nombre.ends_with(".exe"));
    let sha = sha256.trim().trim_start_matches("sha256:").to_ascii_lowercase();
    if !url_ok || sha.len() != 64 || !sha.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("Descarga no permitida".into());
    }
    // nunca bajar de versión ni reinstalar la misma: la versión va en el nombre, y el nombre va firmado
    match (firma::version_de(&nombre), firma::version(env!("CARGO_PKG_VERSION"))) {
        (Some(v), Some(act)) if v > act => {}
        _ => return Err("No se instala una versión igual o anterior a la instalada.".into()),
    }
    let tmp = std::env::temp_dir().join("endoinforme-actualizacion");
    let archivo = tmp.join(&nombre);
    let sig = tmp.join(format!("{}.sig", nombre));
    // Modo transición (versión compilada sin clave pública): solo SHA-256, como hasta la v1.2.46 (ver firma::sin_clave)
    if firma::sin_clave() {
        if archivo.exists() {
            if let Ok(v) = firma::verificar_solo_sha(&archivo, &sha) {
                return Ok(v);
            }
        }
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
        let parcial = tmp.join(format!("{}.parcial", nombre));
        traer(url, &parcial)?;
        if let Err(e) = firma::verificar_solo_sha(&parcial, &sha) {
            let _ = fs::remove_dir_all(&tmp);
            return Err(e);
        }
        fs::rename(&parcial, &archivo).map_err(|e| e.to_string())?;
        return firma::verificar_solo_sha(&archivo, &sha);
    }
    // ya descargado antes (descarga en segundo plano): se reutiliza, pero se vuelve a verificar hash y firma
    if archivo.exists() && sig.exists() {
        if let Ok(v) = firma::verificar_archivo(&archivo, &nombre, &sha, &sig, firma::CLAVE_PUBLICA) {
            return Ok(v);
        }
    }
    let _ = fs::remove_dir_all(&tmp);
    fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let parcial = tmp.join(format!("{}.parcial", nombre));
    let sig_parcial = tmp.join(format!("{}.sig.parcial", nombre));
    traer(url, &parcial)?;
    if traer(&format!("{}.sig", url), &sig_parcial).is_err() {
        let _ = fs::remove_dir_all(&tmp);
        return Err(format!("{}esta versión no trae su archivo de firma (.sig) o no se pudo descargar. No se instaló nada.", firma::ERR));
    }
    // verifica sobre los archivos descargados, antes de darles su nombre final
    if let Err(e) = firma::verificar_archivo(&parcial, &nombre, &sha, &sig_parcial, firma::CLAVE_PUBLICA) {
        let _ = fs::remove_dir_all(&tmp);
        return Err(e);
    }
    fs::rename(&sig_parcial, &sig).map_err(|e| e.to_string())?;
    fs::rename(&parcial, &archivo).map_err(|e| e.to_string())?;
    // tras el renombre se verifica otra vez (el Verificado apunta al archivo final)
    firma::verificar_archivo(&archivo, &nombre, &sha, &sig, firma::CLAVE_PUBLICA)
}

// Actualización ya descargada y verificada, pendiente de instalar (se instala sola al cerrar la app)
static PENDIENTE: std::sync::Mutex<Option<(String, String)>> = std::sync::Mutex::new(None);

// Descarga en segundo plano (al abrir la app): así "Actualizar y reiniciar" es inmediato, y si el médico
// no toca el aviso, la actualización se instala igual al cerrar EndoInforme.
#[tauri::command]
async fn descargar(url: String, sha256: String) -> Result<(), String> {
    let (u2, s2) = (url.clone(), sha256.clone());
    tauri::async_runtime::spawn_blocking(move || bajar(&u2, &s2).map(|_| ())).await.map_err(|e| e.to_string())??;
    if let Ok(mut p) = PENDIENTE.lock() { *p = Some((url, sha256)); }
    Ok(())
}

// Instala el archivo descargado sobre la app actual. reabrir = volver a abrir EndoInforme al terminar.
// En Mac reemplaza la app en el momento; en Windows deja lanzado el instalador, que corre cuando la app ya se cerró.
// Solo acepta un `firma::Verificado` (SHA-256 y firma ed25519 ya comprobados): sin eso no se quita la cuarentena
// en Mac ni se ejecuta nada en Windows.
#[allow(unused_variables)]
fn instalar(v: &firma::Verificado, reabrir: bool) -> Result<(), String> {
    let archivo = v.archivo().to_path_buf();
    let tmp = archivo.parent().map(|p| p.to_path_buf()).ok_or("ruta de descarga inválida")?;
    let tmp = &tmp;
    let arch_s = archivo.to_string_lossy().to_string();
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;

    #[cfg(target_os = "macos")]
    {
        let mut bundle = exe.ancestors().find(|p| p.extension().map(|e| e == "app").unwrap_or(false)).map(|p| p.to_path_buf()).ok_or("No se encontró EndoInforme.app")?;
        let bs0 = bundle.to_string_lossy().to_string();
        // macOS abre las apps descargadas (en cuarentena) desde una copia temporal ("App Translocation").
        // En ese caso se actualiza la app real en Aplicaciones; la nueva queda sin cuarentena y ya no se traslada.
        if bs0.contains("/AppTranslocation/") || bs0.starts_with("/Volumes/") {
            let nombre_app = bundle.file_name().map(|n| n.to_os_string()).unwrap_or_else(|| "EndoInforme.app".into());
            let mut cands = vec![PathBuf::from("/Applications").join(&nombre_app)];
            if let Some(home) = std::env::var_os("HOME") { cands.push(PathBuf::from(home).join("Applications").join(&nombre_app)); }
            bundle = cands.into_iter().find(|p| p.join("Contents").exists()).ok_or("No se encontró EndoInforme en la carpeta Aplicaciones. Arrastra EndoInforme a Aplicaciones, ábrelo desde ahí y vuelve a intentarlo.")?;
        }
        let bs = bundle.to_string_lossy().to_string();
        let mnt = tmp.join("mnt");
        fs::create_dir_all(&mnt).map_err(|e| e.to_string())?;
        let mnt_s = mnt.to_string_lossy().to_string();
        let _ = sh("hdiutil", &["detach", "-quiet", "-force", &mnt_s]); // por si quedó montado de un intento anterior
        sh("hdiutil", &["attach", "-nobrowse", "-noautoopen", "-quiet", "-mountpoint", &mnt_s, &arch_s])?;
        let nueva = fs::read_dir(&mnt).ok().and_then(|it| it.filter_map(|e| e.ok()).map(|e| e.path()).find(|p| p.extension().map(|e| e == "app").unwrap_or(false)));
        let res = (|| -> Result<(), String> {
            let nueva = nueva.ok_or("El .dmg no trae la app")?;
            let staging = bundle.with_extension("app-nueva");
            let vieja = bundle.with_extension("app-anterior");
            let _ = fs::remove_dir_all(&staging);
            let _ = fs::remove_dir_all(&vieja);
            let (n_s, st_s) = (nueva.to_string_lossy().to_string(), staging.to_string_lossy().to_string());
            if let Err(e) = sh("ditto", &[&n_s, &st_s]) {
                let _ = fs::remove_dir_all(&staging); // no dejar una copia a medias en Aplicaciones
                return Err(format!("No se pudo copiar (¿permisos o espacio en Aplicaciones?): {}", e));
            }
            // la cuarentena se quita SOLO aquí, sobre una copia de un .dmg cuya firma ed25519 ya se verificó
            let _ = sh("xattr", &["-dr", "com.apple.quarantine", &st_s]);
            fs::rename(&bundle, &vieja).map_err(|e| format!("No se pudo reemplazar la app: {}", e))?;
            if let Err(e) = fs::rename(&staging, &bundle) {
                let _ = fs::rename(&vieja, &bundle); // vuelve atrás: la versión actual queda intacta
                return Err(format!("No se pudo reemplazar la app: {}", e));
            }
            let _ = fs::remove_dir_all(&vieja);
            Ok(())
        })();
        let _ = sh("hdiutil", &["detach", "-quiet", "-force", &mnt_s]);
        if res.is_err() { let _ = fs::remove_dir_all(tmp); }
        res?;
        let _ = fs::remove_dir_all(tmp);
        if reabrir {
            std::process::Command::new("/bin/sh").args(["-c", "sleep 1; open -n \"$0\"", &bs]).spawn().map_err(|e| e.to_string())?;
        }
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let ok_ruta = |s: &str| !s.contains('"') && !s.contains('%') && !s.contains('^') && !s.contains('&') && !s.contains('|');
        let exe_s = exe.to_string_lossy().to_string();
        if !ok_ruta(&arch_s) || !ok_ruta(&exe_s) {
            return Err("Ruta con caracteres no soportados".into());
        }
        // espera a que la app se cierre, instala sobre la actual mostrando solo una barra de progreso (/P, sin preguntas)
        // y, si corresponde, la vuelve a abrir.
        let linea = if reabrir {
            format!("/C ping -n 4 127.0.0.1 >nul & \"{}\" /P & start \"\" \"{}\"", arch_s, exe_s)
        } else {
            format!("/C ping -n 4 127.0.0.1 >nul & \"{}\" /P", arch_s)
        };
        std::process::Command::new("cmd").raw_arg(linea).creation_flags(0x0800_0000).spawn().map_err(|e| e.to_string())?;
        return Ok(());
    }

    #[allow(unreachable_code)]
    {
        let _ = (tmp, arch_s, exe, reabrir, archivo);
        Err("Actualización automática no disponible en este sistema".into())
    }
}

#[tauri::command]
async fn actualizar(app: AppHandle, url: String, sha256: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let v = bajar(&url, &sha256)?;
        instalar(&v, true)
    }).await.map_err(|e| e.to_string())??;
    if let Ok(mut p) = PENDIENTE.lock() { *p = None; }
    app.exit(0);
    Ok(())
}

// Al cerrar la app con una actualización ya descargada: se instala sola (sin volver a abrir la app)
fn instalar_al_cerrar() {
    let pend = PENDIENTE.lock().ok().and_then(|mut p| p.take());
    if let Some((url, sha)) = pend {
        if let Ok(v) = bajar(&url, &sha) { let _ = instalar(&v, false); }
    }
}

fn leer_datos(app: &AppHandle) -> String {
    let leer = |p: PathBuf| {
        fs::read_to_string(p)
            .ok()
            .filter(|s| serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(s).is_ok())
    };
    ruta_datos(app)
        .and_then(|p| leer(p.clone()).or_else(|| leer(p.with_extension("json.bak"))))
        .unwrap_or_else(|| "{}".to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![guardar_datos, info_app, abrir_url, descargar, actualizar,
            voz::voz_info, voz::voz_descargar, voz::voz_progreso, voz::voz_cancelar, voz::voz_borrar, voz::voz_cargar, voz::voz_abrir_pieza, voz::voz_importar,
            voz::voz_iniciar, voz::voz_audio, voz::voz_puente, voz::voz_cortar, voz::voz_detener, voz::voz_eventos, voz::voz_pista, voz::ia_iniciar, voz::ia_preguntar, voz::ia_detener])
        .setup(|app| {
            let datos = leer_datos(app.handle());
            let js = format!(
                "window.ENDO_DISCO={d};try{{if(!sessionStorage.getItem('endoinforme.disco')){{sessionStorage.setItem('endoinforme.disco','1');var D=window.ENDO_DISCO;for(var k in D){{if(/^endoinforme\\./.test(k)&&typeof D[k]==='string'&&localStorage.getItem(k)===null)localStorage.setItem(k,D[k]);}}}}}}catch(e){{}}",
                d = datos
            );
            let ventana = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("EndoInforme")
                .inner_size(1440.0, 900.0)
                .min_inner_size(1024.0, 640.0)
                .center()
                .maximized(true)
                .initialization_script(&js)
                // sin el manejador nativo de arrastre de Tauri: en Windows bloquea el arrastrar y soltar de la página
                // (fotos desde el Explorador y reordenar en la galería). La página maneja todo con eventos HTML.
                .disable_drag_drop_handler();
            // Mac: sin este manejador, macOS cancela en silencio toda descarga de la página (respaldo, Excel, fotos, video)
            // aunque la app diga «exportado». Con él, el archivo queda en Descargas y se avisa si no se pudo guardar.
            // Windows no lo necesita: WebView2 muestra su propia ventana de descargas.
            #[cfg(not(target_os = "windows"))]
            let ventana = ventana.on_download(|w, ev| {
                if let tauri::webview::DownloadEvent::Finished { success, .. } = ev {
                    let msg = if success { "Archivo guardado en tu carpeta Descargas" } else { "No se pudo guardar el archivo en Descargas. Revisa los permisos o el espacio y vuelve a intentarlo." };
                    let _ = w.eval(format!("try{{EndoUI.rapido.toast({:?},{})}}catch(e){{}}", msg, if success { 3200 } else { 7000 }));
                }
                true
            });
            ventana.build()?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // al cerrar: pedir a la página que guarde la última copia a disco y cerrar un instante después
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if let Some(w) = window.app_handle().get_webview_window(window.label()) {
                    let pendiente = PENDIENTE.lock().map(|p| p.is_some()).unwrap_or(false);
                    if w.eval("try{window.EndoDisco&&window.EndoDisco.save()}catch(e){}").is_ok() || pendiente {
                        api.prevent_close();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_millis(350));
                            voz::cerrar(); // suelta el micrófono y cierra el intérprete (proceso aparte)
                            if pendiente {
                                let _ = w.hide(); // la ventana desaparece al tiro; la instalación sigue por detrás
                                instalar_al_cerrar();
                            }
                            let _ = w.destroy();
                        });
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar EndoInforme");
}
