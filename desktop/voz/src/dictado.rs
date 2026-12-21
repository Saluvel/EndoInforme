// Dictado continuo: micrófono (cpal) → 16 kHz → Silero VAD → frases → Whisper → texto.
// Tres hilos para que nada se trabe: el del micrófono (dueño del stream de cpal), el que corta en frases y el que
// transcribe (una frase larga transcribiéndose no hace perder audio). La página pide los eventos cada ~150 ms.
use crate::oido::{Oido, Vad};
use crate::segmentador::{nivel, Ajustes, Energia, Segmentador, HZ};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use serde::Serialize;
use std::collections::VecDeque;
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;

#[derive(Serialize, Clone, Debug)]
#[serde(tag = "tipo", rename_all = "lowercase")]
pub enum Evento {
    Texto { texto: String, ms: u128, segundos: f32 },
    Estado { hablando: bool, cola: usize, nivel: f32 },
    Error { mensaje: String },
    Fin,
}

enum Control { Cortar, Detener }

pub struct Motor {
    pub oido: Arc<Mutex<Option<Oido>>>,
    pub vad: Arc<Mutex<Option<Vad>>>,
    eventos: Arc<Mutex<VecDeque<Evento>>>,
    activo: Option<(Sender<Control>, Sender<()>)>,
    pub ajustes: Ajustes,
    pub pista: Arc<Mutex<String>>,
    /// audio que llega desde la página (micrófono del navegador interno) cuando el micrófono nativo no abre
    externo: Option<Sender<Vec<f32>>>,
}

fn empujar(q: &Arc<Mutex<VecDeque<Evento>>>, e: Evento) {
    if let Ok(mut q) = q.lock() {
        // el estado (medidor) se reemplaza: no se acumulan cientos de eventos si la página no los pide
        if let Evento::Estado { .. } = e { if let Some(Evento::Estado { .. }) = q.back() { q.pop_back(); } }
        if q.len() > 500 { q.pop_front(); }
        q.push_back(e);
    }
}

/// Pasa de la tasa del micrófono (44,1 / 48 kHz…) a 16 kHz, con un filtro simple para no doblar agudos.
struct Remuestreo { razon: f64, pos: f64, prev: f32, lp: f32 }
impl Remuestreo {
    fn new(hz: u32) -> Self { Remuestreo { razon: hz as f64 / HZ as f64, pos: 0.0, prev: 0.0, lp: 0.0 } }
    fn pasar(&mut self, entrada: &[f32], salida: &mut Vec<f32>) {
        if (self.razon - 1.0).abs() < 1e-6 { salida.extend_from_slice(entrada); return; }
        let a = (1.0 / self.razon as f32).min(1.0); // filtro pasabajos de un polo
        for &x in entrada {
            let y = self.lp + a * (x - self.lp);
            while self.pos <= 1.0 {
                salida.push(self.prev + (y - self.prev) * self.pos as f32);
                self.pos += self.razon;
            }
            self.pos -= 1.0;
            self.prev = y;
            self.lp = y;
        }
    }
}

impl Motor {
    pub fn new() -> Self {
        Motor { oido: Arc::new(Mutex::new(None)), vad: Arc::new(Mutex::new(None)), eventos: Arc::new(Mutex::new(VecDeque::new())), activo: None, ajustes: Ajustes::default(), pista: Arc::new(Mutex::new(String::new())), externo: None }
    }
    pub fn escuchando(&self) -> bool { self.activo.is_some() }
    pub fn eventos(&self) -> Vec<Evento> { self.eventos.lock().map(|mut q| q.drain(..).collect()).unwrap_or_default() }

    /// Abre el micrófono y empieza a dictar. Error si no hay micrófono o si el oído no está cargado.
    pub fn iniciar(&mut self) -> Result<(), String> { self.iniciar_con(false) }

    /// `externo`: el audio no viene del micrófono nativo sino de la página (`audio()`), ya a 16 kHz mono.
    /// Se usa en Windows cuando WASAPI rechaza abrir el micrófono con cpal («El parámetro no es correcto»).
    pub fn iniciar_con(&mut self, externo: bool) -> Result<(), String> {
        if self.activo.is_some() { return Ok(()); }
        match self.oido.lock() {
            Ok(mut o) => match o.as_mut() { Some(o) => o.organo = None, None => return Err("El modelo de voz no está cargado".into()) },
            Err(_) => return Err("El modelo de voz no está cargado".into()),
        }
        let (tx_audio, rx_audio) = channel::<Vec<f32>>();
        let (tx_ctl, rx_ctl) = channel::<Control>();
        let (tx_fin, rx_fin) = channel::<()>();
        let (tx_ok, rx_ok) = channel::<Result<(), String>>();
        if externo { self.externo = Some(tx_audio.clone()); drop(tx_audio); drop(tx_ok); drop(rx_fin); } else {
        // hilo del micrófono (el stream de cpal no se puede mover entre hilos en todos los sistemas)
        std::thread::Builder::new().name("endo-mic".into()).spawn(move || {
            match abrir_microfono(tx_audio) {
                Ok(stream) => { let _ = tx_ok.send(Ok(())); let _ = rx_fin.recv(); drop(stream); }
                Err(e) => { let _ = tx_ok.send(Err(e)); }
            }
        }).map_err(|e| e.to_string())?;
        match rx_ok.recv_timeout(Duration::from_secs(10)) {
            Ok(Ok(())) => {}
            Ok(Err(e)) => return Err(e),
            Err(_) => return Err("El micrófono no respondió".into()),
        }
        }
        let (tx_frase, rx_frase) = channel::<Vec<f32>>();
        let cola = Arc::new(Mutex::new(0usize));
        // hilo que transcribe
        {
            let (oido, ev, cola, pista) = (self.oido.clone(), self.eventos.clone(), cola.clone(), self.pista.clone());
            std::thread::Builder::new().name("endo-whisper".into()).spawn(move || {
                while let Ok(f) = rx_frase.recv() {
                    let p = pista.lock().map(|p| p.clone()).unwrap_or_default();
                    let r = match oido.lock() { Ok(mut o) => match o.as_mut() { Some(o) => o.transcribir(&f, Some(&p)), None => Err("modelo descargado de memoria".into()) }, Err(_) => Err("oído no disponible".into()) };
                    if let Ok(mut c) = cola.lock() { *c = c.saturating_sub(1); }
                    match r {
                        Ok(t) if !t.texto.is_empty() => empujar(&ev, Evento::Texto { texto: t.texto, ms: t.ms, segundos: t.segundos }),
                        Ok(_) => {}
                        Err(e) => empujar(&ev, Evento::Error { mensaje: e }),
                    }
                }
                empujar(&ev, Evento::Fin);
            }).map_err(|e| e.to_string())?;
        }
        // hilo que corta en frases
        {
            let (vad, ev, aj) = (self.vad.clone(), self.eventos.clone(), self.ajustes.clone());
            std::thread::Builder::new().name("endo-vad".into()).spawn(move || cortar_frases(rx_audio, rx_ctl, tx_frase, vad, ev, aj, cola)).map_err(|e| e.to_string())?;
        }
        self.activo = Some((tx_ctl, tx_fin));
        Ok(())
    }

    /// Cierra la frase en curso (soltar el botón del micrófono o el pedal)
    pub fn cortar(&self) { if let Some((c, _)) = &self.activo { let _ = c.send(Control::Cortar); } }

    /// Deja de escuchar. Lo que se estaba diciendo se transcribe igual.
    pub fn detener(&mut self) {
        self.externo = None;
        if let Some((c, fin)) = self.activo.take() { let _ = c.send(Control::Detener); let _ = fin.send(()); }
    }

    /// Se está dictando con audio de afuera (página o Chrome)
    pub fn externo_activo(&self) -> bool { self.externo.is_some() }

    /// Audio de la página (16 kHz mono, valores entre -1 y 1) mientras se dicta con `iniciar_con(true)`
    pub fn audio(&self, muestras: Vec<f32>) {
        if let Some(tx) = &self.externo { let _ = tx.send(muestras.into_iter().map(|x| if x.is_finite() { x.clamp(-1.0, 1.0) } else { 0.0 }).collect()); }
    }
}

fn cortar_frases(rx: Receiver<Vec<f32>>, ctl: Receiver<Control>, tx: Sender<Vec<f32>>, vad: Arc<Mutex<Option<Vad>>>, ev: Arc<Mutex<VecDeque<Evento>>>, aj: Ajustes, cola: Arc<Mutex<usize>>) {
    const BLOQUE: usize = 2048; // 128 ms
    let mut seg = Segmentador::new(aj);
    let mut energia = Energia::default();
    let mut pend: Vec<f32> = Vec::new();
    let mut ventana: VecDeque<f32> = VecDeque::with_capacity(HZ + BLOQUE);
    let mut vad_falla = false;
    let enviar = |f: Vec<f32>| { if let Ok(mut c) = cola.lock() { *c += 1; } let _ = tx.send(f); };
    loop {
        match ctl.try_recv() {
            Ok(Control::Cortar) => { if let Some(f) = seg.cortar() { enviar(f); } }
            Ok(Control::Detener) => { if let Some(f) = seg.cortar() { enviar(f); } break; }
            Err(_) => {}
        }
        let trozo = match rx.recv_timeout(Duration::from_millis(60)) { Ok(t) => t, Err(std::sync::mpsc::RecvTimeoutError::Timeout) => continue, Err(_) => { if let Some(f) = seg.cortar() { enviar(f); } break; } };
        pend.extend_from_slice(&trozo);
        while pend.len() >= BLOQUE {
            let b: Vec<f32> = pend.drain(..BLOQUE).collect();
            ventana.extend(b.iter().cloned());
            while ventana.len() > HZ { ventana.pop_front(); }
            let hay_voz = {
                let mut r = None;
                if !vad_falla {
                    if let Ok(mut v) = vad.lock() { if let Some(v) = v.as_mut() {
                        let w: Vec<f32> = ventana.iter().cloned().collect();
                        match v.voz(&w, BLOQUE) { Ok(x) => r = Some(x), Err(e) => { vad_falla = true; empujar(&ev, Evento::Error { mensaje: e }); } }
                    } }
                }
                r.unwrap_or_else(|| energia.voz(&b, seg.hablando()))
            };
            if let Some(f) = seg.empujar(&b, hay_voz) { enviar(f); }
            let c = cola.lock().map(|c| *c).unwrap_or(0);
            empujar(&ev, Evento::Estado { hablando: seg.hablando(), cola: c, nivel: nivel(&b) });
        }
    }
}

/// Diagnóstico (ejemplo mic_prueba y CI): abre el micrófono como la app, junta audio `segundos` y dice cuántas muestras
/// de 16 kHz llegaron.
pub fn probar_microfono(segundos: f32) -> Result<usize, String> {
    let (tx, rx) = channel::<Vec<f32>>();
    let st = abrir_microfono(tx)?;
    let fin = std::time::Instant::now() + Duration::from_secs_f32(segundos);
    let mut n = 0;
    while std::time::Instant::now() < fin { if let Ok(t) = rx.recv_timeout(Duration::from_millis(100)) { n += t.len(); } }
    drop(st);
    Ok(n)
}

fn abrir_microfono(tx: Sender<Vec<f32>>) -> Result<cpal::Stream, String> {
    let host = cpal::default_host();
    let defecto = host.default_input_device().ok_or("No se encontró un micrófono conectado")?;
    let nombre_def = defecto.description().map(|d| d.name().to_string()).unwrap_or_default();
    // En Windows, cpal 0.18 entrega como «micrófono por defecto» un dispositivo virtual (el que sigue al predeterminado
    // del sistema) y lo abre sin conversión automática de formato: Windows lo rechaza con «El parámetro no es correcto»
    // (E_INVALIDARG) con cualquier micrófono. Por eso se abre primero el micrófono REAL elegido en Windows (el de la
    // lista de dispositivos con el mismo nombre), después los demás micrófonos y al final el virtual.
    let mut lista: Vec<cpal::Device> = host.input_devices().map(|d| d.collect()).unwrap_or_default();
    lista.sort_by_key(|d| if d.description().map(|x| x.name().to_string()).unwrap_or_default() == nombre_def { 0 } else { 1 });
    lista.push(defecto);
    let mut primer_error = String::new();
    let mut probados = 0;
    for disp in &lista {
        let conf = match disp.default_input_config() { Ok(c) => c, Err(e) => { if primer_error.is_empty() { primer_error = format!("Micrófono: {e}"); } continue; } };
        let (ch, hz, fm) = (conf.channels(), conf.sample_rate(), conf.sample_format());
        // si el formato por defecto falla, PCM de 16 bits (formato simple, sin máscara de canales) y frecuencias comunes
        let mut intentos: Vec<(u16, u32, cpal::SampleFormat)> = vec![(ch, hz, fm), (ch, hz, cpal::SampleFormat::I16)];
        for &r in &[16_000u32, 48_000, 44_100] { for &f in &[cpal::SampleFormat::I16, cpal::SampleFormat::F32] { intentos.push((ch, r, f)); } }
        let mut vistos = Vec::new();
        for (c, r, f) in intentos {
            if vistos.contains(&(c, r, f)) { continue; }
            vistos.push((c, r, f));
            probados += 1;
            match abrir_con(disp, c, r, f, tx.clone()) {
                Ok(st) => return Ok(st),
                Err(e) => { eprintln!("micrófono {c} canal(es), {r} Hz, {f:?}: {e}"); if primer_error.is_empty() { primer_error = format!("{e} [{}: {c} canal(es), {r} Hz, {f:?}]", disp.description().map(|d| d.name().to_string()).unwrap_or_default()); } }
            }
        }
    }
    Err(format!("{primer_error} (se probaron {probados} formatos en {} micrófono(s))", lista.len()))
}

fn abrir_con(disp: &cpal::Device, canales_: u16, hz: u32, formato: cpal::SampleFormat, tx: Sender<Vec<f32>>) -> Result<cpal::Stream, String> {
    let canales = canales_ as usize;
    let cfg = cpal::StreamConfig { channels: canales_, sample_rate: hz, buffer_size: cpal::BufferSize::Default };
    let mut rs = Remuestreo::new(hz);
    let mut mono: Vec<f32> = Vec::new();
    macro_rules! flujo {
        ($t:ty, $conv:expr) => {
            disp.build_input_stream(cfg.clone(), move |datos: &[$t], _: &cpal::InputCallbackInfo| {
                mono.clear();
                for fr in datos.chunks(canales.max(1)) {
                    let s: f32 = fr.iter().map(|x| $conv(*x)).sum::<f32>() / fr.len() as f32;
                    mono.push(s);
                }
                let mut out = Vec::with_capacity(mono.len() / 2 + 8);
                rs.pasar(&mono, &mut out);
                let _ = tx.send(out);
            }, |e: cpal::Error| eprintln!("micrófono: {e}"), None)
        };
    }
    let st = match formato {
        cpal::SampleFormat::F32 => flujo!(f32, |x: f32| x),
        cpal::SampleFormat::I16 => flujo!(i16, |x: i16| x as f32 / 32768.0),
        cpal::SampleFormat::U16 => flujo!(u16, |x: u16| (x as f32 - 32768.0) / 32768.0),
        cpal::SampleFormat::I32 => flujo!(i32, |x: i32| x as f32 / 2147483648.0),
        f => return Err(format!("Formato de micrófono no soportado: {f:?}")),
    }.map_err(|e| format!("No se pudo abrir el micrófono: {e}"))?;
    st.play().map_err(|e| format!("No se pudo abrir el micrófono: {e}"))?;
    Ok(st)
}


#[cfg(test)]
mod pruebas {
    use super::Remuestreo;
    #[test]
    fn remuestreo_48k_a_16k() {
        let mut r = Remuestreo::new(48_000);
        let mut out = vec![];
        for _ in 0..10 { r.pasar(&vec![0.5; 4800], &mut out); }
        let n = out.len() as i64;
        assert!((n - 16_000).abs() <= 2, "{n}");
        assert!((out[out.len() - 1] - 0.5).abs() < 0.01);
    }
}
