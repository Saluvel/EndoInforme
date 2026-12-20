// El «oído»: Whisper (whisper.cpp vía whisper-rs) transcribe cada frase EN ESTE EQUIPO, en español y con una pista de
// vocabulario endoscópico; Silero VAD (también de whisper.cpp) decide en qué trozos del micrófono hay voz.
// Nada sale del computador. Los modelos se descargan la primera vez (modelos.rs).
use std::path::Path;
use std::time::Instant;
use whisper_rs::{FullParams, SamplingStrategy, WhisperContext, WhisperContextParameters, WhisperState, WhisperVadContext, WhisperVadContextParams, WhisperVadParams};

/// Pista de vocabulario: Whisper la usa como «texto anterior» y prefiere estas grafías.
/// Corta a propósito (Whisper acepta ~220 piezas de pista): lo que más se oye mal. Sin datos de pacientes.
/// Se usa mientras no se sepa en qué órgano va el examen; después, la pista de ese órgano (pista_de).
pub const PISTA: &str = "Informe de endoscopía digestiva alta y colonoscopía. Esófago: línea Z a 38 cm, hernia hiatal, Hill 2, \
esofagitis Los Ángeles B, Barrett Praga C2M4, várices con signos rojos. Estómago: gastropatía eritematosa, erosiva, \
atrófica, Kimura-Takemoto C2, metaplasia intestinal, EGGIM, test de ureasa, biopsias Sydney, antro, incisura angular, \
píloro. Duodeno: bulbo, úlcera Forrest IIa, Sakita. Colon: Boston 3 3 2, íleon terminal, ciego, válvula ileocecal, \
sigmoides, recto, pólipo sésil de 8 mm Paris 0-Is, NICE 2, JNET, LST, asa fría, hemoclip, Mayo, UCEIS, SES-CD, Rutgeerts.";

/// Pistas por órgano: más términos del sitio donde va el examen (el vocabulario de las escalas de la app en ese órgano).
const PISTA_ESOFAGO: &str = "Informe de endoscopía. Esófago: línea Z a 38 cm, hernia hiatal por deslizamiento de 3 cm, Hill tipo 2, \
esofagitis Los Ángeles A, B, C o D, esófago de Barrett Praga C2M4, várices esofágicas pequeñas F1, medianas F2, grandes F3, \
signos rojos, ligadura con bandas, candidiasis, anillo de Schatzki, divertículo de Zenker, Mallory-Weiss, biopsias. Borrar lo último.";
const PISTA_ESTOMAGO: &str = "Informe de endoscopía. Estómago: en retrovisión Hill tipo 2, cardias, fondo, cuerpo, ángulo, incisura, \
antro, píloro. Gastropatía eritematosa, erosiva, atrófica, Kimura-Takemoto C1, C2, C3, O1, O2, O3, metaplasia intestinal, \
EGGIM, úlcera Forrest IIa, IIb, III, pólipo Paris 0-Is, 0-IIa, xantoma, GAVE, test de ureasa positivo o negativo, \
biopsias Sydney, sin biopsias. Borrar lo último.";
const PISTA_DUODENO: &str = "Informe de endoscopía. Duodeno: bulbo duodenal, segunda porción, papila, duodenitis erosiva, \
úlcera bulbar Forrest Ia, Ib, IIa, IIb, IIc, III, Sakita, coágulo adherido, atrofia vellositaria, festoneado, \
poliposis duodenal Spigelman, biopsias de duodeno. Borrar lo último.";
const PISTA_COLON: &str = "Informe de colonoscopía: Boston 3 3 2, recto, sigmoides, descendente, ángulo esplénico, transverso, \
ascendente, ciego, válvula ileocecal, íleon terminal, pólipo sésil de 6 mm, pediculado, Paris 0-Is, 0-Ip, 0-IIa, NICE 2, \
JNET 2A, LST granular, asa fría, hemoclip, divertículos, hemorroides internas, Mayo, UCEIS, SES-CD, Rutgeerts i2. Borrar lo último.";

/// La pista según el órgano (o la general si todavía no se sabe)
pub fn pista_de(organo: Option<&str>) -> &'static str {
    match organo { Some("esofago") => PISTA_ESOFAGO, Some("estomago") => PISTA_ESTOMAGO, Some("duodeno") => PISTA_DUODENO, Some("colon") => PISTA_COLON, _ => PISTA }
}

/// En qué órgano quedó el examen según lo último que se nombró en la frase («esófago…», «en el antro…», «ciego»…).
/// None si la frase no nombra ninguno (se mantiene el anterior).
pub fn organo_en(texto: &str) -> Option<&'static str> {
    let t: String = texto.to_lowercase().chars().map(|c| match c { 'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' | 'ü' => 'u', c if c.is_alphanumeric() => c, _ => ' ' }).collect();
    const CLAVES: [(&str, &str); 30] = [
        ("esofag", "esofago"), ("linea z", "esofago"), ("barrett", "esofago"), ("varices", "esofago"), ("hiatal", "esofago"),
        ("estomag", "estomago"), ("gastr", "estomago"), ("antro", "estomago"), ("incisura", "estomago"), ("retrovision", "estomago"),
        ("kimura", "estomago"), ("ureasa", "estomago"), ("piloro", "estomago"), ("cardias", "estomago"), ("fondo gastrico", "estomago"),
        ("duoden", "duodeno"), ("bulbo", "duodeno"), ("bulbar", "duodeno"), ("papila", "duodeno"), ("segunda porcion", "duodeno"),
        ("colon", "colon"), ("recto", "colon"), ("sigmoid", "colon"), ("ciego", "colon"), ("ileon", "colon"),
        ("boston", "colon"), ("ascendente", "colon"), ("descendente", "colon"), ("transverso", "colon"), ("ileocecal", "colon"),
    ];
    // el que aparece más a la derecha manda («volviendo al esófago desde el estómago…» queda en el último nombrado)
    let mut mejor: Option<(usize, &'static str)> = None;
    for (k, o) in CLAVES.iter() {
        if let Some(i) = t.rfind(k) {
            if mejor.map(|(j, _)| i > j).unwrap_or(true) { mejor = Some((i, o)); }
        }
    }
    mejor.map(|(_, o)| o)
}

pub struct Oido {
    estado: WhisperState,
    hilos: i32,
    pub modelo: String,
    /// Contexto de audio recortado al largo de la frase (Whisper procesa siempre 30 s si no).
    /// Apagado por defecto: en el banco de CI, turbo con el contexto recortado alucinaba y se enredaba
    /// («En det문-EC tipo 3») y terminaba más lento; queda para medir con otros modelos.
    pub contexto_corto: bool,
    /// Pista de vocabulario según el órgano en que va el examen (encendida por defecto)
    pub pista_por_organo: bool,
    /// Órgano en que va el dictado (se deduce de lo transcrito); se reinicia al empezar a dictar
    pub organo: Option<&'static str>,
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
        Ok(Oido { estado, hilos: hilos(), modelo: modelo.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(), contexto_corto: false, pista_por_organo: true, organo: None })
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
        let mut pr = String::from(if self.pista_por_organo { pista_de(self.organo) } else { PISTA });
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
        let texto = limpiar(&texto);
        if let Some(o) = organo_en(&texto) { self.organo = Some(o); }
        Ok(Texto { texto, ms: t0.elapsed().as_millis(), segundos: audio.len() as f32 / 16_000.0 })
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
    use super::{contexto_audio, limpiar, organo_en};
    #[test]
    fn organo_segun_lo_dicho() {
        assert_eq!(organo_en("Esófago con hernia hiatal de 4 cm."), Some("esofago"));
        assert_eq!(organo_en("En el antro úlcera de 6 mm"), Some("estomago"));
        assert_eq!(organo_en("Volviendo al esófago desde el estómago, esofagitis B"), Some("esofago"));
        assert_eq!(organo_en("Úlcera bulbar Forrest IIa"), Some("duodeno"));
        assert_eq!(organo_en("Pólipo en sigmoides de 5 mm"), Some("colon"));
        assert_eq!(organo_en("Se toman muestras"), None);
    }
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
