//! Prueba del «navegador oculto como micrófono»: arranca el puente local, lanza Edge/Chrome sin ventana con el permiso
//! del micrófono dado en el perfil (en CI se simula con ENDO_NAVEGADOR_ARGS=--use-fake-ui-for-media-stream) y cuenta las muestras de 16 kHz que llegan. Uso: puente_prueba [desacoplado]
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

fn main() {
    let desacoplado = std::env::args().any(|a| a == "desacoplado");
    println!("navegador: {:?} · desacoplado: {desacoplado}", endo_voz::puente::navegador());
    let n = Arc::new(AtomicUsize::new(0));
    let m = n.clone();
    let p = endo_voz::puente::iniciar(Arc::new(move |x: Vec<f32>| { m.fetch_add(x.len(), Ordering::Relaxed); true })).expect("puente");
    let t = std::time::Instant::now();
    if let Err(e) = endo_voz::puente::abrir_oculto(&p.url(), false, desacoplado) { println!("RESULTADO ERROR: {e}"); std::process::exit(1); }
    if !endo_voz::puente::esperar_audio(p, 20_000) {
        endo_voz::puente::cerrar_oculto();
        println!("RESULTADO ERROR: el navegador oculto no entregó audio en 20 s");
        std::process::exit(1);
    }
    let primero = t.elapsed();
    let a = n.load(Ordering::Relaxed);
    std::thread::sleep(std::time::Duration::from_secs(3));
    let b = n.load(Ordering::Relaxed);
    endo_voz::puente::cerrar_oculto();
    std::thread::sleep(std::time::Duration::from_secs(2));
    let c = n.load(Ordering::Relaxed);
    std::thread::sleep(std::time::Duration::from_secs(2));
    let d = n.load(Ordering::Relaxed);
    println!("RESULTADO OK: primer audio a los {:.1} s · {} muestras en 3 s (~{:.0} por s) · tras cerrar: {}",
        primero.as_secs_f32(), b - a, (b - a) as f32 / 3.0, if d == c { "ya no llega audio (cerrado)" } else { "SIGUE LLEGANDO AUDIO" });
    if d != c { std::process::exit(2); }
}
