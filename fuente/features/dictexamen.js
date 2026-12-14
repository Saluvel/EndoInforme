// "Dictar examen": se dicta el examen completo de corrido y la app lo interpreta en hallazgos, clasificaciones,
// campos (Hill, Kimura, Boston, retiro, ureasa…), biopsias/frascos y secciones normales. NADA se aplica solo:
// cada frase interpretada aparece como tarjeta (verde = entendido, ámbar = revisar, rojo = no entendido) y el
// médico aplica todo de una vez (un solo Ctrl+Z lo deshace). Lo no entendido puede ir como texto libre a la nota de
// la sección, o descartarse. La conclusión NO se dicta: la arma la app con los hallazgos (nunca diagnóstico histológico).
// Motor: el mismo buscador de Ctrl+K (core.js openPalette en modo headless) con la sección dictada como contexto.
// Privacidad: el reconocimiento de voz del navegador/sistema puede enviar el audio a Google/Apple/Microsoft; la app
// no guarda audio ni transcripción (solo en memoria mientras el panel está abierto). Funciona también escribiendo
// o pegando el texto (sin micrófono).
'use strict';
var UI = window.EndoUI, RP = UI && UI.rapido, RG = window.EndoApp && EndoApp._R;
if (!UI || !RP || !RP.resolver || !RG) return;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');

function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
function mk(tag, a, kids) {
  var e = document.createElement(tag);
  Object.keys(a || {}).forEach(function (k) { var v = a[k]; if (v == null || v === false) return; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
function cap(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
function SECD(id) { return RG.sections.filter(function (s) { return s.id === id; })[0]; }
function examsOf(ex) { return ex === 'ambos' ? ['eda', 'colono'] : [ex]; }
function secOk(id) { var s = SECD(id), st = UI.state(); return !!(s && st && st.sections[id] && (s.exam === 'both' || examsOf(st.exam).indexOf(s.exam) >= 0)); }

// ================= 1) Del habla al texto normalizado =================
var NUM = { cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
  veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100 };
function words2num(q) {
  q = q.replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa) y (uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g, function (m, a, b) { return String(NUM[a] + NUM[b]); });
  q = q.replace(/\b(\d+) (coma|punto) (\d+)\b/g, '$1,$3'); // "1 coma 5 cm"
  return q.replace(/\b[a-z]+\b/g, function (w) { return NUM[w] !== undefined ? String(NUM[w]) : w; });
}
// frases habladas → como se escriben en el buscador
var PHR = [
  [/\b(\d+(?:[.,]\d+)?) ?(milimetros?|mm)\b/g, '$1mm'], [/\b(\d+(?:[.,]\d+)?) ?(centimetros?|cm)\b/g, '$1cm'], [/\b(\d+) ?(minutos?|min)\b/g, '$1min'],
  [/\b(\d+(?:[.,]\d+)?) por (\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, '$1$3'], // "10 por 8 mm": se toma el mayor diámetro dictado primero
  [/\b([a-z])-(\d)\b/g, '$1$2'], [/\b(praga|kimura(?: takemoto)?|clase|tipo)\s+c\s?(\d)\b/g, '$1 c$2'], [/\bc(\d) m(\d)\b/g, 'c$1 m$2'], [/\bc (\d) m (\d)\b/g, 'c$1 m$2'],
  [/\bkimura (?:takemoto )?([co]) (\d)\b/g, 'kimura $1$2'], [/\bf (\d)\b/g, 'f$1'],
  [/\besofagitis( erosiva| por reflujo)?(?: grado| clase| tipo)? ([abcd])\b/g, 'esofagitis los angeles $2'], [/\blos angeles grado ([abcd])\b/g, 'los angeles $1'],
  [/\bforrest (uno|1) ?a\b/g, 'forrest 1a'], [/\bforrest (uno|1) ?b\b/g, 'forrest 1b'], [/\bforrest (dos|2) ?a\b/g, 'forrest 2a'], [/\bforrest (dos|2) ?b\b/g, 'forrest 2b'], [/\bforrest (dos|2) ?c\b/g, 'forrest 2c'],
  [/\bhelicobacter( pylori)?\b/g, 'pylori'], [/\bh pylori\b/g, 'pylori'],
  [/\beritema(?:tosa|toso)? (?:en |del |de )?(?:el |la )?(antro|antral|cuerpo|corporal|fondo|difuso|parcelar)(?: (?:y (?:en )?|del |de )?(?:el )?(cuerpo|antro))?\b/g, function (m, a, b) { var D = { antro: 'antral', antral: 'antral', cuerpo: 'corporal', corporal: 'corporal', fondo: 'corporal', difuso: 'pangastritis', parcelar: '' }; var d = b && D[b] && D[b] !== D[a] ? 'pangastritis' : D[a]; return 'gastropatia eritematosa' + (d ? ' ' + d : ''); }],
  [/\b(?:de|desde) (?:la )?arcada(?: dentaria| dental)?\b/g, ' '], [/\b(?:de|desde) (?:los )?incisivos\b/g, ' '], [/\bpreparacion (?:de )?(?:escala )?(?:de )?boston\b/g, 'boston'],
  [/\blinea z\b/g, 'linea'], [/\bunion escamocolumnar\b/g, 'linea'],
  [/\b(hemorroides( internas)?)(?: grado| goligher)? (\d)\b/g, '$1 goligher $3'],
  [/\b(varices( esofagicas| gastricas)?)(?: grado| de grado)? (\d)\b/g, '$1 f$3'],
  [/\b(no) (recuperad[oa]s?)\b/g, 'norecup'], [/\b(resecad[oa]s?|extraid[oa]s?|tratad[oa]s?|realizad[oa]s?|efectuad[oa]s?)\b/g, ' '], [/\brecuperad[oa]s?\b/g, 'recup']
];
// muletillas del dictado: no aportan al hallazgo
var FILL = /\b(se (observan?|aprecian?|visualizan?|evidencian?|identifican?|objetivan?|encuentran?|ve|ven|constatan?)|observo|observamos|aprecio|destaca|destacan|llama la atencion|presencia de|presenta|presentan|hay|existe|existen|impresiona|impresionan|compatible con|sugerente de|a nivel (de |del |de la )?|aproximadamente|aprox|de tamano|que mide|que miden|mide|miden|midiendo|tamano|mas o menos|alrededor de|un|una|unos|unas|que|el cual|la cual|lo que)\b/g;
// palabras con que sigue la frase anterior (", sésil, en sigmoides, resecado con asa fría")
var CONT = /^(en|con|de|del|a|al|y|e|sin|tipo|clase|grado|paris|forrest|que|no)\b|^(sesil|pediculad|semipediculad|plan[oa]s?\b|resecad|extraid|recuperad|tomad|tratad|enviad|aspecto|bordes?\b|fondo|base|cubiert|localizad|ubicad|situad|ocupando|compromet|circunferencial|friable|erosionad|ulcerad|\d)/;

// ================= 2) Secciones dictadas =================
// sustantivo de sección al inicio de la frase: fija el contexto ("Esófago: …", "En el estómago …")
var SEC_W = [
  [/^(laringe|hipofaringe)\b/, 'laringe', 1], [/^(esofago|union esofagogastrica|ueg)\b/, 'esofago', 1], [/^(estomago|camara gastrica)\b/, 'estomago', 1],
  [/^(piloro)\b/, 'piloro', 1], [/^(duodeno|bulbo duodenal|segunda porcion( duodenal)?)\b/, 'duodeno', 1], [/^(ileon( terminal)?|valvula ileocecal)\b/, 'ileon', 1],
  [/^(colon|marco colonico)\b/, 'colon', 1], [/^(ciego|colon ascendente|ascendente|colon transverso|transverso|colon descendente|descendente|sigmoides|colon sigmoides|angulo hepatico|angulo esplenico)\b/, 'colon', 0],
  [/^(recto|canal anal|ano)\b/, 'recto', 1]
];
var NORMAL = /^(es |se ve |de aspecto |sin )?(normal(es)?|sin (lesiones|hallazgos|alteraciones|particularidades)( patologicas| significativas)?|aspecto normal|de caracteristicas normales|indemne|sin hallazgos patologicos)$/;
var MID_SEC = /\s(?=(esofago|estomago|piloro|duodeno|laringe|ileon|colon|recto)\b)/g; // sin "punto": cortar antes de un órgano nombrado como título
// el reconocedor de voz casi nunca pone puntos: se corta también antes de las palabras con que empieza un hallazgo
var START = /\s(?=(hernia|esofagitis|linea z|eritema[a-z]*|erosion[a-z]*|polipos?|kimura|biopsias?|ulceras?|test de ureasa|ureasa|diverticul[a-z]*|hemorroides|tiempo de retiro|boston|varices|angiodisplasias?|hill|praga|barrett|gastropatia|atrofia|metaplasia|lesion|lesiones|estenosis|mucosa)\b)/g;
// frase que solo sigue a la anterior tras una pausa ("… pólipo de 15 mm en transverso | resecado con asa caliente")
var LINE_CONT = /^(sesil|pediculad|semipediculad|resecad|extraid|recuperad|no recuperad|con (asa|pinza|clip|argon)|tratad|enviad|forrest|paris|grado|tipo|clase)/;
var BACK = /^(un|una|unos|unas|se|observa|observan|observo|aprecia|aprecian|visualiza|visualizan|evidencia|evidencian|hay|toma|toman|tomaron|tomamos|tambien|ademas|preparacion|escala)$/;
var PREP = /^(en|de|del|al|a|el|la|los|las|hacia|hasta|por|con|sin|tipo|y|e|o)$/;
var LEAD = /^(y |luego |despues |ahora |en |en el |en la |al |a |el |la |hacia )+/;
var LOCS = null;
function isLoc(text) {
  if (!LOCS) { LOCS = {}; RG.sections.forEach(function (s) { (s.locations || []).forEach(function (l) { LOCS[norm(l)] = 1; }); }); 'antro cuerpo fondo incisura angulo cardias bulbo sigmoides ciego ascendente transverso descendente'.split(' ').forEach(function (w) { LOCS[w] = 1; }); }
  var q = norm(text).replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(el )?colon /, '').replace(LEAD, '');
  return !!q && (LOCS[q] || LOCS['colon ' + q]) ? true : false;
}
function cutAt(s, re, back) {
  var n = norm(s), w = n.split(' '), cuts = [0], m, pos = [], acc = 0;
  w.forEach(function (x) { pos.push(acc); acc += x.length + 1; });
  re.lastIndex = 0;
  while ((m = re.exec(n))) {
    var wi = pos.indexOf(m.index + 1); if (wi <= 0) continue;
    var j = wi; if (back) while (j > 0 && BACK.test(w[j - 1])) j--;
    if (j <= 0 || PREP.test(w[j - 1].replace(/[,:]$/, ''))) continue;
    if (cuts.indexOf(pos[j]) < 0 && pos[j] > cuts[cuts.length - 1]) cuts.push(pos[j]);
  }
  var srcW = s.replace(/\s+/g, ' '), out = [];
  cuts.forEach(function (c, i) { var p = srcW.slice(c, cuts[i + 1] || srcW.length).trim().replace(/\s+(y|e)$/i, ''); if (p) out.push(p); });
  return out;
}
function splitSegments(raw) {
  // cada línea (cada pausa del reconocedor) va por separado; puntuación por voz ("punto", "coma") con el convertidor de los campos de texto
  var out = [];
  String(raw || '').split(/\n+/).forEach(function (line) {
    var t = UI.dictado && UI.dictado.punct ? UI.dictado.punct(line, true) : line;
    t.split(/[.;\n]+/).forEach(function (seg) {
      var s = seg.trim(); if (!s) return;
      // corta antes de "estómago", "duodeno"… y de "pólipo", "hernia"… si no van tras preposición ("pólipo en estómago" no se corta)
      var ps = [];
      cutAt(s, MID_SEC, false).forEach(function (p) { ps = ps.concat(cutAt(p, START, true)); });
      // "en sigmoides | pólipo de 6 mm": el sitio dicho antes del hallazgo va con él
      for (var i = 0; i < ps.length; i++) {
        if (i + 1 < ps.length && isLoc(ps[i])) { ps[i + 1] = ps[i] + ', ' + ps[i + 1]; continue; }
        if (out.length && LINE_CONT.test(norm(ps[i]))) { out[out.length - 1] += ', ' + ps[i]; continue; }
        out.push(ps[i]);
      }
    });
  });
  return out;
}

// vocabulario de la app (para descartar palabras que no aportan cuando el buscador no encuentra nada)
var VOC = null;
function vocab() {
  if (VOC) return VOC;
  VOC = {};
  var add = function (s) { norm(s).split(/[^a-z0-9ñ]+/).forEach(function (w) { if (w.length > 1) VOC[w] = 1; }); };
  var addF = function (f) { add(f.label); if (Array.isArray(f.options)) f.options.forEach(function (o) { add(o && typeof o === 'object' ? (o.label || '') + ' ' + o.v : o); }); };
  RG.findings.forEach(function (f) { add(f.label + ' ' + (f.group || '') + ' ' + (f.keywords || '')); (f.fields || []).forEach(addF); });
  RG.sections.forEach(function (s) { add(s.title); (s.locations || []).forEach(add); (s.fields || []).forEach(addF); });
  'sesil sesiles pediculado semipediculado pangastritis eritema congestiva ectopia ectopica gastrica gastrico gastricas antral duodenal bulbar bulbo esofagica esofagico rectal ileal colonica sydney ureasa pylori boston retiro hill kimura la gave lst cu hp'.split(' ').forEach(function (w) { VOC[w] = 1; });
  return VOC;
}

// ================= 3) Interpretar =================
var RES = {};
function resolver(sec) { var k = sec || '-'; if (!RES[k]) RES[k] = RP.resolver({ sec: sec || '', boost: 70 }); return RES[k]; }
function prep(text) {
  var q = norm(text).replace(/[,:()]/g, ' ');
  q = words2num(q);
  PHR.forEach(function (p) { q = q.replace(p[0], p[1]); });
  q = q.replace(FILL, ' ').replace(/\s+/g, ' ').trim();
  return q;
}
function tryRes(sec, q) {
  if (!q) return null;
  var r = resolver(sec).resolve(q); if (!r.length) return null;
  return r;
}
// el buscador exige que cada palabra calce; en lo dictado sobran palabras: se prueba quitando las que no aportan
function resolveLoose(sec, q) {
  // campo de sección con unidad dictada ("línea Z 38cm" → "línea z 38": el campo ya está en cm): gana el campo
  var r, q2 = q.replace(/\b(\d+(?:[.,]\d+)?)(mm|cm|min)\b/g, '$1');
  if (q2 !== q && (r = tryRes(sec, q2)) && r[0].it.fvk) return { r: r, q: q2, drop: [] };
  r = tryRes(sec, q); if (r) return { r: r, q: q, drop: [] };
  var toks = q.split(' '), V = vocab();
  var keep = toks.filter(function (t) { return V[t] || /^\d/.test(t) || /^[a-z]\d/.test(t); });
  var drop = toks.filter(function (t) { return keep.indexOf(t) < 0; });
  if (keep.length && drop.length && (r = tryRes(sec, keep.join(' ')))) return { r: r, q: keep.join(' '), drop: drop };
  // de a una palabra
  if (keep.length > 1 && keep.length <= 14) {
    var best = null;
    keep.forEach(function (t, i) { var qq = keep.slice(0, i).concat(keep.slice(i + 1)).join(' '), rr = tryRes(sec, qq); if (rr && (!best || rr[0].sc > best.r[0].sc)) best = { r: rr, q: qq, drop: drop.concat([t]) }; });
    if (best) return best;
    // acortando desde el final (el nombre del hallazgo suele ir primero)
    for (var n = keep.length - 1; n >= 1; n--) { var qe = keep.slice(0, n).join(' '); if ((r = tryRes(sec, qe))) return { r: r, q: qe, drop: drop.concat(keep.slice(n)) }; }
  }
  return null;
}
function anchored(res, q) {
  if (!res) return false;
  var top = res.r[0]; if (top.it.act) return true;
  var lab = norm(top.it.f.label), toks = q.split(' ').filter(function (t) { return t.length >= 3 && !/^\d/.test(t); });
  return toks.some(function (t) { return (' ' + lab).indexOf(' ' + t) >= 0; });
}
// ajustes que el buscador no hace: pieza recuperada; valores elegidos solo por el comienzo de la palabra ("cuerpo" → ¿alto, medio o bajo?)
function post(top, res) {
  var F = top.it.f.fields || [], toks = res.q.split(' ');
  var pv = top.pv || (top.pv = { vals: {}, desc: [], used: {} });
  var rf = F.filter(function (f) { return f.id === 'recup'; })[0];
  if (rf && res.recup) {
    var yes = res.recup === 'si';
    pv.vals.recup = rf.type === 'bool' ? yes : (yes ? 'sí' : 'no'); pv.desc.push(yes ? 'pieza recuperada' : 'pieza no recuperada');
  }
  res.guess = [];
  Object.keys(pv.vals).forEach(function (k) {
    var f = F.filter(function (x) { return x.id === k; })[0]; if (!f) return;
    var O = Array.isArray(f.options) ? f.options : (f.type === 'loc' || f.type === 'locs') && !f.options ? (top.it.s.locations || []) : null; if (!O) return;
    var v = pv.vals[k], v0 = Array.isArray(v) ? v[0] : v, opts = O.map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; });
    var cho = opts.filter(function (o) { return o.v === v0; })[0]; if (!cho) return;
    var said = toks.filter(function (t) { return t.length >= 3 && cho.l.split(/[\s\/()-]+/).indexOf(t) >= 0; });
    if (!said.length || cho.l.split(/[\s\/()-]+/).filter(function (w) { return w.length >= 3; }).every(function (w) { return toks.indexOf(w) >= 0; })) return;
    var rivals = opts.filter(function (o) { return o !== cho && said.every(function (t) { return o.l.split(/[\s\/()-]+/).indexOf(t) >= 0; }); });
    if (rivals.length) res.guess.push('«' + said.join(' ') + '» → ' + (cho.l) + ' (¿o ' + rivals.slice(0, 2).map(function (o) { return o.l; }).join(', ') + '?)');
  });
}
var SY_RE = /\bsydney\b(?:\s*(?:en\s*)?(\d)\s*frascos?)?|\bsydney\s*(\d)\b/;
function parse(raw) {
  RES = {};
  var st = UI.state() || { exam: 'eda' }, items = [], sec = '', secs = [];
  var setSec = function (id) { if (id && secOk(id)) { sec = id; if (secs.indexOf(id) < 0) secs.push(id); } };
  splitSegments(raw).forEach(function (seg) {
    var n0 = norm(seg).replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim();
    // comandos de voz
    if (/^(borra|borrar|elimina|eliminar|anula|anular|quita|quitar|cancela) (lo|la|el|eso|esto)?\s*(ultim[oa]|anterior)?$/.test(n0) || /^(borra|borrar) eso$/.test(n0)) { if (items.length) items.pop(); return; }
    if (/^(listo|fin del dictado|terminar( dictado)?|termine|aplicar( todo)?)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'stop', src: seg }); return; }
    // título de sección al inicio
    var body = seg, nb = n0.replace(LEAD, ''), hit = null;
    for (var i = 0; i < SEC_W.length; i++) { var m = nb.match(SEC_W[i][0]); if (m) { hit = { id: SEC_W[i][1], strip: SEC_W[i][2], len: m[0].length }; break; } }
    if (hit) {
      setSec(hit.id);
      if (hit.strip) {
        var rest = nb.slice(hit.len).trim();
        if (!rest) return; // solo cambia de sección
        if (NORMAL.test(rest)) { if (secOk(hit.id)) items.push({ kind: 'normal', sec: hit.id, src: seg, ok: true }); return; }
        body = dropWords(seg, n0.split(' ').length - rest.split(' ').length);
      }
    }
    var nbody = norm(body);
    if (/^(conclusion|conclusiones|diagnostico|impresion diagnostica)\b/.test(nbody)) { items.push({ kind: 'concl', src: seg, sec: sec }); return; }
    if (NORMAL.test(nbody.replace(LEAD, '')) || /^(resto (del examen )?(normal|sin (lesiones|hallazgos)))$/.test(nbody)) { if (sec) items.push({ kind: 'normal', sec: sec, src: seg, ok: true }); return; }
    // biopsias: Sydney (frascos del protocolo) o frasco con sitio
    var nq = prep(body), sy = nq.match(SY_RE);
    if (sy && /\b(biopsias?|sydney)\b/.test(nq)) {
      var k = sy[1] || sy[2] || ''; items.push({ kind: 'sydney', k: RP.SYDNEY[k] ? k : '', sec: 'estomago', src: seg, ok: true, label: 'Biopsias protocolo Sydney' + (RP.SYDNEY[k] ? ' (' + RP.SYDNEY[k].label + ')' : '') });
      return;
    }
    var bx = nq.match(/^(?:se toman? |toma de |tomamos )?biopsias?\b\s*(.*)$/);
    if (bx) {
      var b = bx[1], nm = b.match(/\b(\d+)\s*(muestras?|fragmentos?|biopsias?)\b/), n = nm ? +nm[1] : null;
      b = b.replace(/\b(\d+)\s*(muestras?|fragmentos?|biopsias?)\b/, ' ').replace(/\b(en |al )?frasco (numero )?\d+\b/, ' ').replace(/^\s*(de la|del|de los|de las|de|en|en la|en el|al)\s+/, '').replace(/\s+/g, ' ').trim();
      // el sitio se escribe como se dictó (sin tildes perdidas): se toma del texto original
      var sitio = b ? cap(origWords(body, b)) : (sec && SECD(sec) ? SECD(sec).title : '');
      var fsec = sec, nb2 = norm(b);
      if (nb2) RG.sections.some(function (s2) { if (secOk(s2.id) && (s2.locations || []).some(function (l) { return norm(l) === nb2 || norm(l).indexOf(nb2 + ' ') === 0; })) { fsec = s2.id; return true; } return false; });
      var ex = fsec && SECD(fsec) ? SECD(fsec).exam : (st.exam === 'ambos' ? '' : st.exam);
      items.push({ kind: 'frasco', sitio: sitio, n: n, ex: ex === 'both' ? '' : ex, sec: fsec, src: seg, ok: !!sitio && !!n, warnTxt: !sitio ? 'falta el sitio' : (!n ? 'falta el nº de muestras' : '') });
      return;
    }
    // frase con comas: cada parte que nombra un hallazgo empieza uno nuevo; el resto (", sésil, en sigmoides") sigue al anterior
    var parts = String(body).split(/,/).map(function (x) { return x.trim(); }).filter(Boolean), groups = [];
    var pend = '';
    parts.forEach(function (p, i) {
      if (pend) { p = pend + ', ' + p; pend = ''; }
      var q = prep(p);
      if (!q) return;
      if (i < parts.length - 1 && isLoc(p)) { pend = p; return; }
      if (i > 0 && groups.length && (CONT.test(q) || !anchored(resolveLoose(sec, q), q))) { groups[groups.length - 1].push(p); return; }
      groups.push([p]);
    });
    groups.forEach(function (g) {
      var src = g.join(', '), q = prep(src);
      if (!q) return;
      var rc = /\bnorecup\b/.test(q) ? 'no' : /\brecup\b/.test(q) ? 'si' : '';
      q = q.replace(/\b(no)?recup\b/g, ' ').replace(/\s+/g, ' ').trim();
      // "pólipo en recto" dictado dentro de Colon: el órgano nombrado en la frase manda
      var inSec = sec, im = q.match(/\b(recto|ileon|duodeno|bulbo|estomago|esofago|piloro)\b/);
      if (im) { var id2 = im[1] === 'bulbo' ? 'duodeno' : im[1]; if (secOk(id2)) inSec = id2; }
      var res = q ? resolveLoose(inSec, q) : null; if (res) res.recup = rc;
      if (!res) { items.push({ kind: 'bad', src: src, sec: sec, q: q }); return; }
      var top = res.r[0], alts = res.r.slice(1).filter(function (x) { return x.sc >= top.sc - 20 && !x.it.act && !top.it.act && (x.it.f.id !== top.it.f.id || x.it.s.id !== top.it.s.id); });
      if (!top.it.act && top.it.s && top.it.s.id !== sec && secOk(top.it.s.id) && !sec) setSec(top.it.s.id);
      if (!top.it.act) post(top, res);
      var asec = sec;
      if (top.it.act) { var wt = String(top.it.w || '').replace(/^Campo · /, ''), ws = RG.sections.filter(function (s) { return s.title === wt && secOk(s.id); })[0]; if (ws) asec = ws.id; else if (/ureasa|sydney/i.test(top.label)) asec = 'eda_proc'; }
      items.push({ kind: top.it.act ? 'act' : 'find', r: top, alts: alts, guess: res.guess || [], src: src, q: res.q, drop: res.drop.filter(function (w) { return w.length > 2; }), sec: top.it.act ? asec : top.it.s.id });
    });
  });
  items.forEach(function (it, i) {
    it.key = i + '|' + norm(it.src);
    if (it.kind === 'find' || it.kind === 'act') {
      it.status = it.alts && it.alts.length || it.drop && it.drop.length || it.guess && it.guess.length ? 'warn' : 'ok';
      // se adivinó con pocas palabras de lo dictado: queda sin marcar (hay que confirmarlo con un clic)
      if (it.drop && (it.drop.length >= 2 || it.drop.length >= it.q.split(' ').length)) it.low = true;
    }
    else if (it.kind === 'bad') it.status = 'bad';
    else if (it.kind === 'frasco') it.status = it.ok ? 'ok' : 'warn';
    else if (it.kind === 'concl' || it.kind === 'cmd') it.status = 'info';
    else it.status = 'ok';
  });
  return { items: items, secs: secs };
}
// quita las primeras n palabras del texto original (conserva comas y tildes del resto)
function dropWords(orig, n) {
  var toks = String(orig).replace(/([,:])/g, ' $1 ').split(/\s+/).filter(Boolean), k = 0, i = 0;
  while (i < toks.length && k < n) { if (!/^[,:]$/.test(toks[i])) k++; i++; }
  while (i < toks.length && /^[,:]$/.test(toks[i])) i++;
  return toks.slice(i).join(' ').replace(/ ([,:])/g, '$1');
}
// palabras del texto original que corresponden a lo normalizado (para conservar tildes en el sitio de la biopsia)
function origWords(orig, nq) {
  var ws = String(orig).replace(/[,:;.]/g, ' ').split(/\s+/).filter(Boolean), target = nq.split(' ');
  var nw = ws.map(norm);
  for (var i = 0; i < nw.length; i++) {
    if (nw[i] === target[0]) { var ok = true; for (var j = 1; j < target.length; j++) if (nw[i + j] !== target[j]) { ok = false; break; } if (ok) return ws.slice(i, i + target.length).join(' '); }
  }
  return nq;
}

// ================= 4) Aplicar =================
function apply(items, choice) {
  var st = UI.state(), n = 0, notes = 0;
  RP.undoGroup(function () {
    items.forEach(function (it) {
      var c = choice[it.key] || {};
      var on = c.on != null ? c.on : (it.status === 'ok' || it.status === 'warn') && !it.low && it.kind !== 'normal';
      if (!on) return;
      try {
        if (it.kind === 'find' || it.kind === 'act') { var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r; resolver(it.sec).apply(r); n++; }
        else if (it.kind === 'sydney') { RP.addSydney(it.k || (UI.hoja && UI.hoja.settings && String(UI.hoja.settings().sydney || '')) || '1'); n++; }
        else if (it.kind === 'frasco') { if (it.sitio) { RP.addFrasco(it.sitio, it.n || '', it.ex || undefined); n++; } }
        else if (it.kind === 'bad' && c.note && it.sec && st.sections[it.sec]) {
          var ss = st.sections[it.sec], t = cap(it.src.replace(/\s+/g, ' ')).replace(/[.\s]*$/, '.');
          ss.note = (ss.note ? ss.note.replace(/\s*$/, '') + ' ' : '') + t; notes++;
        }
      } catch (e) { console.error('dictexamen', e); }
    });
    RP.renderAll();
  });
  return { n: n, notes: notes };
}
UI.dictexamen = { parse: parse, apply: apply, open: function (txt) { open(txt); } };

// ================= 5) Panel =================
var MIC = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>';
var MIC_S = MIC.replace('width="30" height="30"', 'width="16" height="16"');
var LOCK = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
var WARN = 'El reconocimiento de voz del navegador/sistema puede enviar el audio a Google, Apple o Microsoft. No dictes nombres ni RUT. La app no guarda el audio ni la transcripción.';
var EX_TXT = {
  eda: 'Esófago: hernia hiatal de 3 cm. Esofagitis Los Ángeles B. Línea Z a 38 cm.\nEstómago: eritema antral. Pólipo de 5 mm en cuerpo. Kimura C2. Biopsias Sydney.\nDuodeno normal.\nTest de ureasa negativo.',
  colono: 'Boston 3 3 2.\nÍleon terminal normal.\nColon: pólipo de 6 mm en sigmoides, sésil, resecado con asa fría. Divertículos en sigmoides.\nRecto: hemorroides internas grado 2.\nTiempo de retiro 8 minutos.'
};
var SEC_ORDER = ['laringe', 'esofago', 'estomago', 'piloro', 'duodeno', 'eda_proc', 'col_datos', 'ileon', 'colon', 'recto', 'col_proc'];
function stopKey() { return IS_MAC ? '⌃M' : 'Ctrl+M'; }

function open(initial) {
  if (document.querySelector('.ov')) return;
  if (UI.hideHome) try { UI.hideHome(); } catch (e) { }
  var st = UI.state(); if (!st) return;
  var exs = examsOf(st.exam), choice = {}, model = { items: [], secs: [] }, shownKeys = {};
  var rec = null, listening = false, finals = [], interim = '', base = '', userStop = false;

  var ta = mk('textarea', { class: 'dx-ta', rows: '8', spellcheck: 'false', 'aria-label': 'Texto dictado (puedes corregirlo o escribirlo)',
    placeholder: SR ? 'Toca el micrófono y dicta el examen de corrido…\nO escribe / pega el texto aquí.' : 'Escribe o pega aquí lo que dictarías…' });
  var interimEl = mk('div', { class: 'dx-int', 'aria-live': 'polite' });
  var micB = mk('button', { type: 'button', class: 'dx-mic', 'aria-pressed': 'false', html: '<span class="dx-ring"></span><span class="dx-ring r2"></span>' + MIC, title: 'Dictar (' + stopKey() + ')' });
  var micL = mk('div', { class: 'dx-micl', text: SR ? 'Toca para dictar' : 'Dictado por voz no disponible en este navegador: escribe o pega el texto' });
  var path = mk('div', { class: 'dx-path', role: 'list', 'aria-label': 'Recorrido dictado' });
  var cards = mk('div', { class: 'dx-cards', 'aria-live': 'polite' });
  var sum = mk('span', { class: 'dx-sum' });
  var applyB = mk('button', { type: 'button', class: 'btn primary dx-apply', html: '✓ Aplicar al informe <span class="kbd">Ctrl Enter</span>', onclick: function () { doApply(); } });
  var consent = null;
  var help = mk('details', { class: 'dx-help' }, [mk('summary', { text: 'Qué puedo decir' }), mk('div', { class: 'dx-hb' }, [
    mk('p', { html: 'Dicta como dictas siempre. Haz una pausa o di <b>«punto»</b> entre hallazgos. Nombra el órgano para cambiar de sección (<i>«Estómago: …»</i>).' }),
    mk('ul', {}, [
      mk('li', { html: '<b>Hallazgos con valores</b>: «hernia hiatal de 3 cm», «esofagitis Los Ángeles B», «úlcera bulbar de 10 mm Forrest 3», «pólipo de 6 mm en sigmoides, sésil, resecado con asa fría»' }),
      mk('li', { html: '<b>Campos y escalas</b>: «línea Z a 38 cm», «Hill 2», «Kimura C2», «Boston 3 3 2», «tiempo de retiro 8 minutos», «test de ureasa negativo»' }),
      mk('li', { html: '<b>Biopsias</b>: «biopsias Sydney» (tus frascos de siempre), «biopsias de antro, 2 muestras»' }),
      mk('li', { html: '<b>Normal</b>: «duodeno normal», «esófago sin lesiones»' }),
      mk('li', { html: '<b>Correcciones</b>: «borrar lo último» · <b>«listo»</b> para terminar' })
    ]),
    mk('p', { class: 'dx-hn', text: 'La conclusión no se dicta: la app la arma con los hallazgos. Nada se aplica hasta que aprietas «Aplicar».' }),
    mk('button', { type: 'button', class: 'btn sm ghost', text: 'Probar con un ejemplo', onclick: function () { ta.value = exs.map(function (x) { return EX_TXT[x]; }).join('\n'); refresh(); } })
  ])]);
  var left = mk('div', { class: 'dx-l' }, [mk('div', { class: 'dx-mw' }, [micB, micL]), ta, interimEl, help]);
  var right = mk('div', { class: 'dx-r' }, [path, cards]);
  var head = mk('div', { class: 'dx-h' }, [mk('span', { class: 'dx-ic', html: MIC_S }), mk('b', { text: 'Dictar examen' }), mk('span', { class: 'dx-ex', text: exs.map(function (x) { return x === 'eda' ? 'EDA' : 'Colonoscopia'; }).join(' + ') }),
    mk('button', { type: 'button', class: 'btn ghost sm dx-x', 'aria-label': 'Cerrar', text: '✕', onclick: function () { close(); } })]);
  var foot = mk('div', { class: 'dx-f' }, [mk('span', { class: 'dx-priv', html: LOCK + '<span>' + WARN + '</span>' }), sum, mk('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: function () { close(); } }), applyB]);
  var box = mk('div', { class: 'dx-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Dictar examen completo' }, [head, mk('div', { class: 'dx-b' }, [left, right]), foot]);
  var ov = mk('div', { class: 'ov dx-ov' }, [box]);
  ov.onclick = function (e) { if (e.target === ov) close(); };

  // el dictado por voz está apagado por defecto (aviso de privacidad): se activa aquí la primera vez
  function needConsent() { return SR && UI.dictado && UI.dictado.isOn && !UI.dictado.isOn(); }
  if (needConsent()) {
    consent = mk('div', { class: 'dx-cons', role: 'note' }, [mk('span', { html: LOCK + ' <b>Activar dictado por voz.</b> ' + WARN }),
      mk('button', { type: 'button', class: 'btn primary sm', text: 'Activar y dictar', onclick: function () { UI.dictado.setOn(true); consent.remove(); consent = null; startRec(); } })]);
    left.insertBefore(consent, left.firstChild.nextSibling);
  }
  if (!SR) micB.disabled = true;

  // ---------- voz ----------
  function setListening(on) { listening = on; micB.classList.toggle('on', on); micB.setAttribute('aria-pressed', on ? 'true' : 'false'); micL.textContent = on ? 'Escuchando… (toca para pausar)' : (SR ? 'Toca para dictar' : micL.textContent); ov.classList.toggle('dx-live', on); }
  function startRec(lang) {
    if (!SR || rec) return;
    if (needConsent()) { if (consent) consent.classList.add('flash'); return; }
    try { rec = new SR(); } catch (e) { RP.toast('Dictado no disponible en este navegador'); return; }
    rec.lang = lang || 'es-CL'; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
    userStop = false; base = ta.value.replace(/\s+$/, ''); finals = []; interim = '';
    var me = rec, retried = false;
    rec.onresult = function (e) {
      finals = []; interim = '';
      for (var i = 0; i < e.results.length; i++) { var r = e.results[i], t = (r[0] && r[0].transcript || '').trim(); if (!t) continue; if (r.isFinal) finals.push(t); else interim += (interim ? ' ' : '') + t; }
      // cada pausa larga del reconocedor = fin de frase
      ta.value = base + (base && finals.length ? (/[.\n]$/.test(base) ? '\n' : '.\n') : '') + finals.join('.\n');
      interimEl.textContent = interim; micB.classList.add('hear'); clearTimeout(micB._t); micB._t = setTimeout(function () { micB.classList.remove('hear'); }, 260);
      ta.scrollTop = ta.scrollHeight; refreshSoon(true);
      if (finals.length && /\b(listo|fin del dictado|terminar dictado)\s*$/i.test(norm(finals[finals.length - 1]))) { stopRec(); }
    };
    rec.onerror = function (e) {
      var er = e && e.error;
      if (er === 'language-not-supported' && !retried && me.lang !== 'es-ES') { retried = true; me.onend = null; rec = null; setListening(false); startRec('es-ES'); return; }
      userStop = true;
      if (er === 'network') RP.toast('Dictado no disponible sin internet en este navegador', 5000);
      else if (er === 'not-allowed' || er === 'service-not-allowed') RP.toast('Micrófono bloqueado: permite el acceso en el navegador', 5000);
      else if (er && er !== 'aborted' && er !== 'no-speech') RP.toast('Dictado interrumpido');
    };
    rec.onend = function () {
      if (rec !== me) return;
      rec = null; interim = ''; interimEl.textContent = '';
      // Chrome corta solo tras un silencio largo: si no lo pausó el médico, sigue escuchando
      if (!userStop && document.body.contains(ov)) { setTimeout(function () { if (document.body.contains(ov) && !rec) startRec(me.lang); }, 120); return; }
      setListening(false); refresh();
    };
    try { rec.start(); setListening(true); } catch (e) { rec = null; setListening(false); RP.toast('No se pudo iniciar el dictado'); }
  }
  function stopRec() { userStop = true; if (rec) { try { rec.stop(); } catch (e) { } } setListening(false); }
  micB.onclick = function () { if (listening) stopRec(); else startRec(); };

  // ---------- tarjetas ----------
  var tmr = null;
  function refreshSoon(fast) { clearTimeout(tmr); tmr = setTimeout(refresh, fast ? 60 : 260); }
  ta.oninput = function () { refreshSoon(); };
  function refresh() {
    var txt = ta.value + (interim ? '\n' + interim : '');
    try { model = parse(txt); } catch (e) { console.error('dictexamen parse', e); model = { items: [], secs: [] }; }
    // lo que aún se está reconociendo (interino) se muestra tenue
    if (interim) { var gs = norm(interim); model.items.forEach(function (it) { var k = norm(it.src); if (k && gs.indexOf(k) >= 0) it.ghost = true; }); }
    if (model.items.some(function (it) { return it.kind === 'cmd' && it.cmd === 'stop'; }) && listening) stopRec();
    draw();
  }
  function secTitle(id) { var s = SECD(id); return s ? s.title : 'General'; }
  function draw() {
    // recorrido
    path.innerHTML = '';
    var have = {}; model.items.forEach(function (it) { if (it.sec) have[it.sec] = it.kind === 'normal' && !have[it.sec] ? 'n' : 'f'; });
    SEC_ORDER.filter(function (id) { var s = SECD(id); return s && (s.exam === 'both' || exs.indexOf(s.exam) >= 0) && !/_datos$|_proc$/.test(id) && (id !== 'laringe' || have.laringe); }).forEach(function (id, i, arr) {
      path.appendChild(mk('span', { role: 'listitem', class: 'dx-st' + (have[id] ? ' on' : '') + (have[id] === 'n' ? ' nrm' : ''), text: secTitle(id) }));
      if (i < arr.length - 1) path.appendChild(mk('span', { class: 'dx-sep', 'aria-hidden': 'true', text: '›' }));
    });
    // tarjetas agrupadas por sección, en el orden en que se dictaron
    cards.innerHTML = '';
    var vis = model.items.filter(function (it) { return it.kind !== 'cmd'; });
    if (!vis.length) {
      cards.appendChild(mk('div', { class: 'dx-empty' }, [mk('div', { class: 'dx-eic', html: MIC }), mk('p', { text: 'Lo que dictes aparecerá aquí, ya interpretado y listo para revisar.' }), mk('small', { text: 'Nada se agrega al informe hasta que aprietes «Aplicar».' })]));
    }
    var lastSec = null, nOn = 0, nWarn = 0, nBad = 0, newKeys = {};
    vis.forEach(function (it) {
      var gs = it.sec || '';
      if (gs !== lastSec) { cards.appendChild(mk('div', { class: 'dx-g', text: gs ? secTitle(gs) : 'Datos del examen' })); lastSec = gs; }
      var c = choice[it.key] || (choice[it.key] = {});
      var on = c.on != null ? c.on : (it.status === 'ok' || it.status === 'warn') && !it.low && it.kind !== 'normal' && it.kind !== 'concl';
      var title = '', vals = '', pv = '', note = '';
      var r = it.kind === 'find' || it.kind === 'act' ? (c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r) : null;
      if (r) { title = r.it.act ? r.label : r.label; vals = r.pv && r.pv.desc && r.pv.desc.length ? r.pv.desc.join(' · ') : ''; pv = r.text || ''; }
      else if (it.kind === 'normal') { title = secTitle(it.sec) + ': normal'; pv = 'Se mantiene el texto normal de la sección'; }
      else if (it.kind === 'sydney') { title = it.label; pv = 'Frascos según tu protocolo Sydney'; }
      else if (it.kind === 'frasco') { title = 'Biopsias' + (it.sitio ? ': ' + it.sitio : ''); vals = it.n ? it.n + (it.n === 1 ? ' muestra' : ' muestras') : ''; pv = it.warnTxt ? 'Revisar: ' + it.warnTxt : 'Nuevo frasco'; }
      else if (it.kind === 'concl') { title = 'Conclusión'; pv = 'No se dicta: la app la arma con los hallazgos'; }
      else if (it.kind === 'bad') { title = 'No entendido'; pv = c.note ? 'Irá como texto en la nota de ' + (it.sec ? secTitle(it.sec) : 'la sección') : 'Toca «Como texto» para dejarlo tal cual en la nota de la sección, o dílo de otra forma'; }
      if (on && it.kind !== 'normal' && it.kind !== 'concl' && (it.kind !== 'bad' || c.note)) nOn++;
      if (it.status === 'warn') nWarn++; if (it.status === 'bad' && !c.note) nBad++;
      var isNew = !shownKeys[it.key]; newKeys[it.key] = 1;
      var chk = it.kind === 'normal' || it.kind === 'concl' ? mk('span', { class: 'dx-ck i', 'aria-hidden': 'true', text: it.kind === 'normal' ? '✓' : 'i' })
        : it.kind === 'bad' ? mk('span', { class: 'dx-ck b', 'aria-hidden': 'true', text: '?' })
        : mk('input', { type: 'checkbox', class: 'dx-ck', 'aria-label': 'Incluir ' + title, onchange: function () { c.on = this.checked; draw(); } });
      if (chk.tagName === 'INPUT') chk.checked = on;
      var card = mk('div', { class: 'dx-c ' + it.status + (on ? '' : ' off') + (it.ghost ? ' ghost' : '') + (isNew ? ' new' : '') + ' k-' + it.kind }, [chk,
        mk('div', { class: 'dx-cb' }, [
          mk('div', { class: 'dx-ct' }, [mk('b', { text: title }), vals ? mk('span', { class: 'dx-v', text: vals }) : null]),
          it.low ? mk('div', { class: 'dx-guess', text: 'Poco seguro: márcalo solo si es esto' }) : null,
          pv ? mk('div', { class: 'dx-pv', text: pv }) : null,
          mk('div', { class: 'dx-src', title: 'Lo que se dictó' }, ['«' + it.src.trim() + '»', it.drop && it.drop.length ? mk('span', { class: 'dx-drop', title: 'Palabras que no se usaron', text: ' sin usar: ' + it.drop.join(', ') }) : null]),
          it.guess && it.guess.length ? mk('div', { class: 'dx-guess', text: 'Revisa: ' + it.guess.join(' · ') }) : null,
          it.alts && it.alts.length ? mk('div', { class: 'dx-alts' }, [mk('span', { text: '¿O era…?' })].concat(it.alts.slice(0, 2).map(function (a, ai) {
            return mk('button', { type: 'button', class: 'chip' + (c.alt === ai ? ' on' : ''), text: a.label + (a.it.s ? ' · ' + a.it.s.title : ''), onclick: function () { c.alt = c.alt === ai ? null : ai; c.on = true; draw(); } });
          }))) : null,
          it.kind === 'bad' ? mk('div', { class: 'dx-alts' }, [mk('button', { type: 'button', class: 'chip' + (c.note ? ' on' : ''), disabled: !it.sec ? 'disabled' : null, text: c.note ? '✓ Como texto en ' + secTitle(it.sec) : 'Como texto' + (it.sec ? ' en ' + secTitle(it.sec) : ' (nombra la sección)'), onclick: function () { c.note = !c.note; c.on = c.note; draw(); } })]) : null
        ])]);
      if (chk.tagName === 'INPUT') card.onclick = function (e) { if (e.target.closest('button, input')) return; c.on = !on; draw(); };
      cards.appendChild(card);
    });
    shownKeys = newKeys;
    var last = cards.querySelector('.dx-c.new'); if (last && listening) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    sum.textContent = vis.length ? nOn + ' para aplicar' + (nWarn ? ' · ' + nWarn + ' por revisar' : '') + (nBad ? ' · ' + nBad + ' no entendido' + (nBad > 1 ? 's' : '') : '') : '';
    applyB.disabled = !nOn;
  }
  function doApply() {
    if (listening) stopRec();
    refresh();
    var res = apply(model.items, choice);
    close(true);
    var tot = res.n + res.notes;
    RP.toast(tot ? '✓ ' + res.n + (res.n === 1 ? ' hallazgo aplicado' : ' aplicados') + (res.notes ? ' · ' + res.notes + ' como texto' : '') + ' · revisa lo «por confirmar» · Ctrl+Z deshace todo' : 'Nada para aplicar', 6000);
  }
  function close(applied) {
    stopRec(); clearTimeout(tmr);
    if (!applied && model.items.filter(function (it) { return it.kind !== 'cmd'; }).length && !window.confirm('¿Cerrar sin aplicar lo dictado?')) return;
    ta.value = ''; ov.remove(); document.removeEventListener('keydown', key, true);
  }
  function key(e) {
    if (!document.body.contains(ov)) { document.removeEventListener('keydown', key, true); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (listening) stopRec(); else close(); }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); if (!applyB.disabled) doApply(); }
    else if (String(e.key).toLowerCase() === 'm' && e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); micB.click(); }
  }
  document.addEventListener('keydown', key, true);
  document.body.appendChild(ov);
  if (initial) ta.value = initial;
  refresh();
  if (SR && !needConsent() && !initial) startRec(); else try { ta.focus(); } catch (e) { }
}

// ---------- botón en la barra superior (junto al buscador) y atajo Alt+D ----------
function addBtn() {
  var sb = document.querySelector('#top .searchbtn'); if (!sb || document.querySelector('#top .dx-btn')) return;
  var b = mk('button', { type: 'button', class: 'dx-btn', title: 'Dictar el examen completo (Alt+D): hallazgos, escalas, biopsias. Revisas antes de aplicar', 'aria-label': 'Dictar examen completo', 'aria-keyshortcuts': 'Alt+D', html: MIC_S + '<span>Dictar examen</span>', onclick: function () { open(); } });
  sb.parentNode.insertBefore(b, sb.nextSibling);
}
addBtn();
var top = document.getElementById('top'); if (top) new MutationObserver(addBtn).observe(top, { childList: true });
window.addEventListener('keydown', function (e) {
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyD' || String(e.key).toLowerCase() === 'd')) {
    if (document.querySelector('.ov') || (document.getElementById('home') && !document.getElementById('home').classList.contains('out') && document.getElementById('home').offsetParent)) return;
    e.preventDefault(); open();
  }
});
// ---------- en el Inicio: "Dictar" en cada examen (parte del informe normal y abre el panel) ----------
function scanHome() {
  var h = document.getElementById('home'); if (!h) return;
  Array.prototype.forEach.call(h.querySelectorAll('.hcard[data-home]'), function (c) {
    if (c.querySelector('.dx-hb2')) return;
    var ex = c.getAttribute('data-home'), go = c.querySelector('.hgo');
    var b = mk('button', { type: 'button', class: 'dx-hb2', title: 'Parte del informe normal y dicta solo lo distinto. Revisas antes de aplicar', html: MIC_S + '<span>Dictar</span>',
      onclick: function (e) { e.stopPropagation(); e.preventDefault(); try { UI.loadNormal(ex); } catch (x) { } try { UI.hideHome(); } catch (x) { } setTimeout(function () { open(); }, 60); } });
    b.addEventListener('keydown', function (e) { e.stopPropagation(); });
    if (go) { var w = mk('div', { class: 'dx-hrow' }); go.parentNode.insertBefore(w, go); w.appendChild(go); w.appendChild(b); }
    else c.appendChild(b);
  });
}
new MutationObserver(scanHome).observe(document.body, { childList: true });
scanHome();
