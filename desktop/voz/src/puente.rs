//! «Chrome como micrófono»: en algunos PC (p. ej., de hospital) la seguridad de Windows no le entrega el micrófono a
//! EndoInforme, pero sí a Chrome. Este puente es un servidor mínimo SOLO en 127.0.0.1 (no se ve desde la red): sirve una
//! página que toma el micrófono en Chrome y le manda el audio (16 kHz mono, f32) a la app, que lo transcribe con Whisper.
//! El audio no sale del computador. Una clave al azar en la dirección impide que otra página o programa mande audio.
use sha2::{Digest, Sha256};
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

/// Puertos fijos (Chrome recuerda el permiso del micrófono por puerto): se usa el primero libre
const PUERTOS: [u16; 6] = [47913, 47914, 47915, 47916, 47917, 47918];

pub type Receptor = Arc<dyn Fn(Vec<f32>) -> bool + Send + Sync>;

pub struct Puente { pub puerto: u16, pub clave: String, ultimo: Arc<AtomicU64> }

impl Puente {
    pub fn url(&self) -> String { format!("http://127.0.0.1:{}/mic?k={}", self.puerto, self.clave) }
    /// La pestaña de Chrome mandó audio hace menos de 3 s
    pub fn conectado(&self) -> bool { ahora_ms().saturating_sub(self.ultimo.load(Ordering::Relaxed)) < 3000 }
}

fn ahora_ms() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0) }

fn clave_nueva() -> String {
    // RandomState toma semillas al azar del sistema operativo en cada creación
    use std::hash::{BuildHasher, Hasher};
    let mut h = Sha256::new();
    for i in 0..4u8 { let mut x = std::collections::hash_map::RandomState::new().build_hasher(); x.write_u8(i); h.update(x.finish().to_le_bytes()); }
    h.update(format!("{:?}{}", SystemTime::now(), std::process::id()).as_bytes());
    h.finalize().iter().take(12).map(|b| format!("{b:02x}")).collect()
}

static PUENTE: OnceLock<Result<Puente, String>> = OnceLock::new();

/// Arranca el puente (una sola vez por sesión de la app). `recibir` entrega el audio a Whisper y devuelve si se está
/// dictando (la página lo muestra: «escuchando» o «en espera»).
pub fn iniciar(recibir: Receptor) -> Result<&'static Puente, String> {
    PUENTE.get_or_init(|| {
        let (oyente, puerto) = PUERTOS.iter().find_map(|&p| TcpListener::bind(("127.0.0.1", p)).ok().map(|l| (l, p)))
            .ok_or_else(|| "No se pudo abrir el puente local para Chrome (puertos 47913-47918 ocupados)".to_string())?;
        let clave = clave_nueva();
        let ultimo = Arc::new(AtomicU64::new(0));
        let (k, u) = (clave.clone(), ultimo.clone());
        std::thread::Builder::new().name("endo-puente".into()).spawn(move || {
            for c in oyente.incoming().flatten() {
                let (k, u, r) = (k.clone(), u.clone(), recibir.clone());
                let _ = std::thread::Builder::new().name("endo-puente-c".into()).spawn(move || { let _ = atender(c, &k, &u, &r, puerto); });
            }
        }).map_err(|e| e.to_string())?;
        Ok(Puente { puerto, clave, ultimo })
    }).as_ref().map_err(|e| e.clone())
}

fn responder(c: &mut TcpStream, estado: &str, tipo: &str, cuerpo: &[u8]) -> std::io::Result<()> {
    write!(c, "HTTP/1.1 {estado}\r\nContent-Type: {tipo}\r\nContent-Length: {}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n", cuerpo.len())?;
    c.write_all(cuerpo)
}

fn atender(mut c: TcpStream, clave: &str, ultimo: &AtomicU64, recibir: &Receptor, puerto: u16) -> std::io::Result<()> {
    c.set_read_timeout(Some(Duration::from_secs(10)))?;
    let mut lector = BufReader::new(c.try_clone()?);
    let mut linea = String::new();
    lector.read_line(&mut linea)?;
    let mut partes = linea.split_whitespace();
    let (metodo, ruta) = (partes.next().unwrap_or("").to_string(), partes.next().unwrap_or("").to_string());
    let (mut largo, mut origen, mut host) = (0usize, String::new(), String::new());
    loop {
        let mut h = String::new();
        if lector.read_line(&mut h)? == 0 { break; }
        let h = h.trim_end();
        if h.is_empty() { break; }
        if let Some((n, v)) = h.split_once(':') {
            let (n, v) = (n.trim().to_ascii_lowercase(), v.trim().to_string());
            if n == "content-length" { largo = v.parse().unwrap_or(0); } else if n == "origin" { origen = v; } else if n == "host" { host = v; }
        }
    }
    // solo esta página (mismo origen) y solo con la clave: ni otras páginas del navegador ni ataques de DNS
    let propio = format!("127.0.0.1:{puerto}");
    if host != propio || (!origen.is_empty() && origen != format!("http://{propio}")) { return responder(&mut c, "403 Forbidden", "text/plain", b"no"); }
    let (camino, consulta) = ruta.split_once('?').unwrap_or((ruta.as_str(), ""));
    let k_ok = consulta.split('&').any(|p| p == format!("k={clave}"));
    if !k_ok { return responder(&mut c, "403 Forbidden", "text/plain", b"clave"); }
    match (metodo.as_str(), camino) {
        ("GET", "/mic") => responder(&mut c, "200 OK", "text/html; charset=utf-8", PAGINA.as_bytes()),
        ("POST", "/audio") => {
            if largo > 256_000 || largo % 4 != 0 { return responder(&mut c, "413 Payload Too Large", "text/plain", b"grande"); }
            let mut b = vec![0u8; largo];
            lector.read_exact(&mut b)?;
            let m: Vec<f32> = b.chunks_exact(4).map(|x| f32::from_le_bytes([x[0], x[1], x[2], x[3]])).collect();
            ultimo.store(ahora_ms(), Ordering::Relaxed);
            let activo = recibir(m);
            responder(&mut c, "200 OK", "application/json", if activo { b"{\"activo\":true}" } else { b"{\"activo\":false}" })
        }
        _ => responder(&mut c, "404 Not Found", "text/plain", b"?"),
    }
}

const PAGINA: &str = r#"<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>🎙 Micrófono de EndoInforme</title>
<style>body{font:15px system-ui,-apple-system,Segoe UI,sans-serif;background:#f4f8f8;color:#123;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
.c{background:#fff;border-radius:14px;box-shadow:0 4px 24px #0002;padding:28px 32px;max-width:440px;text-align:center}
h1{font-size:19px;margin:0 0 6px;color:#0d7480}p{margin:8px 0;color:#456}#e{font-weight:600;margin:14px 0 8px}
#n{height:8px;background:#e3eeee;border-radius:4px;overflow:hidden}#n i{display:block;height:100%;width:0;background:#0d7480;transition:width .1s}
button{margin-top:14px;font:inherit;padding:8px 18px;border-radius:8px;border:0;background:#0d7480;color:#fff;cursor:pointer}</style></head>
<body><div class="c"><h1>Micrófono de EndoInforme</h1>
<p>El navegador toma tu voz y se la pasa a EndoInforme <b>dentro de este computador</b>; no sale a internet.</p><p><b>Minimiza esta pestaña (no la cierres) y vuelve a EndoInforme para dictar.</b></p>
<div id="e">Pidiendo permiso para el micrófono…</div><div id="n"><i></i></div><button id="b" hidden>Activar micrófono</button></div>
<script>
(function(){
var E=document.getElementById('e'),N=document.querySelector('#n i'),B=document.getElementById('b'),k=location.search,buf=[],env=false,ctx=null;
function enviar(){ if(env||!buf.length)return; var a=new Float32Array(buf);buf=[];env=true;
 fetch('/audio'+k,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:a.buffer}).then(function(r){return r.json();}).then(function(j){env=false;E.textContent=j.activo?'● Escuchando: vuelve a EndoInforme y dicta':'En espera: toca el micrófono en EndoInforme';document.title=(j.activo?'● ':'')+'Micrófono de EndoInforme';},function(){env=false;E.textContent='EndoInforme está cerrado. Ábrelo y vuelve a tocar «Voz local».';});}
function partir(){ B.hidden=true;
 navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:false,autoGainControl:true}}).then(function(st){
  var AC=window.AudioContext||window.webkitAudioContext; try{ctx=new AC({sampleRate:16000});}catch(x){ctx=new AC();}
  var src=ctx.createMediaStreamSource(st),pr=ctx.createScriptProcessor(4096,1,1),g=ctx.createGain(),r=ctx.sampleRate/16000,pos=0;g.gain.value=0;
  pr.onaudioprocess=function(ev){var x=ev.inputBuffer.getChannelData(0),s=0;
   if(r===1){for(var i=0;i<x.length;i++){buf.push(x[i]);s+=x[i]*x[i];}}
   else{for(;pos<x.length;pos+=r){var j=pos|0,v=0,n=0;for(var q=j;q<Math.min(x.length,j+Math.ceil(r));q++){v+=x[q];n++;}v/=n||1;buf.push(v);s+=v*v;}pos-=x.length;}
   N.style.width=Math.min(100,Math.sqrt(s/x.length)*400)+'%'; if(buf.length>=3200)enviar();};
  src.connect(pr);pr.connect(g);g.connect(ctx.destination);E.textContent='Conectado: toca el micrófono en EndoInforme';
  if(ctx.state==='suspended'){B.hidden=false;B.textContent='Activar micrófono';B.onclick=function(){ctx.resume();B.hidden=true;};}
 },function(e){E.textContent='El navegador no pudo usar el micrófono ('+(e&&e.name||e)+'). Revisa el permiso en el candado de la barra de direcciones.';B.hidden=false;B.textContent='Reintentar';B.onclick=partir;});}
partir();
})();
</script></body></html>"#;

#[cfg(test)]
mod pruebas {
    use super::*;
    use std::sync::Mutex;
    #[test]
    fn recibe_audio_solo_con_clave_y_mismo_origen() {
        let got: Arc<Mutex<Vec<f32>>> = Arc::new(Mutex::new(vec![]));
        let g = got.clone();
        let p = iniciar(Arc::new(move |m| { g.lock().unwrap().extend(m); true })).unwrap();
        let pedir = |req: Vec<u8>| { let mut s = TcpStream::connect(("127.0.0.1", p.puerto)).unwrap(); s.write_all(&req).unwrap(); let mut r = String::new(); let _ = s.read_to_string(&mut r); r };
        let host = format!("127.0.0.1:{}", p.puerto);
        let cuerpo: Vec<u8> = [0.25f32, -0.5].iter().flat_map(|x| x.to_le_bytes()).collect();
        let post = |k: &str, origen: &str| { let mut v = format!("POST /audio?k={k} HTTP/1.1\r\nHost: {host}\r\n{origen}Content-Length: {}\r\n\r\n", cuerpo.len()).into_bytes(); v.extend(&cuerpo); v };
        assert!(pedir(post("mala", "")).starts_with("HTTP/1.1 403"));
        assert!(pedir(post(&p.clave, "Origin: http://evil.example\r\n")).starts_with("HTTP/1.1 403"));
        let r = pedir(post(&p.clave, &format!("Origin: http://{host}\r\n")));
        assert!(r.starts_with("HTTP/1.1 200") && r.contains("\"activo\":true"), "{r}");
        assert_eq!(*got.lock().unwrap(), vec![0.25, -0.5]);
        assert!(p.conectado());
        let pag = pedir(format!("GET /mic?k={} HTTP/1.1\r\nHost: {host}\r\n\r\n", p.clave).into_bytes());
        assert!(pag.contains("Micrófono de EndoInforme"));
    }
}
