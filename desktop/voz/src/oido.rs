// El «oído»: Whisper (whisper.cpp vía whisper-rs) transcribe cada frase EN ESTE EQUIPO, en español y con una pista de
// vocabulario endoscópico; Silero VAD (también de whisper.cpp) decide en qué trozos del micrófono hay voz.
// Nada sale del computador. Los modelos se descargan la primera vez (modelos.rs).
use std::path::Path;
use std::time::Instant;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters, WhisperState, WhisperVadContext, WhisperVadContextParams, WhisperVadParams};

/// Pista de vocabulario: Whisper la usa como «texto anterior» y prefiere estas grafías.
/// Corta a propósito (Whisper acepta ~220 piezas de pista): lo que más se oye mal. Sin datos de pacientes.
pub const PISTA: &str = "Informe de endoscopía digestiva alta y colonoscopía. Esófago: línea Z a 38 cm, hernia hiatal, Hill 2, \
esofagitis Los Ángeles B, Barrett Praga C2M4, várices con signos rojos. Estómago: gastropatía eritematosa, erosiva, \
atrófica, Kimura-Takemoto C2, metaplasia intestinal, EGGIM, test de ureasa, biopsias Sydney, antro, incisura angular, \
píloro. Duodeno: bulbo, úlcera Forrest IIa, Sakita. Colon: Boston 3 3 2, íleon terminal, ciego, válvula ileocecal, \
sigmoides, recto, pólipo sésil de 8 mm Paris 0-Is, NICE 2, JNET, LST, asa fría, hemoclip, Mayo, UCEIS, SES-CD, Rutgeerts.";

pub struct Oido {
    estado: WhisperState,
    hilos: i32,
    pub modelo: String,
    /// Contexto de audio recortado al largo de la frase (Whisper procesa siempre 30 s si no).
    /// Apagado por defecto: en el banco de CI, turbo con el contexto recortado alucinaba y se enredaba
    /// («En det문-EC tipo 3») y terminaba más lento; queda para medir con otros modelos.
    pub contexto_corto: bool,
}

/// Cuadros del codificador para `segundos` de audio (50 por segundo), con margen, múltiplo de 64, entre 384 y 1500.
pub fn contexto_audio(segundos: f32) -> i32 {
    let c = ((segundos + 1.5) * 50.0).ceil() as i32;
    (((c + 63) / 64) * 64).clamp(384, 1500)
}

fn hilos() -> i32 {
    std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4).clamp(2, 8) as i32
}

pub struct Texto { pub texto: String, pub ms: u128, pub segundos: f32 }

impl Oido {
    pub fn cargar(modelo: &Path, gpu: bool) -> Result<Oido, String> {
        let mut p = WhisperContextParameters::default();
        p.use_gpu(gpu);
        let ruta = modelo.to_str().ok_or("ruta del modelo inválida")?;
        let ctx = WhisperContext::new_with_params(ruta, p).map_err(|e| format!("No se pudo cargar el modelo de voz: {e}"))?;
        let estado = ctx.create_state().map_err(|e| format!("Modelo de voz: {e}"))?;
        // el contexto vive mientras viva el estado (whisper-rs guarda una referencia contada)
        Ok(Oido { estado, hilos: hilos(), modelo: modelo.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(), contexto_corto: false })
    }

    /// Transcribe una frase (16 kHz mono, f32). `pista`: vocabulario extra (p. ej., palabras corregidas por el médico).
    pub fn transcribir(&mut self, audio: &[f32], pista: Option<&str>) -> Result<Texto, String> {
        let t0 = Instant::now();
        let mut p = FullParams::new(SamplingStrategy::Greedy { best_of: 1 });
        p.set_language(Some("es"));
        p.set_n_threads(self.hilos);
        p.set_translate(false);
        p.set_no_context(true);
        p.set_single_segment(true);
        p.set_print_special(false);
        p.set_print_progress(false);
        p.set_print_realtime(false);
        p.set_print_timestamps(false);
        p.set_suppress_blank(true);
        p.set_suppress_nst(true);
        p.set_no_speech_thold(0.6);
        p.set_temperature(0.0);
        let mut pr = String::from(PISTA);
        if let Some(x) = pista { if !x.trim().is_empty() { pr.push(' '); pr.push_str(x.trim()); } }
        p.set_initial_prompt(&pr);
        // Whisper necesita al menos 1 s: se rellena con silencio
        let mut a: Vec<f32>;
        let audio = if audio.len() < 16_000 { a = audio.to_vec(); a.resize(16_100, 0.0); &a[..] } else { audio };
        if self.contexto_corto { p.set_audio_ctx(contexto_audio(audio.len() as f32 / 16_000.0)); }
        self.estado.full(p, audio).map_err(|e| format!("Transcripción: {e}"))?;
        let mut texto = String::new();
        for s in self.estado.as_iter() {
            if let Ok(t) = s.to_str_lossy() { texto.push_str(&t); }
        }
        Ok(Texto { texto: limpiar(&texto), ms: t0.elapsed().as_millis(), segundos: audio.len() as f32 / 16_000.0 })
    }
}

/// Quita lo que Whisper «alucina» en silencios (frases de subtítulos de internet) y espacios sobrantes.
pub fn limpiar(t: &str) -> String {
    let t = t.split_whitespace().collect::<Vec<_>>().join(" ");
    let l = t.to_lowercase();
    let l = l.trim_matches(|c: char| c == '.' || c == '¡' || c == '!' || c.is_whitespace());
    const ALUC: [&str; 9] = ["gracias", "gracias por ver", "gracias por ver el video", "suscríbete", "subtítulos", "música", "silencio", "amara.org", "subtítulos realizados por la comunidad de amara.org"];
    if l.is_empty() || ALUC.iter().any(|a| l == *a) || l.starts_with("subtítulos por") || (l.starts_with('[') && l.ends_with(']')) || (l.starts_with('(') && l.ends_with(')')) {
        return String::new();
    }
    t
}

/// Silero VAD: ¿hay voz en el último trozo? Mira una ventana de ~1 s para darle contexto al modelo.
pub struct Vad { ctx: WhisperVadContext, umbral: f32 }

impl Vad {
    pub fn cargar(modelo: &Path) -> Result<Vad, String> {
        let mut p = WhisperVadContextParams::default();
        p.set_n_threads(1);
        p.set_use_gpu(false);
        let ruta = modelo.to_str().ok_or("ruta VAD inválida")?;
        let ctx = WhisperVadContext::new(ruta, p).map_err(|e| format!("No se pudo cargar Silero VAD: {e}"))?;
        Ok(Vad { ctx, umbral: 0.5 })
    }
    /// ventana: últimos ~1 s de audio; nuevos: cuántas muestras del final son nuevas
    pub fn voz(&mut self, ventana: &[f32], nuevos: usize) -> Result<bool, String> {
        self.ctx.detect_speech(ventana).map_err(|e| format!("VAD: {e}"))?;
        let pr = self.ctx.probabilities();
        if pr.is_empty() { return Ok(false); }
        // cada probabilidad cubre 512 muestras (32 ms); se miran las que tocan lo nuevo
        let k = (nuevos / 512).clamp(1, pr.len());
        let max = pr[pr.len() - k..].iter().cloned().fold(0.0_f32, f32::max);
        Ok(max >= self.umbral)
    }
    /// Recorta los silencios largos de un audio grabado (para pruebas con archivos)
    pub fn tramos(&mut self, audio: &[f32]) -> Result<Vec<(usize, usize)>, String> {
        let segs = self.ctx.segments_from_samples(WhisperVadParams::new(), audio).map_err(|e| format!("VAD: {e}"))?;
        Ok(segs.map(|s| (((s.start / 100.0) * 16_000.0) as usize, (((s.end / 100.0) * 16_000.0) as usize).min(audio.len()))).collect())
    }
}

#[cfg(test)]
mod pruebas {
    use super::{contexto_audio, limpiar};
    #[test]
    fn contexto_segun_largo() {
        assert_eq!(contexto_audio(1.0), 384);
        assert_eq!(contexto_audio(10.0), 576);
        assert_eq!(contexto_audio(29.0), 1500);
    }
    #[test]
    fn alucinaciones_se_descartan() {
        assert_eq!(limpiar(" Gracias por ver el video. "), "");
        assert_eq!(limpiar("[Música]"), "");
        assert_eq!(limpiar("  Hernia hiatal   de 3 cm. "), "Hernia hiatal de 3 cm.");
    }
}
