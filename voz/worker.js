// Motor de voz LOCAL de EndoInforme («Dictar examen» → Voz local).
// Whisper (transformers.js + ONNX Runtime Web) corre aquí, en un Worker del mismo sitio: la página le manda muestras
// de audio (16 kHz, por postMessage) y recibe texto. El audio nunca sale del equipo. Solo se descarga, la primera vez,
// el modelo (Hugging Face, onnx-community/whisper-*), que queda en la caché del navegador ("transformers-cache").
// Terceros: ort-wasm-simd-threaded.asyncify.* (ONNX Runtime Web, MIT) está en esta carpeta. transformers.js (Apache-2.0)
// se baja de jsDelivr en su versión exacta y se ejecuta SOLO si su SHA-256 calza con el fijado aquí (no se guarda en el
// repositorio: el detector de secretos de GitHub confunde un nombre de clase del archivo minificado con una clave).
var LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
var LIB_SHA256 = '8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb';
var HERE = new URL('./', import.meta.url).href;
var T = null;
async function lib() {
  if (T) return T;
  var r = await fetch(LIB, { cache: 'force-cache' }); if (!r.ok) throw new Error('No se pudo descargar el motor de voz (' + r.status + ')');
  var b = await r.arrayBuffer(), d = new Uint8Array(await crypto.subtle.digest('SHA-256', b)), h = '';
  for (var i = 0; i < d.length; i++) h += ('0' + d[i].toString(16)).slice(-2);
  if (h !== LIB_SHA256) throw new Error('El motor de voz descargado no calza con su huella (SHA-256): no se ejecuta');
  var u = URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
  T = await import(u);
  T.env.allowLocalModels = false;
  T.env.useBrowserCache = true;
  T.env.backends.onnx.wasm.wasmPaths = HERE; // el motor ONNX se carga de esta misma carpeta
  return T;
}

var asr = null, cur = '', dev = '';
function post(o) { self.postMessage(o); }
async function load(model, want) {
  if (asr && cur === model) return;
  var pipeline = (await lib()).pipeline;
  var tries = [];
  if (want !== 'wasm' && self.navigator && navigator.gpu) {
    try { var ad = await navigator.gpu.requestAdapter(); if (ad) tries.push({ device: 'webgpu', dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' } }); } catch (e) { }
  }
  tries.push({ device: 'wasm', dtype: 'q8' });
  var last = null;
  for (var i = 0; i < tries.length; i++) {
    try {
      asr = await pipeline('automatic-speech-recognition', model, { device: tries[i].device, dtype: tries[i].dtype, progress_callback: function (p) { post({ type: 'progress', p: p }); } });
      cur = model; dev = tries[i].device; return;
    } catch (e) { last = e; asr = null; }
  }
  throw last || new Error('No se pudo cargar el modelo');
}
// vocabulario de endoscopia como "texto previo" de Whisper (<|startofprev|>): orienta palabras como Kimura o Forrest
var PROMPT = 'Informe de endoscopia: esófago, estómago, píloro, duodeno, bulbo, íleon, colon, sigmoides, recto. Hernia hiatal, esofagitis Los Ángeles, línea Z, Barrett Praga, Kimura C2, Forrest, París 0-IIa, Boston, pólipo sésil, asa fría, test de ureasa, biopsias Sydney, hemorroides Goligher, divertículos, angiodisplasia, argón.';
var PIDS = null;
function promptIds() {
  if (PIDS === false) return null;
  if (PIDS) return PIDS.slice();
  try {
    var tk = asr.tokenizer, gc = asr.model.generation_config || {};
    var prev = tk.model.tokens_to_ids.get('<|startofprev|>'), sot = tk.model.tokens_to_ids.get('<|startoftranscript|>');
    var es = gc.lang_to_id && gc.lang_to_id['<|es|>'], tr = gc.task_to_id && gc.task_to_id.transcribe, nt = gc.no_timestamps_token_id;
    var body = tk.encode(' ' + PROMPT, { add_special_tokens: false });
    if (prev == null || sot == null || es == null || tr == null || !body || !body.length) { PIDS = false; return null; }
    PIDS = [prev].concat(body, [sot, es, tr], nt != null ? [nt] : []);
    return PIDS.slice();
  } catch (e) { PIDS = false; return null; }
}
// la salida trae el texto previo: se quita
function strip(t) {
  t = t.trim(); var p = PROMPT.trim();
  if (t.indexOf(p) === 0) t = t.slice(p.length);
  else { var k = t.lastIndexOf('argón.'); if (k >= 0 && k < p.length + 5) t = t.slice(k + 6); }
  return t.trim();
}
self.onmessage = async function (e) {
  var m = e.data || {};
  try {
    if (m.type === 'load') { await load(m.model, m.device); post({ type: 'ready', model: cur, device: dev }); }
    else if (m.type === 'run') {
      if (!asr) await load(m.model, m.device);
      var t0 = performance.now();
      var text = '', ids = m.prompt !== false ? promptIds() : null;
      if (ids) {
        try { var o1 = await asr(m.audio, { language: 'spanish', task: 'transcribe', return_timestamps: false, decoder_input_ids: ids }); text = strip(String(o1 && o1.text || '')); }
        catch (e1) { ids = null; PIDS = false; }
      }
      if (!ids) { var out = await asr(m.audio, { language: 'spanish', task: 'transcribe', return_timestamps: false }); text = String(out && out.text || '').trim(); }
      post({ type: 'text', id: m.id, text: text, ms: Math.round(performance.now() - t0), device: dev, prompt: !!ids });
    }
  } catch (err) { post({ type: 'error', id: m.id, error: String(err && err.message || err) }); }
};
post({ type: 'hello' });
