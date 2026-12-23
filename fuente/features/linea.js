/* ===== linea.js — Línea de vida del paciente =====
   Recorre los exámenes de un paciente en el mapa, año por año: Barrett, Kimura-Takemoto, EGGIM, Mayo y pólipos, con las
   fotos del mismo sitio lado a lado. Usa el historial cifrado de previo.js (mismo RUT, misma clave).
   Cada examen guarda ahora «h»: sus hallazgos resumidos, [{ s: sección, d: hallazgo, r: región, p: [x, y] exacto, t: texto }].
   Fotos: APAGADO por defecto. Hasta ahora ninguna foto se guardaba; si el médico lo activa aquí, al copiar o imprimir se
   guarda una versión reducida de las fotos del informe, cifrada con la misma llave, en IndexedDB de este equipo. Nunca se
   guarda una foto con un recuadro de datos pendiente de aplicar (p.wait). Se borran con el examen, o al apagarlo.
   Describe lo registrado: «no descrito» no significa «desapareció», y nada va al informe. */
var U = window.EndoUI; if (!U || !U.rapido || !U.ventana) return;
var V = U.ventana, mk = V.mk, btn = V.btn, FMAX = 12, FPX = 560;
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18"/><circle cx="6" cy="12" r="2.4"/><circle cx="13" cy="12" r="2.4"/><circle cx="20" cy="12" r="1.6"/><path d="M6 9.6V5M13 9.6V4"/></svg>';
var TIT = { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + colonoscopia' }, KN = { eda: 'EDA', colono: 'Colonoscopia' };
var KIM = ['C-0', 'C-1', 'C-2', 'C-3', 'O-1', 'O-2', 'O-3'];
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function arr(x) { return Array.isArray(x) ? x : []; }
function PV() { return window.EndoPrevio; }
function data() { return PV() && PV().data(); }
function toast(m, ms) { U.rapido.toast(m, ms); }
function dmy(f) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(f || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : 'sin fecha'; }
function hoyIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function ts(f) { var t = Date.parse((f || '') + 'T12:00:00'); return isNaN(t) ? Date.now() : t; }

// ---------- qué se guarda de cada examen ----------
function compacto() {
  return U.mapaFeature.finds().slice(0, 60).map(function (x) {
    var r = U.mapaFeature.regionOf(x.sec, x.fi) || {}, o = { s: x.sec, d: x.fi.fid, r: r.id || '', t: String(U.mapaFeature.sum(x) || '').slice(0, 220) };
    if (x.fi.mp && x.fi.mp.r === r.id) o.p = [Math.round(x.fi.mp.x * 10) / 10, Math.round(x.fi.mp.y * 10) / 10];
    return o;
  });
}
function exKinds(x) { return x === 'ambos' ? ['eda', 'colono'] : [x]; }

// ---------- fotos cifradas ----------
var DBN = 'endoinforme-linea', dbP = null;
function db() {
  if (!dbP) { dbP = new Promise(function (ok, no) { var r = indexedDB.open(DBN, 1); r.onupgradeneeded = function () { r.result.createObjectStore('f'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); dbP.catch(function () { dbP = null; }); }
  return dbP;
}
function tx(modo, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('f', modo), q = fn(t.objectStore('f')); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
function usr() { try { return EndoAcceso.activeId() || ''; } catch (e) { return ''; } }
function rango(pre) { return IDBKeyRange.bound(pre, pre + '\uffff'); }
function borrarFotos(id) { if (!window.indexedDB || !id) return Promise.resolve(); return tx('readwrite', function (s) { s.delete(rango(id + '|')); }).catch(function () { }); }
function fotosOn() { var d = data(); return !!(d && d.cfg && d.cfg.fotos); }
function setFotos(v) {
  var d = data(); if (!d) return Promise.resolve(); d.cfg = d.cfg || {}; d.cfg.fotos = !!v;
  if (!v) Object.keys(d.pts).forEach(function (k) { arr(d.pts[k].e).forEach(function (e) { delete e.fo; }); });
  return Promise.all([PV().persist(), v ? null : borrarFotos(usr())]);
}
// la imagen final (con recortes y datos ya tapados) es p.url
function leer(u) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('img')); }; i.src = u; }); }
function guardarFotos(e) {
  if (!fotosOn() || !U.fotos || !U.fotos.ed) return Promise.resolve(0);
  var id = usr(), L = U.fotos.ed.list().filter(function (p) { return p.inf && !p.wait && p.url; }).slice(0, FMAX), out = [], pre = id + '|' + e.id + '|';
  if (!L.length) return Promise.resolve(0);
  return L.reduce(function (q, p, n) {
    return q.then(function () { return leer(p.url); }).then(function (im) {
      var k = Math.min(1, FPX / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
      return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok(b.arrayBuffer()); else no(new Error('foto')); }, 'image/jpeg', .74); });
    }).then(function (b) { return PV().cifrar(new Uint8Array(b)); }).then(function (c) { out.push({ k: pre + n, c: c, m: { n: n, s: p.site || '', t: String(U.fotos.ed.caption(p) || '').slice(0, 120) } }); });
  }, Promise.resolve()).then(function () {
    return tx('readwrite', function (s) { s.delete(rango(pre)); out.forEach(function (o) { s.put(o.c, o.k); }); });
  }).then(function () { e.fo = out.map(function (o) { return o.m; }); PV().persist(); return out.length; }, function (x) { console.error('fotos de la línea de vida', x); toast('No se pudieron guardar las fotos cifradas en este equipo', 6000); return 0; });
}
function foto(rid, n) { return tx('readonly', function (s) { return s.get(usr() + '|' + rid + '|' + n); }).then(function (o) { if (!o) throw new Error('sin foto'); return PV().descifrar(o); }).then(function (u8) { return new Blob([u8], { type: 'image/jpeg' }); }); }
// fotos de exámenes que ya no están en el historial (borrados, vencidos)
function limpiar() {
  var d = data(), id = usr(); if (!d || !window.indexedDB || !fotosOn()) return; var viv = {};
  Object.keys(d.pts).forEach(function (k) { arr(d.pts[k].e).forEach(function (e) { viv[e.id] = 1; }); });
  tx('readonly', function (s) { return s.getAllKeys(rango(id + '|')); }).then(function (K) { var x = arr(K).filter(function (k) { return !viv[String(k).split('|')[1]]; }); if (x.length) return tx('readwrite', function (s) { x.forEach(function (k) { s.delete(k); }); }); }).catch(function () { });
}
document.addEventListener('endo:historial', limpiar);

// ---------- esquema sobre el órgano ----------
// Barrett: tramo desde la UEG hacia arriba (C circunferencial, M lengüetas), ~2,3 unidades por cm.
// Kimura-Takemoto: antro y banda sobre la curvatura menor que avanza y se ensancha. Son esquemas, no una medición del área.
var KW = { 'C-1': [18, 4], 'C-2': [36, 8], 'C-3': [54, 11], 'O-1': [66, 16], 'O-2': [70, 23], 'O-3': [70, 33] };
function capa(m) {
  return function (u) {
    var G = U.mapaFeature.geo, h = '';
    if (m.kimura && KW[m.kimura]) {
      var k = KW[m.kimura];
      h += '<g class="lvk" clip-path="url(#cs' + u + ')"><g clip-path="url(#zantro' + u + ')"><path d="' + G.sto.d + '"/></g><path class="b" d="M99 95.6 C90 99 78 103.5 68 103 C60 102.5 58 96 59 88 C60 79 61.5 71 61 63" stroke-width="' + k[1] * 2 + '" stroke-dasharray="' + (k[0] + 14) + ' 200"/></g>';
    }
    if (m.barrett && m.barrett.m > 0) {
      var y = 59.5, a = Math.max(3, y - m.barrett.m * 2.3), c = Math.max(3, y - (m.barrett.c || 0) * 2.3), id = 'lvb' + u;
      h += '<clipPath id="' + id + 'c"><rect x="30" y="' + c + '" width="50" height="' + (y - c) + '"/></clipPath><clipPath id="' + id + 'm"><rect x="30" y="' + a + '" width="50" height="' + (y - a) + '"/></clipPath>' +
        '<g class="lvb"><path clip-path="url(#' + id + 'm)" d="' + G.eso.d + '" stroke-width="4"/><path clip-path="url(#' + id + 'c)" d="' + G.eso.d + '" stroke-width="' + (G.eso.w - .6) + '"/></g>';
    }
    return h;
  };
}

// ---------- exámenes en pantalla ----------
var DEMO = null, S = null; // S: { kind, i, play, sitio }
function actual() { var s = U.state(); return { id: s._rid, f: hoyIso(), x: s.exam, h: compacto(), m: PV() ? PV().measures() : {}, c: [], live: true }; }
function todos() { if (DEMO) return DEMO.e; var L = PV().prevList().slice().reverse(); return L.length || U.mapaFeature.finds().length ? L.concat([actual()]) : L; }
function pacienteTxt() { if (DEMO) return 'Paciente de ejemplo'; var p = U.patient ? U.patient() : {}; return [p.nombre, p.rut].filter(has).join(' · ') || 'Paciente sin RUT'; }
function difs(a, b) { // hallazgos nuevos y no descritos respecto del examen anterior del mismo tipo
  var k = function (h) { return h.d + '@' + h.r; }, C = {}, nue = {}, no = [];
  a.forEach(function (h) { C[k(h)] = (C[k(h)] || 0) + 1; }); b.forEach(function (h, i) { if (C[k(h)]) C[k(h)]--; else nue[i] = 1; });
  a.slice().reverse().forEach(function (h) { if (C[k(h)] > 0) { C[k(h)]--; no.unshift(h); } }); return { nue: nue, no: no };
}
function de(e, kind) { var SEC = U.mapa.SEC; return arr(e.h).filter(function (h) { return SEC[h.s] && SEC[h.s].exam === kind; }); }
// con Barrett dibujado, los números van al costado para no taparlo
function lado(h, m) { if (!m || !m.barrett || !m.barrett.m) return null; return h.d === 'eso_barrett' ? { r: h.r, x: 65, y: 49 } : h.r === 'ueg' ? { r: h.r, x: 45, y: 66 } : null; }
function mapa(e, kind, D) {
  var L = de(e, kind).map(function (h, i) { return { uid: 'lv' + i, sec: h.s, fid: h.d, reg: h.r, v: {}, n: i + 1, fresh: D && D.nue[i], label: h.t, mp: h.p ? { r: h.r, x: h.p[0], y: h.p[1] } : lado(h, e.m) }; });
  return U.mapaFeature.preview(kind, L, {}, { all: true, capa: kind === 'eda' ? capa(e.m || {}) : null });
}
var MED = [
  { k: 'eda', t: 'Barrett (M, cm)', g: function (m) { return m.barrett ? m.barrett.m : null; }, f: function (v, m) { return 'C' + m.barrett.c + 'M' + m.barrett.m; } },
  { k: 'eda', t: 'Kimura-Takemoto', g: function (m) { var i = KIM.indexOf(m.kimura); return i < 0 ? null : i; }, f: function (v) { return KIM[v].replace('-', ''); }, max: 6 },
  { k: 'eda', t: 'EGGIM', g: function (m) { return m.eggim == null ? null : m.eggim; }, f: function (v) { return v + '/10'; }, max: 10 },
  { k: 'colono', t: 'Mayo endoscópico', g: function (m) { return m.mayo == null ? null : +m.mayo; }, f: String, max: 3 },
  { k: 'colono', t: 'Pólipos', g: function (m) { return m.pol ? m.pol.n : 0; }, f: String },
  { k: 'colono', t: 'Pólipo mayor (mm)', g: function (m) { return m.pol && m.pol.max ? m.pol.max : null; }, f: function (v) { return v + 'mm'; } }
];
function curva(M, L, i) {
  var P = []; L.forEach(function (e, j) { var v = M.g(e.m || {}); if (v != null) P.push({ j: j, v: v, x: ts(e.f), t: M.f(v, e.m || {}), f: e.f }); });
  if (P.length < 2 || P.every(function (p) { return !p.v; })) return null;
  var x0 = ts(L[0].f), x1 = ts(L[L.length - 1].f), mx = M.max || Math.max.apply(null, P.map(function (p) { return p.v; })) || 1, X = function (t) { return x1 === x0 ? 110 : 14 + 192 * (t - x0) / (x1 - x0); }, Y = function (v) { return 60 - 38 * v / mx; };
  var w = mk('div', 'lvc'), s = ''; w.appendChild(mk('b', null, M.t));
  s += '<svg viewBox="0 0 220 72" role="img" aria-label="' + M.t + ': ' + P.map(function (p) { return dmy(p.f) + ' ' + p.t; }).join(', ') + '"><path class="gl" d="M8 60H212"/><path class="ln" d="M' + P.map(function (p) { return X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join('L') + '"/>';
  P.forEach(function (p, n) { var cur = p.j === i; s += '<g class="pt' + (cur ? ' on' : '') + '" data-j="' + p.j + '"><title>' + dmy(p.f) + ': ' + p.t + '</title><rect x="' + (X(p.x) - 12).toFixed(1) + '" y="0" width="24" height="72" fill="transparent"/><circle cx="' + X(p.x).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (cur ? 5.5 : 4) + '"/>' + (cur || n === 0 || n === P.length - 1 ? '<text x="' + X(p.x).toFixed(1) + '" y="' + (Y(p.v) - 9).toFixed(1) + '" text-anchor="' + (X(p.x) < 25 ? 'start' : X(p.x) > 195 ? 'end' : 'middle') + '">' + p.t + '</text>' : '') + '</g>'; });
  w.insertAdjacentHTML('beforeend', s + '</svg>'); w.querySelector('svg').addEventListener('click', function (e) { var g = e.target.closest('.pt'); if (g) ir(+g.getAttribute('data-j')); }); return w;
}

// ---------- ventana ----------
var W = null, urls = [];
function soltar() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; }
function parar() { if (S && S.play) { clearInterval(S.play); S.play = 0; } }
function serie() { return todos().filter(function (e) { return exKinds(e.x).indexOf(S.kind) >= 0; }); }
function ir(i) { var n = serie().length; S.i = Math.max(0, Math.min(n - 1, i)); pinta(); }
function abrir(o) {
  o = o || {}; DEMO = o.demo ? demo() : null; S = { kind: '', i: -1, play: 0, sitio: '' };
  W = U.ventana({ cls: 'lvov', titulo: 'Línea de vida', sub: function () { return pacienteTxt(); }, ico: ICO, historial: 'Guarda cada examen de tus pacientes para recorrerlos en el mapa, año por año.', ejemplo: function () { DEMO = demo(); S.kind = ''; S.i = -1; }, libre: function () { return !!DEMO; },
    alCerrar: function () { parar(); soltar(); DEMO = null; S = null; W = null; }, cuerpo: cuerpo });
  return W;
}
function cuerpo(bx, win) {
  W = win; parar(); var T = todos(), ks = ['eda', 'colono'].filter(function (k) { return T.some(function (e) { return exKinds(e.x).indexOf(k) >= 0; }); });
  if (DEMO) { var d = mk('div', 'vtdemo'); d.appendChild(mk('b', null, 'Ejemplo con un paciente inventado y fotos simuladas')); d.appendChild(btn('', 'Salir del ejemplo', '', function () { DEMO = null; S.kind = ''; S.i = -1; win.draw(); })); bx.appendChild(d); }
  if (!T.length || (T.length === 1 && T[0].live)) {
    var v = mk('div', 'esvac'); v.appendChild(mk('b', null, 'Aún no hay exámenes anteriores de este paciente')); v.appendChild(mk('p', null, 'Escribe su RUT en el informe. Cada examen que copies o imprimas queda guardado y cifrado, y aquí podrás recorrerlos.')); v.appendChild(btn('primary', 'Ver un ejemplo', 'Con un paciente inventado', function () { DEMO = demo(); S.kind = ''; S.i = -1; win.draw(); })); bx.appendChild(v); if (!DEMO) opcion(bx); return;
  }
  if (ks.indexOf(S.kind) < 0) S.kind = ks.sort(function (a, b) { var n = function (k) { return T.filter(function (e) { return exKinds(e.x).indexOf(k) >= 0; }).length; }; return n(b) - n(a); })[0];
  if (ks.length > 1) { var fb = mk('div', 'calfb'), sg = mk('div', 'calseg'); ['eda', 'colono'].forEach(function (k) { var b = mk('button', S.kind === k ? 'on' : '', KN[k]); b.type = 'button'; b.setAttribute('aria-pressed', S.kind === k ? 'true' : 'false'); b.onclick = function () { S.kind = k; S.i = -1; S.sitio = ''; win.draw(); }; sg.appendChild(b); }); fb.appendChild(sg); bx.appendChild(fb); }
  var L = serie(); if (S.i < 0) S.i = L.length - 1;
  var tl = mk('div', 'lvt'), pb = btn('primary lvplay', '▶ Reproducir', 'Recorre los exámenes en orden', function () {
    if (S.play) { parar(); pinta(); return; } if (S.i >= L.length - 1) S.i = -1; var paso = function () { if (!S) return; if (S.i >= serie().length - 1) { parar(); pinta(); return; } ir(S.i + 1); }; S.play = setInterval(paso, 1900); paso();
  });
  tl.appendChild(pb);
  var ej = mk('div', 'lvax'), r = mk('input'); r.type = 'range'; r.min = 0; r.max = L.length - 1; r.step = 1; r.value = S.i; r.setAttribute('aria-label', 'Examen'); r.disabled = L.length < 2; r.oninput = function () { parar(); ir(+r.value); }; ej.appendChild(r);
  var fe = mk('div', 'lvf'); L.forEach(function (e, j) { var b = mk('button', '', e.live ? 'Hoy' : dmy(e.f).slice(3)); b.type = 'button'; b.title = (TIT[e.x] || 'Examen') + ' · ' + dmy(e.f); b.onclick = function () { parar(); ir(j); }; fe.appendChild(b); }); ej.appendChild(fe); tl.appendChild(ej); bx.appendChild(tl);
  var g = mk('div', 'lvg'); g.appendChild(mk('div', 'lvm')); g.appendChild(mk('div', 'lvd')); bx.appendChild(g); bx.appendChild(mk('div', 'lvcs')); bx.appendChild(mk('div', 'lvfo'));
  if (!DEMO) opcion(bx); pinta();
}
function pinta() {
  if (!W || !S) return; var bx = W.box, L = serie(), i = S.i, e = L[i], q = function (s) { return bx.querySelector(s); }; if (!e || !q('.lvm')) return;
  q('.lvt input').value = i; q('.lvt input').setAttribute('aria-valuetext', dmy(e.f)); q('.lvplay').textContent = S.play ? '❚❚ Pausa' : '▶ Reproducir';
  Array.prototype.forEach.call(bx.querySelectorAll('.lvf button'), function (b, j) { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
  var prev = i ? L[i - 1] : null, sinMapa = !arr(e.h).length && !e.h, D = prev && prev.h && e.h ? difs(de(prev, S.kind), de(e, S.kind)) : null, H = de(e, S.kind);
  var m = q('.lvm'), d = q('.lvd'); m.innerHTML = '<div class="mfig">' + mapa(e, S.kind, D) + '</div>'; Array.prototype.forEach.call(m.querySelectorAll('[tabindex]'), function (x) { x.removeAttribute('tabindex'); x.removeAttribute('role'); }); Array.prototype.forEach.call(m.querySelectorAll('.mreg>title'), function (x) { x.remove(); });
  Array.prototype.forEach.call(m.querySelectorAll('.mmk title'), function (x) { x.textContent = x.textContent.replace(' · clic: ir a la tarjeta', ''); });
  if (S.kind === 'eda' && e.m && ((e.m.barrett && e.m.barrett.m > 0) || KW[e.m.kimura])) m.appendChild(mk('p', 'lvleg', [e.m.barrett && e.m.barrett.m > 0 ? 'Rojo: Barrett' : '', KW[e.m.kimura] ? 'Violeta: atrofia según Kimura-Takemoto' : ''].filter(Boolean).join(' · ') + '. Esquema, no mide el área.'));
  d.innerHTML = ''; d.appendChild(mk('h3', null, (TIT[e.x] || 'Examen') + ' · ' + (e.live ? 'examen de hoy, en curso' : dmy(e.f))));
  var mt = PV() && PV().measTxt ? PV().measTxt(e.m) : ''; if (mt) d.appendChild(mk('p', 'lvmt', mt));
  if (sinMapa) d.appendChild(mk('p', 'lvn', 'Este examen se guardó antes de existir la Línea de vida: solo tiene medidas y conclusión.'));
  else if (!H.length) d.appendChild(mk('p', 'lvn', 'Sin hallazgos registrados.'));
  if (H.length) { var ol = mk('ol', 'lvh'); H.forEach(function (h, n) { var li = mk('li'); li.appendChild(mk('span', null, h.t)); if (D && D.nue[n]) li.appendChild(mk('em', null, 'nuevo')); ol.appendChild(li); }); d.appendChild(ol); }
  if (D && D.no.length) { var x = mk('div', 'lvno'); x.appendChild(mk('b', null, 'Estaba el ' + dmy(prev.f) + ' y no se describe en este')); D.no.forEach(function (h) { x.appendChild(mk('span', null, h.t)); }); d.appendChild(x); }
  if (arr(e.c).length) { var de1 = mk('details'); de1.appendChild(mk('summary', null, 'Ver la conclusión')); var ul = mk('ul'); e.c.forEach(function (c) { ul.appendChild(mk('li', null, c)); }); de1.appendChild(ul); d.appendChild(de1); }
  var c = q('.lvcs'); c.innerHTML = ''; MED.forEach(function (M) { if (M.k !== S.kind) return; var g = curva(M, L, i); if (g) c.appendChild(g); });
  fotos(q('.lvfo'), L, i);
}
// fotos del mismo sitio, una columna por examen
function fotos(w, L, i) {
  var sitios = {}, ST = nomSitios(S.kind); L.forEach(function (e) { arr(e.fo).forEach(function (f) { if (ST[f.s]) sitios[f.s] = (sitios[f.s] || 0) + 1; }); }); var K = Object.keys(ST).filter(function (k) { return sitios[k]; });
  if (!K.length) { w.innerHTML = ''; w._sig = ''; return; }
  if (K.indexOf(S.sitio) < 0) S.sitio = K.sort(function (a, b) { return sitios[b] - sitios[a]; })[0];
  var sig = S.kind + S.sitio + L.length; if (w._sig === sig) { Array.prototype.forEach.call(w.querySelectorAll('figure'), function (f) { f.classList.toggle('on', +f.getAttribute('data-j') === i); }); return; }
  w._sig = sig; soltar(); w.innerHTML = ''; w.appendChild(mk('h3', null, 'El mismo sitio, lado a lado'));
  var sg = mk('div', 'lvsi'); Object.keys(ST).forEach(function (k) { if (!sitios[k]) return; var b = mk('button', 'apchip' + (k === S.sitio ? ' on' : ''), ST[k]); b.type = 'button'; b.setAttribute('aria-pressed', k === S.sitio ? 'true' : 'false'); b.onclick = function () { S.sitio = k; pinta(); }; sg.appendChild(b); }); w.appendChild(sg);
  var row = mk('div', 'lvrow'); w.appendChild(row);
  L.forEach(function (e, j) {
    arr(e.fo).filter(function (f) { return f.s === S.sitio; }).slice(0, 2).forEach(function (f) {
      var fg = mk('figure', j === i ? 'on' : ''), im = mk('img'); fg.setAttribute('data-j', j); im.alt = (f.t || ST[f.s]) + ', ' + dmy(e.f); fg.appendChild(im); fg.appendChild(mk('figcaption', null, dmy(e.f) + (f.t && f.t !== ST[f.s] ? ' · ' + f.t : ''))); row.appendChild(fg); fg.onclick = function () { parar(); ir(j); };
      (e._f ? Promise.resolve(e._f(f)) : foto(e.id, f.n).then(function (b) { var u = URL.createObjectURL(b); urls.push(u); return u; })).then(function (u) { im.src = u; }, function () { fg.classList.add('no'); im.remove(); fg.insertBefore(mk('span', null, 'Foto no disponible en este equipo'), fg.firstChild); });
    });
  });
}
function nomSitios(k) { return k === 'eda' ? { esofago: 'Esófago', ueg: 'UEG', fondo: 'Fondo', cuerpo: 'Cuerpo', angulo: 'Ángulo', antro: 'Antro', piloro: 'Píloro', bulbo: 'Bulbo', d2: 'D2' } : { ileon: 'Íleon', ciego: 'Ciego', asc: 'Ascendente', transv: 'Transverso', desc: 'Descendente', sigma: 'Sigmoides', recto: 'Recto', retro: 'Retroflexión rectal' }; }
function opcion(bx) {
  if (!data() || !window.indexedDB) return;
  var l = mk('label', 'lvop'), c = mk('input'), t = mk('span'); c.type = 'checkbox'; c.checked = fotosOn(); t.appendChild(mk('b', null, 'Guardar también las fotos del informe')); t.appendChild(mk('small', null, 'Hoy las fotos no se guardan. Si lo activas, desde ahora queda una copia reducida, cifrada con tu clave y solo en este equipo. Al apagarlo se borran todas.')); l.appendChild(c); l.appendChild(t);
  c.onchange = function () { var v = c.checked; if (!v && !c._ok && conFotos()) { c.checked = true; c._ok = 1; t.lastChild.textContent = 'Vuelve a tocar para confirmar: se borran todas las fotos guardadas de tus pacientes.'; return; } setFotos(v).then(function () { toast(v ? 'Se guardarán las fotos, cifradas' : 'Fotos guardadas borradas'); if (W) W.draw(); }); };
  bx.appendChild(l);
}
function conFotos() { var d = data(); return Object.keys(d.pts).some(function (k) { return arr(d.pts[k].e).some(function (e) { return arr(e.fo).length; }); }); }

// ---------- ejemplo inventado ----------
function demo() {
  var h = function (s, d, r, t, p) { return { s: s, d: d, r: r, t: t, p: p }; }, sim = function (seed, mancha) { return function () { return simulada(seed, mancha); }; };
  var A = function (f, m, H, c, fo, z) { return { id: 'demo' + f, f: f, x: m.pol || m.boston ? 'colono' : 'eda', m: m, h: H, c: c, fo: fo.map(function (s, n) { return { n: n, s: s, t: '' }; }), _f: sim(f, z) }; };
  var her = h('esofago', 'eso_hernia_hiatal', 'ueg', 'Hernia hiatal de 3cm');
  return { e: [
    A('2022-03-14', { barrett: { c: 1, m: 2 }, kimura: 'C-1', eggim: 1 }, [her, h('esofago', 'eso_barrett', 'eso_inf', 'Esófago de Barrett Praga C1M2')], ['Esófago de Barrett Praga C1M2.', 'Gastropatía crónica de aspecto endoscópico atrófico. Kimura-Takemoto C1.'], ['ueg', 'antro'], .2),
    A('2022-06-02', { pol: { n: 3, max: 12, res: 3 }, boston: 7 }, [h('colon', 'col_polipo', 'sigma', 'Pólipo de 12mm en colon sigmoides, resecado con asa fría', [88, 104]), h('colon', 'col_polipo', 'transv', 'Pólipo de 5mm en colon transverso, resecado', [66, 38]), h('colon', 'col_polipo', 'asc', 'Pólipo de 4mm en colon ascendente, resecado', [29, 76])], ['Pólipos de colon (3), resecados.'], ['sigma'], .7),
    A('2023-09-20', { barrett: { c: 1, m: 3 }, kimura: 'C-3', eggim: 3 }, [her, h('esofago', 'eso_barrett', 'eso_inf', 'Esófago de Barrett Praga C1M3'), h('estomago', 'est_mi_focal', 'antro', 'Áreas de aspecto de metaplasia intestinal en antro')], ['Esófago de Barrett Praga C1M3.', 'Gastropatía crónica de aspecto endoscópico atrófico. Kimura-Takemoto C3.'], ['ueg', 'antro'], .5),
    A('2025-05-12', { pol: { n: 1, max: 4, res: 1 }, boston: 9 }, [h('colon', 'col_polipo', 'hep', 'Pólipo de 4mm en ángulo hepático, resecado', [33, 32]), h('colon', 'cb_diverticulos', 'sigma', 'Divertículos escasos en colon sigmoides')], ['Pólipo de colon, resecado.', 'Enfermedad diverticular de colon sigmoides.'], ['sigma'], .1),
    A('2025-10-08', { barrett: { c: 2, m: 4 }, kimura: 'O-2', eggim: 5 }, [her, h('esofago', 'eso_barrett', 'eso_inf', 'Esófago de Barrett Praga C2M4'), h('estomago', 'est_mi_focal', 'antro', 'Áreas de aspecto de metaplasia intestinal en antro'), h('estomago', 'est_mi_focal', 'angulo', 'Áreas de aspecto de metaplasia intestinal en ángulo')], ['Esófago de Barrett Praga C2M4.', 'Gastropatía crónica de aspecto endoscópico atrófico. Kimura-Takemoto O2.'], ['ueg', 'antro'], .9)
  ] };
}
function simulada(seed, z) { // dibujo, no una foto: solo para el ejemplo
  var c = document.createElement('canvas'), g = c.getContext('2d'), s = 0; c.width = c.height = 300; for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) % 9973; var R = function () { s = (s * 7919 + 13) % 9973; return s / 9973; };
  var a = g.createRadialGradient(150, 150, 12, 150, 150, 165); a.addColorStop(0, '#5a1f1b'); a.addColorStop(.25, '#b65a4a'); a.addColorStop(.7, '#e79a83'); a.addColorStop(1, '#8c3f35'); g.fillStyle = a; g.fillRect(0, 0, 300, 300); g.lineWidth = 7; g.strokeStyle = 'rgba(255,214,196,.28)';
  for (i = 0; i < 6; i++) { g.beginPath(); g.arc(150 + R() * 10 - 5, 150 + R() * 10 - 5, 42 + i * 21, 0, 6.3); g.stroke(); } g.fillStyle = 'rgba(150,36,34,.55)'; for (i = 0; i < 4 + z * 14; i++) { var t = R() * 6.3, r = 60 + R() * 75; g.beginPath(); g.ellipse(150 + Math.cos(t) * r, 150 + Math.sin(t) * r, 9 + z * 12, 5 + z * 6, t, 0, 6.3); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.62)'; g.fillRect(0, 262, 300, 38); g.fillStyle = '#fff'; g.font = '600 17px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('Imagen simulada', 150, 287); return c.toDataURL('image/jpeg', .8);
}

// entrada en el inicio, junto al Espejo: sin historial activado muestra el ejemplo
function home() {
  var es = document.querySelector('#home .hin .eshome'); if (!es || es.parentNode.querySelector('.lvhome')) return;
  var b = mk('button', 'calhome lvhome'), si = !!(window.EndoEspejo && EndoEspejo.on()); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Línea de vida')); b.appendChild(mk('small', null, si ? 'los exámenes de un paciente, año por año' : 'ver un ejemplo'));
  b.onclick = function () { abrir({ demo: !(window.EndoEspejo && EndoEspejo.on()) }); }; es.parentNode.insertBefore(b, es.nextSibling);
}
var htm = 0; new MutationObserver(function () { if (!htm) htm = setTimeout(function () { htm = 0; home(); }, 60); }).observe(document.body, { childList: true, subtree: true });
['endo:historial', 'endo:desbloqueo'].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { var b = document.querySelector('#home .lvhome'); if (b) b.remove(); home(); }, 90); }); });

window.EndoLinea = { open: abrir, compacto: compacto, guardarFotos: guardarFotos, borrarFotos: borrarFotos, fotosOn: fotosOn, setFotos: setFotos, difs: difs, foto: foto, ir: function (i) { parar(); ir(i); } };
