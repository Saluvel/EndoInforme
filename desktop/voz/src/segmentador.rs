// Corta el audio del micrófono en frases: una frase empieza cuando hay voz y termina tras una pausa
// (o cuando el médico suelta el botón/pedal: `cortar`). Lógica pura, sin audio ni modelos: se prueba sola.
// La decisión «hay voz» la toma Silero VAD (oido.rs); si el modelo VAD no está, un umbral de energía.

pub const HZ: usize = 16_000;

#[derive(Clone, Debug)]
pub struct Ajustes {
    /// pausa que cierra la frase (ms). Corta = más rápido; larga = no corta «gastropatía … erosiva».
    pub pausa_ms: u32,
    /// audio previo que se guarda para no comerse la primera sílaba (ms)
    pub previo_ms: u32,
    /// frases más cortas que esto son ruido (tos, clic) y se descartan (ms)
    pub minimo_ms: u32,
    /// una frase nunca pasa de esto (Whisper trabaja en ventanas de 30 s) (ms)
    pub maximo_ms: u32,
}

impl Default for Ajustes {
    fn default() -> Self {
        // 900 ms: bastante más que la pausa de Chrome (~500 ms), que partía las frases en dos
        Ajustes { pausa_ms: 900, previo_ms: 300, minimo_ms: 400, maximo_ms: 25_000 }
    }
}

pub struct Segmentador {
    aj: Ajustes,
    previo: Vec<f32>,
    actual: Vec<f32>,
    hablando: bool,
    silencio: usize,
}

fn ms(n: u32) -> usize { n as usize * HZ / 1000 }

impl Segmentador {
    pub fn new(aj: Ajustes) -> Self {
        Segmentador { aj, previo: Vec::new(), actual: Vec::new(), hablando: false, silencio: 0 }
    }
    pub fn hablando(&self) -> bool { self.hablando }
    pub fn ajustes(&mut self) -> &mut Ajustes { &mut self.aj }

    /// Agrega un trozo (16 kHz mono) y si con él se cierra una frase, la devuelve.
    pub fn empujar(&mut self, trozo: &[f32], voz: bool) -> Option<Vec<f32>> {
        if voz {
            if !self.hablando {
                self.hablando = true;
                self.actual = std::mem::take(&mut self.previo);
            }
            self.silencio = 0;
        } else if self.hablando {
            self.silencio += trozo.len();
        }
        if self.hablando {
            self.actual.extend_from_slice(trozo);
            if self.silencio >= ms(self.aj.pausa_ms) || self.actual.len() >= ms(self.aj.maximo_ms) {
                return self.cortar();
            }
        } else {
            self.previo.extend_from_slice(trozo);
            let max = ms(self.aj.previo_ms);
            if self.previo.len() > max {
                let sobra = self.previo.len() - max;
                self.previo.drain(..sobra);
            }
        }
        None
    }

    /// Cierra la frase en curso (botón soltado, «detener»). None si no había frase o era solo ruido.
    pub fn cortar(&mut self) -> Option<Vec<f32>> {
        let f = std::mem::take(&mut self.actual);
        let silencio = self.silencio.min(f.len());
        self.hablando = false;
        self.silencio = 0;
        // se deja ~200 ms del silencio final (Whisper entiende mejor el final de la frase) y se quita el resto
        let mut f = f;
        let quitar = silencio.saturating_sub(ms(200));
        f.truncate(f.len() - quitar);
        if f.len() < ms(self.aj.minimo_ms) { None } else { Some(f) }
    }
}

/// Plan B sin modelo VAD: energía del trozo sobre un piso de ruido que se adapta.
pub struct Energia { piso: f32 }
impl Default for Energia { fn default() -> Self { Energia { piso: 0.004 } } }
impl Energia {
    pub fn voz(&mut self, trozo: &[f32], hablando: bool) -> bool {
        let rms = (trozo.iter().map(|x| x * x).sum::<f32>() / trozo.len().max(1) as f32).sqrt();
        if !hablando { self.piso = self.piso * 0.97 + rms.min(0.05) * 0.03; }
        rms > (self.piso * 2.6).max(0.012)
    }
}

/// Nivel (0–1) para el medidor de la pantalla
pub fn nivel(trozo: &[f32]) -> f32 {
    let rms = (trozo.iter().map(|x| x * x).sum::<f32>() / trozo.len().max(1) as f32).sqrt();
    (rms * 8.0).min(1.0)
}

#[cfg(test)]
mod pruebas {
    use super::*;
    fn tono(ms_: usize, a: f32) -> Vec<f32> { (0..ms_ * HZ / 1000).map(|i| a * ((i as f32) * 0.2).sin()).collect() }

    #[test]
    fn frase_con_pausa_corta_no_se_parte() {
        let mut s = Segmentador::new(Ajustes::default());
        let tr = 128 * HZ / 1000;
        let mut frases = vec![];
        // 1 s de voz, 500 ms de pausa (como «gastropatía … erosiva»), 1 s de voz, 1 s de silencio
        for (dur, voz) in [(1000, true), (500, false), (1000, true), (1200, false)] {
            let a = tono(dur, if voz { 0.3 } else { 0.0 });
            for c in a.chunks(tr) { if let Some(f) = s.empujar(c, voz) { frases.push(f); } }
        }
        assert_eq!(frases.len(), 1, "una sola frase");
        let d = frases[0].len() * 1000 / HZ;
        assert!(d >= 2400 && d <= 3000, "duración {d} ms");
    }

    #[test]
    fn ruido_corto_se_descarta() {
        let mut s = Segmentador::new(Ajustes::default());
        let tr = 128 * HZ / 1000;
        let mut n = 0;
        for (dur, voz) in [(128, true), (1200, false)] {
            for c in tono(dur, 0.3).chunks(tr) { if s.empujar(c, voz).is_some() { n += 1; } }
        }
        assert_eq!(n, 0);
    }

    #[test]
    fn cortar_entrega_lo_dicho() {
        let mut s = Segmentador::new(Ajustes::default());
        for c in tono(1500, 0.3).chunks(2048) { assert!(s.empujar(c, true).is_none()); }
        let f = s.cortar().expect("frase");
        assert!(f.len() >= 1500 * HZ / 1000);
        assert!(s.cortar().is_none());
    }

    #[test]
    fn frase_larga_se_corta_en_el_maximo() {
        let mut s = Segmentador::new(Ajustes { maximo_ms: 3000, ..Ajustes::default() });
        let mut n = 0;
        for c in tono(7000, 0.3).chunks(2048) { if s.empujar(c, true).is_some() { n += 1; } }
        assert_eq!(n, 2);
    }

    #[test]
    fn energia_distingue_silencio_y_voz() {
        let mut e = Energia::default();
        for _ in 0..30 { assert!(!e.voz(&vec![0.001; 2048], false)); }
        assert!(e.voz(&tono(128, 0.2), false));
    }
}
