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
function persist() {
  if (!M) return Promise.resolve(false);
  var m = M, o = readStore(m.id); if (!o) return Promise.resolve(false);
  return enc(m.key, TE.encode(JSON.stringify(m.data))).then(function (d) { o.d = d; return writeStore(m.id, o); });
}
function enable(id, pin) {
  if (!SUB) return Promise.reject(new Error('nosub'));
  var raw = rnd(32);
  return Promise.all([wrapWith(pin, raw), dekKey(raw)]).then(function (r) {
    var o = { v: 1, s: r[0].s, it: r[0].it, w: r[0].w, d: null };
    M = { id: id, raw: raw, key: r[1], data: { pts: {} } };
    return enc(M.key, TE.encode(JSON.stringify(M.data))).then(function (d) { o.d = d; return writeStore(id, o); });
  });
}
function openWith(id, pin) {
  var o = readStore(id); if (!o || !SUB) return Promise.resolve(false);
  if (M && M.id === id) return Promise.resolve(true);
  if (busy) return busy;
  busy = kek(pin, unb64(o.s), o.it).then(function (k) { return dec(k, o.w); }).then(function (raw) {
    return dekKey(raw).then(function (key) { return dec(key, o.d).then(function (p) { M = { id: id, raw: raw, key: key, data: JSON.parse(TD.decode(p)) }; if (!M.data || typeof M.data.pts !== 'object') M.data = { pts: {} }; purgeOld(); return true; }); });
  }, function () { return false; }).then(function (ok) { busy = null; draw(true); return ok; }, function () { busy = null; return false; });
  return busy;
}
function purgeOld() {
  var cut = new Date(Date.now() - KEEP_DAYS * 864e5), c = cut.getFullYear() + '-' + ('0' + (cut.getMonth() + 1)).slice(-2) + '-' + ('0' + cut.getDate()).slice(-2), ch = false;
  Object.keys(M.data.pts).forEach(function (k) { var p = M.data.pts[k], n = arr(p.e).length; p.e = arr(p.e).filter(function (x) { return String(x.f || '') >= c; }); if (p.e.length !== n) ch = true; if (!p.e.length) delete M.data.pts[k]; });
  if (ch) persist();
}
// llamado por acceso.js al validar la clave (al entrar, al cambiar de usuario, antes de cambiar la clave)
function _pin(id, pin) { if (M && M.id !== id) M = null; if (readStore(id)) openWith(id, pin); }
// llamado por acceso.js al crear o cambiar la clave: se vuelve a envolver la llave (los datos no cambian)
function _rekey(id, pin) {
  var o = readStore(id); if (!o) return;
  if (!(M && M.id === id)) { toast('El historial quedó con tu clave anterior: ingrésala una vez en «Examen anterior» para pasarlo a la nueva', 7000); return; }
  wrapWith(pin, M.raw).then(function (w) { o.s = w.s; o.it = w.it; o.w = w.w; writeStore(id, o); });
}
function disable(id) { OLDK = false; try { localStorage.removeItem(KPRE + id); } catch (e) { } if (M && M.id === id) M = null; draw(true); }

// ---------- qué se guarda de un examen ----------
function finds() { var s = st(), L = []; Object.keys(s.sections || {}).forEach(function (k) { arr(s.sections[k].findings).forEach(function (f) { L.push({ sec: k, f: f }); }); }); return L; }
function secV(id) { return ((st().sections || {})[id] || {}).v || {}; }
function exams() { var e = st().exam; return e === 'ambos' ? ['eda', 'colono'] : [e]; }
function measures() {
  var m = {}, ex = exams(), pol = { n: 0, max: 0, res: 0 };
  finds().forEach(function (x) {
    var v = x.f.v || {}, id = x.f.fid;
    if (id === 'eso_barrett' && has(v.m)) m.barrett = { c: +v.c || 0, m: +v.m || 0 };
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
  var s = st(), pts = M.data.pts, P = pts[rk] || (pts[rk] = { n: '', r: '', e: [] });
  if (has(p.nombre)) P.n = String(p.nombre).trim(); P.r = String(p.rut).trim();
  var e = { id: s._rid, f: isoToday(), x: s.exam, c: conclusions(), m: measures() };
  var i = -1; P.e.forEach(function (x, j) { if (x.id === e.id) i = j; });
  if (i >= 0) { e.f = P.e[i].f || e.f; P.e[i] = e; } else P.e.push(e);
  if (P.e.length > 40) P.e = P.e.slice(-40);
  persist();
}
document.addEventListener('endo:registrado', function () { try { saveCurrent(); } catch (e) { console.error('previo', e); } });

// ---------- comparar ----------
function kimRank(k) { var m = /^([CO])-?([0-3])$/.exec(String(k || '').toUpperCase().replace(/\s/g, '')); return m ? (m[1] === 'C' ? 0 : 4) + (+m[2]) : -1; }
var VAR = { 'pequeñas': 1, 'medianas': 2, 'grandes': 3 };
function kimTxt(k) { return String(k || '').replace('-', ''); }
function pragaTxt(b) { return 'C' + b.c + 'M' + b.m; }
function compare(prev, now) {
  var a = prev.m || {}, b = now, out = [];
  if (a.barrett && b.barrett) out.push(a.barrett.c === b.barrett.c && a.barrett.m === b.barrett.m ? 'esófago de Barrett de igual extensión (Praga ' + pragaTxt(b.barrett) + ')' : 'esófago de Barrett Praga ' + pragaTxt(b.barrett) + ' (previo ' + pragaTxt(a.barrett) + ')');
  if (a.kimura && b.kimura) { var ka = kimTxt(a.kimura), kb = kimTxt(b.kimura); out.push(ka === kb ? 'Kimura-Takemoto ' + kb + ' sin cambios' : 'Kimura-Takemoto ' + kb + ' (previo ' + ka + ')'); }
  if (a.eggim != null && b.eggim != null) out.push(a.eggim === b.eggim ? 'EGGIM ' + b.eggim + '/10 sin cambios' : 'EGGIM ' + b.eggim + '/10 (previo ' + a.eggim + '/10)');
  if (a.varices && b.varices) out.push(a.varices === b.varices ? 'várices esofágicas ' + b.varices + ', sin cambios' : 'várices esofágicas ' + b.varices + ' (previo ' + a.varices + ')');
  else if (a.varices && !b.varices && now._eda) out.push('sin várices esofágicas (previo ' + a.varices + ')');
  if (a.mayo && b.mayo) out.push(a.mayo === b.mayo ? 'Mayo endoscópico ' + b.mayo + ' sin cambios' : 'Mayo endoscópico ' + b.mayo + ' (previo ' + a.mayo + ')');
  if (a.rut && b.rut) out.push(a.rut === b.rut ? 'Rutgeerts ' + b.rut + ' sin cambios' : 'Rutgeerts ' + b.rut + ' (previo ' + a.rut + ')');
  return out;
}
function cmpLine(prev, items) {
  if (!items.length) return '';
  var t = items.join('; ');
  return 'Comparado con ' + (TIT[prev.x] || 'examen') + ' del ' + fecha(prev.f) + (prev.src ? ' (' + prev.src + ')' : '') + ': ' + t + '.';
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
function addLine(text, ex) {
  if (!has(text)) return;
  var s = st(); if (arr(s.conclExtra).some(function (c) { return c && c.text === text; })) { toast('Esa comparación ya está en la conclusión'); return; }
  U.rapido.snapshot();
  s.conclExtra.push({ uid: 'p' + Date.now().toString(36), text: text, exam: ex || exams()[0] });
  U.rapido.renderAll(); toast('Comparación agregada a la conclusión · Ctrl+Z para deshacer');
}

// ---------- pegar informe anterior (no se guarda nada) ----------
var PASTED = null; // { f, x, m, src } solo en memoria, atado al informe actual
function parse(t) {
  var n = norm(t), m = {}, r;
  if ((r = /praga[^.\n]{0,40}?\bc\s*[-:]?\s*(\d{1,2})\s*,?\s*m\s*[-:]?\s*(\d{1,2})/.exec(n) || /\bc\s*(\d{1,2})\s*m\s*(\d{1,2})\b/.exec(n))) m.barrett = { c: +r[1], m: +r[2] };
  if ((r = /kimura[^.\n]{0,30}?\b([co])\s*-?\s*([0-3])\b/.exec(n))) m.kimura = r[1].toUpperCase() + '-' + r[2];
  if ((r = /eggim[^.\n]{0,20}?\b(\d{1,2})\s*(\/\s*10)?/.exec(n)) && +r[1] <= 10) m.eggim = +r[1];
  if ((r = /varices (?:esofagicas )?(?:de )?(?:tamano )?(pequen|median|grand)/.exec(n))) m.varices = { pequen: 'pequeñas', median: 'medianas', grand: 'grandes' }[r[1]];
  if ((r = /mayo(?: endoscopico)?[^.\n]{0,12}?\b([0-3])\b/.exec(n))) m.mayo = r[1];
  if (/rutgeerts/.test(n) && (r = /\bi\s*([0-4])\s*(a|b)?\b/.exec(n.slice(n.indexOf('rutgeerts') - 40)))) m.rut = 'i' + r[1] + (r[2] || '');
  if ((r = /boston[^.\n]{0,25}?\b([0-9])\b/.exec(n))) m.boston = +r[1];
  var pol = 0, mx = 0; n.replace(/polipo[^.\n]{0,80}?(\d{1,2})\s*mm/g, function (_, s) { pol++; if (+s > mx) mx = +s; return _; }); if (pol) m.pol = { n: pol, max: mx, res: 0 };
  var x = /colonoscop/.test(n) && /endoscopia digestiva alta|\beda\b/.test(n) ? 'ambos' : /colonoscop/.test(n) ? 'colono' : 'eda';
  var d = /(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(t), f = d ? d[3] + '-' + ('0' + d[2]).slice(-2) + '-' + ('0' + d[1]).slice(-2) : '';
  return { f: f, x: x, m: m, src: 'informe pegado' };
}
function openPaste() {
  var ov = mk('div', 'xpov'), box = mk('div', 'xpbox'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Pegar informe anterior');
  box.appendChild(mk('h3', null, 'Pegar el informe anterior'));
  box.appendChild(mk('p', 'xpsub', 'Pega el texto del informe previo (de este u otro centro). La app lee Praga, Kimura-Takemoto, EGGIM, várices, Mayo, Rutgeerts y pólipos y propone la comparación. El texto no se guarda.'));
  var ta = mk('textarea', 'xpta'); ta.rows = 9; ta.placeholder = 'Pega aquí el informe anterior (Ctrl+V)'; box.appendChild(ta);
  var res = mk('div', 'xpres'); box.appendChild(res);
  var row = mk('div', 'xprow'), ok = btn('primary', 'Usar para comparar', '', function () { if (!res._p) return; PASTED = res._p; PASTED.rid = st()._rid; close(); draw(true); });
  ok.disabled = true;
  var close = function () { ov.remove(); document.removeEventListener('keydown', esc, true); };
  var esc = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ta.addEventListener('input', function () {
    var p = has(ta.value) ? parse(ta.value) : null, t = p ? measTxt(p.m) : '';
    res._p = p && t ? p : null; ok.disabled = !res._p;
    res.textContent = !p ? '' : t ? 'Encontrado: ' + t + (p.f ? ' · fecha ' + fecha(p.f) : '') : 'No encontré medidas comparables en ese texto.';
  });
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
function draw(force) {
  var ed = document.getElementById('ed'); if (!ed) return;
  if (PASTED && PASTED.rid !== st()._rid) PASTED = null;
  var p = U.patient ? U.patient() : {}, rk = rutKey(p.rut), id = uid(), on = !!id && isOn(id), open = isOpen();
  var L = prevList(), now = measures(); now._eda = exams().indexOf('eda') >= 0;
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
      openWith(id, v).then(function (ok) {
        if (!ok) { toast('Clave incorrecta'); return; }
        if (A() && A().checkUser && A().checkUser(id, v) === false) { // era la clave anterior (p. ej. tras recuperar la clave con el código)
          OLDK = true; draw(true);
        } else toast('Historial abierto');
      });
    });
    body.appendChild(f);
  }
  var shown = L.slice(0, 3);
  if (PASTED) shown = [PASTED].concat(shown);
  shown.forEach(function (e, k) {
    var row = mk('div', 'xprowx');
    var t = mk('div', 'xpt'); t.appendChild(mk('b', null, (TIT[e.x] || 'Examen') + ' · ' + fechaLarga(e.f || '') + (e.src ? ' (' + e.src + ')' : '')));
    var mt = measTxt(e.m); if (mt) t.appendChild(mk('span', 'xpm', mt));
    row.appendChild(t);
    var cmp = compare(e, now), line = cmpLine(e, cmp);
    if (k === 0 && line) {
      var c = mk('div', 'xpcmp'); c.appendChild(mk('span', null, line));
      var tw = trendWord(e, now); if (tw) c.title = tw;
      c.appendChild(btn('primary', 'Agregar a la conclusión', 'Agrega esta comparación como línea de la conclusión (editable)', function () { addLine(line); }));
      row.appendChild(c); items.push(line);
    }
    if (arr(e.c).length) {
      var d = mk('details', 'xpdet'); d.appendChild(mk('summary', null, 'Ver conclusión de ese examen'));
      var ul = mk('ul'); arr(e.c).forEach(function (x) { ul.appendChild(mk('li', null, x)); }); d.appendChild(ul); row.appendChild(d);
    }
    if (e === PASTED) row.appendChild(btn('ghost', 'Quitar', 'Olvidar el informe pegado', function () { PASTED = null; draw(true); }));
    body.appendChild(row);
  });
  if (rk && open && !L.length) body.appendChild(mk('div', 'xpnone', 'Sin exámenes anteriores de este RUT en este equipo.'));
  var foot = mk('div', 'xpft');
  foot.appendChild(btn('ghost', '📋 Pegar informe anterior', 'De este u otro centro: la app lee las medidas y propone la comparación (no se guarda)', openPaste));
  if (!on && id) foot.appendChild(btn('ghost', 'Recordar exámenes en este equipo…', 'Activa el historial cifrado con tu clave (Ajustes)', function () { try { U.openSettings(); setTimeout(function () { var s = document.querySelector('.xpset'); if (s) s.scrollIntoView({ block: 'center' }); }, 200); } catch (e) { } }));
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
    if (cal) m.insertBefore(s, cal); else if (reg) m.insertBefore(s, reg); else m.appendChild(s);
  });
}
function fillSet(s) {
  s.innerHTML = '';
  var id = uid(), on = !!id && isOn(id), Ac = A();
  var tx = mk('div', 'xpst'); tx.appendChild(mk('b', null, 'Recordar exámenes anteriores (cifrado)'));
  var n = 0; if (isOpen()) Object.keys(M.data.pts).forEach(function (k) { n += arr(M.data.pts[k].e).length; });
  tx.appendChild(mk('small', null, !SUB ? 'Requiere abrir EndoInforme desde la app de escritorio o la web (https).'
    : on ? (isOpen() ? n + ' examen' + (n === 1 ? '' : 'es') + ' guardado' + (n === 1 ? '' : 's') + ' · ' : 'Cerrado hasta que ingreses tu clave · ') + 'cifrado con tu clave, solo en este equipo, se borra a los 5 años'
    : 'Al copiar o imprimir un informe con RUT se guardan la fecha, la conclusión y las medidas (Praga, Kimura, pólipos…), cifradas con tu clave. Si olvidas la clave, no se pueden recuperar.'));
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
  var off = btn('ghost danger', 'Desactivar y borrar', 'Borra todo el historial de este usuario en este equipo', function () {
    if (off.dataset.sure !== '1') { off.dataset.sure = '1'; off.textContent = '¿Borrar todo el historial?'; setTimeout(function () { if (off.isConnected) { off.dataset.sure = ''; off.textContent = 'Desactivar y borrar'; } }, 4000); return; }
    disable(id); toast('Historial borrado'); fillSet(s);
  });
  s.appendChild(off);
}
try { new MutationObserver(settingsSec).observe(document.body, { childList: true }); } catch (e) { }

window.EndoPrevio = { _pin: _pin, _rekey: _rekey, isOn: isOn, isOpen: isOpen, enable: enable, open: openWith, disable: disable, measures: measures, parse: parse, compare: compare, saveCurrent: saveCurrent, pastePanel: openPaste, lock: function () { M = null; OLDK = false; PASTED = null; try { draw(true); } catch (e) { } } };
