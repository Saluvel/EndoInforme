/* ===== carpeta.js — Carpeta vigilada: las fotos nuevas de la torre entran solas =====
   Se elige una vez la carpeta donde la torre, el programa de captura o el pendrive dejan las fotos. Mientras el informe
   está abierto se revisa cada 3 s y lo NUEVO entra a «Fotos del examen» (nunca lo que ya estaba al empezar).
   Con «Nuevo informe» la vigilancia se detiene hasta que el médico la reanude (o abra Modo sala), para que una foto
   atrasada del paciente anterior no entre al siguiente.
   PRIVACIDAD: solo lectura; no se guarda ninguna foto. En IndexedDB queda solo el permiso a la carpeta elegida.
   Necesita showDirectoryPicker (Chrome, Edge y la app de Windows). Donde no existe queda el botón «Carpeta». */
var U = window.EndoUI; if (!U || !U.rapido) return; // fotos.js carga después (orden alfabético): U.fotos se usa solo al funcionar
var OK = typeof window.showDirectoryPicker === 'function', H = null, on = false, seen = {}, pend = {}, tick = null, busy = false, err = '', nNew = 0, gen = 0;
var EXT = /\.(jpe?g|png|bmp|tiff?|webp|dcm|dicom|dic)$|^[\d.]+$/i /* los PACS nombran el DICOM con su UID: 1.2.840… */, EVERY = 3000, MAXF = 3000;
function toast(m, ms, a) { try { U.rapido.toast(m, ms, a); } catch (e) { } }
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
// ---------- recordar la carpeta (solo el permiso) ----------
function db(mode, fn) { return new Promise(function (res) { try { var r = indexedDB.open('endoinforme-carpeta', 1); r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onerror = function () { res(null); }; r.onsuccess = function () { try { var t = r.result.transaction('k', mode), q = fn(t.objectStore('k')); t.oncomplete = function () { res(q && q.result); r.result.close(); }; t.onerror = t.onabort = function () { res(null); }; } catch (e) { res(null); } }; } catch (e) { res(null); } }); }
function remember(h) { return db('readwrite', function (s) { return s.put(h, 'dir'); }); }
var ready = OK ? db('readonly', function (s) { return s.get('dir'); }).then(function (h) { if (h && !H) { H = h; emit(); } }) : Promise.resolve();
function emit() { paint(); try { document.dispatchEvent(new CustomEvent('endo:carpeta')); } catch (e) { } }
// ---------- leer la carpeta ----------
async function list() {
  var out = [], n = 0;
  async function walk(d, path, depth) {
    for await (var e of d.values()) {
      if (++n > MAXF) return;
      if (/^\./.test(e.name) || /^(DICOMDIR|thumbs\.db|desktop\.ini)$/i.test(e.name)) continue;
      if (e.kind === 'directory') { if (depth < 5) await walk(e, path + e.name + '/', depth + 1); }
      else if (EXT.test(e.name) || !/\./.test(e.name)) out.push({ k: path + e.name, h: e });
    }
  }
  await walk(H, '', 0); return out;
}
async function stat(L) { // [{k,h,f}] con tamaño y fecha; una torre que reusa el nombre (IMG0001) se reconoce por la fecha
  var out = []; for (var i = 0; i < L.length; i++) { if (L.length > 600 && seen[L[i].k]) continue; try { var f = await L[i].h.getFile(); out.push({ k: L[i].k, f: f, s: f.size + '|' + f.lastModified }); } catch (e) { } } return out;
}
async function scan() {
  if (!on || busy) return; busy = true; var g = gen;
  try {
    var L = await stat(await list()), add = []; if (!on || g !== gen) return;
    L.forEach(function (x) { if (seen[x.k] === x.s) return; if (x.f.size && pend[x.k] === x.s) { seen[x.k] = x.s; delete pend[x.k]; add.push(x); } else pend[x.k] = x.s; }); // dos lecturas iguales: ya terminó de escribirse
    err = '';
    if (add.length) { add.sort(function (a, b) { return a.f.lastModified - b.f.lastModified || (a.k < b.k ? -1 : 1); }); bring(add); }
  } catch (e) { if (g === gen) { err = e && e.name === 'NotAllowedError' ? 'permiso' : 'nodisp'; if (err === 'permiso') stop(); emit(); } }
  finally { busy = false; }
}
function bring(add) {
  // pocas fotos recién tomadas llevan el segmento actual (Modo sala); una tanda completa no, porque sería inventar el sitio
  var lab = add.length <= 2 && API.label ? API.label() : null; nNew += add.length; U.fotos.setOn(true);
  U.fotos.importFiles(add.map(function (x) { return x.f; }), { open: false, quiet: true, site: lab && lab.site, txt: lab && lab.txt }).then(function () { toast(add.length === 1 ? 'Entró 1 foto de la carpeta' : 'Entraron ' + add.length + ' fotos de la carpeta', 2600, { label: 'Ver', fn: U.fotos.open }); emit(); });
}
// ---------- partir / parar ----------
async function start(ask) {
  if (!H) return pick();
  if (on && !ask) return true; // ya vigilando: no volver a partir de cero (se perderían las fotos recién llegadas)
  var g = ++gen; clearInterval(tick);
  try {
    if (H.queryPermission) { var p = await H.queryPermission({ mode: 'read' }); if (p !== 'granted') { if (!ask) return false; p = await H.requestPermission({ mode: 'read' }); } if (p !== 'granted') { err = 'permiso'; emit(); return false; } }
    seen = {}; pend = {}; var L = await stat(await list()); if (g !== gen) return false;
    L.forEach(function (x) { seen[x.k] = x.s; });
    on = true; err = ''; nNew = 0; tick = setInterval(scan, EVERY); emit();
    if (ask) { // lo que cayó hace poco puede ser de este examen: se ofrece, no se asume
      var t = Date.now(), rec = L.filter(function (x) { return t - x.f.lastModified < 30 * 60000; }).sort(function (a, b) { return a.f.lastModified - b.f.lastModified; });
      if (rec.length) toast((rec.length === 1 ? 'Hay 1 foto' : 'Hay ' + rec.length + ' fotos') + ' de los últimos 30 minutos. ¿Son de este paciente?', 9000, { label: 'Traer', fn: function () { if (g === gen) bring(rec); } });
      else toast('Listo: las fotos nuevas de «' + H.name + '» entrarán solas');
    }
    return true;
  } catch (e) { err = 'nodisp'; emit(); if (ask) toast('No se pudo leer la carpeta «' + (H && H.name) + '». ¿Está enchufado el pendrive?', 5000); return false; }
}
function stop() { gen++; on = false; clearInterval(tick); tick = null; emit(); }
function pick() {
  if (!OK) { toast('Este navegador no permite vigilar una carpeta. Usa «Carpeta» para traer las fotos, o abre EndoInforme en Chrome o Edge.', 6000); return Promise.resolve(false); }
  return window.showDirectoryPicker({ id: 'endoinforme-fotos', mode: 'read' }).then(function (h) { stop(); H = h; remember(h); return start(true); }, function () { return false; });
}
document.addEventListener('endo:plantilla', function () { if (on) { stop(); toast('Carpeta en pausa mientras editas la plantilla. Actívala de nuevo en «Fotos del examen»', 4500); } });
document.addEventListener('endo:newreport', function () { if (on) { stop(); toast('Carpeta en pausa por cambio de paciente. Actívala en «Fotos del examen» o abre Modo sala', 4500); } });
// ---------- botón (galería y Modo sala) ----------
function button() {
  var b = mk('button', 'btn sm cvbtn'); b.type = 'button'; b.addEventListener('click', function (e) { e.stopPropagation(); if (on) stop(); else start(true); }); label(b); return b;
}
function label(b) {
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  b.textContent = on ? (err ? 'Carpeta sin conexión' : 'Vigilando «' + H.name + '»' + (nNew ? ': ' + nNew : '')) : H ? 'Vigilar «' + H.name + '»' : 'Vigilar carpeta';
  b.title = on ? 'Las fotos nuevas de esta carpeta entran solas. Clic para detener' : 'Elige una vez dónde caen las fotos de la torre: las nuevas entran solas al informe';
}
function paint() {
  Array.prototype.forEach.call(document.querySelectorAll('.cvbtn'), label);
  Array.prototype.forEach.call(document.querySelectorAll('.cvother'), function (b) { b.hidden = !H; });
}
function other() { var b = mk('button', 'btn ghost sm cvother', 'Cambiar'); b.type = 'button'; b.title = 'Elegir otra carpeta para vigilar'; b.hidden = !H; b.addEventListener('click', function (e) { e.stopPropagation(); pick(); }); return b; }
function inject() {
  if (!OK) return; var hd = document.querySelector('.fotov .fohd');
  if (hd && !hd.querySelector('.cvbtn')) { var add = hd.querySelector('.fosw'); hd.insertBefore(button(), add); hd.insertBefore(other(), add); }
  var ea = document.querySelector('.fotov .foeact'); if (ea && !ea.querySelector('.cvbtn')) ea.appendChild(button());
}
try { new MutationObserver(inject).observe(document.body, { childList: true }); } catch (e) { }
var API = window.EndoUI.carpeta = { ok: OK, label: null, start: start, stop: stop, pick: pick, scan: scan, button: button, ready: ready, state: function () { return { on: on, name: H && H.name, n: nNew, err: err }; } };
