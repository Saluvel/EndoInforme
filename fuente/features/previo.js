/* ===== previo.js — Examen anterior del paciente (v1.2.53, «la app se adelanta») =====
   Dos caminos para comparar con el examen anterior:
   1) Historial CIFRADO en este equipo (opcional, se activa en Ajustes; decisión de Lucho 2026-12-19: cifrado con la
      clave de acceso de 4-8 dígitos de cada usuario). Al copiar o imprimir un informe con RUT, se guardan la fecha, el
      tipo de examen, la conclusión y las medidas comparables (Praga, Kimura-Takemoto, EGGIM, várices, Mayo,
      Rutgeerts, pólipos). Al escribir el RUT en un informe nuevo aparecen los exámenes anteriores y la comparación.
      Cifrado: AES-GCM 256 con una llave al azar; esa llave se guarda envuelta con una clave derivada de la clave del
      usuario (PBKDF2-SHA-256, 310 000 iteraciones, sal al azar). La clave nunca se guarda; la llave vive solo en memoria.
      Cada usuario tiene su propio historial (endoinforme.v1.previo.<id>). Se borra solo lo que tiene más de 5 años.
      Si se olvida la clave, el historial no se puede abrir (no hay puerta trasera).
   2) «Pegar informe anterior» (de cualquier centro): la app lee las medidas del texto pegado y propone la comparación.
      Nada de ese texto se guarda.
   Requiere crypto.subtle (web https, app de escritorio). En un archivo suelto sin contexto seguro, solo funciona «Pegar». */
var U = window.EndoUI; if (!U || !U.rapido) return;
var SUB = (window.crypto && window.crypto.subtle) || null;
var KPRE = 'endoinforme.v1.previo.', ITER = 310000, KEEP_DAYS = 5 * 366;
var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function arr(x) { return Array.isArray(x) ? x : []; }
function st() { return U.state(); }
function A() { return window.EndoAcceso || null; }
function uid() { try { return (A() && A().activeId && A().activeId()) || ''; } catch (e) { return ''; } }
function rutKey(r) { var s = String(r || '').toUpperCase().replace(/[^0-9K]/g, ''); return s.length >= 3 ? s : ''; }
function isoToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function fecha(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : (iso || ''); }
function fechaLarga(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? (+m[3]) + ' de ' + MES[+m[2] - 1] + ' de ' + m[1] : (iso || ''); }

// ---------- cifrado ----------
function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function rnd(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
var TE = new TextEncoder(), TD = new TextDecoder();
function kek(pin, salt, it) {
  return SUB.importKey('raw', TE.encode('endoinforme-previo|' + pin), 'PBKDF2', false, ['deriveKey']).then(function (k) {
    return SUB.deriveKey({ name: 'PBKDF2', salt: salt, iterations: it || ITER, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  });
}
function enc(key, u8) { var iv = rnd(12); return SUB.encrypt({ name: 'AES-GCM', iv: iv }, key, u8).then(function (c) { return { iv: b64(iv), ct: b64(new Uint8Array(c)) }; }); }
function dec(key, o) { return SUB.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.ct)).then(function (p) { return new Uint8Array(p); }); }
function dekKey(raw) { return SUB.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
function readStore(id) { try { var o = JSON.parse(localStorage.getItem(KPRE + id) || 'null'); return o && o.v === 1 && o.w && o.d ? o : null; } catch (e) { return null; } }
function writeStore(id, o) { try { localStorage.setItem(KPRE + id, JSON.stringify(o)); return true; } catch (e) { toast('No se pudo guardar el historial en este equipo (sin espacio)'); return false; } }

var OLDK = false; var M = null; // { id, raw (llave al azar), key, data: { pts: {} } } — solo en memoria
var busy = null;
function isOn(id) { return !!readStore(id || uid()); }
function isOpen() { return !!(M && M.id === uid()); }
function wrapWith(pin, raw) { var salt = rnd(16); return kek(pin, salt, ITER).then(function (k) { return enc(k, raw); }).then(function (w) { return { s: b64(salt), it: ITER, w: w }; }); }
// Guardar: de a uno (dos cifrados a la vez podían terminar al revés y dejar lo antiguo) y sin pisar lo que guardó otra
// ventana de EndoInforme: si el historial cambió desde la última lectura, primero se junta con lo de esta ventana.
var COLA = Promise.resolve();
function enCola(id, fn) {
  var p = COLA.then(function () {
    var L = navigator.locks, ya = false; if (!L || !L.request) return fn();
    return L.request('endoinforme-previo-' + id, function () { ya = true; return fn(); }).catch(function (e) { if (ya) throw e; return fn(); }); // sin permiso para usar candados: igual se guarda
  });
  COLA = p.catch(function () { }); return p;
}
function plano(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
function conId(L) { return Array.isArray(L) && L.every(function (x) { return plano(x) && x.id; }); }
function igual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
// b: lo último leído; mio: lo de esta ventana (se modifica en su lugar); suyo: lo guardado por la otra
function juntar(b, mio, suyo) {
  b = plano(b) ? b : {};
  Object.keys(suyo).concat(Object.keys(b)).forEach(function (k, i, T) {
    if (T.indexOf(k) !== i || k === '__proto__') return;
    var B = b[k], A = mio[k], S = suyo[k];
    if (igual(B, S)) return; // la otra ventana no lo tocó
    if (plano(A) && plano(S)) return juntar(B, A, S); // en su lugar: puede haber una hoja abierta escribiendo en él
    if (conId(A) && conId(S) && A.length + S.length) {
      var ix = function (L) { var o = {}; arr(L).forEach(function (x) { o[x.id] = x; }); return o; }, oa = ix(A); juntar(ix(B), oa, ix(S));
      var ord = A.concat(S).map(function (x) { return x.id; }).filter(function (x, j, L) { return oa[x] && L.indexOf(x) === j; });
      A.length = 0; ord.forEach(function (x) { A.push(oa[x]); });
    } else if (A === undefined || igual(A, B)) { if (S === undefined) delete mio[k]; else mio[k] = S; }
  });
  return mio;
}
// trae a M lo que guardó otra ventana; false = ya no se puede leer con esta llave (se borró o se activó de nuevo)
function alDia(m) {
  var o = readStore(m.id); if (!o || !o.d) return Promise.resolve(false);
  if (o.d.ct === m.ct) return Promise.resolve(true);
  return dec(m.key, o.d).then(function (p) {
    var t = TD.decode(p), s = JSON.parse(t); if (!plano(s) || !plano(s.pts)) return false;
    juntar(JSON.parse(m.base), m.data, s); m.base = t; m.ct = o.d.ct; return true;
  }, function () { return false; });
}
function cerrarViejo(m) { if (M === m) { M = null; draw(true); } }
function persist() {
  if (!M) return Promise.resolve(false);
  var m = M;
  return enCola(m.id, function () {
    if (!readStore(m.id)) return false;
    return alDia(m).then(function (ok) {
      if (!ok) { cerrarViejo(m); if (readStore(m.id)) toast('El historial cambió en otra ventana: ingresa tu clave de nuevo en «Examen anterior»', 7000); return false; }
      var t = JSON.stringify(m.data);
      return enc(m.key, TE.encode(t)).then(function (d) {
        var o = readStore(m.id); if (!o) return false; // se borró mientras se cifraba
        o.d = d; if (!writeStore(m.id, o)) return false; m.base = t; m.ct = d.ct; return true;
      });
    });
  });
}
window.addEventListener('storage', function (e) {
  if (!M || (e.key !== null && e.key !== KPRE + M.id)) return; var m = M;
  if (!readStore(m.id)) return cerrarViejo(m); // se desactivó en otra ventana
  enCola(m.id, function () { return alDia(m); }).then(function (ok) { if (M !== m) return; if (!ok) return cerrarViejo(m); later(); try { document.dispatchEvent(new CustomEvent('endo:historial')); } catch (x) { } });
});
function enable(id, pin) {
  if (!SUB) return Promise.reject(new Error('nosub'));
  var raw = rnd(32);
  return Promise.all([wrapWith(pin, raw), dekKey(raw)]).then(function (r) {
    var o = { v: 1, s: r[0].s, it: r[0].it, w: r[0].w, d: null };
    var m = M = { id: id, raw: raw, key: r[1], data: { pts: {} }, base: '{"pts":{}}', ct: '' };
    return enc(m.key, TE.encode(m.base)).then(function (d) { o.d = d; m.ct = d.ct; return writeStore(id, o); });
  });
}
function openWith(id, pin) {
  var o = readStore(id); if (!o || !SUB) return Promise.resolve(false);
  if (M && M.id === id) return Promise.resolve(true);
  if (busy) return busy;
  busy = enCola(id, function () { // en la cola: si se bloqueó con algo a medio guardar, primero termina de guardarse
    o = readStore(id); if (!o) return false;
    return kek(pin, unb64(o.s), o.it).then(function (k) { return dec(k, o.w); }).then(function (raw) {
    return dekKey(raw).then(function (key) { return dec(key, o.d).then(function (p) { var t = TD.decode(p); M = { id: id, raw: raw, key: key, data: JSON.parse(t), base: t, ct: o.d.ct }; if (!M.data || typeof M.data.pts !== 'object') M.data = { pts: {} }; purgeOld(); return true; }); });
  }, function () { return false; }); }).then(function (ok) { busy = null; draw(true); if (ok) try { document.dispatchEvent(new CustomEvent('endo:historial')); } catch (e) { } return ok; }, function () { busy = null; return false; });
  return busy;
}
function purgeOld() {
  var cut = new Date(Date.now() - KEEP_DAYS * 864e5), c = cut.getFullYear() + '-' + ('0' + (cut.getMonth() + 1)).slice(-2) + '-' + ('0' + cut.getDate()).slice(-2), ch = false;
  Object.keys(M.data.pts).forEach(function (k) { var p = M.data.pts[k], n = arr(p.e).length; p.e = arr(p.e).filter(function (x) { return String(x.f || '') >= c; }); if (p.e.length !== n) ch = true; if (!p.e.length) delete M.data.pts[k]; });
  try { if (window.EndoPend && EndoPend._purge(M.data)) ch = true; } catch (e) { }
  if (M.data.esp) Object.keys(M.data.esp).forEach(function (k) { if (String(M.data.esp[k].f || '') < c) { delete M.data.esp[k]; ch = true; } }); // espejo.js
  if (M.data.cor && Array.isArray(M.data.cor.e)) { var nc = M.data.cor.e.length; M.data.cor.e = M.data.cor.e.filter(function (x) { return String(x.f || '') >= c; }); if (M.data.cor.e.length !== nc) ch = true; } // corrigen.js
  if (ch) persist();
}
// llamado por acceso.js al validar la clave (al entrar, al cambiar de usuario, antes de cambiar la clave)
function _pin(id, pin) { if (M && M.id !== id) M = null; if (readStore(id)) openWith(id, pin); }
// llamado por acceso.js al crear o cambiar la clave: se vuelve a envolver la llave (los datos no cambian)
function _rekey(id, pin) {
  var o = readStore(id); if (!o) return;
  if (!(M && M.id === id)) { toast('El historial quedó con tu clave anterior: ingrésala una vez en «Examen anterior» para pasarlo a la nueva', 7000); return; }
  var raw = M.raw; enCola(id, function () { return wrapWith(pin, raw).then(function (w) { var n = readStore(id); if (!n) return; n.s = w.s; n.it = w.it; n.w = w.w; writeStore(id, n); }); }); // se relee: puede haber cambiado mientras se calculaba
}
function disable(id) { OLDK = false; if (window.EndoLinea) EndoLinea.borrarFotos(id); try { localStorage.removeItem(KPRE + id); } catch (e) { } if (M && M.id === id) M = null; draw(true); }

// ---------- qué se guarda de un examen ----------
function finds() { var s = st(), L = []; Object.keys(s.sections || {}).forEach(function (k) { arr(s.sections[k].findings).forEach(function (f) { L.push({ sec: k, f: f }); }); }); return L; }
function secV(id) { return ((st().sections || {})[id] || {}).v || {}; }
function exams() { var e = st().exam; return e === 'ambos' ? ['eda', 'colono'] : [e]; }
function dn(x) { return parseFloat(String(x == null ? '' : x).replace(',', '.')) || 0; }
function measures() {
  var m = {}, ex = exams(), pol = { n: 0, max: 0, res: 0 };
  finds().forEach(function (x) {
    var v = x.f.v || {}, id = x.f.fid;
    if (id === 'eso_barrett' && has(v.m)) m.barrett = { c: dn(v.c), m: dn(v.m) };
    if (id === 'hem_varices_eso' && has(v.tam)) m.varices = String(v.tam);
    if (id === 'eii_cu' && has(v.mayo)) m.mayo = String(v.mayo);
    if (id === 'eii_rutgeerts' && has(v.rut)) m.rut = String(v.rut);
    if (id === 'col_polipo' || id === 'col_polipos_mult' || id === 'col_lst') {
      var n = id === 'col_lst' ? 1 : Math.max(1, parseInt(v.n, 10) || 1); pol.n += n;
      var sz = Number(v.size) || Number(v.smax) || 0; if (sz > pol.max) pol.max = sz;
      if ((has(v.reseccion) && v.reseccion !== 'no') || (has(v.manejo) && v.manejo !== 'no')) pol.res += n;
    }
  });
  if (pol.n) m.pol = pol;
  if (ex.indexOf('eda') >= 0) {
    var E = secV('estomago'), byp = finds().some(function (x) { return x.f.fid === 'est_bypass' || x.f.fid === 'est_gastrectomia_total'; });
    if (!byp && has(E.kimura)) m.kimura = String(E.kimura);
    if (E.eggim_on) { var t = 0, ok = true; ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'].forEach(function (k) { var n = parseInt(E[k], 10); if (isNaN(n)) ok = false; else t += n; }); if (ok) m.eggim = t; }
  }
  if (ex.indexOf('colono') >= 0) { var C = secV('col_datos'), b = ['bost_d', 'bost_t', 'bost_i'].map(function (k) { return parseInt(C[k], 10); }); if (b.every(function (n) { return !isNaN(n); })) m.boston = b[0] + b[1] + b[2]; }
  return m;
}
function conclusions() {
  var out = [];
  try { (U.build().blocks || []).forEach(function (b) { arr(b.concl).forEach(function (c) { if (c && !c.off && has(c.text)) out.push(String(c.text)); }); }); } catch (e) { }
  return out.slice(0, 12);
}
var TIT = { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + colonoscopia' };
function saveCurrent() {
  var id = uid(); if (!id || !isOn(id)) return;
  var p = U.patient ? U.patient() : {}, rk = rutKey(p.rut); if (!rk) return;
  if (!isOpen()) { toast('No se guardó en el historial: ingresa tu clave en «Examen anterior» para abrirlo', 6000); return; }
  var s = st(), pts = M.data.pts, P;
  // si se corrigió el RUT, el examen deja de estar bajo el RUT equivocado
  if (s._rid) Object.keys(pts).forEach(function (k) { if (k === rk) return; pts[k].e = arr(pts[k].e).filter(function (x) { return x.id !== s._rid; }); if (!pts[k].e.length) delete pts[k]; });
  P = pts[rk] || (pts[rk] = { n: '', r: '', e: [] });
  if (has(p.nombre)) P.n = String(p.nombre).trim(); P.r = String(p.rut).trim();
  var fEx = window.EndoPend && EndoPend.isoOf ? EndoPend.isoOf(p.fecha) : ''; // la fecha del examen, no la del día en que se copia
  var e = { id: s._rid, f: fEx || isoToday(), x: s.exam, c: conclusions(), m: measures() };
  if (window.EndoLinea) try { e.h = EndoLinea.compacto(); } catch (x) { console.error('linea', x); } // hallazgos para el mapa a través de los años
  var i = -1; P.e.forEach(function (x, j) { if (x.id === e.id) i = j; });
  if (i >= 0) { e.f = fEx || P.e[i].f || e.f; if (P.e[i].fo) e.fo = P.e[i].fo; P.e[i] = e; } else P.e.push(e);
  if (P.e.length > 40) P.e = P.e.slice(-40);
  persist();
  if (window.EndoLinea) EndoLinea.guardarFotos(e);
}
document.addEventListener('endo:registrado', function () { try { saveCurrent(); } catch (e) { console.error('previo', e); } });

// ---------- comparar ----------
function kimRank(k) { var m = /^([CO])-?([0-3])$/.exec(String(k || '').toUpperCase().replace(/\s/g, '')); return m ? (m[1] === 'C' ? 0 : 4) + (+m[2]) : -1; }
var VAR = { 'pequeñas': 1, 'medianas': 2, 'grandes': 3 };
function kimTxt(k) { return String(k || '').replace('-', ''); }
function pragaTxt(b) { return ('C' + b.c + 'M' + b.m).replace(/\./g, ','); }
function compare(prev, now) {
  var a = prev.m || {}, b = now, out = [];
  if (a.barrett && b.barrett) out.push(a.barrett.c === b.barrett.c && a.barrett.m === b.barrett.m ? 'esófago de Barrett de igual extensión (Praga ' + pragaTxt(b.barrett) + ')' : 'esófago de Barrett Praga ' + pragaTxt(b.barrett) + ' (previo ' + pragaTxt(a.barrett) + ')');
  if (a.kimura && b.kimura) { var ka = kimTxt(a.kimura), kb = kimTxt(b.kimura); out.push(ka === kb ? 'Kimura-Takemoto ' + kb + ' sin cambios' : 'Kimura-Takemoto ' + kb + ' (previo ' + ka + ')'); }
  if (a.eggim != null && b.eggim != null) out.push(a.eggim === b.eggim ? 'EGGIM ' + b.eggim + '/10 sin cambios' : 'EGGIM ' + b.eggim + '/10 (previo ' + a.eggim + '/10)');
  if (a.varices && b.varices) out.push(a.varices === b.varices ? 'várices esofágicas ' + b.varices + ', sin cambios' : 'várices esofágicas ' + b.varices + ' (previo ' + a.varices + ')');
  else if (a.varices && !b.varices && now._eda && !now._var) out.push('sin várices esofágicas (previo ' + a.varices + ')');
  if (a.mayo && b.mayo) out.push(a.mayo === b.mayo ? 'Mayo endoscópico ' + b.mayo + ' sin cambios' : 'Mayo endoscópico ' + b.mayo + ' (previo ' + a.mayo + ')');
  if (a.rut && b.rut) out.push(a.rut === b.rut ? 'Rutgeerts ' + b.rut + ' sin cambios' : 'Rutgeerts ' + b.rut + ' (previo ' + a.rut + ')');
  return out;
}
function cmpLine(prev, items) {
  if (!items.length) return '';
  var t = items.join('; ');
  return 'Comparado con ' + (TIT[prev.x] || 'examen') + (prev.f ? ' del ' + fecha(prev.f) : TIT[prev.x] ? ' previa' : ' previo') + (prev.src ? ' (' + prev.src + ')' : '') + ': ' + t + '.';
}
function trendWord(prev, now) { // para el resumen en la barra
  var w = [];
  if (prev.m && prev.m.barrett && now.barrett) { var d = (now.barrett.m - prev.m.barrett.m) || (now.barrett.c - prev.m.barrett.c); w.push(d === 0 ? 'Barrett igual' : d > 0 ? 'Barrett mayor' : 'Barrett menor'); }
  if (prev.m && prev.m.kimura && now.kimura) { var r = kimRank(now.kimura) - kimRank(prev.m.kimura); w.push(r === 0 ? 'Kimura igual' : r > 0 ? 'Kimura más extenso' : 'Kimura menos extenso'); }
  return w.join(' · ');
}
function measTxt(m) {
  var L = [];
  if (!m) return '';
  if (m.barrett) L.push('Praga ' + pragaTxt(m.barrett));
  if (m.kimura) L.push('Kimura ' + kimTxt(m.kimura));
  if (m.eggim != null) L.push('EGGIM ' + m.eggim + '/10');
  if (m.varices) L.push('várices ' + m.varices);
  if (m.mayo) L.push('Mayo ' + m.mayo);
  if (m.rut) L.push('Rutgeerts ' + m.rut);
  if (m.pol) L.push(m.pol.n + ' pólipo' + (m.pol.n === 1 ? '' : 's') + (m.pol.max ? ' (máx. ' + m.pol.max + 'mm)' : '') + (m.pol.res ? ', ' + m.pol.res + ' resecado' + (m.pol.res === 1 ? '' : 's') : ''));
  if (m.boston != null) L.push('Boston ' + m.boston);
  return L.join(' · ');
}
// en el examen combinado, Mayo y Rutgeerts van a la conclusión de la colonoscopia
function lines(prev, cmp) {
  var ex = exams(), co = ex.length > 1 ? cmp.filter(function (x) { return /^(Mayo|Rutgeerts)/.test(x); }) : [];
  return [{ t: cmpLine(prev, cmp.filter(function (x) { return co.indexOf(x) < 0; })), ex: ex[0] }, { t: cmpLine(prev, co), ex: 'colono' }].filter(function (x) { return x.t; });
}
function addLines(L) {
  var s = st(); L = L.filter(function (l) { return !arr(s.conclExtra).some(function (c) { return c && c.text === l.t; }); });
  if (!L.length) { toast('Esa comparación ya está en la conclusión'); return; }
  U.rapido.snapshot();
  L.forEach(function (l, i) { s.conclExtra.push({ uid: 'p' + i + Date.now().toString(36), text: l.t, exam: l.ex }); });
  U.rapido.renderAll(); toast('Comparación agregada a la conclusión · Ctrl+Z para deshacer');
}

// ---------- pegar informe anterior (no se guarda nada) ----------
document.addEventListener('endo:otroid', function (e) { var d = e.detail || {}; if (PASTED && PASTED.rid === d.de) PASTED.rid = d.a; }); // el examen previo pegado sigue a su informe
var PASTED = null; // { f, x, m, src } solo en memoria, atado al informe actual
// Boston total: «total 8», «= 8», «2-3-3», «derecho 2, transverso 3, izquierdo 3» o «Boston 8»; un solo segmento no es el total
function boston(n) {
  var i = n.indexOf('boston'); if (i < 0) return null;
  var s = n.slice(i + 6, i + 170).split(/\.\s|\n\s*\n/)[0], r, g = {}, ok = function (x) { x = +x; return x <= 9 ? x : null; };
  if ((r = /(?:total|=|suma)\D{0,12}(\d{1,2})\b/.exec(s))) return ok(r[1]);
  if ((r = /\b([0-3])\s*[-+,\/]\s*([0-3])\s*[-+,\/]\s*([0-3])\b/.exec(s))) return +r[1] + +r[2] + +r[3];
  if (/derech|transvers|izquierd|\bc[dti]\b/.test(s)) {
    s.replace(/(derech|transvers|izquierd|\bc[dti]\b)[a-z]*\D{0,8}?\b([0-3])\b/g, function (_, k, v) { g[k.replace(/^c(?=[dti]$)/, '').charAt(0)] = +v; return _; });
    if (Object.keys(g).length < 3) { g = {}; s.replace(/\b([0-3])\s*\(?(?:en )?(?:el )?(?:colon )?(derech|transvers|izquierd)/g, function (_, v, k) { g[k.charAt(0)] = +v; return _; }); }
    if (Object.keys(g).length === 3) return g.d + g.t + g.i;
    return (r = /^[^a-z\d]*(?:de )?(\d)\b/.exec(s)) && +r[1] > 3 ? +r[1] : null;
  }
  return (r = /^[^\n]{0,25}?\b(\d)\b/.exec(s)) ? +r[1] : null;
}
// fecha del examen: nunca la de nacimiento; se prefiere la rotulada «Fecha» o «Examen»
function fechaDe(n) {
  var L = [], hoy = isoToday(), add = function (i, y, mo, d) {
    if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return;
    var f = y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2), b = n.slice(Math.max(0, i - 40), i).split(/[\n\d]/).pop();
    if (f > hoy || /nac/.test(b)) return;
    L.push({ i: i, f: f, r: /fecha|examen|realizad|procedimiento/.test(b) ? 0 : 1 });
  };
  n.replace(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\b/g, function (_, d, m, y, i) { add(i, y, m, d); return _; });
  n.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function (_, y, m, d, i) { add(i, y, m, d); return _; });
  n.replace(/\b(\d{1,2})(?: de)? ([a-z]{4,10})(?: del?)? (\d{4})\b/g, function (_, d, m, y, i) { add(i, y, MES.indexOf(m === 'setiembre' ? 'septiembre' : m) + 1, d); return _; });
  L.sort(function (a, b) { return a.r - b.r || a.i - b.i; });
  return L.length ? L[0].f : '';
}
function parse(t) {
  var n = norm(t), m = {}, r;
  if ((r = /praga[^.\n]{0,40}?\bc\s*[-:]?\s*(\d{1,2}(?:[.,]\d)?)\s*,?\s*m\s*[-:]?\s*(\d{1,2}(?:[.,]\d)?)/.exec(n) || /\bc\s*(\d{1,2}(?:[.,]\d)?)\s*m\s*(\d{1,2}(?:[.,]\d)?)\b/.exec(n))) m.barrett = { c: dn(r[1]), m: dn(r[2]) };
  if ((r = /kimura[^.\n]{0,30}?\b([co])\s*-?\s*([0-3])\b/.exec(n))) m.kimura = r[1].toUpperCase() + '-' + r[2];
  if ((r = /eggim[^.\n]{0,20}?\b(\d{1,2})\s*(\/\s*10)?/.exec(n)) && +r[1] <= 10) m.eggim = +r[1];
  if ((r = /varices (?:esofagicas )?(?:de )?(?:tamano )?(pequen|median|grand)/.exec(n))) m.varices = { pequen: 'pequeñas', median: 'medianas', grand: 'grandes' }[r[1]];
  // Mayo endoscópico: no el mes («3 de mayo de 2025») ni «mayor»
  if ((r = /\bmayo\b(?: endoscopico)?[^.\n]{0,12}?\b([0-3])\b/.exec(n.replace(/\b\d{1,2}[ºo°]? (?:de )?mayo\b|\bmayo (?:del? )?\d{4}\b/g, ' ')))) m.mayo = r[1];
  if (/rutgeerts/.test(n) && (r = /\bi\s*([0-4])\s*(a|b)?\b/.exec(n.slice(Math.max(0, n.indexOf('rutgeerts') - 40))))) m.rut = 'i' + r[1] + (r[2] || '');
  if ((r = boston(n)) != null) m.boston = r;
  var pol = 0, mx = 0; n.replace(/polipo[^.\n]{0,80}?(\d{1,2})\s*mm/g, function (_, s) { pol++; if (+s > mx) mx = +s; return _; }); if (pol) m.pol = { n: pol, max: mx, res: 0 };
  var x = /colonoscop/.test(n) && /endoscopia digestiva alta|\beda\b/.test(n) ? 'ambos' : /colonoscop/.test(n) ? 'colono' : 'eda';
  return { f: fechaDe(n), x: x, m: m, src: 'informe pegado' };
}
function openPaste() {
  var ov = mk('div', 'xpov'), box = mk('div', 'xpbox'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Pegar informe anterior');
  box.appendChild(mk('h3', null, 'Pegar el informe anterior'));
  box.appendChild(mk('p', 'xpsub', 'Pega el texto del informe previo (de este u otro centro) o el enlace de su código. La app lee Praga, Kimura-Takemoto, EGGIM, várices, Mayo, Rutgeerts y pólipos y propone la comparación. El texto no se guarda.'));
  var ta = mk('textarea', 'xpta'); ta.rows = 9; ta.placeholder = 'Pega aquí el informe anterior (Ctrl+V)'; box.appendChild(ta);
  var res = mk('div', 'xpres'); box.appendChild(res);
  var row = mk('div', 'xprow'), ok = btn('primary', 'Usar para comparar', '', function () { if (!res._p) return; PASTED = res._p; PASTED.rid = st()._rid; close(); draw(true); });
  ok.disabled = true;
  var close = function () { ov.remove(); document.removeEventListener('keydown', esc, true); };
  var esc = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ta.addEventListener('input', function () {
    var p = has(ta.value) ? parse(ta.value) : null, t = p ? measTxt(p.m) : '';
    var vd = window.EndoVivo && EndoVivo.deTexto(ta.value); if (vd) { close(); EndoVivo.ver(vd); return; } // enlace de un «Informe vivo»: viene entero
    res._p = p && t ? p : null; ok.disabled = !res._p;
    res.textContent = !p ? '' : t ? 'Encontrado: ' + t + (p.f ? ' · fecha ' + fecha(p.f) : '') : 'No encontré medidas comparables en ese texto.';
  });
  // un PDF hecho con EndoInforme trae el examen entero en su código; de cualquier otro se lee el texto
  var ar = mk('input'); ar.type = 'file'; ar.accept = '.pdf,application/pdf,.docx,.txt'; ar.hidden = true; var lee = function (fl) {
    if (!fl) return; res.textContent = 'Leyendo el archivo…';
    window.EndoLeer.leer(fl).then(function (r) { var d = window.EndoVivo && EndoVivo.deTexto(r.vivo || r.texto); if (d) { close(); EndoVivo.ver(d); return; } ta.value = r.texto || ''; ta.dispatchEvent(new Event('input')); }).catch(function (e) { res.textContent = e && e.message ? e.message : 'No pude leer ese archivo.'; });
  };
  ar.addEventListener('change', function () { lee(ar.files[0]); ar.value = ''; });
  if (window.EndoLeer) { box.appendChild(ar); row.appendChild(btn('ghost xpar', 'Elegir PDF o Word', 'También puedes soltar el archivo aquí', function () { ar.click(); })); box.addEventListener('dragover', function (e) { e.preventDefault(); box.classList.add('sobre'); }); box.addEventListener('dragleave', function () { box.classList.remove('sobre'); }); box.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); box.classList.remove('sobre'); lee(e.dataTransfer && e.dataTransfer.files[0]); }); }
  row.appendChild(btn('ghost', 'Cancelar', '', close)); row.appendChild(ok); box.appendChild(row);
  ov.appendChild(box); ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
  document.body.appendChild(ov); document.addEventListener('keydown', esc, true);
  setTimeout(function () { ta.focus(); }, 30);
}

// ---------- barra «Examen anterior» (arriba del editor) ----------
var CTRL_E = ['postrat', 'metaplasia', 'ulcera', 'erradicacion', 'varices_ctrl', 'varices'], CTRL_C = ['Vigilancia post-polipectomía', 'Control de enfermedad inflamatoria intestinal', 'Control post-cirugía colorrectal', 'Control de reservorio ileoanal'];
function controlIndic() {
  var E = secV('eda_datos'), C = secV('col_datos');
  return arr(E.indicacion).some(function (v) { return CTRL_E.indexOf(v) >= 0; }) || arr(C.indic).some(function (v) { return CTRL_C.indexOf(v) >= 0; }) ||
    /barrett|control|vigilancia|seguimiento|previo|anterior/.test(norm([E.indicacion_otra, C.indic_txt].join(' ')));
}
function prevList() {
  if (!isOpen()) return [];
  var p = U.patient ? U.patient() : {}, rk = rutKey(p.rut), P = rk && M.data.pts[rk]; if (!P) return [];
  var rid = st()._rid; return arr(P.e).filter(function (e) { return e.id !== rid; }).sort(function (a, b) { return String(b.f).localeCompare(String(a.f)); });
}
var lastSig = '';
// abre el historial con la clave; si era la clave anterior (p. ej. tras recuperarla con el código), pide pasarlo a la actual
function unlock(id, v) {
  return openWith(id, v).then(function (ok) {
    if (!ok) { toast('Clave incorrecta'); return false; }
    if (A() && A().checkUser && A().checkUser(id, v) === false) { OLDK = true; draw(true); } else toast('Historial abierto');
    return true;
  });
}
function draw(force) {
  var ed = document.getElementById('ed'); if (!ed) return;
  if (PASTED && PASTED.rid !== st()._rid) PASTED = null;
  var p = U.patient ? U.patient() : {}, rk = rutKey(p.rut), id = uid(), on = !!id && isOn(id), open = isOpen();
  var L = prevList(), now = measures(); now._eda = exams().indexOf('eda') >= 0; now._var = finds().some(function (x) { return x.f.fid === 'hem_varices_eso'; });
  var want = PASTED || L.length || (rk && on) || OLDK || controlIndic();
  var sig = JSON.stringify([rk, on, open, OLDK, L.map(function (e) { return e.id + e.f; }), PASTED && measTxt(PASTED.m), measTxt(now), st().exam, !!want, (st().conclExtra || []).length]);
  var cur = document.querySelector('.xpbar');
  if (!force && cur && cur.isConnected && sig === lastSig) return;
  lastSig = sig; if (cur) cur.remove();
  if (!want) return;
  var bar = mk('div', 'xpbar'), hd = mk('div', 'xphd');
  hd.appendChild(mk('span', 'xpic', '🕘')); hd.appendChild(mk('b', null, 'Examen anterior'));
  bar.appendChild(hd);
  var body = mk('div', 'xpbd'); bar.appendChild(body);
  var items = [];
  if ((rk && on && !open) || (OLDK && open)) {
    var f = mk('form', 'xplock'); f.appendChild(mk('span', null, OLDK ? '🔑 Abierto con tu clave anterior: ingresa tu clave actual para que quede con ella' : '🔒 Historial cifrado: ingresa tu clave para buscar este RUT'));
    var i = mk('input', 'xppin'); i.type = 'password'; i.inputMode = 'numeric'; i.autocomplete = 'off'; i.maxLength = 8; i.setAttribute('aria-label', 'Clave'); f.appendChild(i);
    f.appendChild(btn('primary', 'Abrir', '', function () { })); f.lastChild.type = 'submit';
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var v = i.value; i.value = '';
      if (OLDK) { // abierto con la clave anterior: se pasa a la clave actual
        if (!(A() && A().checkUser(id, v))) { toast('Esa no es tu clave actual'); return; }
        _rekey(id, v); OLDK = false; toast('Historial pasado a tu clave actual'); draw(true); return;
      }
      unlock(id, v);
    });
    body.appendChild(f);
  }
  var shown = L.slice(0, 3);
  if (PASTED) shown = [PASTED].concat(shown);
  shown.forEach(function (e, k) {
    var row = mk('div', 'xprowx');
    var t = mk('div', 'xpt'); t.appendChild(mk('b', null, (TIT[e.x] || 'Examen') + ' · ' + (fechaLarga(e.f || '') || 'sin fecha') + (e.src ? ' (' + e.src + ')' : '')));
    var mt = measTxt(e.m); if (mt) t.appendChild(mk('span', 'xpm', mt));
    row.appendChild(t);
    var cmp = compare(e, now), line = cmpLine(e, cmp);
    if (k === 0 && line) {
      var c = mk('div', 'xpcmp'); c.appendChild(mk('span', null, line));
      var tw = trendWord(e, now); if (tw) c.title = tw;
      c.appendChild(btn('primary', 'Agregar a la conclusión', 'Agrega esta comparación como línea de la conclusión (editable)', function () { addLines(lines(e, cmp)); }));
      row.appendChild(c); items.push(line);
    }
    if (arr(e.c).length) {
      var d = mk('details', 'xpdet'); d.appendChild(mk('summary', null, 'Ver conclusión de ese examen'));
      var ul = mk('ul'); arr(e.c).forEach(function (x) { ul.appendChild(mk('li', null, x)); }); d.appendChild(ul); row.appendChild(d);
    }
    if (e === PASTED && arr(e.h).length) row.appendChild(mk('span', 'xpm', 'Sus hallazgos van punteados en el mapa.'));
    if (e === PASTED) row.appendChild(btn('ghost', 'Quitar', 'Olvidar el informe pegado', function () { var h = arr(e.h).length; PASTED = null; draw(true); if (h) mapaYa(); }));
    body.appendChild(row);
  });
  if (rk && open && !L.length) body.appendChild(mk('div', 'xpnone', 'Sin exámenes anteriores de este RUT en este equipo.'));
  var foot = mk('div', 'xpft');
  if (L.length && window.EndoLinea) foot.appendChild(btn('xplv', 'Línea de vida', 'Recorre los exámenes de este paciente en el mapa, año por año', function () { EndoLinea.open(); }));
  foot.appendChild(btn('ghost', '📋 Pegar informe anterior', 'De este u otro centro: la app lee las medidas y propone la comparación (no se guarda)', openPaste));
  if (!on && id) foot.appendChild(btn('ghost', 'Recordar exámenes en este equipo…', 'Activa el historial cifrado con tu clave (Ajustes)', function () { try { U.openSettings('num'); setTimeout(function () { var s = document.querySelector('.xpset'); if (s) s.scrollIntoView({ block: 'center' }); }, 200); } catch (e) { } }));
  bar.appendChild(foot);
  var after = ed.querySelector('.ctxbar'); ed.insertBefore(bar, after ? after.nextSibling : ed.firstChild);
}
var dT = null; function later() { clearTimeout(dT); dT = setTimeout(function () { try { draw(); } catch (e) { console.error('previo', e); } }, 250); }
document.addEventListener('endo:refresh', later);
document.addEventListener('endo:patient', later);
document.addEventListener('endo:newreport', function () { PASTED = null; later(); });
document.addEventListener('endo:desbloqueo', later);

// ---------- Ajustes ----------
function settingsSec() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.xpset')) return;
    var s = mk('div', 'xpset'); fillSet(s);
    var cal = m.querySelector('.calset'), reg = m.querySelector('.regp');
    if (cal) m.insertBefore(s, cal); else if (reg) m.insertBefore(s, reg); else { var rows = m.querySelectorAll(':scope > .row'), last = rows[rows.length - 1]; m.insertBefore(s, last || null); }
  });
}
function fillSet(s) {
  s.innerHTML = '';
  var id = uid(), on = !!id && isOn(id), Ac = A();
  var tx = mk('div', 'xpst'); tx.appendChild(mk('b', null, 'Recordar exámenes y biopsias pendientes (cifrado)'));
  var n = 0; if (isOpen()) Object.keys(M.data.pts).forEach(function (k) { n += arr(M.data.pts[k].e).length; });
  tx.appendChild(mk('small', null, !SUB ? 'Requiere abrir EndoInforme desde la app de escritorio o la web (https).'
    : on ? (isOpen() ? n + ' examen' + (n === 1 ? '' : 'es') + ' guardado' + (n === 1 ? '' : 's') + ' · ' : 'Cerrado hasta que ingreses tu clave · ') + 'cifrado con tu clave, solo en este equipo, se borra a los 5 años'
    : 'Al copiar o imprimir un informe con RUT se guardan la fecha, la conclusión, los hallazgos y las medidas (Praga, Kimura, pólipos…), cifradas con tu clave. Si hay frascos, también el examen, hasta que cierres sus biopsias. Si olvidas la clave, no se pueden recuperar.'));
  s.appendChild(tx);
  if (!SUB) return;
  if (!id || !Ac || !Ac.hasPin || !Ac.hasPin(id)) { s.appendChild(mk('span', 'xpneed', 'Primero crea tu clave personal (Mi clave).')); return; }
  if (!on) {
    var f = mk('form', 'xpon'); var i = mk('input', 'xppin'); i.type = 'password'; i.inputMode = 'numeric'; i.maxLength = 8; i.placeholder = 'tu clave'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Tu clave');
    var b = btn('primary', 'Activar', 'Confirma con tu clave para cifrar el historial'); b.type = 'submit';
    f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value; i.value = ''; if (!Ac.checkUser(id, v)) { toast('Clave incorrecta'); return; } enable(id, v).then(function (ok) { if (ok) { toast('Historial activado: se guarda cifrado al copiar o imprimir'); fillSet(s); draw(true); } }, function () { toast('No se pudo activar en este navegador'); }); });
    s.appendChild(f); return;
  }
  var off = btn('ghost danger', 'Desactivar y borrar', 'Borra todo el historial y las biopsias pendientes de este usuario en este equipo', function () {
    if (off.dataset.sure !== '1') { off.dataset.sure = '1'; off.textContent = '¿Borrar historial y biopsias?'; setTimeout(function () { if (off.isConnected) { off.dataset.sure = ''; off.textContent = 'Desactivar y borrar'; } }, 4000); return; }
    disable(id); toast('Historial borrado'); fillSet(s);
  });
  s.appendChild(off);
}
try { new MutationObserver(settingsSec).observe(document.body, { childList: true }); } catch (e) { }

// examen exacto leído de un código (vivo.js): { f, x, m, c, h, src }
function trae(e) { PASTED = e; PASTED.rid = st()._rid; draw(true); mapaYa(); }
function marcas() { return PASTED && PASTED.rid === st()._rid ? arr(PASTED.h) : []; }
function mapaYa() { try { U.mapa.renderAll(); } catch (x) { } }
window.EndoPrevio = { trae: trae, marcas: marcas, _pin: _pin, _rekey: _rekey, isOn: isOn, isOpen: isOpen, enable: enable, open: openWith, disable: disable, measures: measures, parse: parse, compare: compare, saveCurrent: saveCurrent, pastePanel: openPaste, unlock: unlock, data: function () { return isOpen() ? M.data : null; }, prevList: prevList, measTxt: measTxt,
  cifrar: function (u8) { return isOpen() ? enc(M.key, u8) : Promise.reject(new Error('cerrado')); }, descifrar: function (o) { return isOpen() ? dec(M.key, o) : Promise.reject(new Error('cerrado')); }, persist: persist, lock: function () { try { if (window.EndoPend) EndoPend.close(); } catch (e) { } try { if (U.ventana) U.ventana.cerrarTodo(); } catch (e) { } M = null; OLDK = false; PASTED = null; try { draw(true); } catch (e) { } } };
