// Modelos y motores que se descargan la PRIMERA VEZ que se activa el dictado local (no van en el instalador).
// Solo se baja lo que está en catalogo.json (compilado dentro de la app): dirección fija, tamaño y SHA-256 fijos.
// Si el archivo no calza con su SHA-256, se borra y no se usa. Sin SHA-256 en el catálogo no se descarga nada.
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;

#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct Pieza {
    pub id: String,
    /// oido | vad | ia | motor-ia
    pub tipo: String,
    pub nombre: String,
    pub archivo: String,
    pub url: String,
    #[serde(default)]
    pub sha256: String,
    #[serde(default)]
    pub bytes: u64,
    pub licencia: String,
    /// solo para este sistema / arquitectura (motor-ia): "macos" | "windows" | "linux", "aarch64" | "x86_64"
    #[serde(default)]
    pub so: String,
    #[serde(default)]
    pub arch: String,
    /// archivo comprimido (.zip o .tar.gz) que se descomprime en una carpeta con el nombre del id
    #[serde(default)]
    pub zip: bool,
    #[serde(default)]
    pub nota: String,
}

#[derive(Deserialize)]
struct Catalogo { piezas: Vec<Pieza> }

pub fn catalogo() -> Vec<Pieza> {
    let c: Catalogo = serde_json::from_str(include_str!("../catalogo.json")).expect("catalogo.json inválido");
    c.piezas.into_iter().filter(|p| (p.so.is_empty() || p.so == std::env::consts::OS) && (p.arch.is_empty() || p.arch == std::env::consts::ARCH)).collect()
}

pub fn pieza(id: &str) -> Option<Pieza> { catalogo().into_iter().find(|p| p.id == id) }

/// Direcciones permitidas (además de estar en el catálogo)
/// Copia propia de los modelos en GitHub (Release «voz-modelos» del repo, la sube .github/workflows/voz-modelos.yml):
/// redes de hospital que cortan Hugging Face suelen dejar pasar GitHub, de donde ya baja la app y sus actualizaciones.
pub const ESPEJO: &str = "https://github.com/Saluvel/EndoInforme/releases/download/voz-modelos/";
/// GitHub no acepta archivos de más de 2 GiB en un Release (Qwen3-4B, 2,5 GB, queda solo en Hugging Face)
const MAX_ESPEJO: u64 = 2_000_000_000;

/// Direcciones de donde se intenta bajar la pieza, en orden: primero la copia en GitHub y después la fuente oficial.
/// El SHA-256 es el mismo, así que da igual de dónde venga (y una descarga a medias se reanuda desde la otra).
pub fn fuentes(p: &Pieza) -> Vec<String> {
    let mut v = Vec::new();
    if p.url.starts_with("https://huggingface.co/") && p.bytes > 0 && p.bytes < MAX_ESPEJO { v.push(format!("{ESPEJO}{}", nombre_en_url(p))); }
    v.push(p.url.clone());
    v
}

fn url_ok(u: &str) -> bool {
    (u.starts_with("https://huggingface.co/") || u.starts_with("https://github.com/ggml-org/llama.cpp/releases/download/") || u.starts_with(ESPEJO))
        && !u.contains("..")
        && u.chars().all(|c| c.is_ascii_alphanumeric() || "-._~:/?=".contains(c))
}

pub fn ruta(dir: &Path, p: &Pieza) -> PathBuf { if p.zip { dir.join(&p.id) } else { dir.join(&p.archivo) } }

/// ¿Ya está descargada y verificada? (marca .ok escrita tras verificar el SHA-256)
pub fn presente(dir: &Path, p: &Pieza) -> bool { ruta(dir, p).exists() && dir.join(format!("{}.ok", p.id)).exists() }

pub fn sha256_archivo(f: &Path) -> Result<String, String> {
    let mut h = Sha256::new();
    let mut a = fs::File::open(f).map_err(|e| e.to_string())?;
    let mut buf = vec![0u8; 1 << 20];
    loop {
        let n = a.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 { break; }
        h.update(&buf[..n]);
    }
    Ok(h.finalize().iter().map(|b| format!("{:02x}", b)).collect())
}

fn sh(cmd: &str, args: &[&str]) -> Result<(), String> {
    let mut c = std::process::Command::new(cmd);
    c.args(args);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000);
    }
    let st = c.status().map_err(|e| format!("{}: {}", cmd, e))?;
    if st.success() { Ok(()) } else { Err(format!("{} terminó con error ({})", cmd, st)) }
}

/// Progreso compartido con la pantalla
#[derive(Default)]
pub struct Progreso { pub bytes: AtomicU64, pub total: AtomicU64, pub cancelar: AtomicBool }

/// Descarga (o reanuda) una pieza, verifica su SHA-256 y, si es comprimida, la descomprime. Bloquea: llamar en un hilo.
pub fn descargar(dir: &Path, p: &Pieza, prog: Arc<Progreso>) -> Result<PathBuf, String> {
    if presente(dir, p) { return Ok(ruta(dir, p)); }
    let sha = p.sha256.trim().to_ascii_lowercase();
    if sha.len() != 64 || !sha.chars().all(|c| c.is_ascii_hexdigit()) { return Err(format!("{}: aún no está verificado para descargarse (falta su SHA-256 en el catálogo)", p.nombre)); }
    let urls = fuentes(p);
    if !urls.iter().all(|u| url_ok(u)) { return Err("Descarga no permitida".into()); }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let parcial = dir.join(format!("{}.parcial", p.archivo));
    prog.total.store(p.bytes, Ordering::Relaxed);
    // curl en otro proceso (usa los certificados del sistema); aquí se mide cuánto lleva
    let parc_s = parcial.to_string_lossy().to_string();
    #[cfg(target_os = "windows")]
    let curl = "curl.exe";
    #[cfg(not(target_os = "windows"))]
    let curl = "curl";
    let mut args: Vec<&str> = vec!["-fsSL", "-C", "-", "--retry", "5", "--retry-delay", "3", "--proto", "=https", "--connect-timeout", "20", "--speed-limit", "2000", "--speed-time", "60"];
    #[cfg(target_os = "windows")]
    args.push("--ssl-no-revoke"); // redes de hospital bloquean la revisión de revocación; la integridad la da el SHA-256
    args.extend_from_slice(&["-o", &parc_s]);
    // el error de curl se guarda para mostrarlo (sin él no se sabe si fue la red, un proxy o el certificado)
    let log = dir.join(format!("{}.error.txt", p.archivo));
    let mut fallas: Vec<String> = Vec::new();
    for u in &urls {
        let mut c = std::process::Command::new(curl);
        c.args(&args).arg(u);
        if let Ok(f) = fs::File::create(&log) { c.stderr(f); }
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            c.creation_flags(0x0800_0000);
        }
        let mut hijo = c.spawn().map_err(|e| format!("No se pudo descargar ({curl}): {e}"))?;
        let st = loop {
            // tamaño leído desde un identificador abierto: en Windows, el tamaño del directorio (fs::metadata por ruta)
            // no se actualiza mientras curl tiene el archivo abierto y la barra quedaba pegada en 0
            if let Ok(m) = fs::File::open(&parcial).and_then(|f| f.metadata()).or_else(|_| fs::metadata(&parcial)) { prog.bytes.store(m.len(), Ordering::Relaxed); }
            if prog.cancelar.load(Ordering::Relaxed) { let _ = hijo.kill(); let _ = hijo.wait(); return Err("Descarga cancelada".into()); }
            match hijo.try_wait() { Ok(Some(s)) => break s, Ok(None) => std::thread::sleep(std::time::Duration::from_millis(300)), Err(e) => return Err(e.to_string()) }
        };
        if st.success() { fallas.clear(); break; }
        let det = fs::read_to_string(&log).unwrap_or_default();
        let det = det.lines().filter(|l| !l.trim().is_empty()).last().unwrap_or("").trim().to_string();
        let sitio = if u.starts_with("https://github.com/") { "GitHub" } else { "Hugging Face" };
        fallas.push(format!("{sitio}: curl {}{}", st.code().unwrap_or(-1), if det.is_empty() { String::new() } else { format!(", {det}") }));
    }
    if !fallas.is_empty() {
        return Err(format!("No se pudo descargar {} ({}). Revisa la conexión a internet; al reintentar se reanuda donde quedó.", p.nombre, fallas.join("; ")));
    }
    let _ = fs::remove_file(&log);
    let got = sha256_archivo(&parcial)?;
    if got != sha {
        let _ = fs::remove_file(&parcial);
        return Err(format!("{}: el archivo descargado no calza con su huella SHA-256. Se borró y no se usó.", p.nombre));
    }
    let destino = instalar(dir, p, &parcial, true)?;
    prog.bytes.store(p.bytes, Ordering::Relaxed);
    Ok(destino)
}

/// Deja en su lugar un archivo ya verificado (descomprime los paquetes) y escribe la marca .ok
fn instalar(dir: &Path, p: &Pieza, origen: &Path, mover: bool) -> Result<PathBuf, String> {
    let destino = ruta(dir, p);
    let o = origen.to_string_lossy().to_string();
    if p.zip {
        let _ = fs::remove_dir_all(&destino);
        fs::create_dir_all(&destino).map_err(|e| e.to_string())?;
        let d = destino.to_string_lossy().to_string();
        // bsdtar (macOS y Windows 10+) abre .zip y .tar.gz; en Linux (solo pruebas) las piezas son .tar.gz
        sh("tar", &["-xf", &o, "-C", &d])?;
        if mover { let _ = fs::remove_file(origen); }
    } else {
        let _ = fs::remove_file(&destino);
        if mover { fs::rename(origen, &destino).map_err(|e| e.to_string())?; } else { fs::copy(origen, &destino).map_err(|e| e.to_string())?; }
    }
    fs::write(dir.join(format!("{}.ok", p.id)), p.sha256.trim().to_ascii_lowercase()).map_err(|e| e.to_string())?;
    Ok(destino)
}

/// Nombre con que el navegador guarda la pieza (el final de su URL)
pub fn nombre_en_url(p: &Pieza) -> String { p.url.rsplit('/').next().unwrap_or(&p.archivo).to_string() }

/// Plan B si la red no deja descargar a la app: la pieza bajada con el navegador. La busca en `carpeta` (Descargas)
/// por su nombre (también «nombre (1).bin» de una segunda descarga), comprueba su SHA-256 y la copia a su lugar.
pub fn importar(dir: &Path, p: &Pieza, carpeta: &Path) -> Result<PathBuf, String> {
    let sha = p.sha256.trim().to_ascii_lowercase();
    if sha.len() != 64 { return Err(format!("{}: aún no está verificado (falta su SHA-256)", p.nombre)); }
    let nombre = nombre_en_url(p);
    let (base, ext) = match nombre.rfind('.') { Some(i) => (nombre[..i].to_string(), nombre[i..].to_string()), None => (nombre.clone(), String::new()) };
    let mut candidatos: Vec<PathBuf> = vec![carpeta.join(&nombre)];
    for k in 1..6 { candidatos.push(carpeta.join(format!("{base} ({k}){ext}"))); }
    let hallados: Vec<PathBuf> = candidatos.into_iter().filter(|c| c.is_file()).collect();
    if hallados.is_empty() { return Err(format!("No encontré «{nombre}» en {}", carpeta.display())); }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    for h in &hallados {
        if fs::metadata(h).map(|m| p.bytes == 0 || m.len() == p.bytes).unwrap_or(false) && sha256_archivo(h)? == sha {
            return instalar(dir, p, h, false);
        }
    }
    Err(format!("«{nombre}» está en {}, pero no calza con su huella SHA-256 (¿quedó a medio bajar?). Bórralo y vuelve a bajarlo.", carpeta.display()))
}

/// Borra una pieza descargada (para liberar espacio)
pub fn borrar(dir: &Path, p: &Pieza) {
    let r = ruta(dir, p);
    if p.zip { let _ = fs::remove_dir_all(&r); } else { let _ = fs::remove_file(&r); }
    let _ = fs::remove_file(dir.join(format!("{}.ok", p.id)));
    let _ = fs::remove_file(dir.join(format!("{}.parcial", p.archivo)));
}

/// Busca un ejecutable dentro de la carpeta descomprimida (los paquetes de llama.cpp lo traen en build/bin/ o en la raíz)
pub fn buscar(dir: &Path, nombre: &str) -> Option<PathBuf> {
    let mut pila = vec![dir.to_path_buf()];
    while let Some(d) = pila.pop() {
        for e in fs::read_dir(&d).ok()?.flatten() {
            let p = e.path();
            if p.is_dir() { pila.push(p); } else if p.file_name().map(|n| n == nombre).unwrap_or(false) { return Some(p); }
        }
    }
    None
}

#[cfg(test)]
mod importar_pruebas {
    use super::*;
    #[test]
    fn importa_solo_si_calza_la_huella() {
        let t = std::env::temp_dir().join(format!("endo-imp-{}", std::process::id()));
        let (bajadas, dir) = (t.join("Descargas"), t.join("voz"));
        let _ = fs::remove_dir_all(&t); fs::create_dir_all(&bajadas).unwrap();
        fs::write(bajadas.join("m (1).bin"), b"hola").unwrap();
        let mut p = Pieza { id: "x".into(), tipo: "oido".into(), nombre: "X".into(), archivo: "m.bin".into(), url: "https://h/m.bin".into(),
            sha256: "b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79".into(), bytes: 4, licencia: String::new(), so: String::new(), arch: String::new(), zip: false, nota: String::new() };
        assert!(importar(&dir, &p, &bajadas).is_ok());
        assert_eq!(fuentes(&p).len(), 1); // solo Hugging Face va al espejo
        p.url = "https://huggingface.co/a/b/resolve/x/m.bin".into();
        assert_eq!(fuentes(&p), vec![format!("{ESPEJO}m.bin"), p.url.clone()]);
        p.bytes = 2_500_000_000;
        assert_eq!(fuentes(&p).len(), 1);
        p.bytes = 4;
        assert!(presente(&dir, &p));
        p.sha256 = "0".repeat(64);
        assert!(importar(&dir, &p, &bajadas).is_err());
        let _ = fs::remove_dir_all(&t);
    }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test]
    fn catalogo_valido_y_seguro() {
        let todas: Catalogo = serde_json::from_str(include_str!("../catalogo.json")).unwrap();
        assert!(todas.piezas.iter().any(|p| p.tipo == "oido"));
        assert!(todas.piezas.iter().any(|p| p.tipo == "vad"));
        assert!(todas.piezas.iter().any(|p| p.tipo == "ia"));
        for p in &todas.piezas {
            assert!(url_ok(&p.url), "url no permitida: {}", p.url);
            assert!(!p.licencia.to_lowercase().contains("gpl"), "licencia GPL: {}", p.id);
            assert!(!p.archivo.contains('/') && !p.archivo.contains('\\') && !p.archivo.contains(".."));
            assert!(p.sha256.is_empty() || (p.sha256.len() == 64 && p.sha256.chars().all(|c| c.is_ascii_hexdigit())));
        }
    }
    #[test]
    fn urls_ajenas_rechazadas() {
        assert!(!url_ok("https://ejemplo.com/modelo.bin"));
        assert!(!url_ok("https://huggingface.co/../x"));
        assert!(!url_ok("http://huggingface.co/x"));
        assert!(!url_ok("https://github.com/otro/repo/releases/download/x.zip"));
    }
}
