// Voz LOCAL (beta) para «Dictar examen»: Whisper corriendo en este equipo (voz/worker.js, transformers.js + ONNX
// Runtime Web en WebAssembly). El audio del micrófono se corta en las pausas (detector de voz por energía) y cada
// trozo se transcribe en el Worker. Nada sale del computador; la primera vez se descarga el modelo (Hugging Face) y
// queda en la caché del navegador. Solo en la versión web servida por https (Chrome/Edge con WebAssembly SIMD).
// API: EndoUI.vozLocal = { supported, why, model, setModel, load, start, stop, transcribe, busy }.
'use strict';
var UI = window.EndoUI; if (!UI) return;
var KPREF = 'endoinforme.v1.vozlocal';
var MODELS = { base: { id: 'onnx-community/whisper-base', mb: 80, label: 'Rápido' }, small: { id: 'onnx-community/whisper-small', mb: 250, label: 'Más preciso (más lento)' } };
// frases que Whisper "alucina" en silencios o ruido (vienen de subtítulos de internet): se descartan
var HALL = /^(gracias( por ver( el video)?)?|subt[ií]tulos (realizados )?por.*|amara\.org.*|suscr[ií]bete.*|m[uú]sica|\[.*\]|\(.*\)|\.+|…|silencio)\.?$/i;

function pref() { try { var o = JSON.parse(localStorage.getItem(KPREF) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function setPref(o) { try { localStorage.setItem(KPREF, JSON.stringify(Object.assign(pref(), o))); } catch (e) { } }
function simd() {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; }
}
function why() {
  if (window.ENDO_DESKTOP) return 'En la app de escritorio la voz local llegará con un motor propio';
  if (!/^https?:$/.test(location.protocol)) return 'La voz local funciona en la versión web (saluvel.github.io/EndoInforme)';
  if (!window.Worker || !window.WebAssembly || !simd()) return 'Este navegador no puede correr la voz local: usa Chrome o Edge actualizados';
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return 'Este navegador no da acceso al micrófono';
  return '';
}
function supported() { return !why(); }

var W = null, ready = '', loading = null, seq = 0, waits = {}, onProg = null, device = '';
function modelKey() { var k = pref().model; return MODELS[k] ? k : 'base'; }
function worker() {
  if (W) return W;
  W = new Worker(new URL('voz/worker.js', document.baseURI), { type: 'module' });
  W.onmessage = function (e) {
    var m = e.data || {};
    if (m.type === 'progress') { if (onProg) try { onProg(m.p); } catch (x) { } }
    else if (m.type === 'ready') { ready = m.model; device = m.device || ''; if (loading) { loading.res(m); loading = null; } }
    else if (m.type === 'text' || m.type === 'error') {
      if (m.type === 'error' && loading && m.id == null) { loading.rej(new Error(m.error)); loading = null; return; }
      var w = waits[m.id]; if (!w) return; delete waits[m.id];
      if (m.type === 'text') w.res(m); else w.rej(new Error(m.error));
    }
  };
  W.onerror = function (e) { var er = new Error((e && e.message) || 'No se pudo iniciar el motor de voz'); if (loading) { loading.rej(er); loading = null; } Object.keys(waits).forEach(function (k) { waits[k].rej(er); delete waits[k]; }); W = null; ready = ''; };
  return W;
}
// carga el modelo (descarga la primera vez). progress(p): p.status 'progress' con p.file, p.loaded, p.total
function load(progress) {
  var id = MODELS[modelKey()].id;
  if (ready === id) return Promise.resolve({ model: id, device: device });
  onProg = progress || null;
  if (loading) return loading.p;
  var o = {}; o.p = new Promise(function (res, rej) { o.res = res; o.rej = rej; }); loading = o;
  worker().postMessage({ type: 'load', model: id });
  return o.p;
}
function transcribe(audio, o) {
  var id = ++seq, w = worker();
  return new Promise(function (res, rej) { waits[id] = { res: res, rej: rej }; w.postMessage({ type: 'run', id: id, audio: audio, model: MODELS[modelKey()].id, prompt: !(o && o.prompt === false) }, [audio.buffer]); });
}

// ---------- micrófono + cortes en las pausas ----------
var mic = null;
function downTo16k(buf, rate) {
  if (rate === 16000) return new Float32Array(buf);
  var r = rate / 16000, n = Math.floor(buf.length / r), out = new Float32Array(n);
  for (var i = 0; i < n; i++) { var a = Math.floor(i * r), b = Math.min(buf.length, Math.floor((i + 1) * r)), s = 0; for (var j = a; j < b; j++) s += buf[j]; out[i] = b > a ? s / (b - a) : buf[a] || 0; }
  return out;
}
function concat(list) { var n = 0; list.forEach(function (a) { n += a.length; }); var o = new Float32Array(n), k = 0; list.forEach(function (a) { o.set(a, k); k += a.length; }); return o; }
// h: { onText(text, info), onState({ speaking, level, queue }), onError(err) }
function start(h) {
  if (mic) return Promise.resolve();
  h = h || {};
  return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (stream) {
    var AC = window.AudioContext || window.webkitAudioContext, ctx;
    try { ctx = new AC({ sampleRate: 16000 }); } catch (e) { ctx = new AC(); }
    var src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(1024, 1, 1), sink = ctx.createGain(); sink.gain.value = 0;
    var rate = ctx.sampleRate, pre = [], preN = Math.round(0.35 * 16000), cur = [], curN = 0, talking = false, silentMs = 0, noise = 0.004, queue = Promise.resolve(), pending = 0;
    var send = function () {
      var a = concat(cur); cur = []; curN = 0; talking = false; silentMs = 0;
      if (a.length < 0.45 * 16000) return; // ruido corto
      pending++; st();
      queue = queue.then(function () { return transcribe(a); }).then(function (m) {
        pending--; st();
        var t = String(m.text || '').replace(/\s+/g, ' ').trim();
        if (t && !HALL.test(t) && h.onText) h.onText(t, m);
      }, function (er) { pending--; st(); if (h.onError) h.onError(er); });
    };
    var st = function () { if (h.onState) try { h.onState({ speaking: talking, queue: pending }); } catch (x) { } };
    proc.onaudioprocess = function (ev) {
      var raw = ev.inputBuffer.getChannelData(0), x = downTo16k(raw, rate), s = 0;
      for (var i = 0; i < x.length; i++) s += x[i] * x[i];
      var rms = Math.sqrt(s / (x.length || 1)), ms = 1000 * raw.length / rate;
      if (!talking) noise = noise * 0.97 + Math.min(rms, 0.05) * 0.03; // piso de ruido (solo cuando no se habla)
      var voice = rms > Math.max(0.012, noise * 2.6);
      if (h.onLevel) try { h.onLevel(rms); } catch (y) { }
      if (voice) {
        if (!talking) { talking = true; cur = pre.slice(); curN = cur.reduce(function (n, a) { return n + a.length; }, 0); st(); }
        silentMs = 0;
      } else if (talking) silentMs += ms;
      if (talking) { cur.push(x); curN += x.length; if (silentMs > 750 || curN > 22 * 16000) send(); }
      else { pre.push(x); var pn = pre.reduce(function (n, a) { return n + a.length; }, 0); while (pre.length && pn - pre[0].length > preN) { pn -= pre[0].length; pre.shift(); } }
    };
    src.connect(proc); proc.connect(sink); sink.connect(ctx.destination);
    mic = { stop: function () { if (talking && curN) send(); try { proc.disconnect(); src.disconnect(); } catch (e) { } stream.getTracks().forEach(function (t) { t.stop(); }); try { ctx.close(); } catch (e) { } mic = null; }, busy: function () { return pending; } };
  });
}
function stop() { if (mic) mic.stop(); }

UI.vozLocal = {
  supported: supported, why: why, models: MODELS,
  model: function () { return modelKey(); }, setModel: function (k) { if (MODELS[k]) { setPref({ model: k }); ready = ''; } },
  on: function () { return !!pref().on; }, setOn: function (v) { setPref({ on: !!v }); },
  loaded: function () { return ready === MODELS[modelKey()].id; }, device: function () { return device; },
  load: load, start: start, stop: stop, transcribe: transcribe, active: function () { return !!mic; }, HALL: HALL
};
