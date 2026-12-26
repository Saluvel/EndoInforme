/* ===== patologia.js — Anatomía Patológica: solicitud, resultado y carta al paciente =====
   1) "📄 Solicitud AP" (tarjeta Biopsias, solo si hay frascos): hoja de solicitud imprimible (1 hoja) con membrete,
      datos del paciente, examen, indicación, sospecha clínica editable (prellenada con la conclusión), tabla de
      frascos con nota por frasco y recordatorio Sydney/OLGIM. Se imprime SOLO la solicitud (@page con nombre).
   2) "🔬 Resultado AP": resultado por frasco con chips según el sitio (colon, esófago, estómago, duodeno) + texto
      libre. Con eso modules/terapeutica.js (EndoPAT.summary) deja el intervalo de control DEFINITIVO, y se genera
      una carta al paciente (lenguaje simple) imprimible y copiable.
   Privacidad: vive en memoria, atado al informe actual (state._rid), como los datos del paciente; se borra con "Nuevo".
   Si el médico activó el historial cifrado, el resultado queda además en «Biopsias pendientes» (pendientes.js), cifrado.
   CTX: resultado de un paciente guardado. Mientras está abierto, este diálogo trabaja con ESE examen y nunca toca el
   informe que está en pantalla (live() vuelve al informe actual para todo lo que se llama desde fuera). */
var U = window.EndoUI, H = U && U.hoja; if (!U || !H) return;

function $(s, r) { return (r || document).querySelector(s); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, html, title, fn) { var b = mk('button', cls); b.type = 'button'; b.innerHTML = html; if (title) b.title = title; b.onclick = fn; return b; }
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function toast(m) { try { U.rapido.toast(m); } catch (e) { } }
var CTX = null; // { s: examen guardado, p: { rid, fr, sosp, notas, carta }, pt: paciente, save, back, done }
function st() { if (CTX) return CTX.s; try { return U.state(); } catch (e) { return null; } }
function withCtx(c, fn) { var o = CTX; CTX = c; try { return fn(); } finally { CTX = o; } }
function live(fn) { return withCtx(null, fn); }
var MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---------- memoria (atada al informe actual) ----------
var P = null;
function cur() {
  if (CTX) return CTX.p;
  var s = st(), rid = s && s._rid;
  if (!P || P.rid !== rid) P = { rid: rid, fr: (window.EndoPend && EndoPend.apOf(rid)) || {}, sosp: null, notas: {}, carta: null };
  return P;
}
document.addEventListener('endo:newreport', function () { P = null; if (!CTX) closeAll(); });
document.addEventListener('endo:otroid', function (e) { var d = e.detail || {}; if (P && P.rid === d.de) P.rid = d.a; }); // sigue a su informe
function frRes(f) { var p = cur(); return p.fr[f.uid] || (p.fr[f.uid] = { org: '', dx: [], eos: '', les: '', txt: '' }); }
// Texto libre que nombra un cáncer, displasia de alto grado o su sospecha. Ante la duda avisa: un aviso de más es
// inofensivo, uno de menos no. La negación («sin», «negativo para»…) vale solo si va antes y en la misma frase.
var MALO = /carcinom|cancer|malign|linfoma|sarcoma|melanoma|metasta|neoplasia(?! (intraepitelial )?(de )?bajo grado)|neoplasic|tumor|displasia (severa|grave|intensa|acentuada)|celulas (atipicas|discohesivas)|neuroendocrin|\bgist\b|\btne\b|\bnet\b|alto grado|anillo de sello|atipi(?!a (reactiva|regenerativa))|adenoca\b/;
var NIEGA = /\b(sin|ni|^ ?negativ[oa]s?|negativ[oa]s? (para|a|de|en)|ausencia de|ausentes?|libres? de|se descarta|no (se )?(observ|identific|evidenci|reconoc|hay|muestr|present|encuentr|detect|demuestr|apreci|contien|corresponde)\w*)\b/;
function alarma(t) {
  return norm(t).replace(/(helicobacter )?pylori|helicobacter/g, '.').replace(/\bno neoplasic\w*|(celulas|hiperplasia|marcadores) neuroendocrin\w*/g, '').split(/[.;:,\n]| con | pero | aunque /).some(function (s) {
    var m = MALO.exec(s); if (!m) return false;
    if (/\bno (\w+ ){0,3}descart/.test(s)) return true; // «no se puede descartar carcinoma»
    var pre = s.slice(0, m.index).replace(/\S*$/, '');
    // «no hay invasión en el adenocarcinoma»: niega la invasión, no el cáncer
    return /\b(en|del|el|la|dich[oa]|est[ea])( un| una)? $/.test(pre) || !NIEGA.test(pre);
  });
}
function importante(r) { return !!r && ((r.dx || []).some(function (x) { return x === 'ca' || x === 'dag' || x === 'b_dag'; }) || alarma(r.txt)); }
function completo(r) { return resFilled(r) && !pzFalta(r); } // pólipo por pólipo: cuenta solo cuando están todos
function resFilled(r) { return !!r && (r.dx.length > 0 || has(r.eos) || has(r.txt)); }

// ---------- frascos ----------
function frascos() { var s = st(); return s ? (s.frascos || []).filter(function (f) { return has(f.sitio); }) : []; }
function frIndex(f) { return frascos().indexOf(f) + 1; } // misma numeración que el informe (sin frascos vacíos)
function srcFinding(f) {
  var s = st(); if (!s || !f.src) return null; var u = String(f.src).split('#')[0], hit = null;
  Object.keys(s.sections).forEach(function (k) { (s.sections[k].findings || []).forEach(function (fi) { if (fi.uid === u) hit = { fid: fi.fid, v: fi.v, sec: k }; }); });
  return hit;
}
// la muestra viene de una resección (no de una biopsia con pinza de la lesión)
function resecado(f) {
  var fi = srcFinding(f), v = (fi && fi.v) || {};
  var x = [v.tx, v.reseccion, v.manejo].filter(function (y) { return typeof y === 'string' && has(y); }).join(' ');
  return fi ? /asa|pinza|emr|esd|mucosect|papil|resec|polipect/i.test(x) && !/^(no|bx)$/i.test(x.trim()) : /resec|mucosect|emr|esd|polipect/.test(norm(f.sitio));
}
// órgano del frasco según lo escrito (y el examen como respaldo)
function orgAuto(f) {
  var t = norm(f.sitio);
  if (/esofag|barrett|eosin|\beoe\b|union escamo|cardias/.test(t)) return 'eso';
  if (/duoden|bulbo|segunda porcion|\bd2\b|papila|ampoll|yeyun/.test(t)) return 'duo';
  if (/ileon|ileal|colon|recto|rectal|sigm|ciego|cecal|transverso|ascendente|descendente|angulo hepatico|angulo esplenico|anastomosis ileo|polipo de colon|valvula ileocecal|escalonad/.test(t)) return 'col';
  if (/antr|cuerpo|incisur|angul|gastr|fondo|sydney|estomago|pilor|curvatura/.test(t)) return 'est';
  if (f.ex === 'colono') return 'col';
  if (/polip|lst|lesion/.test(t)) { var s = st(); if (s && s.exam === 'colono') return 'col'; }
  // rótulo sin órgano (TNE, linfoma…): la sección del hallazgo de origen
  var src = srcFinding(f), SO = { esofago: 'eso', estomago: 'est', piloro: 'est', duodeno: 'duo', ileon: 'col', colon: 'col', recto: 'col' };
  if (src && SO[src.sec]) return SO[src.sec];
  return 'otro';
}
function orgOf(f) { var r = cur().fr[f.uid]; return (r && r.org) || orgAuto(f); }
var ORG = { col: 'Colon / recto / íleon', eso: 'Esófago', est: 'Estómago', duo: 'Duodeno', otro: 'Otro' };

// nota sugerida para el patólogo, según el sitio y la indicación
function defNota(f) {
  var t = norm(f.sitio), o = orgOf(f);
  if (o === 'eso' && /barrett/.test(t)) return 'Barrett: buscar metaplasia intestinal y grado de displasia.';
  var sf = srcFinding(f), sfid = sf ? sf.fid : '';
  if (/tne|neuroendocr/.test(t) || sfid === 'les_tne') return 'Tumor neuroendocrino: grado (Ki-67, índice mitótico) e inmunohistoquímica.';
  if (/linfoma/.test(t) || sfid === 'les_linfoma') return 'Descartar linfoma (inmunohistoquímica) y H. pylori.';
  if (o === 'eso' && (/eosin|\beoe\b/.test(t) || sfid === 'eso_eoe' || /eosin|disfagia|impact/.test(indicTxt()))) return 'Descartar EoE: contar eosinófilos/campo de gran aumento (pico).';
  // lesión, pólipo o úlcera gástrica: histología de la lesión (no protocolo Sydney)
  if (o === 'est' && !/sydney/.test(t) && /polip|lesion|neoplas|tumor|ulcer|adenom|resec|mucosect|emr|esd|\b0-i|masa|borrmann|submucos/.test(t)) return /ulcer/.test(t) ? 'Descartar neoplasia y H. pylori en bordes de la úlcera.' : (resecado(f) ? 'Tipo histológico, grado de displasia y bordes de resección.' : 'Tipo histológico y grado de displasia.');
  if (o === 'est' && /sydney|antr|cuerpo|incisur/.test(t)) return 'Sistema Sydney actualizado / OLGIM: H. pylori, atrofia y metaplasia intestinal (tipo).';
  if (o === 'duo') return 'Descartar enfermedad celíaca: linfocitos intraepiteliales/100 enterocitos y clasificación de Marsh-Oberhuber.';
  if (o === 'col' && /polip|lst|lesion|adenom|resec|mucosect/.test(t)) return (resecado(f) ? 'Tipo histológico, grado de displasia y bordes de resección.' : 'Tipo histológico y grado de displasia.');
  if (o === 'col' && /escalonad|colitis|eii|crohn|ulcer/.test(t + ' ' + indicTxt())) return 'Actividad inflamatoria, signos de cronicidad y displasia.';
  if (o === 'col' && /diarrea/.test(indicTxt())) return 'Descartar colitis microscópica (linfocítica / colágena).';
  return '';
}

// ---------- datos del informe ----------
function model() { try { return U.build(); } catch (e) { return { blocks: [] }; } }
function indicLines() {
  var out = [];
  model().blocks.forEach(function (b) { (b.header || []).forEach(function (l) { if (/^indicaci/i.test(l)) out.push(l.replace(/^indicaci[oó]n(es)?\s*:\s*/i, '').replace(/\.\s*$/, '')); }); });
  return out;
}
function indicTxt() { return norm(indicLines().join(' ')); }
function conclTxt() {
  var L = [];
  model().blocks.forEach(function (b) { (b.concl || []).forEach(function (c) { if (!c.off && has(c.text) && !/^normal:/.test(c.key || '')) L.push(c.text.replace(/\.\s*$/, '') + '.'); }); });
  return L.join(' ');
}
function examTitle() { return model().blocks.map(function (b) { return b.title; }).filter(has).join(' + ') || 'Endoscopia'; }
function examPlain() { var s = st(), e = s && s.exam; return e === 'colono' ? 'colonoscopia' : e === 'ambos' ? 'endoscopia digestiva alta y colonoscopia' : 'endoscopia digestiva alta'; }
function patient() {
  if (CTX) return CTX.pt;
  var m = $('.memb'), o = { nombre: '', rut: '', edad: '', fecha: '', nexam: '' }; if (!m) return o;
  var map = { 'Paciente': 'nombre', 'RUT / Ficha': 'rut', 'Edad': 'edad', 'Fecha': 'fecha', 'N° examen': 'nexam' };
  Array.prototype.forEach.call(m.querySelectorAll('input[aria-label]'), function (i) { var k = map[i.getAttribute('aria-label')]; if (k) o[k] = i.value.trim(); });
  return o;
}
function doctor() {
  var p = null;
  try { var s = JSON.parse(localStorage.getItem('endoinforme.v1.medicos') || 'null'); if (s && s.list && s.list.length) { p = s.list.filter(function (x) { return x.id === s.active; })[0] || s.list[0]; } } catch (e) { }
  if (p && has(p.nombre)) return { nombre: p.nombre, esp: p.esp || '', reg: p.reg || '', firma: p.firma || '' };
  var f = String((H.settings() || {}).firma || '').trim(), parts = f.split(/\s+·\s+/);
  return { nombre: parts[0] || '', esp: parts.slice(1).join(' · '), reg: '', firma: '' };
}
function fechaLarga(s) { var m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(String(s || '').trim()); return m ? (+m[1]) + ' de ' + MES[+m[2] - 1] + ' de ' + m[3] : (s || ''); }
function hoyLargo() { var d = new Date(); return d.getDate() + ' de ' + MES[d.getMonth()] + ' de ' + d.getFullYear(); }
function fechaExam() { var f = patient().fecha, m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(f || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(); }

// ---------- piezas comunes de la hoja ----------
function membrete(title) {
  var s = H.settings() || {}, w = mk('div', 'aphd');
  if (s.logo) { var i = mk('img', 'aplogo'); i.src = s.logo; i.alt = 'Logo'; w.appendChild(i); }
  var t = mk('div', 'apinst'); t.appendChild(mk('b', null, s.inst || 'Unidad de Endoscopia')); if (s.inst2) t.appendChild(mk('small', null, s.inst2)); w.appendChild(t);
  if (title) w.appendChild(mk('div', 'apttl', title));
  return w;
}
function firmaBlk() {
  var d = doctor(), w = mk('div', 'apsig');
  var im = mk('div', 'apsigimg'); if (d.firma) { var i = mk('img'); i.src = d.firma; i.alt = 'Firma'; im.appendChild(i); } w.appendChild(im);
  w.appendChild(mk('span', 'apsigline'));
  w.appendChild(mk('b', null, d.nombre || 'Médico endoscopista'));
  if (d.esp) w.appendChild(mk('small', null, d.esp));
  if (d.reg) w.appendChild(mk('small', null, /^(rut|reg|n°|nº|rnpi|sis)/i.test(d.reg) ? d.reg : 'RUT / Reg. ' + d.reg));
  return w;
}
function kv(k, v, cls) { var r = mk('div', 'apkv' + (cls ? ' ' + cls : '')); r.appendChild(mk('span', null, k)); r.appendChild(mk('b', null, v || '—')); return r; }
function editable(cls, txt, onIn, ph) { var d = mk('div', 'aped ' + (cls || '')); d.contentEditable = 'true'; d.spellcheck = true; d.textContent = txt || ''; if (ph) d.setAttribute('data-ph', ph); d.oninput = function () { onIn(d.innerText.replace(/ /g, ' ').trim()); }; return d; }

// ---------- overlay ----------
var ov = null;
function closeAll() { var c = CTX; closeUi(); CTX = null; if (c && c.back) c.back(); }
function closeUi() { if (ov) { ov.remove(); ov = null; document.removeEventListener('keydown', onKey, true); } }
function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeAll(); } }
function openOv(cls, label) {
  closeUi();
  ov = mk('div', 'apov ' + cls); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', label);
  ov.onclick = function (e) { if (e.target === ov) closeAll(); };
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(ov);
  return ov;
}
function bar(title, acts) {
  var b = mk('div', 'apbar'); b.appendChild(mk('b', null, title)); b.appendChild(mk('span', 'sp'));
  acts.forEach(function (a) { if (a) b.appendChild(a); });
  b.appendChild(btn('btn ghost sm', '✕', 'Cerrar (Esc)', closeAll));
  return b;
}
// imprime SOLO la hoja .apsheet del overlay (html.apprint + @page apdoc sin el encabezado del informe)
function printPrep() { document.documentElement.classList.add('apprint'); }
function printDone() { document.documentElement.classList.remove('apprint'); }
// Ctrl+P (o Imprimir del navegador) con la solicitud o la carta abiertas: imprime solo esa hoja
window.addEventListener('beforeprint', function () { if (ov && ov.isConnected && ov.querySelector('.apsheet')) printPrep(); });
window.addEventListener('afterprint', printDone);
function printIt() {
  printPrep();
  var done = function () { printDone(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(function () { try { window.print(); } catch (e) { } setTimeout(done, 1500); }, 30);
}

// =========================== 1) SOLICITUD ===========================
function openSolicitud() {
  var F = frascos(); if (!F.length) { toast('Agrega al menos un frasco con su sitio'); return; }
  var p = cur(), pt = patient(), d = doctor();
  var o = openOv('apsol', 'Solicitud de estudio histopatológico');
  var box = mk('div', 'apbox');
  box.appendChild(bar('Solicitud de Anatomía Patológica', [btn('btn sm', '🔬 Resultado AP', 'Ingresar el resultado cuando llegue', openResultado), btn('btn primary sm', '🖨 Imprimir', 'Imprime solo la solicitud (1 hoja)', printIt)]));
  box.appendChild(mk('p', 'aptip', 'Los textos con borde punteado se pueden editar antes de imprimir. ' + (window.EndoPend && EndoPend.on() ? 'Los datos del paciente quedan cifrados con tu clave.' : 'Los datos del paciente no se guardan.')));
  var sh = mk('div', 'apsheet');
  sh.appendChild(membrete('SOLICITUD DE ESTUDIO HISTOPATOLÓGICO'));
  var g = mk('div', 'apgrid');
  g.appendChild(kv('Paciente', pt.nombre, 'w2')); g.appendChild(kv('RUT / Ficha', pt.rut)); g.appendChild(kv('Edad', pt.edad ? pt.edad + ' años' : ''));
  g.appendChild(kv('Fecha', pt.fecha)); g.appendChild(kv('Examen', examTitle() + (pt.nexam ? ' · N° ' + pt.nexam : ''), 'w2')); g.appendChild(kv('Endoscopista', [d.nombre, d.esp].filter(has).join(' · ')));
  sh.appendChild(g);
  var ind = indicLines().join('; ');
  sh.appendChild(mk('h4', null, 'Indicación'));
  sh.appendChild(mk('p', 'apind', ind ? ind.charAt(0).toUpperCase() + ind.slice(1) + '.' : '—'));
  sh.appendChild(mk('h4', null, 'Antecedentes / sospecha clínica'));
  sh.appendChild(editable('apsosp', p.sosp != null ? p.sosp : conclTxt(), function (v) { p.sosp = v; }, 'Escribe la sospecha clínica'));
  sh.appendChild(mk('h4', null, 'Muestras enviadas'));
  var t = mk('table', 'aptab'), th = mk('thead'), tr = mk('tr');
  ['N°', 'Sitio', 'Muestras', 'Nota para el patólogo'].forEach(function (x) { tr.appendChild(mk('th', null, x)); });
  th.appendChild(tr); t.appendChild(th);
  var tb = mk('tbody'), syd = false;
  F.forEach(function (f) {
    var r = mk('tr'), i = frIndex(f);
    if (/sydney/i.test(f.sitio)) syd = true; // solo si de verdad se tomó protocolo Sydney
    r.appendChild(mk('td', 'apn', String(i)));
    r.appendChild(mk('td', null, f.sitio.charAt(0).toUpperCase() + f.sitio.slice(1).replace(/\.$/, '')));
    r.appendChild(mk('td', 'apnum', has(f.n) ? String(f.n) : '—'));
    var td = mk('td', 'apnota'); td.appendChild(editable('', p.notas[f.uid] != null ? p.notas[f.uid] : defNota(f), function (v) { p.notas[f.uid] = v; }, 'Nota opcional'));
    r.appendChild(td); tb.appendChild(r);
  });
  t.appendChild(tb); sh.appendChild(t);
  var tot = F.reduce(function (a, f) { return a + (parseInt(f.n, 10) || 0); }, 0);
  sh.appendChild(mk('p', 'aptot', F.length + ' frasco' + (F.length > 1 ? 's' : '') + (tot ? ' · ' + tot + ' muestra' + (tot > 1 ? 's' : '') + ' en total' : '') + ' · Fijación: formalina tamponada al 10 %.'));
  if (syd) sh.appendChild(mk('p', 'apsyd', 'Biopsias gástricas según protocolo Sydney (antro 1-2, incisura/ángulo 3, cuerpo 4-5): favor informar según Sistema Sydney actualizado / OLGIM (H. pylori, atrofia, metaplasia intestinal y su tipo).'));
  var ft = mk('div', 'apfoot'); ft.appendChild(mk('div', 'apdate', 'Fecha de solicitud: ' + (fechaLarga(pt.fecha) || hoyLargo()))); ft.appendChild(firmaBlk());
  sh.appendChild(ft);
  box.appendChild(sh); o.appendChild(box);
}

// =========================== 2) RESULTADO ===========================
// chips por órgano: [grupo exclusivo, clave, rótulo]
var CH = {
  col: [['t', 'at', 'Adenoma tubular'], ['t', 'atv', 'Túbulo-velloso'], ['t', 'av', 'Velloso'], ['t', 'ssl0', 'Serrada sésil sin displasia'], ['t', 'ssl1', 'Serrada sésil con displasia'], ['t', 'hp', 'Hiperplásico'], ['t', 'ca', 'Carcinoma'], ['t', 'nl', 'Sin neoplasia'], ['d', 'dbg', 'DBG'], ['d', 'dag', 'DAG']],
  eso: [['b', 'b_sin', 'Barrett sin displasia'], ['b', 'b_dbg', 'Barrett DBG'], ['b', 'b_dag', 'Barrett DAG'], ['b', 'eso_nl', 'Sin alteraciones']],
  est: [['h', 'hp_pos', 'H. pylori (+)'], ['h', 'hp_neg', 'H. pylori (−)'], ['', 'gastritis', 'Gastritis crónica'], ['', 'atrofia', 'Atrofia'], ['', 'mi', 'Metaplasia intestinal'], ['o', 'ol1', 'OLGIM I'], ['o', 'ol2', 'OLGIM II'], ['o', 'ol3', 'OLGIM III'], ['o', 'ol4', 'OLGIM IV']],
  duo: [['m', 'm0', 'Marsh 0'], ['m', 'm1', 'Marsh 1'], ['m', 'm2', 'Marsh 2'], ['m', 'm3a', 'Marsh 3a'], ['m', 'm3b', 'Marsh 3b'], ['m', 'm3c', 'Marsh 3c']],
  otro: []
};
function grpOf(org, k) { var x = (CH[org] || []).filter(function (c) { return c[1] === k; })[0]; return x ? x[0] : ''; }
function toggle(r, org, k) {
  var i = r.dx.indexOf(k);
  if (i >= 0) { r.dx.splice(i, 1); return; }
  var g = grpOf(org, k);
  if (g) r.dx = r.dx.filter(function (x) { return grpOf(org, x) !== g; });
  if (k === 'mi' && !r.dx.some(function (x) { return /^ol/.test(x); })) { /* MI sin OLGIM: queda a la espera del estadio */ }
  if (/^ol[1-4]$/.test(k) && k !== 'ol1' && r.dx.indexOf('mi') < 0) r.dx.push('mi');
  r.dx.push(k);
}
var COLD = {
  at: ['adenoma tubular', 'adenomas tubulares'], atv: ['adenoma túbulo-velloso', 'adenomas túbulo-vellosos'], av: ['adenoma velloso', 'adenomas vellosos'],
  ssl0: ['lesión serrada sésil sin displasia', 'lesiones serradas sésiles sin displasia'], ssl1: ['lesión serrada sésil con displasia', 'lesiones serradas sésiles con displasia'],
  hp: ['pólipo hiperplásico', 'pólipos hiperplásicos'], ca: ['adenocarcinoma', 'adenocarcinoma'], nl: ['sin neoplasia', 'sin neoplasia']
};
// hallazgos de un frasco: el de origen más los que se juntaron en él (state._frJoin)
function srcAll(f) {
  var s = st(), J = (s && s._frJoin) || {}, out = [srcFinding(f)];
  Object.keys(J).forEach(function (k) { var r = k, seen = {}; while (J[r] && !seen[r]) { seen[r] = 1; r = J[r]; } if (r === f.src && k !== f.src) out.push(srcFinding({ src: k })); });
  return out.filter(Boolean).map(function (x) { return x.v || {}; });
}
// lesiones del frasco según el informe: una entrada por pólipo, con su tamaño y su sitio
function lesDe(f) {
  var out = []; srcAll(f).forEach(function (v) { for (var i = Math.max(1, Number(v.n) || 1); i > 0 && out.length < 50; i--) out.push({ size: Number(v.size) || Number(v.smax) || 0, loc: typeof v.loc === 'string' ? v.loc : '' }); });
  return out;
}
// pólipo por pólipo (r.pz): un resultado para cada lesión del frasco. r.dx queda como la suma, para los avisos y lo demás que ya lo lee
function pzOn(r) { return Array.isArray(r.pz) && r.pz.length > 0; }
function pzSuma(r) { var o = []; r.pz.forEach(function (z) { (z.dx || []).forEach(function (k) { if (o.indexOf(k) < 0) o.push(k); }); }); r.dx = o; }
function pzFalta(r) { return pzOn(r) ? r.pz.filter(function (z) { return !colTipo(z.dx || []); }).length : 0; }
function pzLargo(f, r) { // ajusta la lista al n.º de lesiones, sin perder un resultado ya marcado
  var n = lesN(f, r); while (r.pz.length < n) r.pz.push({ dx: [], mm: '' });
  while (r.pz.length > n && r.pz.length && !(r.pz[r.pz.length - 1].dx || []).length) r.pz.pop();
}
function lesN(f, r) { if (has(r.les)) return Math.max(1, parseInt(r.les, 10) || 1); return Math.max(1, srcAll(f).reduce(function (a, v) { return a + Math.max(1, Number(v.n) || 1); }, 0)); }
function lesSize(f) { return srcAll(f).reduce(function (a, v) { return Math.max(a, Number(v.size) || Number(v.smax) || 0); }, 0); }
function colTipo(d) {
  var t = ['at', 'atv', 'av', 'ssl0', 'ssl1', 'hp', 'ca', 'nl'].filter(function (k) { return d.indexOf(k) >= 0; })[0];
  return t || (d.indexOf('dag') >= 0 || d.indexOf('dbg') >= 0 ? 'at' : '');
}
function colUno(f, d, n, size) {
  var t = colTipo(d), dag = d.indexOf('dag') >= 0, dbg = d.indexOf('dbg') >= 0;
  if (!t) return null;
  var cls = /^a/.test(t) ? 'adeno' : /^ssl/.test(t) ? 'ssl' : t === 'hp' ? 'hp' : t === 'ca' ? 'ca' : 'normal';
  var desc = t === 'nl' ? 'sin neoplasia' : (n > 1 && t !== 'ca' ? n + ' ' + COLD[t][1] : COLD[t][0]) + (cls === 'adeno' && (dag || dbg) ? ' con displasia de ' + (dag ? 'alto' : 'bajo') + ' grado' : '');
  return { cls: cls, n: n, size: size, vill: t === 'atv' || t === 'av', dag: dag, ssld: t === 'ssl1', desc: desc, insitu: !!srcFinding(f) && !resecado(f) };
}
// resultado de un frasco de colon: un grupo por tipo (uno solo si todas las lesiones son iguales)
function colItems(f, r) {
  if (!pzOn(r)) { var u = colUno(f, r.dx, lesN(f, r), lesSize(f)); return u ? [u] : []; }
  var L = lesDe(f), G = [], ix = {};
  r.pz.forEach(function (z, i) {
    var d = z.dx || [], t = colTipo(d); if (!t) return;
    var k = t + (d.indexOf('dag') >= 0 ? '+dag' : d.indexOf('dbg') >= 0 ? '+dbg' : ''), mm = Number(z.mm) || (L[i] ? L[i].size : 0) || lesSize(f);
    if (!ix[k]) G.push(ix[k] = { d: d, n: 0, size: 0 });
    ix[k].n++; ix[k].size = Math.max(ix[k].size, mm);
  });
  return G.map(function (g) { return colUno(f, g.d, g.n, g.size); });
}
var MORD = ['m0', 'm1', 'm2', 'm3a', 'm3b', 'm3c'];
// Resumen que lee modules/terapeutica.js (intervalo definitivo) y la carta
function summaryAll() {
  var p = CTX ? CTX.p : P, s = st(); if (!p || !s || p.rid !== s._rid) return null;
  var col = { items: [] }, eda = { eos: null, barrett: '', hp: '', olgim: '', mi: false, atrofia: false, gastritis: false, marsh: '' }, any = false, anyE = false, colPend = false;
  frascos().forEach(function (f) {
    var r = p.fr[f.uid]; if (!resFilled(r)) { if (orgOf(f) === 'col') colPend = true; return; }
    var o = orgOf(f), d = r.dx;
    if (o === 'col') { if (pzFalta(r)) colPend = true; colItems(f, r).forEach(function (it) { col.items.push(it); any = true; }); return; }
    if (o === 'eso') {
      if (has(r.eos) && !isNaN(Number(r.eos))) { eda.eos = Math.max(eda.eos == null ? 0 : eda.eos, Number(r.eos)); anyE = true; }
      var b = d.indexOf('b_dag') >= 0 ? 'dag' : d.indexOf('b_dbg') >= 0 ? 'dbg' : d.indexOf('b_sin') >= 0 ? 'sin' : '';
      var rank = { '': 0, sin: 1, dbg: 2, dag: 3 }; if (rank[b] > rank[eda.barrett]) { eda.barrett = b; anyE = true; }
    }
    if (o === 'est') {
      if (d.indexOf('hp_pos') >= 0) eda.hp = '+'; else if (d.indexOf('hp_neg') >= 0 && eda.hp !== '+') eda.hp = '-';
      ['ol4', 'ol3', 'ol2', 'ol1'].some(function (k, i) { if (d.indexOf(k) >= 0) { var v = ['IV', 'III', 'II', 'I'][i], R = { '': 0, I: 1, II: 2, III: 3, IV: 4 }; if (R[v] > R[eda.olgim]) eda.olgim = v; return true; } return false; });
      if (d.indexOf('mi') >= 0) eda.mi = true; if (d.indexOf('atrofia') >= 0) eda.atrofia = true; if (d.indexOf('gastritis') >= 0) eda.gastritis = true;
      if (d.length) anyE = true;
    }
    if (o === 'duo') { MORD.forEach(function (k) { if (d.indexOf(k) >= 0 && MORD.indexOf(k) > MORD.indexOf('m' + eda.marsh)) eda.marsh = k.slice(1); }); if (d.length) anyE = true; }
  });
  if (!any && !anyE) return null;
  // un frasco de colon aún sin resultado puede cambiar el intervalo: el control sigue provisorio
  return { col: any ? col : null, eda: anyE ? eda : null, colPend: colPend };
}
// para el intervalo de control (terapeutica.js): si queda un frasco de colon sin resultado, el control de colon sigue provisorio
function summary() {
  var S = summaryAll(); if (!S) return null;
  var col = S.colPend ? null : S.col;
  return col || S.eda ? { col: col, eda: S.eda } : null;
}
function nRes() { var p = cur(); return frascos().filter(function (f) { return completo(p.fr[f.uid]); }).length; }

var refT = 0;
function changed(prev) {
  var c = CTX; clearTimeout(refT);
  if (c) { try { c.save(); } catch (e) { } } else { try { if (window.EndoPend) EndoPend.sync(cur().rid, cur().fr); } catch (e) { } }
  refT = setTimeout(function () { withCtx(c, function () { if (!c) try { H.refresh(); } catch (e) { } try { adenoReg(); } catch (e) { } if (prev) prev(); try { document.dispatchEvent(new CustomEvent('endo:histologia', { detail: { rid: cur().rid } })); } catch (e) { } }); live(function () { place(true); }); }, 120);
}
// ADR con histología (v1.2.53): el resultado AP de los frascos de colon marca el procedimiento en el registro anónimo de
// calidad (mismo id que el informe, state._rid). Adenoma = adenoma convencional (tubular, túbulo-velloso, velloso, con
// displasia) o adenocarcinoma; serrado sésil e hiperplásico no cuentan en la ADR. Solo se marca «No» cuando TODOS los
// frascos de colon tienen resultado. Nada del paciente se guarda: solo Sí/No en el registro que ya existía.
function adenoReg() {
  var s = st(), p = CTX ? CTX.p : P; if (!s || !p || p.rid !== s._rid || !s._rid) return;
  var F = frascos().filter(function (f) { return orgOf(f) === 'col'; }); if (!F.length) return;
  var ad = false, ser = false, pend = false;
  F.forEach(function (f) { var r = p.fr[f.uid]; if (!resFilled(r)) { pend = true; return; } if (pzFalta(r)) pend = true; if (colItems(f, r).some(function (it) { return it.cls === 'adeno' || it.cls === 'ca'; })) ad = true; if (colItems(f, r).some(function (it) { return it.cls === 'ssl'; })) ser = true; });
  var v = ad ? 'Sí' : pend ? '' : 'No';
  s._adenoHist = v; var w = s._serrHist = ser ? 'Sí' : pend ? '' : 'No';
  try {
    var K = 'endoinforme.v1.registro', L = JSON.parse(localStorage.getItem(K) || '[]'), hit = false;
    if (Array.isArray(L)) L.forEach(function (r) { if (r && r.id === s._rid) { if (v) r.adenoHist = v; else delete r.adenoHist; if (w) r.serrHist = w; else delete r.serrHist; hit = true; } });
    if (hit) localStorage.setItem(K, JSON.stringify(L));
  } catch (e) { }
}

// terapeutica.js pide summary() también al redactar el informe en pantalla: solo dentro de ctlLines vale el examen guardado (CTX)
var inCtl = false;
function ctlLines() {
  var s = st(); if (!s || !window.EndoCtl) return { col: null, eda: [] };
  var vals = {}; Object.keys(s.sections).forEach(function (k) { vals[k] = s.sections[k].v; });
  inCtl = true; try { return window.EndoCtl.lines({ sections: s.sections, values: vals, exam: s.exam, edad: patient().edad }); } finally { inCtl = false; }
}

// de quién es el resultado que se está ingresando (examen guardado)
function ctxHead() {
  var w = mk('div', 'apctxh'); w.appendChild(mk('b', null, CTX.pt.nombre || 'Sin nombre'));
  w.appendChild(mk('span', null, [CTX.pt.rut, examPlain(), CTX.pt.fecha].filter(has).join(' · '))); return w;
}
function openResultado() {
  var F = frascos(); if (!F.length) { toast('No hay frascos en este informe'); return; }
  var p = cur();
  var o = openOv('apres', 'Resultado de anatomía patológica');
  var box = mk('div', 'apbox');
  box.appendChild(bar('Resultado de Anatomía Patológica', [CTX ? null : btn('btn sm', '📄 Solicitud', 'Ver la solicitud', openSolicitud), btn('btn primary sm', '✉ Carta al paciente', 'Carta en lenguaje simple con el resultado y el próximo control', openCarta), CTX && btn('btn sm', '✓ Listo', 'Guardar y volver a la lista', closeAll)]));
  if (CTX) box.appendChild(ctxHead());
  box.appendChild(mk('p', 'aptip', 'Marca el resultado de cada frasco. El intervalo de control ' + (CTX ? 'de abajo' : 'del informe') + ' se ajusta solo con la histología real. ' + (CTX ? 'Se guarda solo, cifrado.' : window.EndoPend && EndoPend.has(p.rid) ? 'También queda en «Biopsias pendientes», cifrado.' : 'Queda solo en memoria con este informe.')));
  var list = mk('div', 'aplist');
  var prev = mk('div', 'apprev');
  function drawPrev() {
    prev.innerHTML = ''; var L = ctlLines(), lines = [].concat(L.eda || [], L.col ? [L.col] : []);
    prev.appendChild(mk('div', 'apprevh', summary() ? '✓ Control según histología' : 'Control (sin resultado aún)'));
    if (!lines.length) prev.appendChild(mk('p', 'muted', 'Sin indicación de control automática para este examen.'));
    lines.forEach(function (l) { var x = mk('p', /provisorio|pendiente/i.test(l) ? 'prov' : 'ok', l); prev.appendChild(x); });
  }
  F.forEach(function (f) {
    var r = frRes(f), card = mk('div', 'apfr');
    var hd = mk('div', 'apfrh'); hd.appendChild(mk('span', 'apfrn', 'Frasco ' + frIndex(f)));
    hd.appendChild(mk('span', 'apfrs', f.sitio + (has(f.n) ? ' · ' + f.n + ' muestra' + (f.n > 1 ? 's' : '') : '')));
    var sel = mk('select', 'aporg'); sel.setAttribute('aria-label', 'Órgano del frasco ' + frIndex(f));
    Object.keys(ORG).forEach(function (k) { var op = mk('option', null, ORG[k]); op.value = k; sel.appendChild(op); });
    sel.value = orgOf(f); hd.appendChild(sel); card.appendChild(hd);
    var body = mk('div', 'apfrb'); card.appendChild(body);
    function pzList() {
      var w = mk('div', 'appzl'), L = lesDe(f);
      r.pz.forEach(function (z, i) {
        var row = mk('div', 'appzr' + (colTipo(z.dx) ? ' ok' : '')), hd = mk('div', 'appzh'), l = L[i] || { size: 0, loc: '' };
        hd.appendChild(mk('b', null, 'Pólipo ' + (i + 1))); if (l.loc) hd.appendChild(mk('span', null, l.loc));
        var mm = mk('input'); mm.type = 'number'; mm.min = '1'; mm.max = '100'; mm.inputMode = 'numeric'; mm.value = z.mm || ''; mm.placeholder = l.size ? String(l.size) : '—'; mm.setAttribute('aria-label', 'Tamaño del pólipo ' + (i + 1) + ' en mm');
        mm.oninput = function () { z.mm = mm.value; changed(drawPrev); };
        var lm = mk('label', 'apeos'); lm.appendChild(mm); lm.appendChild(mk('span', null, 'mm')); hd.appendChild(lm); row.appendChild(hd);
        var ch = mk('div', 'apchips');
        CH.col.forEach(function (c, j) {
          if (j && c[0] !== CH.col[j - 1][0]) ch.appendChild(mk('span', 'apsep'));
          var on = z.dx.indexOf(c[1]) >= 0, b = btn('apchip' + (on ? ' on' : ''), '', null, function () { toggle(z, 'col', c[1]); pzSuma(r); drawBody(); changed(drawPrev); });
          b.textContent = c[2]; b.setAttribute('aria-pressed', on ? 'true' : 'false'); ch.appendChild(b);
        });
        row.appendChild(ch); w.appendChild(row);
      });
      var q = pzFalta(r); if (q) w.appendChild(mk('p', 'appzf', q === r.pz.length ? 'Marca el resultado de cada pólipo.' : (q > 1 ? 'Faltan ' + q + ' pólipos' : 'Falta 1 pólipo') + ' por marcar: el control sigue provisorio.'));
      return w;
    }
    function drawBody() {
      body.innerHTML = ''; var org = orgOf(f);
      var chips = mk('div', 'apchips');
      if (org !== 'col' && r.pz) delete r.pz;
      var pz = pzOn(r); if (pz) pzLargo(f, r);
      if (!pz) (CH[org] || []).forEach(function (c, i) {
        if (i && c[0] !== CH[org][i - 1][0]) chips.appendChild(mk('span', 'apsep'));
        var b = btn('apchip' + (r.dx.indexOf(c[1]) >= 0 ? ' on' : ''), '', null, function () { toggle(r, org, c[1]); drawBody(); changed(drawPrev); });
        b.textContent = c[2]; b.setAttribute('aria-pressed', r.dx.indexOf(c[1]) >= 0 ? 'true' : 'false'); chips.appendChild(b);
      });
      if (org === 'eso') {
        var lb = mk('label', 'apeos'); lb.appendChild(mk('span', null, 'Eosinófilos/campo (pico)'));
        var ni = mk('input'); ni.type = 'number'; ni.min = '0'; ni.max = '500'; ni.inputMode = 'numeric'; ni.value = r.eos; ni.placeholder = '—';
        var tag = mk('b', 'apeost'); var upd = function () { var v = Number(r.eos); tag.textContent = has(r.eos) ? (v >= 15 ? '≥ 15: EoE' : '< 15') : ''; tag.className = 'apeost' + (has(r.eos) && v >= 15 ? ' hi' : ''); };
        ni.oninput = function () { r.eos = ni.value; upd(); card.classList.toggle('done', completo(r)); changed(drawPrev); }; upd();
        lb.appendChild(ni); lb.appendChild(tag); chips.insertBefore(lb, chips.firstChild);
      }
      if (org === 'col') {
        var ll = mk('label', 'apeos'); ll.appendChild(mk('span', null, 'N° de lesiones'));
        var li = mk('input'); li.type = 'number'; li.min = '1'; li.max = '50'; li.inputMode = 'numeric'; li.value = r.les; li.placeholder = String(lesN(f, { les: '' }));
        li.oninput = function () { r.les = li.value; if (pzOn(r)) pzLargo(f, r); changed(drawPrev); };
        li.onchange = function () { drawBody(); };
        ll.appendChild(li); if (!pz) chips.appendChild(mk('span', 'apsep')); chips.appendChild(ll);
        // un frasco con varias lesiones puede traer resultados distintos («dos hiperplásicos y un adenoma»)
        if (pz || lesN(f, r) > 1) chips.appendChild(btn('btn sm ghost appz', pz ? '↺ Un resultado para todos' : 'No son iguales: pólipo por pólipo', pz ? 'Volver a un solo resultado para el frasco (borra lo marcado en cada pólipo)' : 'Marcar el resultado de cada pólipo del frasco', function () {
          if (pz) { delete r.pz; r.dx = []; } else { var d0 = r.dx.slice(); r.pz = []; pzLargo(f, r); if (r.pz[0]) r.pz[0].dx = d0; pzSuma(r); }
          drawBody(); changed(drawPrev);
        }));
      }
      body.appendChild(chips);
      if (pz) body.appendChild(pzList());
      var tx = mk('textarea', 'aptxt'); tx.rows = 2; tx.placeholder = 'Texto libre del informe de patología (opcional)'; tx.value = r.txt;
      tx.oninput = function () { r.txt = tx.value; card.classList.toggle('done', completo(r)); changed(drawPrev); };
      body.appendChild(tx);
      try { var es = window.EndoEspejo && EndoEspejo.linea(cur().rid, itemOf(f)); if (es) body.appendChild(es); } catch (e) { console.error('espejo', e); }
      card.classList.toggle('done', completo(r));
    }
    sel.onchange = function () { r.org = sel.value; r.dx = []; delete r.pz; drawBody(); changed(drawPrev); };
    drawBody(); list.appendChild(card);
  });
  box.appendChild(list); box.appendChild(prev); drawPrev();
  o.appendChild(box);
}

// =========================== 3) CARTA ===========================
function plainResults() {
  var S = summaryAll() || {}, out = [], c = S.col, e = S.eda;
  if (c) {
    var cls = function (k) { return c.items.filter(function (x) { return x.cls === k; }); };
    if (cls('ca').length) out.push('La biopsia del colon mostró un cáncer (adenocarcinoma). Sabemos que es una noticia difícil. Lo importante es que ya está diagnosticado y que hay un equipo especialista que lo evaluará pronto para indicarle el mejor tratamiento.');
    var A = cls('adeno'), Sx = cls('ssl'), Hp = cls('hp');
    var nA = A.reduce(function (a, x) { return a + x.n; }, 0), nS = Sx.reduce(function (a, x) { return a + x.n; }, 0);
    var quedo = A.some(function (x) { return x.insitu; }); // solo se tomó biopsia: no se dice que se sacó
    if (nA) out.push((nA > 1 ? (nS || Hp.length ? nA + ' de los' : 'Los ' + nA) + ' pólipos que le ' + (quedo ? 'estudiamos' : 'sacamos') + ' eran adenomas' : (nS || Hp.length ? 'Uno de los pólipos' : 'El pólipo') + ' que le ' + (quedo ? 'estudiamos' : 'sacamos') + ' era un adenoma') + ': un tipo de pólipo benigno (no es cáncer), pero que con los años podría transformarse en uno.' + (quedo ? '' : ' Por eso fue muy bueno retirarlo' + (nA > 1 ? 's' : '') + '.') + (A.some(function (x) { return x.dag || x.vill; }) ? ' Tenía' + (nA > 1 ? 'n' : '') + ' algunas características de mayor riesgo, por lo que es importante no faltar a su próximo control.' : ''));
    if (nS) out.push((nS > 1 ? (nA ? 'Además, ' + nS + ' pólipos eran' : 'Los ' + nS + ' pólipos eran') : (nA ? 'Además, un pólipo era' : 'El pólipo era')) + ' de tipo "serrado": también benigno, pero conviene vigilarlo con controles.');
    var nH = Hp.reduce(function (a, x) { return a + x.n; }, 0);
    if (nH && !nA && !nS) out.push((nH > 1 ? 'Los ' + nH + ' pólipos eran hiperplásicos: pólipos benignos' : 'El pólipo era hiperplásico: un pólipo benigno') + ', sin riesgo relevante de transformarse en cáncer.');
    else if (nH) out.push('Además, ' + (nH > 1 ? nH + ' pólipos eran hiperplásicos' : 'un pólipo era hiperplásico') + ': benigno' + (nH > 1 ? 's' : '') + ', sin riesgo relevante de transformarse en cáncer.');
    if (cls('normal').length && !nA && !nS && !Hp.length && !cls('ca').length) out.push('Las muestras del colon no mostraron lesiones preocupantes.');
  }
  if (e) {
    if (e.eos != null) out.push(e.eos >= 15 ? 'Las biopsias del esófago confirmaron una esofagitis eosinofílica: una inflamación crónica del esófago, de tipo alérgico, que puede causar dificultad para tragar o la sensación de que la comida se atasca. No es cáncer y tiene tratamiento eficaz.' : 'Las biopsias del esófago no confirmaron una esofagitis eosinofílica.');
    if (e.barrett === 'sin') out.push('Se confirmó un esófago de Barrett sin displasia: un cambio en la mucosa del esófago producido por el reflujo. Tiene bajo riesgo, pero requiere endoscopias de control periódicas.');
    if (e.barrett === 'dbg' || e.barrett === 'dag') out.push('Se encontró un esófago de Barrett con cambios celulares (displasia de ' + (e.barrett === 'dag' ? 'alto' : 'bajo') + ' grado). Es una lesión que se puede tratar por endoscopia y que conviene evaluar en un centro especializado.');
    if (e.hp === '+') out.push('Se encontró la bacteria Helicobacter pylori en el estómago. Es una infección frecuente que se trata con antibióticos; después del tratamiento hay que confirmar que se eliminó.');
    if (e.hp === '-') out.push('No se encontró la bacteria Helicobacter pylori.');
    if (e.olgim === 'III' || e.olgim === 'IV') out.push('El estómago presenta metaplasia intestinal extensa: un cambio en su mucosa que aumenta el riesgo de lesiones a futuro. Por eso se recomiendan endoscopias de control periódicas.');
    else if ((e.olgim || e.mi) && (ctlLines().eda || []).some(function (l) { return /discordante/.test(l); })) out.push('Las biopsias muestran metaplasia intestinal leve, pero la endoscopia mostró cambios más extensos de la mucosa del estómago (atrofia). Por eso se recomiendan endoscopias de control periódicas.');
    else if (e.olgim || e.mi) out.push('El estómago presenta metaplasia intestinal leve o limitada: un cambio en su mucosa que, en general, no requiere controles especiales.');
    else if (e.atrofia) out.push('El estómago presenta gastritis atrófica (adelgazamiento de su mucosa).');
    else if (e.gastritis) out.push('El estómago presenta una gastritis crónica (inflamación de su mucosa).');
    if (e.marsh) out.push(/^3/.test(e.marsh) ? 'Las biopsias del duodeno muestran daño de las vellosidades del intestino, compatible con enfermedad celíaca (intolerancia al gluten), lo que se confirma junto con su examen de sangre.' : e.marsh === '0' ? 'Las biopsias del duodeno fueron normales.' : 'Las biopsias del duodeno muestran cambios leves e inespecíficos, que debemos interpretar junto con sus exámenes de sangre.');
  }
  var p = cur(); frascos().forEach(function (f) { var r = p.fr[f.uid]; if (r && alarma(r.txt) && !r.dx.some(function (d) { return d === 'ca' || d === 'dag' || d === 'b_dag'; })) out.push(EN_PERSONA(frIndex(f), f.sitio)); else if (r && has(r.txt) && (!r.dx.length && !has(r.eos))) out.push('Frasco ' + frIndex(f) + ' (' + f.sitio + '): ' + r.txt.trim().replace(/\.?$/, '.')); });
  return out;
}
// Un cáncer o su sospecha escritos a mano no van tal cual en una carta que el paciente puede leer solo
function EN_PERSONA(n, sitio) { return 'Frasco ' + n + ' (' + sitio + '): este resultado necesita conversarse en persona. Le pedimos agendar pronto una consulta con su médico.'; }
function nextSteps() {
  var S = summary() || {}, e = S.eda, out = [];
  if (e && e.eos != null && e.eos >= 15) out.push('Iniciaremos tratamiento y repetiremos la endoscopia con biopsias en 8 a 12 semanas para ver cómo responde.');
  if (e && e.hp === '+') out.push('Le indicaremos el tratamiento para eliminar la bacteria. Al menos 4 semanas después de terminarlo, debe hacerse un examen de aliento o de deposiciones para confirmar que se eliminó (sin tomar omeprazol u otro similar las 2 semanas previas).');
  if (e && /^3/.test(e.marsh || '')) out.push('Le recomendaremos una dieta sin gluten y control con gastroenterología.');
  return out;
}
var UNIT = { 'año': 12, 'años': 12, 'meses': 1, 'mes': 1, 'semanas': 0.25 };
function whenOf(line) {
  var m = /\ben (\d+)(?: a (\d+))? (años?|meses|mes|semanas)\b/.exec(line) || /\ba las (\d+)(?: a (\d+))? (semanas)\b/.exec(line);
  if (!m) return null;
  var lo = +m[1], u = m[3], txt = m[1] + (m[2] ? ' a ' + m[2] : '') + ' ' + (lo === 1 && !m[2] && u === 'años' ? 'año' : u);
  var d = fechaExam(), months = lo * UNIT[u];
  if (months >= 1) { d = new Date(d.getFullYear(), d.getMonth() + Math.round(months), 1); return { txt: txt, fecha: MES[d.getMonth()] + ' de ' + d.getFullYear() }; }
  d = new Date(d.getTime() + lo * 7 * 864e5); return { txt: txt, fecha: d.getDate() + ' de ' + MES[d.getMonth()] + ' de ' + d.getFullYear() };
}
function controls() {
  var L = ctlLines(), out = [];
  var push = function (ex, l) { var w = whenOf(l); if (!w) return; var k = ex + w.txt; if (out.some(function (x) { return x.k === k; })) return; out.push({ k: k, t: ex + ' de control en ' + w.txt + ' (aproximadamente ' + w.fecha + ')' }); };
  (L.eda || []).forEach(function (l) { if (/^(EDA|Esofagitis eosin|Esófago de Barrett|Barrett|Vigilancia|Intervalo)/.test(l) || /\bEDA\b/.test(l)) push('Endoscopia digestiva alta', l); });
  if (L.col && /Repetir colonoscopia con preparación/.test(L.col)) out.push({ t: 'Repetir la colonoscopia con mejor preparación' + (whenOf(L.col) ? ' en ' + whenOf(L.col).txt : ', idealmente antes de 1 año') + ': en este examen la limpieza del colon no fue suficiente.' });
  if (L.col && /lesión no resecada/.test(L.col)) out.push({ t: 'Queda una lesión por extraer: necesita un nuevo procedimiento para resecarla.' });
  if (L.col) { if (/coloproctolog/i.test(L.col)) out.push({ t: 'Evaluación pronta por el equipo de coloproctología (cirugía de colon).' }); else push('Colonoscopia', L.col); }
  return out.map(function (x) { return x.t; });
}
function cartaText() {
  var pt = patient(), d = doctor(), R = plainResults(), N = nextSteps(), C = controls();
  var L = [];
  L.push((pt.fecha ? '' : '') + hoyLargo());
  L.push('');
  L.push('Estimado(a) ' + (pt.nombre || 'paciente') + ':');
  L.push('');
  L.push('Junto con saludarle, le escribo para contarle el resultado de las biopsias que se tomaron en su ' + examPlain() + (pt.fecha ? ' del ' + fechaLarga(pt.fecha) : '') + '.');
  L.push('');
  L.push('Resultado:');
  (R.length ? R : ['El resultado ya fue revisado por su médico.']).forEach(function (x) { L.push('• ' + x); });
  if (N.length) { L.push(''); L.push('Qué haremos ahora:'); N.forEach(function (x) { L.push('• ' + x); }); }
  L.push('');
  L.push('Próximo control:');
  if (frascos().some(function (f) { var r = cur().fr[f.uid]; return r && alarma(r.txt); })) C = ['Su médico coordinará con usted los próximos pasos en esa consulta.']; // un control «en 8 a 12 semanas» le restaría urgencia
  (C.length ? C : ['Su médico tratante le indicará cuándo debe controlarse.']).forEach(function (x) { L.push('• ' + x.replace(/\.?$/, '.')); });
  L.push('');
  L.push('Si presenta síntomas nuevos antes de esa fecha, consulte antes, sin esperar el control. Ante cualquier duda, con gusto la conversamos.');
  L.push('');
  L.push('Un saludo cordial,');
  L.push('');
  L.push([d.nombre || 'Médico endoscopista', d.esp].filter(has).join('\n'));
  return L.join('\n');
}
function openCarta() {
  if (!nRes()) { toast('Primero ingresa el resultado de al menos un frasco'); openResultado(); return; }
  var p = cur(), o = openOv('apcarta', 'Carta al paciente');
  var box = mk('div', 'apbox');
  var body;
  var regen = btn('btn sm ghost', '↺ Regenerar', 'Volver al texto sugerido (pierde tus cambios)', function () { p.carta = null; draw(); });
  var cp = btn('btn sm', '⧉ Copiar', 'Copiar la carta como texto', function () { copyTxt(bodyTxt()); });
  box.appendChild(bar('Carta al paciente', [btn('btn sm', '🔬 Resultado', 'Volver al resultado', openResultado), regen, cp, btn('btn primary sm', '🖨 Imprimir', 'Imprime solo la carta', printIt)]));
  box.appendChild(mk('p', 'aptip', 'Lenguaje simple para el paciente. Puedes editar el texto directamente antes de copiar o imprimir.'));
  var fr = frascos(), av = [], quien = function (L) { return L.map(function (f) { return frIndex(f); }).join(', '); };
  var malos = fr.filter(function (f) { var r = p.fr[f.uid]; return r && alarma(r.txt); }), fuera = fr.filter(function (f) { var r = p.fr[f.uid]; return r && has(r.txt) && !alarma(r.txt) && (r.dx.length || has(r.eos)); });
  if (malos.length) av.push('Revisa el frasco ' + quien(malos) + ': lo escrito a mano puede nombrar un cáncer o su sospecha. La carta no lo repite y le pide al paciente conversarlo en persona. Edítala si ya se lo contaste.');
  if (fuera.length) av.push('Lo que escribiste a mano en el frasco ' + quien(fuera) + ' no aparece en la carta. Agrégalo si el paciente debe saberlo.');
  av.forEach(function (t) { box.appendChild(mk('p', 'aptip apwarn', t)); });
  if (CTX) box.insertBefore(ctxHead(), box.children[1]);
  var sh = mk('div', 'apsheet apletter'); box.appendChild(sh); o.appendChild(box);
  function bodyTxt() { var x = sh.querySelector('.apctx'); var t = x ? x.innerText.replace(/ /g, ' ').replace(/\n{3,}/g, '\n\n').trim() : ''; var d = doctor(); return t + '\n\n' + [d.nombre, d.esp, d.reg ? (/^(rut|reg|n°|nº|rnpi|sis)/i.test(d.reg) ? d.reg : 'RUT / Reg. ' + d.reg) : ''].filter(has).join('\n'); }
  function draw() {
    sh.innerHTML = ''; sh.appendChild(membrete(''));
    var txt = p.carta != null ? p.carta : cartaText();
    // la firma va como bloque gráfico: se separa del cuerpo editable
    var parts = txt.split(/\n\nUn saludo cordial,\n\n/), main = parts[0], tail = parts.length > 1 ? 'Un saludo cordial,' : '';
    var ed = editable('apctx', main + (tail ? '\n\n' + tail : ''), function (v) { p.carta = v; }); // v ya trae el cierre; la firma va aparte
    sh.appendChild(ed);
    sh.appendChild(firmaBlk());
  }
  draw();
}
function copyTxt(t) {
  var ok = function () { toast('✓ Carta copiada'); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(ok, fb); return; } } catch (e) { }
  fb();
  function fb() { var ta = mk('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('No se pudo copiar'); } ta.remove(); }
}

// ---------- botones en la tarjeta Biopsias ----------
function place(force) {
  var card = document.getElementById('sec-frascos'); if (!card) return;
  var hd = card.querySelector(':scope > .hd'); if (!hd) return;
  var on = !card.classList.contains('bxoff') && frascos().length > 0;
  var w = hd.querySelector('.apbtns');
  if (!on) { if (w) w.remove(); return; }
  var n = nRes(), key = n + '|' + frascos().length;
  if (w && w.getAttribute('data-k') === key && !force) return;
  if (w) w.remove();
  w = mk('span', 'apbtns noprint'); w.setAttribute('data-k', key);
  w.appendChild(btn('btn sm apb', '📄 <span>Solicitud AP</span>', 'Hoja de solicitud para Anatomía Patológica con estos frascos', openSolicitud));
  w.appendChild(btn('btn sm apb' + (n ? ' apdone' : ''), '🔬 <span>Resultado AP</span>' + (n ? '<i>' + n + '</i>' : ''), n ? 'Resultado ingresado en ' + n + ' frasco' + (n > 1 ? 's' : '') + ' (intervalo definitivo)' : 'Ingresar el resultado de la biopsia: ajusta el intervalo y genera la carta al paciente', openResultado));
  var plus = hd.querySelector('.btn.primary');
  if (plus) hd.insertBefore(w, plus); else hd.appendChild(w);
}

// Un frasco con su hallazgo de origen y su histología (espejo.js)
function itemOf(f) {
  var r = cur().fr[f.uid] || { dx: [], eos: '', les: '', txt: '' }, s = srcFinding(f), o = orgOf(f), L = o === 'col' ? colItems(f, r) : [];
  return { org: o, src: f.src ? String(f.src).split('#')[0] : '', fid: s ? s.fid : '', sec: s ? s.sec : '', v: s ? s.v : {}, n: lesN(f, r), cls: L.length === 1 && !pzFalta(r) ? L[0].cls : '', desc: L.map(function (it) { return it.desc; }).join('; ') + (L.length && pzFalta(r) ? ' (falta ' + pzFalta(r) + ')' : ''), dx: r.dx.slice(), filled: completo(r) };
}
// Resultado, pasos y controles en palabras simples del informe en pantalla (pelicula.js)
// malo: algún frasco con cáncer o displasia de alto grado escrito a mano
function plain() {
  return live(function () {
    var F = frascos(), fr = cur().fr, R = F.map(function (f) { return fr[f.uid]; }).filter(function (r) { return r && has(r.txt); });
    return { n: F.length, res: nRes(), txt: plainResults(), next: nextSteps(), ctl: controls(), malo: R.some(function (r) { return alarma(r.txt); }) };
  });
}
// Resultado de un examen guardado (pendientes.js)
function openSaved(c) { closeUi(); CTX = c; openResultado(); }
function peek(c, fn) { return withCtx(c, fn); }
window.EndoPAT = {
  openSaved: openSaved, shut: function () { if (CTX) { try { CTX.save(); } catch (e) { } CTX.back = null; closeAll(); } }, // al bloquear la app: guarda y no vuelve a la lista
  savedCtl: function (c) { return peek(c, function () { var L = ctlLines(); return [].concat(L.eda || [], L.col ? [L.col] : []); }); },
  importante: importante, alarma: alarma, filled: completo, frascosOf: function (c) { return peek(c, frascos); }, items: function (c) { return peek(c, function () { return frascos().map(itemOf); }); }, plain: plain, dropLive: function (rid) { if (P && P.rid === rid) P = null; },
  summary: function () { return inCtl ? summary() : live(summary); }, solicitud: openSolicitud, resultado: openResultado, carta: openCarta, close: closeAll, _printPrep: printPrep, _printDone: printDone, _mem: function () { return live(cur); } };

var tmr = 0;
new MutationObserver(function () { if (tmr) return; tmr = setTimeout(function () { tmr = 0; live(place); }, 60); })
  .observe(document.body, { childList: true, subtree: true });
place();
