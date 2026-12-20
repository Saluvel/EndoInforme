// Prueba del oído con archivos (sin micrófono): transcribe WAV de 16 kHz mono y mide el tiempo.
//   cargo run --release --example oido_prueba -- <modelo.bin> <silero.bin|-> archivo1.wav [archivo2.wav …]
// Imprime una línea JSON por archivo: {"wav", "texto", "ms", "segundos"}. La usa voz-escritorio.yml para comparar modelos.
use endo_voz::oido::{Oido, Vad};
use std::path::Path;

fn leer(p: &str) -> Vec<f32> {
    let r = hound::WavReader::open(p).expect("wav");
    let sp = r.spec();
    assert_eq!(sp.sample_rate, 16_000, "{p}: debe ser 16 kHz");
    let ch = sp.channels as usize;
    let s: Vec<f32> = match sp.sample_format {
        hound::SampleFormat::Float => r.into_samples::<f32>().map(|x| x.unwrap()).collect(),
        hound::SampleFormat::Int => r.into_samples::<i16>().map(|x| x.unwrap() as f32 / 32768.0).collect(),
    };
    s.chunks(ch).map(|c| c.iter().sum::<f32>() / ch as f32).collect()
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let gpu = std::env::var("SIN_GPU").is_err();
    let t0 = std::time::Instant::now();
    let mut oido = Oido::cargar(Path::new(&a[1]), gpu).expect("modelo");
    // CONTEXTO_CORTO=1: recorta el contexto de audio al largo de la frase, para comparar
    oido.contexto_corto = std::env::var("CONTEXTO_CORTO").is_ok();
    // SIN_ORGANO=1: siempre la pista general (para comparar con la pista según el órgano)
    oido.pista_por_organo = std::env::var("SIN_ORGANO").is_err();
    let mut dictado_previo = String::new();
    eprintln!("modelo cargado en {} ms", t0.elapsed().as_millis());
    eprintln!("sistema: {}", whisper_rs::print_system_info());
    let mut vad = if a[2] != "-" { Some(Vad::cargar(Path::new(&a[2])).expect("vad")) } else { None };
    for w in &a[3..] {
        // cada dictado («voz__caso__n.wav») parte sin órgano, como al empezar a dictar en la app
        let dictado = Path::new(w).file_name().map(|n| n.to_string_lossy().rsplitn(2, "__").last().unwrap_or("").to_string()).unwrap_or_default();
        if dictado != dictado_previo { oido.organo = None; dictado_previo = dictado; }
        let mut audio = leer(w);
        if let Some(v) = vad.as_mut() {
            // como en el dictado real: solo los tramos con voz (más 200 ms de margen)
            if let Ok(tr) = v.tramos(&audio) { if !tr.is_empty() {
                let (i, f) = (tr[0].0.saturating_sub(3200), (tr[tr.len() - 1].1 + 3200).min(audio.len()));
                audio = audio[i..f].to_vec();
            } }
        }
        let t = oido.transcribir(&audio, None).expect("transcribir");
        println!("{}", serde_json::json!({ "wav": w, "texto": t.texto, "ms": t.ms, "segundos": t.segundos }));
        eprintln!("{} ms · {:.1} s · {}", t.ms, t.segundos, t.texto);
    }
}
