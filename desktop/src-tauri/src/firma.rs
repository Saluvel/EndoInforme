// Firma de las actualizaciones (PRIVSEC-5).
// Cada instalador publicado en GitHub (EndoInforme_x.y.z_x64-setup.exe, EndoInforme_x.y.z_universal.dmg) va con
// un archivo hermano «.sig»: la firma ed25519, en hexadecimal, del mensaje
//     "EndoInforme-actualizacion-v1\n" + nombre del archivo + "\n" + sha256 del archivo (hex) + "\n"
// hecha con la clave PRIVADA de SALUVEL (secreto ENDO_SIGN_KEY de GitHub; nunca está en el repositorio).
// La app trae compilada la clave PÚBLICA (clave-publica.txt) y no instala nada si la firma falta o no calza.
// Como el nombre (con la versión) va firmado, nadie puede hacer pasar un instalador viejo por uno nuevo.
// Este módulo no depende de Tauri: se prueba con `cargo test` y lo usa también examples/verificar.rs.
use ed25519_dalek::{Signature, VerifyingKey};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

/// Clave pública de firma (32 bytes en hexadecimal = 64 caracteres). La escribe desktop/firma/generar-clave.js.
pub const CLAVE_PUBLICA: &str = include_str!("../clave-publica.txt");
/// Texto que trae clave-publica.txt mientras no se haya generado la clave (con él, ninguna actualización se instala sola).
pub const MARCADOR: &str = "PEGAR_AQUI_LA_CLAVE_PUBLICA";
const ENCABEZADO: &str = "EndoInforme-actualizacion-v1";

/// Prefijo de los errores de firma: actualizar.js lo reconoce para NO abrir la descarga automáticamente.
pub const ERR: &str = "FIRMA: ";

/// Mensaje exacto que se firma (el mismo que arma desktop/firma/firmar.js).
pub fn mensaje(nombre: &str, sha256_hex: &str) -> String {
    format!("{}\n{}\n{}\n", ENCABEZADO, nombre, sha256_hex)
}

fn de_hex(s: &str) -> Option<Vec<u8>> {
    if s.len() % 2 != 0 || !s.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok()).collect()
}

/// SHA-256 (hex en minúsculas) de un archivo, leído por partes.
pub fn sha256_de(p: &Path) -> Result<String, String> {
    use sha2::{Digest, Sha256};
    let mut f = fs::File::open(p).map_err(|e| e.to_string())?;
    let mut h = Sha256::new();
    let mut buf = vec![0u8; 1 << 16];
    loop {
        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        h.update(&buf[..n]);
    }
    Ok(h.finalize().iter().map(|b| format!("{:02x}", b)).collect())
}

/// Verifica la firma (texto del .sig) del archivo `nombre` cuyo SHA-256 es `sha256_hex`, con la clave pública `clave_hex`.
pub fn verificar(clave_hex: &str, nombre: &str, sha256_hex: &str, firma_txt: &str) -> Result<(), String> {
    let clave_hex = clave_hex.trim();
    if clave_hex.is_empty() || clave_hex.contains(MARCADOR) {
        return Err(format!("{}esta versión de EndoInforme no tiene configurada la clave de firma; no se instala nada automáticamente.", ERR));
    }
    let clave: [u8; 32] = de_hex(clave_hex)
        .and_then(|v| v.try_into().ok())
        .ok_or_else(|| format!("{}la clave pública compilada no es válida.", ERR))?;
    let vk = VerifyingKey::from_bytes(&clave).map_err(|_| format!("{}la clave pública compilada no es válida.", ERR))?;
    // el .sig: la primera línea que no esté vacía ni sea comentario (#)
    let linea = firma_txt
        .lines()
        .map(|l| l.trim())
        .find(|l| !l.is_empty() && !l.starts_with('#'))
        .ok_or_else(|| format!("{}el archivo de firma está vacío.", ERR))?;
    let bytes: [u8; 64] = de_hex(linea)
        .and_then(|v| v.try_into().ok())
        .ok_or_else(|| format!("{}el archivo de firma no tiene el formato esperado.", ERR))?;
    let firma = Signature::from_bytes(&bytes);
    vk.verify_strict(mensaje(nombre, sha256_hex).as_bytes(), &firma)
        .map_err(|_| format!("{}la firma del instalador no calza (archivo alterado o no publicado por SALUVEL). No se instaló nada.", ERR))
}

/// Instalador cuyo SHA-256 y firma ya se comprobaron. Solo lo crea `verificar_archivo`:
/// instalar() (que en Mac quita la cuarentena y en Windows ejecuta el instalador) exige uno.
#[derive(Debug)]
pub struct Verificado {
    archivo: PathBuf,
}

impl Verificado {
    pub fn archivo(&self) -> &Path {
        &self.archivo
    }
}

/// Calcula el SHA-256 de `archivo`, lo compara con `sha_esperado` (el que informa GitHub; vacío = no comparar)
/// y verifica la firma del archivo `firma` (.sig) para el nombre `nombre`. Lee el .sig con un tope de tamaño.
pub fn verificar_archivo(archivo: &Path, nombre: &str, sha_esperado: &str, firma: &Path, clave_hex: &str) -> Result<Verificado, String> {
    let h = sha256_de(archivo)?;
    if !sha_esperado.is_empty() && h != sha_esperado {
        return Err("La descarga no coincide con el SHA-256 publicado. No se instaló nada.".into());
    }
    let meta = fs::metadata(firma).map_err(|_| format!("{}falta el archivo de firma (.sig) de esta versión. No se instaló nada.", ERR))?;
    if meta.len() > 4096 {
        return Err(format!("{}el archivo de firma no tiene el formato esperado.", ERR));
    }
    let txt = fs::read_to_string(firma).map_err(|_| format!("{}no se pudo leer el archivo de firma.", ERR))?;
    verificar(clave_hex, nombre, &h, &txt)?;
    Ok(Verificado { archivo: archivo.to_path_buf() })
}

/// Modo transición: la app se compiló sin clave pública (clave-publica.txt con el marcador).
/// Entonces se verifica solo el SHA-256 publicado por GitHub (como hasta la v1.2.46), para que estas versiones
/// sigan actualizándose solas a la primera versión que ya traiga la clave; desde esa, la firma es obligatoria.
pub fn sin_clave() -> bool {
    let c = CLAVE_PUBLICA.trim();
    c.is_empty() || c.contains(MARCADOR)
}

/// Solo para el modo transición (sin_clave): exige un SHA-256 esperado y que calce.
pub fn verificar_solo_sha(archivo: &Path, sha_esperado: &str) -> Result<Verificado, String> {
    if !sin_clave() {
        return Err(format!("{}esta versión exige firma.", ERR));
    }
    if sha_esperado.len() != 64 {
        return Err("Falta el SHA-256 publicado. No se instaló nada.".into());
    }
    let h = sha256_de(archivo)?;
    if h != sha_esperado {
        return Err("La descarga no coincide con el SHA-256 publicado. No se instaló nada.".into());
    }
    Ok(Verificado { archivo: archivo.to_path_buf() })
}

/// Versión (x, y, z) que va en el nombre del instalador: EndoInforme_1.2.48_x64-setup.exe → (1, 2, 48).
pub fn version_de(nombre: &str) -> Option<(u32, u32, u32)> {
    nombre.split('_').find_map(version)
}

/// "1.2.47" → (1, 2, 47)
pub fn version(s: &str) -> Option<(u32, u32, u32)> {
    let p: Vec<&str> = s.trim().trim_start_matches('v').split('.').collect();
    if p.len() != 3 {
        return None;
    }
    Some((p[0].parse().ok()?, p[1].parse().ok()?, p[2].parse().ok()?))
}

#[cfg(test)]
mod tests {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    // Vector generado con Node (crypto.sign ed25519, el mismo código de desktop/firma/firmar.js) y una clave de PRUEBA
    // desechable (semilla 0x01..0x20). Demuestra que lo que firma el workflow lo acepta la app.
    const PUB_PRUEBA: &str = "79b5562e8fe654f94078b112e8a98ba7901f853ae695bed7e0e3910bad049664";
    const NOMBRE: &str = "EndoInforme_1.2.48_x64-setup.exe";
    const SHA: &str = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
    const SIG_NODE: &str = "147a5e9849bca597756f074c14cb41878b56ebef8c4130ab709d06b0e9cdd9d9c67dc4251ec795688c4aa46f6cce1c3c6b288efbd87a57caef6ddf1cf23bf008";

    fn semilla() -> SigningKey {
        let mut s = [0u8; 32];
        for (i, b) in s.iter_mut().enumerate() {
            *b = (i + 1) as u8;
        }
        SigningKey::from_bytes(&s)
    }
    fn hexs(b: &[u8]) -> String {
        b.iter().map(|x| format!("{:02x}", x)).collect()
    }

    #[test]
    fn clave_de_prueba_coincide_con_node() {
        assert_eq!(hexs(semilla().verifying_key().as_bytes()), PUB_PRUEBA);
    }

    #[test]
    fn firma_de_node_es_valida() {
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, SIG_NODE).is_ok());
        // con comentario y salto de línea final, como la escribe firmar.js
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, &format!("# firma\n{}\n", SIG_NODE)).is_ok());
    }

    #[test]
    fn firma_propia_valida_y_alteraciones() {
        let sk = semilla();
        let sig = hexs(&sk.sign(mensaje(NOMBRE, SHA).as_bytes()).to_bytes());
        assert_eq!(sig, SIG_NODE, "ed25519 es determinista: Rust y Node deben dar la misma firma");
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, &sig).is_ok());
        // archivo alterado (otro SHA-256)
        let otro = SHA.replace('9', "8");
        assert!(verificar(PUB_PRUEBA, NOMBRE, &otro, &sig).unwrap_err().starts_with(ERR));
        // instalador viejo con nombre de nuevo (bajar de versión): el nombre va firmado
        assert!(verificar(PUB_PRUEBA, "EndoInforme_1.2.49_x64-setup.exe", SHA, &sig).is_err());
        // firma alterada en un bit
        let mut mala = sig.clone().into_bytes();
        mala[0] = if mala[0] == b'a' { b'b' } else { b'a' };
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, &String::from_utf8(mala).unwrap()).is_err());
        // otra clave
        let otra = SigningKey::from_bytes(&[9u8; 32]);
        assert!(verificar(&hexs(otra.verifying_key().as_bytes()), NOMBRE, SHA, &sig).is_err());
        // firma vacía o basura
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, "").is_err());
        assert!(verificar(PUB_PRUEBA, NOMBRE, SHA, "hola").is_err());
    }

    #[test]
    fn sin_clave_configurada_no_instala() {
        let sig = hexs(&semilla().sign(mensaje(NOMBRE, SHA).as_bytes()).to_bytes());
        let e = verificar(MARCADOR, NOMBRE, SHA, &sig).unwrap_err();
        assert!(e.starts_with(ERR) && e.contains("clave"));
        assert!(verificar("", NOMBRE, SHA, &sig).is_err());
        assert!(verificar("abcd", NOMBRE, SHA, &sig).is_err());
    }

    #[test]
    fn archivo_en_disco() {
        let dir = std::env::temp_dir().join(format!("endo-firma-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let f = dir.join(NOMBRE);
        fs::write(&f, b"instalador de prueba").unwrap();
        let h = sha256_de(&f).unwrap();
        let s = dir.join(format!("{}.sig", NOMBRE));
        fs::write(&s, hexs(&semilla().sign(mensaje(NOMBRE, &h).as_bytes()).to_bytes()) + "\n").unwrap();
        assert!(verificar_archivo(&f, NOMBRE, &h, &s, PUB_PRUEBA).is_ok());
        assert!(verificar_archivo(&f, NOMBRE, "", &s, PUB_PRUEBA).is_ok());
        // SHA-256 de GitHub distinto
        assert!(verificar_archivo(&f, NOMBRE, &"0".repeat(64), &s, PUB_PRUEBA).is_err());
        // archivo alterado después de firmar
        fs::write(&f, b"instalador de prueba!").unwrap();
        assert!(verificar_archivo(&f, NOMBRE, "", &s, PUB_PRUEBA).unwrap_err().starts_with(ERR));
        // sin .sig
        fs::remove_file(&s).unwrap();
        assert!(verificar_archivo(&f, NOMBRE, "", &s, PUB_PRUEBA).unwrap_err().contains("falta"));
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn versiones() {
        assert_eq!(version_de("EndoInforme_1.2.48_x64-setup.exe"), Some((1, 2, 48)));
        assert_eq!(version_de("EndoInforme_1.10.0_universal.dmg"), Some((1, 10, 0)));
        assert_eq!(version_de("EndoInforme-setup.exe"), None);
        assert!(version("1.2.48") > version("1.2.47"));
        assert!(version("1.10.0") > version("1.9.9"));
        assert_eq!(version("v1.2.3"), Some((1, 2, 3)));
    }

    #[test]
    fn clave_compilada_es_valida_o_marcador() {
        let c = CLAVE_PUBLICA.trim();
        assert!(c == MARCADOR || (c.len() == 64 && c.chars().all(|x| x.is_ascii_hexdigit())), "clave-publica.txt inválida: {}", c);
    }

    #[test]
    fn transicion_sin_clave_solo_sha() {
        if !sin_clave() {
            return; // ya hay clave compilada: este modo no aplica
        }
        let f = std::env::temp_dir().join("endo-prueba-transicion.bin");
        std::fs::write(&f, b"hola").unwrap();
        let h = sha256_de(&f).unwrap();
        assert!(verificar_solo_sha(&f, &h).is_ok());
        assert!(verificar_solo_sha(&f, &"0".repeat(64)).is_err());
        assert!(verificar_solo_sha(&f, "").is_err());
        let _ = std::fs::remove_file(&f);
    }
}
