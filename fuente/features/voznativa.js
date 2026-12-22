// Dictado LOCAL de la app de escritorio (Mac y Windows): Whisper (whisper.cpp) + Silero VAD + micrófono nativo, y el
// intérprete Qwen3 con llama.cpp. Todo corre en este equipo: sin internet al dictar, sin API key, sin costo por uso.
// Los modelos NO vienen en el instalador: se descargan la primera vez que se activa el dictado local (Ajustes o el
// botón «Voz local» de «Dictar examen»), con huella SHA-256 fija (desktop/voz/catalogo.json).
// Reemplaza a EndoUI.vozLocal (Whisper en el navegador, vozlocal.js) con la misma API, para que «Dictar examen» lo use
// sin cambios. En el navegador no hace nada. La lógica nativa está en desktop/voz y desktop/src-tauri/src/voz.rs.
'use strict';
var UI = window.EndoUI; if (!UI) return;
var T = window.__TAURI_INTERNALS__;
if (!T || typeof T.invoke !== 'function') return;
var inv = function (cmd, args) { try { return Promise.resolve(T.invoke(cmd, args || {})); } catch (e) { return Promise.reject(e); } };
var KPREF = 'endoinforme.v1.voznativa', KMOT = 'endoinforme.v1.dxmotor';
function pref() { try { var o = JSON.parse(localStorage.getItem(KPREF) || 'null'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
function setPref(o) { try { localStorage.setItem(KPREF, JSON.stringify(Object.assign(pref(), o))); } catch (e) { } }
// tamaños aproximados mientras no llega la información del programa (voz_info)
var MODELS = { turbo: { id: 'oido-turbo', mb: 574, label: 'Preciso (recomendado)' }, small: { id: 'oido-small', mb: 190, label: 'Liviano (equipos lentos)' } };
var INFO = null;
function info(force) {
  if (INFO && !force) return Promise.resolve(INFO);
  return inv('voz_info').then(function (i) {
    INFO = i;
    (i.piezas || []).forEach(function (p) { Object.keys(MODELS).forEach(function (k) { if (MODELS[k].id === p.id && p.bytes) MODELS[k].mb = Math.round(p.bytes / 1e6); }); });
    return i;
  });
}
function piece(id) { return INFO && (INFO.piezas || []).filter(function (p) { return p.id === id; })[0]; }
function have(id) { var p = piece(id); return !!(p && p.presente); }
function modelKey() { var k = pref().model; if (MODELS[k]) return k; return INFO && INFO.recomendado === 'oido-small' ? 'small' : 'turbo'; }
function iaPosible() { return !!INFO && (INFO.piezas || []).some(function (p) { return p.tipo === 'motor-ia'; }); }
function iaOn() { return pref().ia === true && iaPosible(); }
function iaIds() { return INFO ? (INFO.piezas || []).filter(function (p) { return p.tipo === 'ia' || p.tipo === 'motor-ia'; }).map(function (p) { return p.id; }) : []; }
// lo que hace falta descargar para dictar (y, si está activado, para el intérprete)
function needed(withIA) {
  var ids = [MODELS[modelKey()].id, 'vad-silero'];
  if (withIA) ids = ids.concat(iaIds());
  return ids.filter(function (id) { var p = piece(id); return p && !p.presente; });
}

// ---------- análisis del equipo: qué modo de dictado conviene ----------
// Medido en el banco de CI (75 dictados): Whisper «Preciso» (turbo) tarda ~1-2 s por frase con la GPU de un Mac Apple
// Silicon y ~40-50 s en un PC de 4 núcleos sin GPU; «Liviano» (small) ~4-10 s en 4-6 núcleos. El intérprete Qwen3 no
// mejoró los dictados nuevos y pide >5 GB de RAM: no se recomienda.
function analizar() {
  var I = INFO || {}, n = I.nucleos || 0, gb = I.memoria_gb || (navigator.deviceMemory || 0), mac = I.os === 'macos', arm = I.arch === 'aarch64';
  var eq = (mac ? (arm ? 'Mac con Apple Silicon' : 'Mac con Intel') : I.os === 'windows' ? 'PC con Windows' : 'Este equipo') + (n ? ' · ' + n + ' núcleos' : '') + (gb ? ' · ' + (navigator.deviceMemory && !I.memoria_gb && gb >= 8 ? '8 GB o más' : gb + ' GB') + ' de RAM' : '') + (I.gpu ? ' · GPU (Metal)' : '');
  // el modelo lo decide el programa (voz_info.recomendado: Apple Silicon o 12+ núcleos → preciso; si no, liviano)
  var mod = I.recomendado === 'oido-small' ? 'small' : 'turbo', r;
  if (!mac && n && n < 6) r = { motor: 'nav', modelo: 'small', por: 'Este equipo tiene pocos núcleos: la voz del navegador es más rápida (necesita internet). Sin internet, usa la voz local liviana.' };
  else if (mod === 'turbo') r = { motor: 'local', modelo: 'turbo', por: mac && arm ? 'La GPU del Mac transcribe el modelo preciso en 1-2 segundos por frase, sin internet.' : 'Con ' + n + ' núcleos el modelo preciso responde a tiempo, sin internet.' };
  else r = { motor: 'local', modelo: 'small', por: 'Sin GPU, el modelo preciso tardaría casi un minuto por frase; el liviano tarda unos segundos, sin internet.' };
  r.equipo = eq; r.ia = false;
  r.titulo = r.motor === 'local' ? 'Voz local · ' + MODELS[r.modelo].label.replace(' (recomendado)', '').replace(/ \(.*\)$/, '') : 'Voz del navegador';
  return r;
}
// deja el equipo listo con lo recomendado: elige el modelo, baja lo que falta y activa el modo
function preparar(progress) {
  return info(true).then(function () {
    var r = analizar();
    if (r.motor !== 'local') { try { localStorage.setItem(KMOT, 'nav'); } catch (e) { } return r; }
    UI.vozLocal.setModel(r.modelo);
    return download(needed(false), progress).then(function () { try { localStorage.setItem(KMOT, 'local'); } catch (e) { } return r; });
  });
}

// ---------- descargas (en segundo plano en el programa; aquí se mira el avance) ----------
function download(ids, progress) {
  if (!ids.length) return Promise.resolve();
  var bad = ids.filter(function (id) { var p = piece(id); return p && !p.disponible; });
  if (bad.length) return Promise.reject(new Error('Esta versión aún no trae la huella de verificación de: ' + bad.map(function (id) { return piece(id).nombre; }).join(', ')));
  return inv('voz_descargar', { ids: ids }).then(function () {
    return new Promise(function (res, rej) {
      (function tick() {
        inv('voz_progreso').then(function (P) {
          var got = 0, tot = 0, done = true, er = '';
          ids.forEach(function (id) { var x = P[id] || {}; got += x.bytes || 0; tot += x.total || (piece(id) || {}).bytes || 0; if (x.estado !== 'listo') done = false; if (x.estado === 'error') er = er || x.error; });
          if (progress) try { progress({ status: 'progress', loaded: got, total: tot, ids: ids }); } catch (e) { }
          if (er) { rej(new Error(er)); return; }
          if (done) { info(true).then(function () { res(); }, function () { res(); }); return; }
          setTimeout(tick, 400);
        }, rej);
      })();
    });
  });
}

// ---------- oído: cargar, escuchar ----------
var ready = '', poll = 0, H = null, ending = 0, active = false;
function load(progress) {
  return info().then(function () {
    var need = needed(false);
    return download(need, progress);
  }).then(function () {
    if (progress) try { progress({ status: 'ready' }); } catch (e) { }
    return inv('voz_cargar', { oido: MODELS[modelKey()].id });
  }).then(function (r) {
    ready = MODELS[modelKey()].id;
    // el intérprete arranca en segundo plano (si está activado y descargado): el dictado no lo espera
    if (iaOn() && UI.dxIA) UI.dxIA.start().catch(function (e) { console.warn('intérprete', e); });
    return { model: ready, device: (INFO && INFO.gpu ? 'gpu' : 'cpu') + (r && r.vad ? ' + Silero VAD' : '') };
  });
}
// palabras que el médico corrigió en este equipo: Whisper las prefiere (diccionario personal, nunca sale del equipo)
function pista() {
  var DM = UI.dxMotor, D = DM && DM.dict && DM.dict.active ? DM.dict.active() : {};
  var words = Object.keys(D).map(function (k) { return D[k]; }).filter(function (w, i, a) { return w && a.indexOf(w) === i; }).slice(0, 40);
  return words.join(', ');
}
function pump() {
  poll = 0;
  inv('voz_eventos').then(function (E) {
    var fin = false;
    (E || []).forEach(function (e) {
      if (!H) return;
      try {
        if (e.tipo === 'texto') { if (H.onText) H.onText(e.texto, { ms: e.ms, dur: e.segundos }); }
        else if (e.tipo === 'estado') { if (H.onState) H.onState({ speaking: !!e.hablando, queue: e.cola || 0, level: e.nivel || 0 }); if (H.onLevel) H.onLevel(e.nivel || 0); }
        else if (e.tipo === 'error') { if (H.onError) H.onError(new Error(e.mensaje)); }
        else if (e.tipo === 'fin') fin = true;
      } catch (x) { console.error('voz nativa', x); }
    });
    if (fin || (!active && ending && Date.now() > ending)) { H = null; ending = 0; return; }
    poll = setTimeout(pump, active ? 120 : 200);
  }, function () { if (active || ending) poll = setTimeout(pump, 500); });
}
function start(h) {
  if (active) return Promise.resolve();
  H = h || {};
  try { inv('voz_pista', { texto: pista() }); } catch (e) { }
  var ms = Number(pref().pausa) || 900;
  function go() { active = true; ending = 0; clearTimeout(poll); pump(); }
  // Vías para tomar el micrófono, en orden. En Windows primero el micrófono del navegador interno de la app (WebView2,
  // la misma vía que usaban las primeras versiones) y luego el nativo. En algunos PC (p. ej., de hospital) Windows no le
  // entrega el micrófono a EndoInforme: entonces Edge (firmado por Microsoft, viene en todo Windows) escucha OCULTO, sin
  // pestaña: escucha sin ventana con el permiso que el médico le dio a Edge una vez (en una ventanita) y le pasa el
  // audio a la app dentro del computador; Windows muestra el ícono del micrófono y la app avisa en pantalla. Si tampoco, el navegador visible (puente).
  // La vía que funcionó se recuerda en este equipo y se prueba primero la próxima vez. Nada sale del computador.
  var win = /Win/i.test(navigator.platform || navigator.userAgent || '');
  var web = function () { if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return Promise.reject(new Error('sin getUserMedia')); return webMic().then(function () { return inv('voz_iniciar', { pausaMs: ms, externo: true }); }).catch(function (e) { webMicOff(); throw e; }); };
  var nat = function () { return inv('voz_iniciar', { pausaMs: ms }); };
  var ocu = function (desacoplado) { return function () {
    toast('Preparando el micrófono con Edge… Si aparece una ventanita de Edge, dale «Permitir» (solo la primera vez).', 9000);
    return inv('voz_oculto', { desacoplado: desacoplado }).then(function () {
      toast('🎙 Edge está escuchando para EndoInforme mientras dictas (Windows muestra el ícono del micrófono). Se apaga al dejar de dictar.', 6000);
      return inv('voz_iniciar', { pausaMs: ms, externo: true });
    });
  }; };
  var pue = function () { return puente(ms); };
  var todas = win ? [['web', 'Navegador interno', web], ['nat', 'Micrófono', nat], ['ocu', 'Edge oculto', ocu(false)], ['ocu2', 'Edge oculto (Explorador)', ocu(true)], ['pue', 'Navegador', pue]]
    : [['nat', 'Micrófono', nat], ['web', 'Navegador interno', web], ['pue', 'Navegador', pue]];
  var vias = todas.slice(), fav = pref().via;
  todas.forEach(function (v, i) { if (v[0] === fav) { vias.splice(i, 1); vias.unshift(v); } });
  var errores = [];
  function probar(i) {
    if (i >= vias.length) return inv('voz_seguridad').catch(function () { return ''; }).then(function (av) { throw new Error(errores.join(' · ') + (av ? ' · Antivirus del equipo: ' + av : '')); });
    return vias[i][2]().then(function () { if (pref().via !== vias[i][0]) setPref({ via: vias[i][0] }); go(); }, function (e) {
      var m = String(e && e.message || e);
      // permiso negado o un error que no es del micrófono (p. ej., el modelo): se avisa tal cual, sin probar otras vías
      if (e && /Permission|NotAllowed/i.test(String(e.name || e))) throw e;
      if (vias[i][2] === nat && !/micr[oó]fono/i.test(m)) throw e;
      errores.push(vias[i][1] + ': ' + (e && e.name && e.name !== 'Error' ? e.name + ': ' : '') + m);
      return probar(i + 1);
    });
  }
  return probar(0);
}
// ---------- Chrome como micrófono ----------
// La app abre (una vez) una pestaña de Chrome servida por la propia app en 127.0.0.1; Chrome toma el micrófono y le pasa
// el audio a Whisper dentro del computador. La pestaña queda abierta y sirve para todos los dictados de la sesión.
function puente(ms) {
  return inv('voz_puente', { abrir: true }).then(function (r) {
    if (!r || !r.conectado) toast('Windows no le da el micrófono a EndoInforme en este equipo, así que se abrió el navegador como micrófono. Dale «Permitir», minimiza esa pestaña (no la cierres) y dicta aquí. Tu voz no sale del computador.', 12000);
    return inv('voz_iniciar', { pausaMs: ms, externo: true });
  });
}
function toast(m, t) { try { if (UI.rapido && UI.rapido.toast) UI.rapido.toast(m, t); } catch (e) { } }
// ---------- micrófono por el navegador interno (respaldo en Windows) ----------
var WM = null;
function webMic() {
  return navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: false, autoGainControl: true } }).then(function (st) {
    var AC = window.AudioContext || window.webkitAudioContext, ctx;
    try { ctx = new AC({ sampleRate: 16000 }); } catch (x) { ctx = new AC(); }
    var src = ctx.createMediaStreamSource(st), pr = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain();
    mute.gain.value = 0;
    var razon = ctx.sampleRate / 16000, pos = 0, buf = [];
    pr.onaudioprocess = function (ev) {
      if (!WM) return;
      var x = ev.inputBuffer.getChannelData(0);
      if (razon === 1) for (var i = 0; i < x.length; i++) buf.push(x[i]);
      else { for (; pos < x.length; pos += razon) buf.push(x[pos | 0]); pos -= x.length; }
      if (buf.length >= 1600) { var b = buf; buf = []; inv('voz_audio', { muestras: b }).catch(function () { }); }
    };
    src.connect(pr); pr.connect(mute); mute.connect(ctx.destination);
    WM = { st: st, ctx: ctx, pr: pr };
  });
}
function webMicOff() {
  if (!WM) return;
  var w = WM; WM = null;
  try { w.pr.disconnect(); } catch (e) { }
  try { w.st.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
  try { w.ctx.close(); } catch (e) { }
}
// deja de escuchar; lo último dicho se sigue transcribiendo y llega igual (hasta 20 s)
function stop() { if (!active) return; active = false; ending = Date.now() + 20000; webMicOff(); inv('voz_detener').catch(function () { }); }
// soltar el botón / pedal: cierra la frase al tiro, sin esperar la pausa
function cut() { if (active) inv('voz_cortar').catch(function () { }); }

UI.vozLocal = {
  native: true, supported: function () { return true; }, why: function () { return ''; }, models: MODELS,
  model: function () { return modelKey(); }, setModel: function (k) { if (MODELS[k]) { setPref({ model: k }); ready = ''; } },
  on: function () { return pref().on !== false; }, setOn: function (v) { setPref({ on: !!v }); },
  loaded: function () { return ready === MODELS[modelKey()].id; }, device: function () { return INFO && INFO.gpu ? 'gpu' : 'cpu'; },
  load: load, start: start, stop: stop, cut: cut, active: function () { return active; },
  transcribe: function () { return Promise.reject(new Error('No disponible en el escritorio')); }, HALL: /^$/
};
UI.vozNativa = { analizar: analizar, preparar: preparar, info: info, download: download, needed: needed, have: have, piece: piece, pref: pref, setPref: setPref, models: MODELS, iaOn: iaOn, iaIds: iaIds, invoke: inv };

// ---------- Ajustes: «Dictado local» ----------
function mb(b) { return b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'; }
function h(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function section() {
  var s = h('div', 'vnset');
  s.appendChild(h('div', 'vnhd', '<b>Dictado local (en este equipo) · beta</b><span>Whisper reconoce tu voz en este computador y el intérprete elige solo entre las opciones de la app. El audio no sale del equipo: funciona sin internet y sin costo por uso. Los modelos se descargan una sola vez.</span>'));
  var body = h('div', 'vnbody', '<span class="vnwait">Revisando…</span>'); s.appendChild(body);
  var busy = false;
  function draw() {
    var I = INFO; body.innerHTML = '';
    if (!I) { body.appendChild(h('span', 'vnwait', 'No se pudo leer el estado del dictado local.')); return; }
    var mk = modelKey(), R = analizar();
    var rb = h('div', 'vnrec', '<b>Recomendado para este equipo: ' + esc(R.titulo) + '</b><small>' + esc(R.equipo) + '. ' + esc(R.por) + '</small>');
    var listo = R.motor === 'local' ? (localStorage.getItem(KMOT) === 'local' && modelKey() === R.modelo && !needed(false).length) : localStorage.getItem(KMOT) !== 'local';
    if (!listo) {
      var faltan = R.motor === 'local' ? [MODELS[R.modelo].id, 'vad-silero'].filter(function (id) { return !have(id); }) : [];
      var pb = faltan.reduce(function (n, id) { return n + ((piece(id) || {}).bytes || 0); }, 0);
      var pr = h('button', 'btn sm primary', 'Preparar lo recomendado' + (pb ? ' · descargar ' + mb(pb) : '')); pr.type = 'button';
      pr.onclick = function () {
        if (busy) return; busy = true; pr.disabled = true; st.textContent = 'Preparando…'; bar.classList.add('on');
        preparar(function (p) { if (p.total) { var pc = Math.min(100, Math.round(100 * p.loaded / p.total)); bar.firstChild.style.width = pc + '%'; st.textContent = 'Descargando ' + mb(p.loaded) + ' de ' + mb(p.total) + ' (' + pc + ' %) · puedes seguir usando la app.'; } })
          .then(function (r) { busy = false; st.textContent = 'Listo: «Dictar examen» usará ' + r.titulo + '.'; if (UI.rapido && UI.rapido.toast) UI.rapido.toast('Dictado listo: ' + r.titulo, 3000); info(true).then(draw); })
          .catch(function (e) { busy = false; pr.disabled = false; bar.classList.remove('on'); st.textContent = 'No se pudo: ' + (e && e.message || e); planB(); });
      };
      rb.appendChild(pr);
    } else rb.appendChild(h('small', 'vnok', 'Este equipo ya está listo con lo recomendado ✓'));
    body.appendChild(rb);
    var og = h('div', 'vnopts'); og.setAttribute('role', 'radiogroup'); og.setAttribute('aria-label', 'Oído (modelo de voz)');
    Object.keys(MODELS).forEach(function (k) {
      var M = MODELS[k], p = piece(M.id) || {}, rec = I.recomendado === M.id;
      var l = h('label', 'vnopt' + (k === mk ? ' on' : ''), '<input type="radio" name="vnoido"' + (k === mk ? ' checked' : '') + '><span><b>' + esc(M.label.replace(' (recomendado)', '')) + (rec ? ' · recomendado para este equipo' : '') + '</b><small>' + esc(p.nombre || M.id) + ' · ' + mb(p.bytes || M.mb * 1e6) + (p.presente ? ' · descargado ✓' : '') + '</small></span>');
      l.firstChild.onchange = function () { UI.vozLocal.setModel(k); draw(); };
      og.appendChild(l);
    });
    body.appendChild(og);
    var iaP = iaIds().map(piece).filter(Boolean), iaB = iaP.reduce(function (n, p) { return n + (p.bytes || 0); }, 0), iaHave = iaP.length && iaP.every(function (p) { return p.presente; });
    var ia = h('label', 'vnia', '<input type="checkbox"' + (iaOn() ? ' checked' : '') + '><span><b>Intérprete inteligente · beta</b><small>Qwen3-4B con llama.cpp' + (iaB ? ' · ' + mb(iaB) : '') + (iaHave ? ' · descargado ✓' : '') + '. Entiende frases dichas de otra forma («lesión de 8 milímetros, Paris cero dos a»); solo puede elegir campos y opciones que existen en la app. Necesita 8 GB de RAM o más.</small></span>');
    if (!iaPosible()) { ia.querySelector('input').disabled = true; ia.querySelector('small').textContent = 'No disponible en este equipo (llama.cpp no publica su motor para Mac con Intel). El dictado local funciona igual sin el intérprete.'; }
    ia.firstChild.onchange = function () { setPref({ ia: this.checked }); if (!this.checked && UI.dxIA) UI.dxIA.stop(); draw(); };
    body.appendChild(ia);
    var need = needed(iaOn()), tot = need.reduce(function (n, id) { return n + ((piece(id) || {}).bytes || 0); }, 0);
    var st = h('div', 'vnst', '', null);
    var bar = h('div', 'vnbar', '<i></i>'), row = h('div', 'vnrow');
    var go = h('button', 'btn sm primary', need.length ? 'Activar dictado local · descargar ' + (tot ? mb(tot) : '') : (localStorage.getItem(KMOT) === 'local' ? 'Dictado local activo ✓' : 'Usar el dictado local'));
    go.type = 'button'; go.disabled = busy || (!need.length && localStorage.getItem(KMOT) === 'local');
    go.onclick = function () {
      busy = true; go.disabled = true; bar.classList.add('on'); st.textContent = 'Descargando… puedes seguir usando la app.';
      download(needed(iaOn()), function (p) { if (p.total) { var pc = Math.min(100, Math.round(100 * p.loaded / p.total)); bar.firstChild.style.width = pc + '%'; st.textContent = 'Descargando ' + mb(p.loaded) + ' de ' + mb(p.total) + ' (' + pc + ' %) · puedes seguir usando la app.'; } })
        .then(function () { try { localStorage.setItem(KMOT, 'local'); } catch (e) { } busy = false; st.textContent = 'Listo: «Dictar examen» usará la voz local.'; if (UI.rapido && UI.rapido.toast) UI.rapido.toast('Dictado local activado', 3000); info(true).then(draw); })
        .catch(function (e) { busy = false; bar.classList.remove('on'); st.textContent = 'No se pudo: ' + (e && e.message || e); go.disabled = false; planB(); });
    };
    // Plan B: redes (p. ej. de hospital) que no dejan a la app bajar los modelos. Se bajan con el navegador
    // (u otra red) y «Ya los bajé» los toma de Descargas, revisa su SHA-256 y los instala.
    function planB() {
      if (body.querySelector('.vnplanb')) return;
      var ids = needed(iaOn()).filter(function (id) { return !(piece(id) || {}).presente; });
      if (!ids.length) return;
      var bx = h('div', 'vnplanb', '<b>¿Tu red no deja bajar los modelos?</b><small>Bájalos con el navegador (o en otra red) y déjalos en la carpeta Descargas, con el nombre con que bajan. Después toca «Ya los bajé»: la app revisa su huella de seguridad (SHA-256) y los instala.</small>');
      var ul = h('div', 'vnplist');
      ids.forEach(function (id) {
        var p = piece(id) || {}, b = h('button', 'btn sm ghost', 'Bajar ' + esc(p.archivo || id) + ' · ' + mb(p.bytes || 0)); b.type = 'button';
        b.onclick = function () { inv('voz_abrir_pieza', { id: id }).catch(function (e) { st.textContent = 'No se pudo abrir el navegador: ' + (e && e.message || e); }); };
        ul.appendChild(b);
      });
      var ya = h('button', 'btn sm primary', 'Ya los bajé'); ya.type = 'button';
      ya.onclick = function () {
        ya.disabled = true; st.textContent = 'Revisando los archivos de Descargas… (puede tardar un minuto)';
        inv('voz_importar', { ids: ids }).then(function (r) {
          var err = Object.keys(r && r.errores || {}).map(function (k) { return r.errores[k]; });
          ya.disabled = false;
          if (err.length) { st.textContent = err.join(' · '); return; }
          try { localStorage.setItem(KMOT, 'local'); } catch (e) { }
          st.textContent = 'Listo: «Dictar examen» usará la voz local.'; if (UI.rapido && UI.rapido.toast) UI.rapido.toast('Dictado local activado', 3000); info(true).then(draw);
        }).catch(function (e) { ya.disabled = false; st.textContent = 'No se pudo: ' + (e && e.message || e); });
      };
      bx.appendChild(ul); bx.appendChild(ya);
      body.appendChild(bx);
    }
    row.appendChild(go);
    var have0 = (I.piezas || []).filter(function (p) { return p.presente; });
    if (have0.length) {
      var del = h('button', 'btn sm ghost', 'Borrar modelos (' + mb(have0.reduce(function (n, p) { return n + (p.bytes || 0); }, 0)) + ')'); del.type = 'button';
      del.onclick = function () { if (!window.confirm('¿Borrar los modelos de voz descargados? Se vuelven a descargar si activas otra vez el dictado local.')) return; inv('voz_borrar', { ids: have0.map(function (p) { return p.id; }) }).then(function () { ready = ''; try { if (localStorage.getItem(KMOT) === 'local') localStorage.removeItem(KMOT); } catch (e) { } return info(true); }).then(draw); };
      row.appendChild(del);
    }
    if (UI.licencias) { var lic = h('button', 'btn sm ghost', 'Licencias de terceros'); lic.type = 'button'; lic.onclick = function () { UI.licencias.open(); }; row.appendChild(lic); }
    body.appendChild(bar); body.appendChild(st); body.appendChild(row);
  }
  info(true).then(draw, draw);
  return s;
}
function inject() {
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.vnset')) return;
    var cr = m.querySelector('.creds'); var s = section();
    if (cr) m.insertBefore(s, cr); else m.appendChild(s);
  });
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
