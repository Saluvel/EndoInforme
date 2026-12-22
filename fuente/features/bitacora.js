/* ===== bitacora.js — Bitácora de procedimientos y tiempo por informe =====
   · Rol (solo / supervisado / observador) y tutor de cada examen: barra de una línea sobre el editor, recuerda lo último usado.
   · Al copiar o imprimir, core.js (regRecord) llama a extend(): agrega al registro local rol, tutor, procedimientos y minutos.
     Nada de esto va en el informe y NUNCA guarda datos del paciente (ni nombre, ni RUT, ni texto libre).
   · El tiempo es tiempo activo: suma los lapsos entre acciones de hasta 60 s en el editor; las pausas largas no cuentan.
     Los exámenes hechos con «Modo sala» se cuentan aparte (ahí el informe se llena durante el examen).
   Datos: endoinforme.v1.bitacora = { u: { usuario: { on, rol, tutor, base } }, rec: { rid: { rol, tutor } }, tutores: [], t: { rid: ms }, sala: { rid: 1 } } */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KB = 'endoinforme.v1.bitacora', KREG = 'endoinforme.v1.registro', GAP = 60000, NREC = 12;
var ROL = [['solo', 'Solo'], ['sup', 'Supervisado'], ['obs', 'Observador']];
var PROC = [['polip', 'Polipectomía'], ['emr', 'Mucosectomía (EMR)'], ['esd', 'Disección submucosa (ESD)'], ['hemo', 'Hemostasia no variceal'], ['varices', 'Terapia de várices'], ['dil', 'Dilatación'], ['ce', 'Extracción de cuerpo extraño'],
  ['peg', 'Gastrostomía (GEP) y recambios'], ['sny', 'Sonda nasoyeyunal / nasogástrica'], ['stent', 'Prótesis (stent)'], ['otros', 'Otra terapéutica']];
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v17H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 21.5A2.5 2.5 0 0 0 7.5 22H19v-3M9 7h6M9 11h4"/></svg>';
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function toast(m) { try { U.rapido.toast(m); } catch (e) { } }
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
function lab(L, k) { for (var i = 0; i < L.length; i++) if (L[i][0] === k) return L[i][1]; return ''; }
function num(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }
function load() { var d; try { d = obj(JSON.parse(localStorage.getItem(KB) || '{}')); } catch (e) { d = {}; } d.u = obj(d.u); d.rec = obj(d.rec); d.t = obj(d.t); d.sala = obj(d.sala); if (!Array.isArray(d.tutores)) d.tutores = []; return d; }
function save(d) { ['rec', 't', 'sala'].forEach(function (k) { var K = Object.keys(d[k]); K.slice(0, Math.max(0, K.length - NREC)).forEach(function (x) { delete d[k][x]; }); }); try { localStorage.setItem(KB, JSON.stringify(d)); } catch (e) { } }
function uid() { try { return (window.EndoAcceso && window.EndoAcceso.activeId()) || 'local'; } catch (e) { return 'local'; } }
function me(d) { var id = uid(); if (!d.u[id]) d.u[id] = { on: false, rol: 'sup', tutor: '' }; return d.u[id]; }
function rid() { var s = U.state(); return s ? s._rid : ''; }
function reg() { try { var a = JSON.parse(localStorage.getItem(KREG) || '[]'); return Array.isArray(a) ? a.filter(function (r) { return r && typeof r === 'object' && !Array.isArray(r); }) : []; } catch (e) { return []; } }
function setReg(id, fn) { var a = reg(), ok = false; a.forEach(function (r) { if (r.id === id) { fn(r); ok = true; } }); if (ok) try { localStorage.setItem(KREG, JSON.stringify(a)); } catch (e) { } return ok; }

// ---------- tiempo activo ----------
var T = { id: '', ms: 0, last: 0, sala: false, saved: 0 };
function tick() {
  var now = Date.now(), id = rid(); if (!id) return;
  var sala = !!(U.sala && U.sala.isOpen());
  if (id !== T.id) { flush(); var d = load(); T = { id: id, ms: +d.t[id] || 0, last: 0, sala: !!d.sala[id], saved: +d.t[id] || 0 }; }
  if (sala) T.sala = true;
  if (sala || document.hidden || document.querySelector('.calov') || document.querySelector('#home:not(.out)')) { T.last = 0; return; } // en inicio, sala o paneles no se cuenta
  if (T.last && now - T.last <= GAP) T.ms += now - T.last;
  T.last = now; if (T.ms - T.saved > 30000) flush();
}
function flush() { if (!T.id || (T.ms === T.saved && !T.sala)) return; var d = load(); if (d.t[T.id] === T.ms && !!d.sala[T.id] === T.sala) return; delete d.t[T.id]; d.t[T.id] = T.ms; if (T.sala) { delete d.sala[T.id]; d.sala[T.id] = 1; } save(d); T.saved = T.ms; }
['pointerdown', 'keydown', 'input', 'wheel'].forEach(function (n) { window.addEventListener(n, tick, { capture: true, passive: true }); });
var mv = 0; window.addEventListener('pointermove', function () { var n = Date.now(); if (n - mv > 2000) { mv = n; tick(); } }, { capture: true, passive: true });
document.addEventListener('endo:refresh', tick); window.addEventListener('pagehide', flush);

// ---------- procedimientos a partir de los valores visibles ----------
function procs(FS, nFr) {
  var p = {}, add = function (k) { p[k] = true; };
  var res = function (x) { x = String(x || ''); if (!x || x === 'no' || /^(bx|bxm|bob|biopsias.*|sin intervención)$/.test(x)) return; if (/^ESD$/i.test(x)) add('esd'); else if (/EMR/i.test(x)) add('emr'); else if (/^(APC)$/i.test(x)) add('hemo'); else add('polip'); };
  FS.forEach(function (f) {
    var v = f.v || {}, id = f.fid, some = function (x) { return Array.isArray(x) ? x.filter(function (y) { return has(y) && y !== 'no' && y !== 'ninguno'; }) : has(x) && x !== 'no' && x !== 'ninguno' ? [x] : []; };
    if (id === 'col_polipo' || id === 'col_polipos_mult') res(v.reseccion);
    else if (/^col_/.test(id) && v.rec_tto) res(v.rec_tto);
    else if (/^(col_|eii_displasia)/.test(id) && v.manejo && /^(EMR|EMRp|UEMR|ESD|polipectomía|resección.*)$/.test(v.manejo)) res(v.manejo);
    else if (/^les_/.test(id)) res(v.tx);
    else if (id === 'hem_varices_eso' || id === 'hem_varices_gas') { var t = some(v.txv).concat(some(v.txg)); if (t.length) add('varices'); if (t.indexOf('protesis') >= 0) add('stent'); }
    else if (/^hem_/.test(id)) { if (some(v.tx).length) add('hemo'); }
    else if (/^tx_apc/.test(id)) add('hemo');
    else if (/^tx_dilatacion/.test(id)) add('dil');
    else if (id === 'tx_cuerpo_extrano') add('ce');
    else if (id === 'cb_cuerpo_extrano' || id === 'x_ce_gastroduodenal' || id === 'x_anisakiasis') { if (has(v.extr) && !/^no/.test(v.extr)) add('ce'); }
    else if (id === 'eso_cuerpo_extrano') { if (has(v.manejo) && v.manejo !== 'no') add('ce'); }
    else if (id === 'tx_gep' || id === 'tx_recambio_sonda') add('peg');
    else if (id === 'tx_sny') add('sny');
    else if (/^tx_stent/.test(id)) add('stent');
    else if (/^tx_(rfa|tmf|descompresion|botox)$/.test(id)) add('otros');
  });
  return PROC.map(function (x) { return x[0]; }).filter(function (k) { return p[k]; });
}
function extend(r, FS) {
  tick(); flush();
  var d = load(), u = me(d), old = d.rec[r.id];
  if (u.on || old) { var o = old || { rol: u.rol, tutor: u.tutor }; r.rol = o.rol; r.rolTxt = lab(ROL, o.rol); r.tutor = o.rol === 'solo' ? '' : o.tutor || ''; delete d.rec[r.id]; d.rec[r.id] = o; save(d); }
  r.proc = procs(FS || [], r.nFr); r.procTxt = r.proc.map(function (k) { return lab(PROC, k); }).join('; ');
  if (T.id === r.id) { if (T.sala) r.tSala = 1; else if (T.ms > 0) r.tInf = Math.max(0.1, Math.round(T.ms / 6000) / 10); }
}

// ---------- barra del editor ----------
function current(d) { var u = me(d), o = d.rec[rid()]; return { rol: o ? o.rol : u.rol, tutor: o ? o.tutor || '' : u.tutor || '' }; }
function change(k, v) { // cambia el examen en pantalla y queda como lo último usado
  var d = load(), u = me(d), c = current(d), id = rid(); c[k] = v; u.rol = c.rol; u.tutor = c.tutor; delete d.rec[id]; d.rec[id] = c;
  if (k === 'tutor') addTutor(d, v); save(d);
  setReg(id, function (r) { r.rol = c.rol; r.rolTxt = lab(ROL, c.rol); r.tutor = c.rol === 'solo' ? '' : c.tutor; });
}
function addTutor(d, v) { if (has(v)) d.tutores = [v].concat(d.tutores.filter(function (x) { return norm(x) !== norm(v); })).slice(0, 25); }
function roles(val, fn) {
  var s = mk('div', 'btseg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Rol en el examen');
  ROL.forEach(function (x) { var b = mk('button', val === x[0] ? 'on' : '', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', val === x[0] ? 'true' : 'false'); b.onclick = function () { fn(x[0]); }; s.appendChild(b); }); return s;
}
function tutorIn(val, fn) {
  var i = mk('input', 'bttut'); i.type = 'text'; i.value = val; i.placeholder = 'Tutor'; i.setAttribute('aria-label', 'Tutor'); i.maxLength = 60; i.autocomplete = 'off'; i.setAttribute('list', 'bttutores');
  var dl = document.getElementById('bttutores'); if (!dl) { dl = mk('datalist'); dl.id = 'bttutores'; document.body.appendChild(dl); }
  dl.innerHTML = ''; load().tutores.forEach(function (t) { var o = mk('option'); o.value = t; dl.appendChild(o); });
  i.addEventListener('change', function () { fn(i.value.trim()); }); i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); return i;
}
function bar() {
  var ed = document.getElementById('ed'), d = load(), on = me(d).on, b = document.querySelector('.btbar'); if (!ed) return;
  if (!on) { if (b) b.remove(); return; }
  var c = current(d), sig = rid() + '|' + c.rol + '|' + c.tutor; if (b && b.parentNode === ed && b.getAttribute('data-sig') === sig) return;
  if (b && b.contains(document.activeElement) && b.getAttribute('data-sig').split('|')[0] === rid() && document.activeElement.tagName === 'INPUT') return;
  if (b) b.remove(); b = mk('div', 'btbar'); b.setAttribute('data-sig', sig); b.appendChild(mk('span', 'btl', 'Mi rol')); b.title = 'Bitácora: no aparece en el informe';
  b.appendChild(roles(c.rol, function (v) { change('rol', v); bar(); }));
  if (c.rol !== 'solo') b.appendChild(tutorIn(c.tutor, function (v) { change('tutor', v); bar(); }));
  ed.insertBefore(b, ed.firstChild);
}

// ---------- panel ----------
function endo(r) { return norm(String(r.endo || '').split(/\s+[·—–|]\s+|\s+-\s+|,\s+/)[0]); }
function mine() { var f = ''; try { f = (U.hoja && U.hoja.settings && U.hoja.settings().firma) || ''; } catch (e) { } return endo({ endo: f }); }
function cutoff(m) { if (m === 'all') return ''; var d = new Date(); d.setMonth(d.getMonth() - m); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function rows(per, tut) {
  var k = mine(), c = cutoff(per); return reg().filter(function (r) { return (!k || !endo(r) || endo(r) === k) && (!c || String(r.fecha || '') >= c) && (!tut || norm(r.tutor) === norm(tut)); });
}
function table(L) {
  var F = [['EDA', function (r) { return (r.ex || []).indexOf('eda') >= 0; }, 1], ['Colonoscopia', function (r) { return (r.ex || []).indexOf('colono') >= 0; }, 1], ['Colonoscopia con intubación cecal', function (r) { return r.cecal === 'Sí'; }], ['Toma de biopsias', function (r) { return r.nFr > 0; }]]
    .concat(PROC.map(function (p) { return [p[1], function (r) { return (r.proc || []).indexOf(p[0]) >= 0; }]; }));
  return F.map(function (f) { var o = { n: f[0], solo: 0, sup: 0, obs: 0, sin: 0, tot: 0, main: !!f[2] }; L.forEach(function (r) { if (f[1](r)) { o[r.rol || 'sin']++; o.tot++; } }); return o; }).filter(function (o) { return o.tot || o.main; });
}
function median(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function times(L) { var t = L.filter(function (r) { return typeof r.tInf === 'number' && r.tInf > 0 && !r.tSala; }), by = function (e) { var a = t.filter(function (r) { return e === 'ambos' ? (r.ex || []).length > 1 : (r.ex || []).length === 1 && r.ex[0] === e; }).map(function (r) { return r.tInf; }); return { n: a.length, med: median(a) }; }; return { n: t.length, med: median(t.map(function (r) { return r.tInf; })), eda: by('eda'), colono: by('colono'), ambos: by('ambos'), sala: L.filter(function (r) { return r.tSala; }).length }; }
var COLS = [['fecha', 'Fecha'], ['examen', 'Examen'], ['rolTxt', 'Rol'], ['tutor', 'Tutor'], ['procTxt', 'Procedimientos'], ['nRes', 'N° lesiones resecadas'], ['nFr', 'N° frascos'], ['cecal', 'Intubación cecal'], ['retiro', 'Tiempo de retiro (min)'], ['bTot', 'Boston total'], ['tInf', 'Tiempo de informe (min)']];
function csv(L) {
  var cell = function (x) { var t = x == null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : String(x); if (typeof x !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[";\n\r\t]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return [COLS.map(function (c) { return cell(c[1]); }).join(';')].concat(L.map(function (r) { return COLS.map(function (c) { return cell(r[c[0]]); }).join(';'); })).join('\r\n');
}
function download(name, txt) { var a = mk('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
var cur = null, per = 12, tut = '', nShow = 8;
function open() {
  if (cur) return; tick(); flush(); nShow = 8; tut = '';
  var prevF = document.activeElement, ov = mk('div', 'calov btov'), bx = mk('div', 'calbox btbox'); bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-modal', 'true'); bx.setAttribute('aria-label', 'Mi bitácora'); ov.appendChild(bx);
  var close = function () { if (!cur) return; cur = null; window.removeEventListener('keydown', key, true); document.documentElement.classList.remove('calprint'); ov.remove(); bar(); homeBtn(true); try { if (prevF && prevF.isConnected) prevF.focus({ preventScroll: true }); } catch (e) { } };
  var key = function (e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if ((e.ctrlKey || e.metaKey) && /^p$/i.test(e.key)) { e.preventDefault(); e.stopPropagation(); printIt(); return; }
    if (e.key === 'Tab') { var f = Array.prototype.filter.call(bx.querySelectorAll('button,select,input'), function (x) { return !x.disabled && x.offsetParent !== null; }), i = f.indexOf(document.activeElement); if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
    if (!bx.contains(e.target) || e.ctrlKey || e.metaKey) e.stopPropagation();
  };
  bx.addEventListener('keydown', function (e) { e.stopPropagation(); }); ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); }); window.addEventListener('keydown', key, true);
  cur = { close: close }; document.body.appendChild(ov); draw(); setTimeout(function () { var x = bx.querySelector('button'); if (x) x.focus({ preventScroll: true }); }, 40);
  function printIt() { var h = document.documentElement, done = function () { h.classList.remove('calprint'); window.removeEventListener('afterprint', done); }; h.classList.add('calprint'); window.addEventListener('afterprint', done); setTimeout(function () { try { window.print(); } catch (e) { } setTimeout(done, 1500); }, 30); }
  function draw() {
    var d = load(), u = me(d), L = rows(per, tut), st = bx.scrollTop; bx.innerHTML = '';
    var hd = mk('div', 'calhd'), ic = mk('div', 'calic'); ic.innerHTML = ICO.replace(/"16"/g, '"22"'); hd.appendChild(ic); var t = mk('div', 'calht'); t.appendChild(mk('h2', null, 'Mi bitácora')); t.appendChild(mk('p', null, 'Procedimientos, rol y tiempo por informe. Sin datos de pacientes, solo en este equipo')); hd.appendChild(t);
    var x = mk('button', 'btn ghost calx', '✕'); x.type = 'button'; x.title = 'Cerrar (Esc)'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = close; hd.appendChild(x); bx.appendChild(hd);
    var perT = per === 'all' ? 'todo el registro' : 'últimos ' + per + ' meses', pr = mk('div', 'calpr'); pr.appendChild(mk('b', null, 'Bitácora de procedimientos endoscópicos')); var f = ''; try { f = U.hoja.settings().firma || ''; } catch (e) { }
    pr.appendChild(mk('span', null, [f, perT, tut ? 'Tutor: ' + tut : '', L.length + ' exámenes'].filter(Boolean).join(' · '))); bx.appendChild(pr);
    var onb = mk('div', 'bton' + (u.on ? ' on' : '')), ot = mk('span', null, u.on ? 'Rol y tutor activados: elígelos en la barra sobre el informe. Recuerda lo último que usaste.' : '¿Estás en formación? Activa el rol y el tutor de cada examen: aparece una barra de una línea sobre el informe.'); onb.appendChild(ot);
    onb.appendChild(btn(u.on ? 'ghost' : 'primary', u.on ? 'Desactivar' : 'Activar rol y tutor', '', function () { var d2 = load(); me(d2).on = !u.on; save(d2); draw(); bar(); })); bx.appendChild(onb);
    var fb = mk('div', 'calfb'), sg = mk('div', 'calseg'); [[3, '3 meses'], [12, '12 meses'], ['all', 'Todo']].forEach(function (p) { var b = mk('button', per === p[0] ? 'on' : '', p[1]); b.type = 'button'; b.setAttribute('aria-pressed', per === p[0] ? 'true' : 'false'); b.onclick = function () { per = p[0]; draw(); }; sg.appendChild(b); }); fb.appendChild(sg);
    var ts = {}; rows('all').forEach(function (r) { if (has(r.tutor)) ts[norm(r.tutor)] = r.tutor; });
    if (Object.keys(ts).length) { var se = mk('select', 'btsel'); se.setAttribute('aria-label', 'Tutor'); [''].concat(Object.keys(ts).map(function (k) { return ts[k]; }).sort()).forEach(function (v) { var o = mk('option', null, v || 'Todos los tutores'); o.value = v; se.appendChild(o); }); se.value = tut; se.onchange = function () { tut = se.value; draw(); }; fb.appendChild(se); }
    fb.appendChild(mk('span', 'calsp')); var e1 = btn('', 'Exportar Excel', 'Descarga la casuística (.csv) para abrir en Excel', function () { if (window.ENDO_ARTIFACT) { try { navigator.clipboard.writeText(csv(L)).then(function () { toast('Bitácora copiada'); }); } catch (e) { } return; } download('bitacora-endoscopia-' + new Date().toISOString().slice(0, 10) + '.csv', csv(L)); toast('Bitácora exportada: ' + L.length + ' exámenes'); }), e2 = btn('', 'Imprimir', '', printIt); e1.disabled = e2.disabled = !L.length; fb.appendChild(e1); fb.appendChild(e2); bx.appendChild(fb);
    if (!L.length) { bx.appendChild(mk('div', 'bpempty', 'Aún no hay exámenes en este período. Cada informe se anota solo al copiarlo o imprimirlo.')); return; }
    // tabla
    var R = table(L), sin = R.some(function (o) { return o.sin; }), C = [['solo', 'Solo'], ['sup', 'Supervisado'], ['obs', 'Observador']].concat(sin ? [['sin', 'Sin rol']] : []).concat([['tot', 'Total']]);
    var w = mk('div', 'bttw'), tb = mk('table', 'bttb'), tr = mk('tr'); tr.appendChild(mk('th', null, 'Procedimiento')); C.forEach(function (c) { var h = mk('th', null, c[1]); h.scope = 'col'; tr.appendChild(h); }); var th = mk('thead'); th.appendChild(tr); tb.appendChild(th); var bo = mk('tbody');
    R.forEach(function (o) { var q = mk('tr', o.main ? 'm' : ''), h = mk('th', null, o.n); h.scope = 'row'; q.appendChild(h); C.forEach(function (c) { q.appendChild(mk('td', (c[0] === 'tot' ? 't' : '') + (o[c[0]] ? '' : ' z'), String(o[c[0]] || '–'))); }); bo.appendChild(q); }); tb.appendChild(bo); w.appendChild(tb); bx.appendChild(w);
    bx.appendChild(mk('p', 'bpnote', 'Se cuentan exámenes con cada procedimiento, no maniobras. La terapéutica se anota desde esta versión; los exámenes anteriores solo suman como EDA o colonoscopia.'));
    // tiempo
    var q = times(L), tc = mk('div', 'bttime'); var big = mk('div', 'btbig'); big.appendChild(mk('b', null, q.n ? num(q.med) + ' min' : '—')); big.appendChild(mk('span', null, q.n ? 'por informe (mediana de ' + q.n + ')' : 'Tiempo por informe: se mide solo desde el próximo informe')); tc.appendChild(big);
    var ex = mk('div', 'btex'); [['eda', 'EDA'], ['colono', 'Colonoscopia'], ['ambos', 'Ambos']].forEach(function (k) { if (q[k[0]].n) ex.appendChild(mk('span', null, k[1] + ': ' + num(q[k[0]].med) + ' min (' + q[k[0]].n + ')')); }); if (q.sala) ex.appendChild(mk('span', null, q.sala + ' con Modo sala, aparte')); tc.appendChild(ex);
    var bl = mk('label', 'btbase', 'Antes me demoraba '), bi = mk('input'); bi.type = 'number'; bi.min = 1; bi.max = 60; bi.step = 'any'; bi.value = u.base || ''; bi.placeholder = '–'; bl.appendChild(bi); bl.appendChild(document.createTextNode(' min por informe')); bi.onchange = function () { var d2 = load(), v = parseFloat(bi.value); me(d2).base = v > 0 && v <= 60 ? v : 0; save(d2); draw(); }; tc.appendChild(bl);
    if (u.base && q.n) { var sv = u.base - q.med, tot = sv * q.n; tc.appendChild(mk('div', 'btsave' + (sv > 0 ? ' ok' : ''), sv > 0 ? 'Ahorro estimado: ' + num(sv) + ' min por informe · ' + (tot >= 60 ? num(tot / 60) + ' horas' : num(tot) + ' min') + ' en ' + q.n + (q.n === 1 ? ' informe' : ' informes') : 'Aún sin ahorro frente a tu tiempo anterior')); }
    tc.appendChild(mk('p', 'bpnote', 'Tiempo activo hasta copiar o imprimir; las pausas de más de 1 minuto no cuentan. El tiempo anterior es el que tú indicas.')); bx.appendChild(tc);
    // exámenes recientes, con rol y tutor corregibles
    var rc = mk('div', 'btrec'); rc.appendChild(mk('h3', null, 'Exámenes')); L.slice().reverse().sort(function (a, b) { return String(b.fecha || '').localeCompare(String(a.fecha || '')); }).slice(0, nShow).forEach(function (r) {
      var li = mk('div', 'btr'), m = mk('div', 'btrm'); m.appendChild(mk('b', null, String(r.fecha || '').split('-').reverse().join('-') + ' · ' + (r.examen || ''))); m.appendChild(mk('span', null, [r.procTxt, r.nFr ? r.nFr + (r.nFr === 1 ? ' frasco' : ' frascos') : '', r.tInf ? num(r.tInf) + ' min' : ''].filter(Boolean).join(' · ') || 'Diagnóstica')); li.appendChild(m);
      var s = mk('select', 'btsel'); s.setAttribute('aria-label', 'Rol'); [['', 'Sin rol']].concat(ROL).forEach(function (z) { var o = mk('option', null, z[1]); o.value = z[0]; s.appendChild(o); }); s.value = r.rol || '';
      var put = function (k, v) { setReg(r.id, function (y) { y[k] = v; if (k === 'rol') y.rolTxt = lab(ROL, v); if (y.rol === 'solo') y.tutor = ''; }); var d2 = load(); if (d2.rec[r.id] || r.id === rid()) { var y = reg().filter(function (z) { return z.id === r.id; })[0] || {}; if (y.rol) d2.rec[r.id] = { rol: y.rol, tutor: y.tutor || '' }; else delete d2.rec[r.id]; } if (k === 'tutor') addTutor(d2, v); save(d2); draw(); };
      s.onchange = function () { put('rol', s.value); }; li.appendChild(s); if (r.rol === 'sup' || r.rol === 'obs') li.appendChild(tutorIn(r.tutor || '', function (v) { put('tutor', v); })); rc.appendChild(li);
    });
    if (L.length > nShow) rc.appendChild(btn('ghost', 'Ver más (' + (L.length - nShow) + ')', '', function () { nShow += 25; draw(); })); bx.appendChild(rc); bx.scrollTop = st;
  }
}

// ---------- entradas ----------
function settingsRow() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.btset')) return;
    var s = mk('div', 'btset'), x = mk('span'); x.appendChild(mk('b', null, 'Mi bitácora')); x.appendChild(mk('small', null, 'Rol, tutor, procedimientos y tiempo por informe')); s.appendChild(x);
    s.appendChild(btn('', 'Abrir bitácora', '', function () { var o = m.closest('.ov'); if (o) o.remove(); open(); }));
    var ref = m.querySelector('.regp') || m.querySelector('.calset'); if (ref) ref.parentNode.insertBefore(s, ref); else m.appendChild(s);
  });
}
function homeBtn(force) {
  var hin = document.querySelector('#home .hin'); if (!hin || (hin.getAttribute('data-bt') && !force)) return; hin.setAttribute('data-bt', '1');
  var old = hin.querySelector('.bthome'), n = rows(12, '').length; if (old) old.remove(); if (!n && !me(load()).on) return;
  var b = mk('button', 'calhome bthome'); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Mi bitácora')); var q = times(rows(12, '')); b.appendChild(mk('small', null, q.n ? num(q.med) + ' min por informe' : n + (n === 1 ? ' examen' : ' exámenes'))); b.onclick = open;
  hin.insertBefore(b, hin.querySelector('.hfoot') || null);
}
var tm = 0; function inject() { tm = 0; settingsRow(); homeBtn(); bar(); }
new MutationObserver(function () { if (!tm) tm = setTimeout(inject, 30); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('endo:newreport', function () { setTimeout(bar, 0); }); document.addEventListener('endo:desbloqueo', function () { setTimeout(function () { bar(); homeBtn(true); }, 50); }); inject();
window.EndoBitacora = { extend: extend, open: open, close: function () { if (cur) cur.close(); }, rows: rows, table: table, times: times, csv: csv, procs: procs, _tick: tick, _time: function () { return { id: T.id, ms: T.ms, sala: T.sala }; } };
