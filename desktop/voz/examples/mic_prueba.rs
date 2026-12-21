//! Diagnóstico del micrófono en Windows/Mac: lista los micrófonos que ve cpal y abre el micrófono igual que la app.
use cpal::traits::{DeviceTrait, HostTrait};
fn main() {
    let host = cpal::default_host();
    println!("host: {:?}", host.id());
    match host.default_input_device() { Some(d) => println!("predeterminado: {:?} {:?}", d.description().map(|x| x.name().to_string()), d.default_input_config()), None => println!("predeterminado: ninguno") }
    if let Ok(l) = host.input_devices() { for d in l { println!("micrófono: {:?} {:?}", d.description().map(|x| x.name().to_string()), d.default_input_config()); } }
    match endo_voz::dictado::probar_microfono(2.0) {
        Ok(n) => { println!("RESULTADO OK: {n} muestras de 16 kHz en 2 s"); }
        Err(e) => { println!("RESULTADO ERROR: {e}"); std::process::exit(1); }
    }
}
