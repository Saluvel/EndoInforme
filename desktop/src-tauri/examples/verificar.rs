// Herramienta de prueba: verifica un instalador y su .sig con la misma lógica que usa la app (src/firma.rs).
// Uso:  cargo run --example verificar -- <archivo> [<archivo.sig>] [<clave pública hex>]
//       (sin clave usa la compilada en clave-publica.txt; sin .sig usa <archivo>.sig)
#[path = "../src/firma.rs"]
#[allow(dead_code)]
mod firma;

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    if a.is_empty() {
        eprintln!("uso: verificar <archivo> [<archivo.sig>] [<clave pública hex>]");
        std::process::exit(2);
    }
    let archivo = std::path::PathBuf::from(&a[0]);
    let sig = a.get(1).map(std::path::PathBuf::from).unwrap_or_else(|| std::path::PathBuf::from(format!("{}.sig", a[0])));
    let clave = a.get(2).cloned().unwrap_or_else(|| firma::CLAVE_PUBLICA.to_string());
    let nombre = archivo.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    match firma::verificar_archivo(&archivo, &nombre, "", &sig, &clave) {
        Ok(_) => println!("FIRMA VÁLIDA: {}", nombre),
        Err(e) => {
            println!("RECHAZADO: {}", e);
            std::process::exit(1);
        }
    }
}
