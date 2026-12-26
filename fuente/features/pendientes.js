/* ===== pendientes.js — Biopsias pendientes =====
   La histología llega días después del examen. Al copiar o imprimir un informe con frascos se guarda ese examen (lo justo:
   valores y hallazgos, frascos y datos del paciente) dentro del historial CIFRADO de previo.js (misma clave de 4-8 dígitos,
   mismo archivo cifrado; nada queda legible). Cuando llega el resultado se abre al paciente desde la lista, se marca por
   frasco con el mismo diálogo «Resultado AP» (patologia.js) y salen el control definitivo y la carta, SIN tocar el informe
   que esté en pantalla. Se cierra con «Paciente avisado» y a los 30 días de cerrada se borra.
   Datos: EndoPrevio.data().bx = { rid: { id, f (AAAA-MM-DD), x, p (paciente), s (examen), ap: { fr, carta }, av (fecha de aviso) } } */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KPREF = 'endoinforme.v1.pendientes', KREG = 'endoinforme.v1.registro', KEEP_OK = 30, KEEP_MAX = 5 * 366;
var TIT = { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + colonoscopia' };
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6.2L5.4 17a2.7 2.7 0 0 0 2.4 4h8.4a2.7 2.7 0 0 0 2.4-4L14 9.2V3"/><path d="M7.5 14.5h9"/></svg>';
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; if (fn) b.addEventListener('click', fn); return b; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function arr(x) { return Array.isArray(x) ? x : []; }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function PV() { return window.EndoPrevio || null; }
function AC() { return window.EndoAcceso || null; }
function uid() { try { return (AC() && AC().activeId()) || ''; } catch (e) { return ''; } }
function isOn() { var id = uid(); return !!(id && PV() && PV().isOn(id)); }
function box() { var d = PV() && PV().data(); if (!d) return null; if (!d.bx || typeof d.bx !== 'object') d.bx = {}; return d.bx; }
function pad(n) { return ('0' + n).slice(-2); }
function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function dias(f) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); if (!m) return 0; var h = new Date(); return Math.max(0, Math.round((new Date(h.getFullYear(), h.getMonth(), h.getDate(), 12) - new Date(+m[1], +m[2] - 1, +m[3], 12)) / 864e5)); }
function dmy(f) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
function isoOf(t) { var m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})$/.exec(String(t || '').trim()); if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > new Date(+m[3], +m[2], 0).getDate()) return ''; var f = (m[3].length < 3 ? '20' : '') + m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]); return f <= iso(new Date()) ? f : ''; }
function plazo() { try { var p = JSON.parse(localStorage.getItem(KPREF) || '{}'); return [15, 21, 30, 45].indexOf(p.dias) >= 0 ? p.dias : 30; } catch (e) { return 30; } }
function setPlazo(n) { try { localStorage.setItem(KPREF, JSON.stringify({ dias: n })); } catch (e) { } }

// ---------- guardar el examen al copiar o imprimir ----------
function slim(s) {
  var o = { _rid: s._rid, exam: s.exam, sections: {}, frascos: arr(s.frascos).filter(function (f) { return has(f.sitio); }).map(clone) };
  Object.keys(s.sections || {}).forEach(function (k) {
    var q = s.sections[k] || {};
    o.sections[k] = { v: clone(q.v || {}), findings: arr(q.findings).map(function (f) { return { uid: f.uid, fid: f.fid, v: clone(f.v || {}) }; }) };
  });
  return o;
}
function nFrOf(rid) { // frascos que de verdad salieron en el informe («BIOPSIAS: No» = 0)
  try { var L = JSON.parse(localStorage.getItem(KREG) || '[]'), n = 0; arr(L).forEach(function (r) { if (r && r.id === rid) n = +r.nFr || 0; }); return n; } catch (e) { return 0; }
}
var wait = ''; // informe copiado con el historial cerrado: se guarda al abrirlo, si sigue en pantalla
function saveCurrent() {
  var s = U.state(); wait = ''; if (!s || !s._rid || !isOn()) return;
  var n = nFrOf(s._rid), B = box();
  if (!B) { if (n) { wait = s._rid; toast('Ingresa tu clave en «Biopsias pendientes» (inicio) para guardar el seguimiento de este examen', 7000); } return; }
  var old = B[s._rid];
  if (!n) { if (old) { delete B[s._rid]; PV().persist(); } return; }
  var p = U.patient ? U.patient() : {};
  if (!has(p.nombre) && !has(p.rut)) { if (!old) toast('Biopsias sin seguimiento: falta el nombre o el RUT del paciente', 6000); return; }
  B[s._rid] = { id: s._rid, f: isoOf(p.fecha) || (old && old.f) || iso(new Date()), x: s.exam, p: { nombre: String(p.nombre || '').trim(), rut: String(p.rut || '').trim(), edad: String(p.edad || '').trim(), fecha: String(p.fecha || '').trim(), nexam: String(p.nexam || '').trim() }, s: slim(s), ap: (old && old.ap) || { fr: {} }, av: (old && old.av) || '' };
  var live = window.EndoPAT && EndoPAT._mem ? EndoPAT._mem() : null; // resultado ya ingresado en el informe en pantalla
  if (live && live.rid === s._rid && live.fr && Object.keys(live.fr).length) B[s._rid].ap.fr = clone(live.fr);
  PV().persist(); homeBtn(true);
}
document.addEventListener('endo:registrado', function () { try { saveCurrent(); } catch (e) { console.error('pendientes', e); } });
document.addEventListener('endo:historial', function () {
  try { var s = U.state(); if (wait && s && s._rid === wait) { PV().saveCurrent(); saveCurrent(); } wait = ''; homeBtn(true); if (cur) cur.draw(); } catch (e) { console.error('pendientes', e); }
});
// borra lo cerrado hace más de 30 días y lo de más de 5 años (previo.js lo llama al abrir)
function purge(d) {
  var B = d && d.bx, ch = false; if (!B || typeof B !== 'object') return false;
  Object.keys(B).forEach(function (k) { var e = B[k]; if (!e || !e.s || !e.p || (e.av && dias(e.av) > KEEP_OK) || dias(e.f) > KEEP_MAX) { delete B[k]; ch = true; } });
  return ch;
}

// ---------- estado de cada examen ----------
function ctx(e) { if (!e.ap) e.ap = { fr: {} }; if (!e.ap.fr) e.ap.fr = {}; e.ap.rid = e.id; e.ap.notas = e.ap.notas || {}; return { s: e.s, p: e.ap, pt: e.p, save: function () { PV().persist(); } }; }
function info(e) {
  var F = arr(e.s.frascos), n = F.filter(function (f) { return EndoPAT.filled((e.ap && e.ap.fr || {})[f.uid]); }).length, imp = false;
  Object.keys((e.ap && e.ap.fr) || {}).forEach(function (k) { if (EndoPAT.importante(e.ap.fr[k])) imp = true; });
  return { F: F, n: n, st: e.av ? 'ok' : n >= F.length && n ? 'res' : 'pend', imp: imp, d: dias(e.f) };
}
function list() { var B = box(); return B ? Object.keys(B).map(function (k) { return { e: B[k], i: info(B[k]) }; }) : []; }
function counts() { var L = list(), c = { pend: 0, res: 0, late: 0 }, lim = plazo(); L.forEach(function (x) { if (x.i.st === 'pend') { c.pend++; if (x.i.d > lim) c.late++; } else if (x.i.st === 'res') c.res++; }); return c; }

// ---------- panel ----------
var cur = null, tab = 'pend', q = '';
function openResult(e) {
  var s = U.state();
  if (cur) cur.close();
  if (s && s._rid === e.id && !document.querySelector('#home:not(.out)')) { EndoPAT.resultado(); return; } // es el informe en pantalla
  var c = ctx(e); c.back = function () { EndoPAT.dropLive(e.id); if (PV().data()) { PV().persist(); open(); } };
  EndoPAT.openSaved(c);
}
function open() {
  if (cur) return;
  var prevF = document.activeElement, ov = mk('div', 'calov bpov'), bx = mk('div', 'calbox bpbox');
  bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-modal', 'true'); bx.setAttribute('aria-label', 'Biopsias pendientes'); ov.appendChild(bx);
  var close = function () { if (!cur) return; cur = null; window.removeEventListener('keydown', key, true); ov.remove(); homeBtn(true); try { if (prevF && prevF.isConnected) prevF.focus({ preventScroll: true }); } catch (e) { } };
  var key = function (e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(bx.querySelectorAll('button,select,input'), function (x) { return !x.disabled && x.offsetParent !== null; }), i = f.indexOf(document.activeElement);
      if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    }
    if (!bx.contains(e.target) || e.ctrlKey || e.metaKey) e.stopPropagation(); // los atajos del editor no actúan detrás
  };
  bx.addEventListener('keydown', function (e) { e.stopPropagation(); });
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
  window.addEventListener('keydown', key, true);
  cur = { close: close, draw: draw };
  document.body.appendChild(ov); draw();
  setTimeout(function () { var f = bx.querySelector('input,.bprow .btn') || bx.querySelector('button'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { } }, 40);

  function head() {
    var hd = mk('div', 'calhd'), ic = mk('div', 'calic'); ic.innerHTML = ICO.replace(/"16"/g, '"22"'); hd.appendChild(ic);
    var t = mk('div', 'calht'); t.appendChild(mk('h2', null, 'Biopsias pendientes')); t.appendChild(mk('p', null, 'Exámenes con frascos enviados a patología, cifrados con tu clave en este equipo')); hd.appendChild(t);
    var x = mk('button', 'btn ghost calx', '✕'); x.type = 'button'; x.title = 'Cerrar (Esc)'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = close; hd.appendChild(x); return hd;
  }
  function pin(txt, label, fn) {
    var f = mk('form', 'bpgate'), i = mk('input', 'xppin'), b = btn('primary', label);
    f.appendChild(mk('p', null, txt)); i.type = 'password'; i.inputMode = 'numeric'; i.autocomplete = 'off'; i.maxLength = 8; i.placeholder = 'tu clave'; i.setAttribute('aria-label', 'Tu clave');
    b.type = 'submit'; f.appendChild(i); f.appendChild(b);
    f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value; i.value = ''; fn(v); }); return f;
  }
  function draw() {
    if (!cur) return; bx.innerHTML = ''; bx.appendChild(head());
    var id = uid(), A = AC();
    if (!window.crypto || !window.crypto.subtle) { bx.appendChild(mk('div', 'bpgate', 'Requiere abrir EndoInforme desde la app de escritorio o la web (https).')); return; }
    if (!id || !A.hasPin(id)) { var g = mk('div', 'bpgate'); g.appendChild(mk('p', null, 'Los datos se cifran con tu clave personal. Créala primero en Ajustes › Mi clave de acceso.')); g.appendChild(btn('primary', 'Abrir Ajustes', '', function () { close(); U.openSettings('usr'); })); bx.appendChild(g); return; }
    if (!isOn()) {
      bx.appendChild(pin('Al copiar o imprimir un informe con frascos, el paciente queda en esta lista hasta que llegue el resultado. Se activa junto con el historial de exámenes anteriores: todo queda cifrado con tu clave, solo en este equipo. Si olvidas la clave, no se puede recuperar.', 'Activar', function (v) {
        if (!A.checkUser(id, v)) { toast('Clave incorrecta'); return; }
        PV().enable(id, v).then(function (ok) { if (ok) { toast('Seguimiento de biopsias activado'); try { var s = U.state(); if (s && nFrOf(s._rid)) { PV().saveCurrent(); saveCurrent(); } } catch (e) { } draw(); } }, function () { toast('No se pudo activar en este navegador'); });
      })); return;
    }
    if (!box()) { bx.appendChild(pin('🔒 Lista cifrada: ingresa tu clave para abrirla.', 'Abrir', function (v) { PV().unlock(id, v).then(function (ok) { if (ok) draw(); }); })); setTimeout(function () { var i = bx.querySelector('.xppin'); if (i) i.focus(); }, 20); return; }
    var L = list(), lim = plazo(), by = function (s) { return L.filter(function (x) { return x.i.st === s; }); }, T = [['pend', 'Esperando resultado'], ['res', 'Por avisar al paciente'], ['ok', 'Cerradas']];
    var fb = mk('div', 'calfb'), seg = mk('div', 'calseg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Estado');
    T.forEach(function (t) { var b = mk('button', tab === t[0] ? 'on' : '', t[1] + ' · ' + by(t[0]).length); b.type = 'button'; b.setAttribute('aria-pressed', tab === t[0] ? 'true' : 'false'); b.onclick = function () { tab = t[0]; draw(); }; seg.appendChild(b); });
    fb.appendChild(seg);
    var se = mk('input', 'bpq'); se.type = 'search'; se.placeholder = 'Buscar nombre, RUT o frasco'; se.setAttribute('aria-label', 'Buscar'); se.value = q; se.oninput = function () { q = se.value; rows(); }; fb.appendChild(se);
    var lb = mk('label', 'bplim', 'Atrasada a los '), sl = mk('select'); [15, 21, 30, 45].forEach(function (n) { var o = mk('option', null, n + ' días'); o.value = n; sl.appendChild(o); }); sl.value = lim; sl.onchange = function () { setPlazo(+sl.value); draw(); }; lb.appendChild(sl); fb.appendChild(lb);
    bx.appendChild(fb);
    var body = mk('div', 'bplist'); bx.appendChild(body); rows();
    bx.appendChild(mk('p', 'bpnote', 'Las cerradas se borran solas a los ' + KEEP_OK + ' días. La lista no se comparte entre equipos ni entre usuarios.'));
    function rows() {
      body.innerHTML = '';
      var k = norm(q).trim(), kr = k.replace(/[^0-9k]/g, ''), R = k ? L : by(tab); // al buscar, en todos los estados
      if (k) R = R.filter(function (x) { return norm([x.e.p.nombre, x.e.p.nexam].concat(x.i.F.map(function (f) { return f.sitio; })).join(' ')).indexOf(k) >= 0 || (kr.length >= 3 && /^[\d.\-k\s]+$/.test(k) && x.e.p.rut.toLowerCase().replace(/[^0-9k]/g, '').indexOf(kr) >= 0); });
      R.sort(function (a, b) { return tab === 'ok' && !k ? String(b.e.av).localeCompare(String(a.e.av)) : (b.i.imp ? 1 : 0) - (a.i.imp ? 1 : 0) || String(a.e.f).localeCompare(String(b.e.f)); });
      if (!R.length) { body.appendChild(mk('div', 'bpempty', k ? 'Nada coincide con «' + q.trim() + '».' : { pend: 'No hay biopsias esperando resultado. Los informes con frascos llegan aquí al copiarlos o imprimirlos.', res: 'Nadie por avisar.', ok: 'Aún no hay biopsias cerradas.' }[tab])); return; }
      R.forEach(function (x) { body.appendChild(row(x.e, x.i, lim)); });
    }
  }
  function row(e, i, lim) {
    var late = i.st === 'pend' && i.d > lim, r = mk('div', 'bprow' + (late ? ' late' : '') + (i.imp && i.st !== 'ok' ? ' imp' : '')); r.setAttribute('data-id', e.id);
    var m = mk('div', 'bpm'), h = mk('div', 'bph'); h.appendChild(mk('b', null, e.p.nombre || 'Sin nombre')); if (has(e.p.rut)) h.appendChild(mk('span', null, e.p.rut));
    h.appendChild(mk('span', 'bpd', i.st === 'ok' ? '✓ Avisado el ' + dmy(e.av) : i.st === 'res' ? 'Falta avisar' : i.d === 0 ? 'Hoy' : 'Hace ' + pl(i.d, 'día', 'días') + (late ? ' sin resultado' : '')));
    if (i.imp) h.appendChild(mk('span', 'bpimp', 'Resultado importante')); m.appendChild(h);
    m.appendChild(mk('div', 'bpx', (TIT[e.x] || 'Examen') + ' del ' + dmy(e.f) + ' · ' + i.F.map(function (f, j) { return (j + 1) + ') ' + f.sitio; }).join(' · ')));
    if (i.n) { if (i.st === 'pend') m.appendChild(mk('div', 'bpx', 'Resultado en ' + i.n + ' de ' + pl(i.F.length, 'frasco', 'frascos'))); EndoPAT.savedCtl(ctx(e)).forEach(function (l) { m.appendChild(mk('div', 'bpc', l)); }); }
    r.appendChild(m);
    var a = mk('div', 'bpa');
    a.appendChild(btn(i.st === 'pend' ? 'primary' : '', i.n ? 'Resultado y carta' : 'Ingresar resultado', 'Marca la histología por frasco; salen el control y la carta al paciente', function () { openResult(e); }));
    if (i.st === 'ok') a.appendChild(btn('ghost', 'Reabrir', '', function () { e.av = ''; PV().persist(); draw(); }));
    else if (i.n) { var av = btn(i.st === 'res' ? 'primary' : 'ghost', '✓ Paciente avisado', 'Cierra el seguimiento', function () { if (i.st === 'pend' && !sure(av, '¿Cerrar? Faltan frascos')) return; e.av = iso(new Date()); PV().persist(); toast('Seguimiento cerrado'); draw(); }); a.appendChild(av); }
    var x = btn('ghost danger', 'Quitar', 'Borra este examen de la lista', function () { if (!sure(x, '¿Quitar de la lista?')) return; var B = box(); if (B) { delete B[e.id]; PV().persist(); } draw(); }); a.appendChild(x);
    r.appendChild(a); return r;
  }
  function sure(b, t) { if (b.dataset.sure) return true; var o = b.textContent; b.dataset.sure = '1'; b.textContent = t; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = o; } }, 4000); return false; }
}

// ---------- entradas: inicio y tarjeta Biopsias ----------
function used() { try { return arr(JSON.parse(localStorage.getItem(KREG) || '[]')).some(function (r) { return r && +r.nFr > 0; }); } catch (e) { return false; } }
function homeBtn(force) {
  var hin = document.querySelector('#home .hin'); if (!hin) return;
  var old = hin.querySelector('.bphome'); if (old && !force) return; if (old) old.remove();
  if (!hin.getAttribute('data-bp')) hin.setAttribute('data-bp', '1'); else if (!force) return;
  var on = isOn(); if (!on && !used()) return;
  var o = on && box(), c = o ? counts() : null;
  var b = mk('button', 'calhome bphome' + (c && c.late ? ' late' : '')); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Biopsias pendientes'));
  b.appendChild(mk('small', null, !on ? 'activar seguimiento' : !o ? '🔒 abrir con tu clave' : c.late ? c.late + ' con más de ' + plazo() + ' días' : c.pend + c.res ? [c.pend ? c.pend + ' esperando' : '', c.res ? c.res + ' por avisar' : ''].filter(Boolean).join(' · ') : 'al día'));
  b.onclick = open; var ask = c && (c.late || c.res), grid = hin.querySelector('.hgrid'); // con algo por hacer sube bajo el título; si no, queda abajo
  if (ask && grid) { b.classList.add('top'); hin.insertBefore(b, grid); return; }
  hin.insertBefore(b, hin.querySelector('.calhome:not(.bphome)') || hin.querySelector('.hfoot') || null);
}
var tm = 0; new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; homeBtn(); }, 40); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('endo:desbloqueo', function () { setTimeout(function () { homeBtn(true); }, 50); });

window.EndoPend = {
  on: isOn, open: open, close: function () { try { if (window.EndoPAT) EndoPAT.shut(); } catch (e) { } if (cur) cur.close(); q = ''; wait = ''; homeBtn(true); setTimeout(function () { homeBtn(true); }, 0); }, list: list, counts: counts, openResult: function (id) { var B = box(); if (B && B[id]) openResult(B[id]); }, _purge: purge,
  has: function (rid) { var B = box(); return !!(B && B[rid]); },
  apOf: function (rid) { var B = box(); return B && B[rid] && B[rid].ap && B[rid].ap.fr ? clone(B[rid].ap.fr) : null; },
  isoOf: isoOf, sync: function (rid, fr) { var B = box(); if (B && B[rid]) { B[rid].ap.fr = clone(fr); PV().persist(); } }
};
