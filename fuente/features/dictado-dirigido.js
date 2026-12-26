// «Dictado dirigido» (Lucho, dic 2026): el panel de «Dictar examen» pregunta sección por sección y lo que se contesta
// queda en esa sección. Este archivo es la lógica (sin pantalla): las preguntas de cada examen, cómo se interpreta cada
// respuesta, los comandos de voz del modo dirigido, las preguntas que aparecen según lo contestado (biopsias sí →
// ¿de dónde?; esofagitis sin grado → ¿Los Ángeles?), los avisos de coherencia y los datos del encabezado (indicación,
// médico que solicita, premedicación), que el dictado libre no toca. La pantalla está en dictexamen.js.
// Las respuestas de las secciones se convierten en el mismo texto que el dictado libre («Esófago: …») y pasan por el
// mismo intérprete: un solo motor, las mismas tarjetas, el mismo «Aplicar».
'use strict';
var UI = window.EndoUI; if (!UI) return;
function fold(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
function cap(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
function clean(s) { return String(s || '').replace(/\s+/g, ' ').replace(/^[\s,.;:]+|[\s,;:]+$/g, '').trim(); }

// ---------- Preguntas ----------
// k: clave · q: pregunta en pantalla · say: lo que se lee en voz alta · ex: ejemplos · kind: hdr (encabezado), sec (sección
// del informe: «normal» pega su plantilla), lz, ure, bx, prep, alc, ret · sec: id de la sección · pre: prefijo del texto
var Q_EDA = [
  { k: 'ind', kind: 'hdr', hdr: 'ind', q: 'Indicación del examen', say: 'Indicación', ex: '«dispepsia», «anemia en estudio», «control de erradicación»' },
  { k: 'der', kind: 'hdr', hdr: 'der', q: 'Médico que solicita el examen', say: 'Médico que solicita', ex: '«doctora Pérez, medicina interna» · si no lo sabes: «siguiente»' },
  { k: 'pre', kind: 'hdr', hdr: 'pre', q: 'Premedicación y sedación', say: 'Premedicación', ex: '«la habitual», «midazolam 3 y fentanilo 50», «propofol por anestesista»' },
  { k: 'lar', kind: 'sec', sec: 'laringe', pre: 'Laringe', q: 'Laringe e hipofaringe', say: 'Laringe', ex: '«normal» · o lo que viste' },
  { k: 'eso', kind: 'sec', sec: 'esofago', pre: 'Esófago', q: 'Esófago', say: 'Esófago', ex: '«normal», «esofagitis Los Ángeles B», «hernia hiatal de 3 cm»' },
  { k: 'lz', kind: 'lz', sec: 'esofago', q: '¿A cuántos cm está la línea Z?', say: 'Línea Z, a cuántos centímetros', ex: '«38», «a 39 centímetros, regular»' },
  { k: 'est', kind: 'sec', sec: 'estomago', pre: 'Estómago', q: 'Estómago', say: 'Estómago', ex: '«normal», «eritema antral», «lesión subepitelial antral de 3 x 3 cm»' },
  { k: 'duo', kind: 'sec', sec: 'duodeno', pre: 'Duodeno', q: 'Duodeno', say: 'Duodeno', ex: '«normal», «úlcera bulbar de 8 mm Forrest 3»' },
  { k: 'ure', kind: 'ure', q: '¿Se tomó test de ureasa?', say: 'Test de ureasa', ex: '«no», «sí, negativo», «positivo»' },
  { k: 'bx', kind: 'bx', q: '¿Se tomaron biopsias?', say: 'Biopsias', ex: '«no», «Sydney», «sí, de antro 2 muestras»' }
];
var Q_COL = [
  { k: 'ind', kind: 'hdr', hdr: 'ind', q: 'Indicación del examen', say: 'Indicación', ex: '«tamizaje», «rectorragia», «vigilancia post-polipectomía»' },
  { k: 'der', kind: 'hdr', hdr: 'der', q: 'Médico que solicita el examen', say: 'Médico que solicita', ex: '«doctor Soto, cirugía» · si no lo sabes: «siguiente»' },
  { k: 'pre', kind: 'hdr', hdr: 'pre', q: 'Premedicación y sedación', say: 'Premedicación', ex: '«la habitual», «midazolam 3 y fentanilo 75»' },
  { k: 'prep', kind: 'prep', q: 'Preparación (Boston por segmento)', say: 'Preparación, Boston', ex: '«3 3 2», «Boston 2 2 2», «buena»' },
  { k: 'alc', kind: 'alc', q: '¿Hasta dónde se llegó?', say: 'Hasta dónde se llegó', ex: '«ciego», «íleon terminal», «hasta el transverso por mala preparación»' },
  { k: 'ile', kind: 'sec', sec: 'ileon', pre: 'Íleon', q: 'Íleon terminal', say: 'Íleon', ex: '«normal», «no se canula»' },
  { k: 'col', kind: 'sec', sec: 'colon', pre: 'Colon', q: 'Colon (hallazgos por segmento)', say: 'Colon', ex: '«normal», «pólipo de 6 mm en sigmoides, sésil, resecado con asa fría»' },
  { k: 'rec', kind: 'sec', sec: 'recto', pre: 'Recto', q: 'Recto y canal anal', say: 'Recto', ex: '«normal», «hemorroides internas grado 2»' },
  { k: 'ret', kind: 'ret', q: 'Tiempo de retiro (minutos)', say: 'Tiempo de retiro', ex: '«8», «7 minutos»' },
  { k: 'bxc', kind: 'bx', q: '¿Se tomaron biopsias?', say: 'Biopsias', ex: '«no», «sí, de colon derecho e izquierdo»' }
];
function questions(exam) {
  var cp = function (L, pfx, skip) { return L.filter(function (q) { return !skip || skip.indexOf(q.k) < 0; }).map(function (q) { var o = Object.assign({}, q); o.k = pfx + q.k; o.ex0 = pfx ? pfx.replace(/_$/, '') : ''; return o; }); };
  if (exam === 'colono') return cp(Q_COL, 'c_');
  if (exam === 'ambos') return cp(Q_EDA, 'e_').concat(cp(Q_COL, 'c_', ['der', 'pre']).map(function (q) { if (q.k === 'c_ind') { q.q = 'Indicación de la colonoscopia'; q.say = 'Indicación de la colonoscopia'; } return q; }));
  return cp(Q_EDA, 'e_');
}

// ---------- Comandos del modo dirigido ----------
// Devuelve { cmd, rest } si la frase (sola) es un comando: next (siguiente / no sé / omitir), normal, allnormal, back,
// repeat, done (listo / resumen), help, goto (ir a estómago)
var CMD = [
  [/^(siguiente|sigue|seguir|pasa|paso|pasemos|omitir|omite|salta|saltar|no se|no lo se|no sabemos|no se sabe|desconocido|pendiente|despues|luego|dejalo pendiente|deja(lo)? en blanco|en blanco|nada)$/, 'next'],
  [/^(todo normal|todo lo demas normal|lo demas normal|resto normal|el resto normal|todo el resto normal|resto sin hallazgos|todo sin hallazgos)$/, 'allnormal'],
  [/^(normal|normales|sin hallazgos|sin lesiones|sin alteraciones|de aspecto normal|aspecto normal)$/, 'normal'],
  [/^(atras|anterior|volver|vuelve|volvamos|pregunta anterior|ir atras)$/, 'back'],
  [/^(repetir|repite|repiteme|que|como|de nuevo|otra vez)$/, 'repeat'],
  [/^(listo|terminar|termine|terminamos|fin|resumen|eso es todo|ver resumen|revisar)$/, 'done'],
  [/^(ayuda|que puedo decir|comandos|ayudame)$/, 'help'],
  [/^(borra|borrar|borralo|borra eso|borra esto|borrar respuesta|limpia|limpiar|borra la respuesta)$/, 'clear']
];
function command(txt) {
  var n = fold(txt).replace(/[.,;:!¡?¿]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) return null;
  for (var i = 0; i < CMD.length; i++) if (CMD[i][0].test(n)) return { cmd: CMD[i][1] };
  var g = n.match(/^(?:ir a|ve a|anda a|vamos a|volver a|vuelve a|pregunta(?: de)?)(?: la| el)? (.+)$/);
  if (g) return { cmd: 'goto', to: g[1] };
  return null;
}
// pregunta a la que lleva «ir a estómago», o la sección que nombra una frase dicha en otra pregunta («en el duodeno, úlcera…»)
var SEC_NAMES = [
  [/^(?:en (?:el |la )?)?(laringe|hipofaringe)\b/, 'lar'], [/^(?:en (?:el |la )?)?(esofago)\b/, 'eso'], [/^(?:en (?:el |la )?)?(linea z|linea zeta)\b/, 'lz'],
  [/^(?:en (?:el |la )?)?(estomago|camara gastrica)\b/, 'est'], [/^(?:en (?:el |la )?)?(duodeno|bulbo duodenal|segunda porcion)\b/, 'duo'],
  [/^(?:en (?:el |la )?)?(ileon(?: terminal)?)\b/, 'ile'], [/^(?:en (?:el |la )?)?(colon)\b/, 'col'], [/^(?:en (?:el |la )?)?(recto|canal anal)\b/, 'rec'],
  [/^(?:test de )?(ureasa)\b/, 'ure'], [/^(biopsias?)\b/, 'bx'], [/^(indicacion)\b/, 'ind'], [/^(medico|doctor|doctora)\b/, 'der'], [/^(premedicacion|sedacion)\b/, 'pre'],
  [/^(preparacion|boston)\b/, 'prep'], [/^(tiempo de retiro|retiro)\b/, 'ret']
];
function sectionOf(txt) {
  var n = fold(txt).replace(/[.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  for (var i = 0; i < SEC_NAMES.length; i++) { var m = n.match(SEC_NAMES[i][0]); if (m) return { k: SEC_NAMES[i][1], len: m[0].length }; }
  return null;
}
function findQ(QS, short, exHint) {
  var c = QS.filter(function (q) { return q.k.replace(/^[ec]_/, '') === short || (short === 'bx' && q.kind === 'bx'); });
  if (exHint) { var c2 = c.filter(function (q) { return q.ex0 === exHint; }); if (c2.length) return c2[0]; }
  return c[0] || null;
}

// ---------- Respuestas → texto del dictado libre ----------
var YES = /^(si|sí|se tomo|se tomaron|se toman|se toma|tomado|tomadas|afirmativo|positivo para toma)\b/;
var NO = /^(no|nop|negativo para toma|no se tomo|no se tomaron|ninguna|ninguno|sin)\b/;
// número para la línea Z / retiro, aunque venga en palabras («treinta y ocho»)
function num(txt) {
  var L = UI.dxLex, q = L ? L.base(txt) : fold(txt);
  var m = q.match(/(\d+(?:,\d+)?)/); return m ? m[1] : '';
}
// texto que se agrega al dictado libre para esta respuesta ('' = nada)
function toText(q, a) {
  if (!a || a.st === 'skip' || a.st === '') return '';
  var t = clean(a.t), n0 = fold(t);
  switch (q.kind) {
    case 'sec':
      if (a.st === 'normal') return q.pre + ' normal.';
      return t ? q.pre + ': ' + t.replace(/\.$/, '') + '.' : '';
    case 'lz': {
      if (a.st === 'normal') return '';
      var x = num(t), asp = /\birregular\b/.test(n0) ? ' irregular' : /\bregular\b/.test(n0) ? ' regular' : '';
      return x ? 'Esófago: línea Z a ' + x + ' cm' + asp + '.' : (t ? 'Esófago: ' + t + '.' : '');
    }
    case 'ure': {
      if (/positiv|\+/.test(n0)) return 'Test de ureasa positivo.';
      if (/negativ/.test(n0)) return 'Test de ureasa negativo.';
      if (NO.test(n0) || /no realizad/.test(n0)) return 'Test de ureasa no realizado.';
      return '';
    }
    case 'bx': {
      if (NO.test(n0) && !/sydney/.test(n0)) return 'Sin biopsias.';
      if (/sydney/.test(n0)) return 'Biopsias Sydney.';
      var rest = clean(t.replace(/^(s[ií]|se tomaron|se toman|se tom[oó]|tomamos)(?=[\s,.]|$)[\s,.]*/i, '').replace(/^biopsias?\s*/i, '').replace(/^(de|del|en)\s+/i, ''));
      return rest ? 'Biopsias de ' + rest.replace(/\.$/, '') + '.' : '';
    }
    case 'prep': {
      var ns = (UI.dxLex ? UI.dxLex.base(t) : n0).match(/\b[0-3]\b/g);
      if (ns && ns.length === 3) return 'Boston ' + ns.join(' ') + '.';
      return t ? 'Preparación ' + t.replace(/^preparacion\s*/i, '').replace(/\.$/, '') + '.' : '';
    }
    case 'alc': {
      if (/\bileon\b/.test(n0)) return 'Se llega a íleon terminal.';
      if (/\bciego\b/.test(n0) && !/\bno\b/.test(n0)) return 'Se llega a ciego.';
      return t ? 'Colon: ' + t.replace(/\.$/, '') + '.' : '';
    }
    case 'ret': { var r = num(t); return r ? 'Tiempo de retiro ' + r + ' minutos.' : ''; }
  }
  return '';
}

// ---------- Preguntas que aparecen según lo contestado ----------
// Devuelve [{ k, kind:'fu', of, q, say, ex, add(t) → texto que se suma a la respuesta de origen }]
function followUps(q, a) {
  if (!a || a.st !== 'ok') return [];
  var n0 = fold(a.t), out = [];
  var add = function (k, qq, say, ex, fmt) { out.push({ k: q.k + '_' + k, kind: 'fu', of: q.k, q: qq, say: say, ex: ex, fmt: fmt }); };
  if (q.kind === 'bx' && YES.test(n0) && !/sydney|antro|cuerpo|angul|duoden|bulbo|esofag|colon|recto|ileon|sigmo|ciego|ascend|descend|transvers|lesion|polipo|ulcera|\d/.test(n0.replace(YES, '')))
    add('sitio', '¿De dónde y cuántas muestras?', 'De dónde y cuántas muestras', '«Sydney», «antro y cuerpo, 2 muestras», «de la lesión»', function (t) { return t; });
  if (q.kind === 'ure' && YES.test(n0) && !/positiv|negativ/.test(n0))
    add('res', '¿Resultado del test de ureasa?', 'Resultado', '«negativo», «positivo» · si aún no se lee: «pendiente»', function (t) { return t; });
  if (q.kind === 'sec' || q.kind === 'lz') {
    if (/esofagitis/.test(n0) && !/angeles|grado [a-d]\b|\b[a-d]$|la [a-d]\b/.test(n0)) add('la', '¿Grado de Los Ángeles de la esofagitis?', 'Grado de Los Ángeles', '«A», «B», «C» o «D»', function (t) { return 'Los Ángeles ' + t.replace(/^(esofagitis\s*)?(grado|los angeles|los ángeles)?\s*/i, ''); });
    if (/barret/.test(n0) && !/praga|\bc ?\d/.test(n0)) add('praga', '¿Praga del Barrett (C y M)?', 'Praga, C y M', '«C2 M4»', function (t) { return 'Praga ' + t.replace(/^praga\s*/i, ''); });
    if (/ulcera/.test(n0) && !/forrest/.test(n0)) add('forrest', '¿Forrest de la úlcera?', 'Forrest', '«1a», «2b», «3»', function (t) { return 'Forrest ' + t.replace(/^forrest\s*/i, ''); });
    if (/varices/.test(n0) && !/grado|pequen|median|grande|f[123]\b/.test(n0)) add('var', '¿Tamaño de las várices?', 'Tamaño de las várices', '«pequeñas», «grandes con signos rojos»', function (t) { return t.replace(/^v[aá]rices\s*/i, ''); });
    if (/hernia/.test(n0) && !/\d|cm/.test(fold(UI.dxLex ? UI.dxLex.base(a.t) : n0))) add('hh', '¿Cuántos cm mide la hernia?', 'Cuántos centímetros mide la hernia', '«3 cm»', function (t) { return 'de ' + t.replace(/^(hernia( hiatal)?\s*)?(de\s*)?/i, ''); });
  }
  return out;
}

// ---------- Encabezado: indicación, médico que solicita, premedicación ----------
// Se aplica directo a los datos del examen (el dictado libre no los toca). Una respuesta omitida deja el espacio marcado.
var BLANK = '________';
function hdrSec(ex) { return ex === 'colono' ? 'col_datos' : 'eda_datos'; }
function hdrApply(st, ex, kind, a) {
  var sid = hdrSec(ex), ss = st.sections[sid]; if (!ss) return false;
  var v = ss.v, t = clean(a && a.t), skip = !a || a.st === 'skip' || !t;
  var isCol = ex === 'colono';
  if (kind === 'ind') {
    var fid = isCol ? 'indic_txt' : 'indicacion_otra';
    if (skip) { if (!(v[isCol ? 'indic' : 'indicacion'] || []).length && !v[fid]) v[fid] = BLANK; return true; }
    var R = window.EndoApp && EndoApp._R, def = R && R.sections ? R.sections.filter(function (s) { return s.id === sid; })[0] : null, opts = [];
    try { opts = (def && def.fields || []).filter(function (f) { return f.id === (isCol ? 'indic' : 'indicacion'); })[0].options || []; } catch (e) { }
    opts = opts.map(function (o) { return typeof o === 'object' ? { v: String(o.v), label: o.label || String(o.v) } : { v: String(o), label: String(o) }; });
    var n0 = fold(t), hit = opts.filter(function (o) { return fold(o.label) === n0 || fold(o.v) === n0; })[0];
    if (hit) { var arr = (v[isCol ? 'indic' : 'indicacion'] || []).slice(); if (arr.indexOf(hit.v) < 0) arr.push(hit.v); v[isCol ? 'indic' : 'indicacion'] = arr; }
    else v[fid] = cap(t).replace(/\.$/, '');
    return true;
  }
  if (kind === 'der') { v.derivante = skip ? BLANK : cap(t.replace(/^(el |la )?(medico|médico|solicitante|solicita)\s*(es|:)?\s*/i, '')).replace(/\.$/, '').replace(/^Doctora\b/, 'Dra.').replace(/^Doctor\b/, 'Dr.'); return true; }
  if (kind === 'pre') {
    if (skip) return true; // la premedicación de siempre (viene marcada «por confirmar»)
    var q = UI.dxLex ? UI.dxLex.base(t) : fold(t);
    if (/\b(habitual|de siempre|la misma|lo mismo|normal|estandar)\b/.test(q)) return true;
    if (window.EndoPegar && EndoPegar.sinUso) q = EndoPegar.sinUso(q); // «sin anestesista», «no se usó propofol»
    var F = isCol ? { lido: 'Lidocaína gel', mid: 'Midazolam', fen: 'Fentanilo', pro: 'Propofol', sin: 'Sin sedación', fm: 'sedacion' } : { lido: 'lidocaina', mid: 'midazolam', fen: 'fentanilo', pro: 'propofol', anest: 'anestesista', sin: 'sin', sim: 'simeticona' };
    var key = isCol ? 'premed' : 'sedacion', L = [];
    if (/\bsin (sedacion|sedantes)\b|\bvigil\b/.test(q)) L.push(F.sin);
    if (/lidocain|xilocain/.test(q)) L.push(F.lido);
    if (/midazolam/.test(q)) L.push(F.mid);
    if (/fentanil/.test(q)) L.push(F.fen);
    if (/propofol/.test(q)) L.push(F.pro);
    if (F.anest && /anestesi/.test(q)) L.push(F.anest);
    if (F.sim && /simeticon/.test(q)) L.push(F.sim);
    if (!L.length) return false;
    if (!isCol && L.indexOf('lidocaina') < 0 && L.indexOf('sin') < 0 && (v[key] || []).indexOf('lidocaina') >= 0) L.unshift('lidocaina'); // la lidocaína tópica de siempre se mantiene
    v[key] = L; if (isCol && L.indexOf(F.pro) >= 0) v.propo_sp = !/anestesi/.test(q);
    var dose = function (re) { var m = q.match(re); return m ? Number(m[1].replace(',', '.')) : null; };
    var dm = dose(/midazolam (?:de )?(\d+(?:,\d+)?)/), df = dose(/fentanil\w* (?:de )?(\d+(?:,\d+)?)/), dp = dose(/propofol (?:de )?(\d+(?:,\d+)?)/);
    if (dm != null) v[isCol ? 'midaz' : 'midazolam_mg'] = dm;
    if (df != null) v[isCol ? 'fenta' : 'fentanilo_ug'] = df;
    if (dp != null) v[isCol ? 'propo' : 'propofol_mg'] = dp;
    return true;
  }
  return false;
}

// ---------- Avisos de coherencia (antes de aplicar) ----------
// model: lo que interpretó el dictado (tarjetas). Avisos suaves: no bloquean.
function coherence(model, answers, QS) {
  var out = [], its = (model && model.items) || [];
  var src = function (it) { return fold(it.src || ''); };
  var lab = function (it) { return fold((it.r && it.r.label) || it.label || ''); };
  its.forEach(function (it) {
    if (it.kind !== 'find') return;
    var s = src(it), l = lab(it);
    if (/ulcera/.test(l) && !/forrest/.test(s) && !/rectal|aftoide|aftas?/.test(l)) out.push('Úlcera sin Forrest: di «Forrest 3» (u otro)');
    if (/esofagitis/.test(l) && !/angeles|grado [a-d]\b|\bla [a-d]\b/.test(s)) out.push('Esofagitis sin grado de Los Ángeles');
    if (/barrett/.test(l) && !/praga|\bc ?\d/.test(s)) out.push('Barrett sin Praga (C y M)');
    if (/hernia hiatal/.test(l) && !/\d/.test(s)) out.push('Hernia hiatal sin tamaño (cm)');
    if (/polipo|lesion subepitelial|lst|neoplasia/.test(l) && !/\d/.test(s)) out.push(cap(l.split(' ')[0]) + ' sin tamaño');
  });
  var bxYes = its.some(function (it) { return it.kind === 'frasco' || it.kind === 'sydney'; }), bxNo = its.some(function (it) { return it.kind === 'nobx'; });
  if (bxYes && bxNo) out.push('Dice «sin biopsias» y también biopsias: revisa');
  its.forEach(function (it) { if (it.kind === 'frasco' && !it.sitio) out.push('Biopsias sin sitio: di de dónde'); });
  // pendientes del modo dirigido
  (QS || []).forEach(function (q) {
    var a = answers && answers[q.k];
    if (q.kind === 'fu') { if (!a || a.st !== 'ok') out.push('Pendiente: ' + q.q.replace(/^¿|\?$/g, '')); return; }
    if (!a || a.st === 'skip' || a.st === '') out.push('Pendiente: ' + q.q.replace(/^¿|\?$/g, '') + (q.kind === 'hdr' && q.hdr !== 'pre' ? ' (queda el espacio en el informe)' : q.kind === 'sec' ? ' (queda la plantilla normal)' : ''));
    else if (q.kind === 'ure' && a.st === 'ok' && !toText(q, a) && !(answers[q.k + '_res'] && answers[q.k + '_res'].st === 'ok' && /positiv|negativ/.test(fold(answers[q.k + '_res'].t)))) out.push('Test de ureasa: falta el resultado (positivo o negativo)');
  });
  return out.filter(function (x, i) { return out.indexOf(x) === i; });
}

// números que se muestran en grande al contestar: «3 × 3 cm», «38 cm», «Forrest 3»…
function bigNums(txt) {
  var q = UI.dxLex ? UI.dxLex.base(txt) : fold(txt), out = [], m;
  var re = /\b(\d+(?:,\d+)?)(mm|cm)(?: x(\d+(?:,\d+)?)(mm|cm))?|\b(\d+(?:,\d+)?)(?: ?(min|minutos|muestras?|mg|mcg|ug))?\b/g;
  while ((m = re.exec(q)) && out.length < 4) {
    if (m[1]) out.push(m[1] + (m[3] ? ' × ' + m[3] : '') + ' ' + (m[4] || m[2]));
    else if (m[5]) out.push(m[5] + (m[6] ? ' ' + m[6].replace(/^minutos$/, 'min').replace(/^ug$/, 'µg') : ''));
  }
  return out;
}

UI.dxGuide = { questions: questions, command: command, sectionOf: sectionOf, findQ: findQ, toText: toText, followUps: followUps, hdrApply: hdrApply, coherence: coherence, bigNums: bigNums, BLANK: BLANK, fold: fold };
