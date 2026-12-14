// "Dictar examen": se dicta el examen completo de corrido y la app lo interpreta en hallazgos, clasificaciones,
// campos (Hill, Kimura, Boston, retiro, ureasa…), biopsias/frascos y secciones normales. NADA se aplica solo:
// cada frase interpretada aparece como tarjeta (verde = entendido, ámbar = revisar, sin marcar = poco seguro, rojo =
// no entendido) y el médico aplica todo de una vez (un solo Ctrl+Z lo deshace). La conclusión NO se dicta.
// Capas: 1) léxico (features/dictado-lexico.js: términos mal oídos, números, muletillas, correcciones, negaciones);
// 2) gramática de escalas (features/dictado-vozescalas.js: cada clasificación con su valor y su casa anatómica);
// 3) el buscador de Ctrl+K (core.js openPalette headless) para el resto, con la sección dictada como contexto;
// 4) confianza calibrada: verde solo si el hallazgo se nombró; ámbar si se adivinó un valor o sitio; sin marcar si
// lo propuesto no comparte palabras con lo dicho. Lo que no tiene vocabulario clínico (ruido) se ignora en silencio.
// Privacidad: el reconocimiento de voz del navegador/sistema puede enviar el audio a Google/Apple/Microsoft; la app
// no guarda audio ni transcripción (solo en memoria mientras el panel está abierto).
'use strict';
var UI = window.EndoUI, RP = UI && UI.rapido, RG = window.EndoApp && EndoApp._R, LX = UI && UI.dxLex, DXS = UI && UI.dxScales;
if (!UI || !RP || !RP.resolver || !RG || !LX || !DXS) return;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');

var norm = LX.norm;
function mk(tag, a, kids) {
  var e = document.createElement(tag);
  Object.keys(a || {}).forEach(function (k) { var v = a[k]; if (v == null || v === false) return; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
function cap(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
function SECD(id) { return RG.sections.filter(function (s) { return s.id === id; })[0]; }
function FINDD(id) { return RG.findings.filter(function (f) { return f.id === id; })[0]; }
function examsOf(ex) { return ex === 'ambos' ? ['eda', 'colono'] : [ex]; }
function secOk(id) { var s = SECD(id), st = UI.state(); return !!(s && st && st.sections[id] && (s.exam === 'both' || examsOf(st.exam).indexOf(s.exam) >= 0)); }

// ================= 1) Del habla al texto normalizado =================
// reescrituras propias de este panel (lo común del habla está en dxLex: números, unidades, términos mal oídos)
var PHR = [
  [/\b(\d+(?:,\d+)?)mm de diametro\b/g, '$1mm'],
  [/\bf (\d)\b/g, 'f$1'],
  [/\besofagitis( erosiva| por reflujo)?(?: grado| clase| tipo)? ([abcd])\b/g, 'esofagitis los angeles $2'], [/\blos angeles grado ([abcd])\b/g, 'los angeles $1'],
  [/\bh pylori\b/g, 'pylori'],
  [/\beritema(?:tos)? (?:en |del |de )?(?:el |la )?(antro|antral|cuerpo|corporal|fondo|difuso|parcelar)(?: (?:y (?:en )?|del |de )?(?:el )?(cuerpo|antro))?\b/g, function (m, a, b) { var D = { antro: 'antral', antral: 'antral', cuerpo: 'corporal', corporal: 'corporal', fondo: 'corporal', difuso: 'pangastritis', parcelar: '' }; var d = b && D[b] && D[b] !== D[a] ? 'pangastritis' : D[a]; return 'gastropatia eritematosa' + (d ? ' ' + d : ''); }],
  [/\b(?:de|desde) (?:la )?arcada(?: dentaria| dental)?\b/g, ' '], [/\b(?:de|desde) (?:los )?incisivos\b/g, ' '], [/\bpreparacion (?:de )?(?:escala )?(?:de )?boston\b/g, 'boston'],
  [/\bgastropatia (?:de )?(?:aspecto |tipo )?(erosiv|eritematos|nodular|atrofic|congestiv|hemorragic)[oa]?s?\b/g, function (m, a) { return 'gastropatia ' + (a === 'nodular' ? a : a + 'a'); }],
  [/\bgastropatia (erosiva|eritematosa|nodular|congestiva|hemorragica|atrofica) (?:en |del |de )?(?:el |la )?(antro|cuerpo|fondo)\b/g, function (m, a, b) { return 'gastropatia ' + a + ' ' + (b === 'antro' ? 'antral' : 'corporal'); }],
  [/\b(los angeles [abcd]) (?:de|segun) (?:la )?(?:clasificacion )?(?:de )?los angeles\b/g, '$1'],
  [/\bunion escamocolumnar\b/g, 'linea z'],
  [/\b(hemorroides( internas)?)(?: grado| goligher)? (\d)\b/g, '$1 goligher $3'],
  [/\b(varices( esofagicas| gastricas)?)(?: grado| de grado)? ([1-3])\b(?!mm|cm)/g, '$1 f$3'],
  [/\b(no) (recuperad[oa]s?)\b/g, 'norecup'], [/\b(?:se )?(resecad[oa]s?|resecan?|extraen?|extirpan?|extraid[oa]s?|tratad[oa]s?|realizad[oa]s?|efectuad[oa]s?)\b/g, ' '], [/\brecuperad[oa]s?\b/g, 'recup'],
  [/\bretroflexion\b/g, 'retrovision'],
  [/\b(?:con )?atrofia (parcial |total )?de (?:las )?vellosidades\b/g, 'vellosidades atrofia $1'], [/\bvellosidades (?:de aspecto )?(?:normal|normales)\b/g, 'vellosidades normales'],
  // LST: subtipos dichos en palabras → la opción
  [/\b(?:lesion(?:es)? )?(?:de )?extension lateral\b/g, 'lst'], [/\bgranular homogene[oa]s?\b/g, 'lst-g-h'], [/\bgranular nodular(?: mixt[oa])?\b/g, 'lst-g-nm'],
  [/\bno granular (?:pseudo ?deprimid[oa]?|pseudodeprimid[oa]?)\b/g, 'lst-ng-pd'], [/\bno granular (?:plan[oa] )?elevad[oa]?\b/g, 'lst-ng-fe']
];
function prep(text) {
  var q = LX.base(text);
  PHR.forEach(function (p) { q = q.replace(p[0], p[1]); });
  return LX.fillers(q);
}
// palabras con que sigue la frase anterior (", sésil, en sigmoides, resecado con asa fría")
var CONT = /^(se realiza|se efectua|ligadura|hemostasia|se colocan?|se inyecta|inyeccion|en|con|de|del|a|al|y|e|sin|tipo|clase|grado|paris|forrest|que|no|nice|jnet|kudo|praga)\b|^(sesil|pediculad|semipediculad|plan[oa]s?\b|resecad|extraid|recuperad|tomad|tratad|enviad|aspecto|bordes?\b|fondo|base|cubiert|localizad|ubicad|situad|ocupando|compromet|circunferencial|friable|erosionad|ulcerad|\d)/;

// ================= 2) Secciones dictadas y cortes de frase =================
// sustantivo de sección al inicio de la frase: fija el contexto ("Esófago: …", "En el estómago …")
var SEC_W = [
  [/^(laringe|hipofaringe)\b/, 'laringe', 1], [/^(esofago|union esofagogastrica|ueg)\b/, 'esofago', 1], [/^(estomago|camara gastrica)\b/, 'estomago', 1],
  [/^(piloro)\b/, 'piloro', 1], [/^(duodeno|bulbo duodenal|segunda porcion( duodenal)?)\b/, 'duodeno', 1], [/^(ileon( terminal)?|valvula ileocecal)\b/, 'ileon', 1],
  [/^(colon|marco colonico)\b/, 'colon', 1], [/^(ciego|colon ascendente|ascendente|colon transverso|transverso|colon descendente|descendente|sigmoides|colon sigmoides|angulo hepatico|angulo esplenico)\b/, 'colon', 0],
  [/^(recto|canal anal|ano)\b/, 'recto', 1]
];
var NORMAL = /^(es |se ve |de aspecto |con |sin |y )?(mucosa |aspecto |de aspecto )?(normal(es)?|sin (lesiones|hallazgos|alteraciones|particularidades)( patologicas| significativas)?|aspecto normal|de caracteristicas normales|indemne|sin hallazgos patologicos)$/;
var MID_SEC = /\s(?=(esofago|estomago|piloro|duodeno|laringe|ileon|colon|recto)\b)/g; // sin "punto": cortar antes de un órgano nombrado como título
// el reconocedor de voz casi nunca pone puntos: se corta también antes de las palabras con que empieza un hallazgo o una escala de campo
var START_W = ['volviendo', 'regresando', 'de vuelta', 'retomando', 'hernia', 'esofagitis', 'linea z', 'eritema', 'erosion', 'erosiones', 'polipos?', 'polito', 'kimura', 'quimura', 'atrofia kimura',
  'gil', 'jill', 'hill', 'biopsias?', 'ulceras?', 'test de ureasa', 'test de la ureasa', 'ureasa', 'diverticul[a-z]*', 'hemorroides', 'tiempo de retiro', 'boston', 'toronto', 'varices', 'angiodisplasias?', 'angiectasias?',
  'barrett', 'barret', 'gastropatia', 'metaplasia', 'lesion', 'lesiones', 'estenosis', 'xantoma', 'duodenitis', 'bulbitis', 'candidiasis', 'lipoma', 'melanosis', 'cicatriz', 'tatuaje', 'fisura', 'mallory', 'colitis', 'ileitis',
  'gastritis', 'nodulo', 'nodulos', 'placas', 'mucosa'];
var START = new RegExp('\\s(?=(' + START_W.join('|').replace(/ /g, '\\s') + ')\\b)', 'g');
// frase que solo sigue a la anterior tras una pausa ("… pólipo de 15 mm en transverso | resecado con asa caliente")
var LINE_CONT = /^(se realiza|se efectua|ligadura|hemostasia|se colocan?|se inyecta|sesil|pediculad|semipediculad|resecad|extraid|recuperad|no recuperad|con (asa|pinza|clip|argon)|tratad|enviad|forrest|forest|paris|grado|tipo|clase|nice|jnet|kudo|praga)/;
var BACK = /^(un|una|unos|unas|se|observa|observan|observo|aprecia|aprecian|visualiza|visualizan|evidencia|evidencian|hay|toma|toman|tomaron|tomamos|tambien|ademas|preparacion|escala|otro|otra|otros|otras|varios|varias|multiples|escasos|escasas|clasificacion|realiza|realizan|efectua|efectuan)$/;
var PREP = /^(en|de|del|al|a|el|la|los|las|hacia|hasta|por|con|sin|tipo|o|no|ni)$/;
var LEAD = /^(y |luego |despues |ahora |volviendo (a |al |a la )?|regresando (a |al |a la )?|de vuelta (a |al |en )?|retomando |nuevamente |otra vez |tambien |en |en el |en la |al |a |el |la |hacia )+/;
var LOCS = null, LOCW = null;
function locsInit() {
  if (LOCS) return;
  LOCS = {}; LOCW = {};
  RG.sections.forEach(function (s) { (s.locations || []).forEach(function (l) { LOCS[norm(l).replace(/[()]/g, '')] = 1; }); });
  'antro cuerpo fondo incisura angulo cardias bulbo sigmoides ciego ascendente transverso descendente recto ileon piloro prepilorico prepilorica fornix colon derecho izquierdo distal proximal alto medio bajo'.split(' ').forEach(function (w) { LOCS[w] = 1; });
  Object.keys(LOCS).forEach(function (l) { l.split(' ').forEach(function (w) { if (w.length > 3 && !/^(del|las|los|region|cara|pared|tercio|porcion|union)$/.test(w)) LOCW[w] = 1; }); });
}
function isLocWord(w) { locsInit(); return !!LOCW[w]; }
// "antro", "en el antro e incisura", "colon ascendente y transverso": solo sitios
function isLoc(text) {
  locsInit();
  var q = LX.fillers(LX.base(text)).replace(LEAD, '');
  if (!q) return false;
  return q.split(/ (?:y|e|o|y en|hasta)(?: el| la)? /).every(function (p) { p = p.replace(/^(el |la |colon )/, ''); return !!p && (LOCS[p] || LOCS['colon ' + p] || p.split(' ').every(function (w) { return LOCW[w] || /^(de|del|la|el|en)$/.test(w); })); });
}
// órgano por el sitio nombrado en la frase ("bulbo" → duodeno, "sigmoides" → colon)
var LOC2SEC = [[/\b(bulbo|bulbar|segunda porcion|rodilla duodenal|papila|duodenal|duodenales)\b/, 'duodeno'], [/\b(antro|antral|incisura|cardias|fondo gastrico|fornix|prepilorica|curvatura (menor|mayor)|gastrica|gastrico|gastricas|gastricos)\b/, 'estomago'],
  [/\b(ciego|cecal|ascendente|transverso|descendente|sigmoides|angulo (hepatico|esplenico)|apendicular)\b/, 'colon'], [/\b(recto|rectal|canal anal|margen anal)\b/, 'recto'], [/\b(ileon|ileal|ileocecal)\b/, 'ileon'],
  [/\b(esofago|esofagica|esofagico|union esofagogastrica|tercio (superior|medio|inferior) del esofago)\b/, 'esofago']];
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
var NUMW = '(?:\\d+|' + Object.keys(LX.NUM).join('|') + ')', NUMCOMA = new RegExp('\\b(' + NUMW + ') (coma|punto) (' + NUMW + ')\\b', 'gi');
function splitSegments(raw) {
  // cada línea (cada pausa del reconocedor) va por separado; puntuación por voz ("punto", "coma") con el convertidor de los campos de texto
  var out = [];
  String(raw || '').split(/\n+/).forEach(function (line) {
    // Boston por segmento ("colon derecho dos, colon transverso tres…"): una sola expresión, no tres secciones
    line = line.replace(/\b(?:boston\s+(?:de\s+)?)?(?:colon\s+)?derecho\s+(\S+)\s+(?:colon\s+)?transverso\s+(\S+)\s+(?:colon\s+)?izquierdo\s+(\S+)/gi, 'boston $1 $2 $3');
    // "tres coma cinco centímetros": la coma entre números es decimal, no puntuación
    line = line.replace(NUMCOMA, function (m, a, sep, b) { return a + ' ' + (/^coma$/i.test(sep) ? 'qqcomaqq' : 'qqpuntoqq') + ' ' + b; });
    var t = UI.dictado && UI.dictado.punct ? UI.dictado.punct(line, true) : line;
    t = t.replace(/qqcomaqq/gi, 'coma').replace(/qqpuntoqq/gi, 'punto');
    t.split(/[.;\n]+/).forEach(function (seg) {
      var s = seg.trim(); if (!s) return;
      // corta antes de "estómago", "duodeno"… y de "pólipo", "hernia"… si no van tras preposición ("pólipo en estómago" no se corta)
      var ps = [];
      cutAt(s, MID_SEC, false).forEach(function (p) { ps = ps.concat(cutAt(p, START, true)); });
      // "en sigmoides | pólipo de 6 mm": el sitio dicho antes del hallazgo va con él; dicho solo tras una pausa, con el anterior
      for (var i = 0; i < ps.length; i++) {
        if (i + 1 < ps.length && isLoc(ps[i])) { ps[i + 1] = ps[i] + ', ' + ps[i + 1]; continue; }
        if (out.length && (LINE_CONT.test(norm(ps[i])) || (ps.length === 1 && isLoc(ps[i]) && !SEC_W.some(function (x) { return x[0].test(norm(ps[i])); })))) { out[out.length - 1] += ', ' + ps[i]; continue; }
        out.push(ps[i]);
      }
    });
  });
  return out;
}

// ================= Vocabulario clínico (para separar lo clínico del ruido) =================
// Solo hallazgos, sitios, títulos de sección, campos de las secciones de hallazgos y escalas (no indicaciones, sedación…)
var CLIN = null, CLIN5 = null, NONCLIN = {};
LX.NONCLIN.forEach(function (w) { NONCLIN[w] = 1; });
// palabras clínicas que no nombran un hallazgo (sitios, adjetivos de órgano, posición): no bastan para "nombrar"
var GENERIC = {}; ('lesion lesiones mucosa aspecto zona area imagen signos hallazgo hallazgos sugerente compatible leve leves moderada moderado moderadas severa severo grave pequena pequenas pequeno pequenos grande grandes ' +
  'multiples multiple escasos escasas escasa aislado aislada aislados aisladas unico unica gastrica gastrico gastricas gastricos duodenal duodenales esofagica esofagico esofagicas colonica colonico rectal ' +
  'retrovision retroflexion vision directa visualiza paso equipo endoscopio examen tipo grado clase estadio presente presentes ausente normal normales distal proximal tercio superior inferior medio porcion ' +
  'pared cara curvatura menor mayor anterior posterior lateral derecha izquierda derecho izquierdo alto bajo terminal interna internas externa externas margen cubierta cubiertas cubierto fibrina fibrinoso fibrinosa limpia limpio base bordes borde regulares regular irregulares irregular solevantados solevantado elevados elevad deprimid edematos friabl hiperemic aspecto fragmentos fragmento bandas banda clips clip hemoclips').split(' ').forEach(function (w) { GENERIC[w] = 1; });
var CLIN_SECS = { esofago: 1, estomago: 1, piloro: 1, duodeno: 1, eda_proc: 1, ileon: 1, colon: 1, recto: 1, col_proc: 1, laringe: 1 };
function clinInit() {
  if (CLIN) return;
  CLIN = {}; CLIN5 = {};
  var add = function (s) { norm(s).split(/[^a-z0-9ñ]+/).forEach(function (w) { if (w.length > 2 && !NONCLIN[w] && !/^\d/.test(w)) CLIN[w] = 1; }); };
  var addF = function (f) { add(f.label || ''); if (Array.isArray(f.options)) f.options.forEach(function (o) { add(o && typeof o === 'object' ? (o.label || '') + ' ' + o.v : o); }); };
  RG.findings.forEach(function (f) { add(f.label + ' ' + (f.keywords || '')); (f.fields || []).forEach(function (x) { if (/^(chips|multi|select|loc|locs)$/.test(x.type)) addF(x); }); });
  RG.sections.forEach(function (s) { if (!CLIN_SECS[s.id]) return; add(s.title); (s.locations || []).forEach(add); (s.fields || []).forEach(function (x) { if (x.type !== 'text' && !/^(tecnica|contenido|paso|presion|eventos|tolerancia|tiempo)$/.test(x.id)) addF(x); }); });
  DXS.SCALES.forEach(function (d) { d.names.forEach(add); });
  'sesil sesiles pediculado semipediculado pangastritis eritema congestiva ectopia antral bulbar bulbo ileal sydney ureasa pylori boston retiro hill kimura gave lst biopsia biopsias frasco muestras normal gastritis bulbitis polipo polipos ligadura bandas'.split(' ').forEach(function (w) { CLIN[w] = 1; });
  Object.keys(CLIN).forEach(function (w) { if (w.length >= 5) CLIN5[w.slice(0, 5)] = 1; });
}
function clinical(w) { clinInit(); if (!w || NONCLIN[w] || w.length < 3 || /^\d/.test(w)) return false; return !!(CLIN[w] || (w.length >= 5 && CLIN5[w.slice(0, 5)])); }
function hasClin(q) { return String(q || '').split(' ').some(clinical); }
// palabra que nombra un hallazgo (clínica, no sitio ni adjetivo genérico)
function nounWord(w) { return clinical(w) && !GENERIC[w] && !isLocWord(w) && !/^(cm|mm|min|recup|norecup|en|con)$/.test(w); }
// relleno al comienzo sin vocabulario clínico ("valdo paciente con…", "eh ya", ruido del reconocedor): se quita
function stripLead(q) {
  var w = q.split(' '), i = 0;
  while (i < w.length && !clinical(w[i]) && !/^\d/.test(w[i]) && !/^(no|sin|ausencia|norecup|recup)$/.test(w[i]) && !(w[i].length <= 2 && i + 1 < w.length && /^\d/.test(w[i + 1]))) i++;
  if (i && i < w.length && /^(no|sin|ausencia)$/.test(w[i]) === false && /^(de|en|con|del|al|a)$/.test(w[i - 1] || '') && isLocWord(w[i])) i--; // "en antro": la preposición del sitio se conserva
  return w.slice(i).join(' ');
}
// "várices pequeñas sin signos rojos": lo negado dentro de la frase no se busca (nunca agrega "puntos rojos")
function dropNegTail(q) {
  var w = q.split(' '), out = [], neg = [];
  for (var i = 0; i < w.length; i++) {
    if (w[i] === 'sin' || (w[i] === 'no' && /^(se|hay|presenta|tiene)$/.test(w[i + 1] || ''))) {
      var j = i + 1; while (j < w.length && j - i <= 4 && !/^(con|y|en|resecad|de)$/.test(w[j]) && !/^\d/.test(w[j])) j++;
      neg.push(w.slice(i, j).join(' ')); i = j - 1; continue;
    }
    out.push(w[i]);
  }
  return { q: out.join(' '), neg: neg };
}

// ================= Aprendizaje (solo en este equipo) =================
// alias: frase dictada → cómo se busca ("lo que quise decir"); pick: frase → hallazgo elegido en «¿O era…?»;
// note: frase que se deja como texto. Nunca datos del paciente: solo frases clínicas, en localStorage de este equipo.
var KLEARN = 'endoinforme.v1.dxaprende';
function learnGet() { try { var o = JSON.parse(localStorage.getItem(KLEARN) || 'null'); if (o && typeof o === 'object') return { alias: o.alias || {}, pick: o.pick || {}, note: o.note || {} }; } catch (e) { } return { alias: {}, pick: {}, note: {} }; }
function learnSet(o) { try { localStorage.setItem(KLEARN, JSON.stringify(o)); } catch (e) { } }
function learnCount() { var o = learnGet(); return Object.keys(o.alias).length + Object.keys(o.pick).length + Object.keys(o.note).length; }
function learnKey(src) { return prep(src).replace(/\b(no)?recup\b/g, ' ').replace(/\s+/g, ' ').trim(); }

// ================= 3) Interpretar =================
var RES = {};
function resolver(sec) { var k = sec || '-'; if (!RES[k]) RES[k] = RP.resolver({ sec: sec || '', boost: 70 }); return RES[k]; }
function tryRes(sec, q) {
  if (!q) return null;
  var r = resolver(sec).resolve(q); if (!r.length) return null;
  return r;
}
// el buscador exige que cada palabra calce; en lo dictado sobran palabras: se prueba quitando las que no aportan
function resolveLoose(sec, q) {
  var r, q2 = q.replace(/\b(\d+(?:[.,]\d+)?)(mm|cm|min)\b/g, '$1');
  if (q2 !== q && (r = tryRes(sec, q2)) && r[0].it.fvk) return { r: r, q: q2, drop: [] };
  r = tryRes(sec, q); if (r) return { r: r, q: q, drop: [] };
  var toks = q.split(' ');
  var keep = toks.filter(function (t) { return clinical(t) || /^\d/.test(t) || /^[a-z]\d/.test(t); });
  var drop = toks.filter(function (t) { return keep.indexOf(t) < 0; });
  if (keep.length && drop.length && (r = tryRes(sec, keep.join(' ')))) return { r: r, q: keep.join(' '), drop: drop };
  // sin adjetivos genéricos ("pequeña") ni sitios: lo que queda es el nombre del hallazgo
  [function (t) { return !GENERIC[t]; }, function (t) { return !GENERIC[t] && !isLocWord(t); }].forEach(function (fl) {
    if (r && r.ok) return;
    var k2 = keep.filter(function (t) { return /^\d/.test(t) || fl(t); });
    if (k2.length && k2.length < keep.length && k2.some(nounWord)) { var rr = tryRes(sec, k2.join(' ')); if (rr && !rr[0].it.act && namedBy(rr[0].it.f, k2.join(' ')) === 'label') r = { ok: 1, res: { r: rr, q: k2.join(' '), drop: drop.concat(keep.filter(function (t) { return k2.indexOf(t) < 0; })) } }; }
  });
  if (r && r.ok) return r.res;
  // de a una palabra
  if (keep.length > 1 && keep.length <= 14) {
    var best = null;
    // gana lo que sigue nombrando el hallazgo (no lo que calza solo por haber quitado su nombre)
    var rank = function (rr, qq) { return (rr[0].it.act ? 0 : namedBy(rr[0].it.f, qq) === 'label' ? 1000 : 0) + rr[0].sc; };
    keep.forEach(function (t, i) { var qq = keep.slice(0, i).concat(keep.slice(i + 1)).join(' '), rr = tryRes(sec, qq); if (rr && (!best || rank(rr, qq) > best.k)) best = { r: rr, q: qq, drop: drop.concat([t]), k: rank(rr, qq) }; });
    if (best) return best;
    // acortando desde el final (el nombre del hallazgo suele ir primero)
    for (var n = keep.length - 1; n >= 1; n--) { var qe = keep.slice(0, n).join(' '); if ((r = tryRes(sec, qe))) return { r: r, q: qe, drop: drop.concat(keep.slice(n)) }; }
  }
  return null;
}
// escala → [sección del mapa, región] (para tarjetas sin escala de la gramática: compatibilidad)
function scaleReg(label) {
  var l = norm(label || '');
  if (/kimura/.test(l)) return /c-?1\b/.test(l) ? ['estomago', 'antro'] : /c-?2\b/.test(l) ? ['estomago', 'angulo'] : /c-?3\b|o-?[123]\b/.test(l) ? ['estomago', 'cuerpo'] : null;
  if (/\bhill\b|praga|linea z|barrett/.test(l)) return ['esofago', 'ueg'];
  return null;
}
// sinónimos de una palabra que nombran el hallazgo aunque no esté en su nombre
var NAMESYN = { gastritis: 'gastropatia', eritema: 'eritematosa', sesil: 'polipo', pediculado: 'polipo', semipediculado: 'polipo', bulbitis: 'duodenitis', reflujo: 'esofagitis', erge: 'esofagitis',
  angiodisplasia: 'angiectasias', tne: 'neuroendocrino', carcinoide: 'neuroendocrino', almorranas: 'hemorroides', diverticulosis: 'diverticular', diverticulos: 'diverticular', polipos: 'polipo', erosiones: 'erosiones',
  menetrier: 'pliegues', pangastritis: 'gastropatia', eoe: 'eosinofilica', moniliasis: 'candidiasis', placas: 'candidiasis', ulceras: 'ulcera', xantomas: 'xantoma', lst: 'lst' };
// ¿cuánto se nombró el hallazgo propuesto? 'label' (una palabra de su nombre), 'kw' (solo por sus palabras clave), '' (nada en común)
function namedBy(F, q) {
  if (!F) return '';
  var lab = ' ' + norm(F.label).replace(/[^a-z0-9ñ]+/g, ' ') + ' ', kw = ' ' + norm(F.keywords || '').replace(/[^a-z0-9ñ]+/g, ' ') + ' ';
  var toks = q.split(' ').filter(nounWord), how = '';
  toks.forEach(function (t) {
    var st = t.length >= 6 ? t.slice(0, 5) : t, s2 = NAMESYN[t];
    if (lab.indexOf(' ' + st) >= 0 || (s2 && lab.indexOf(' ' + s2.slice(0, 5)) >= 0)) how = 'label';
    else if (!how && kw.indexOf(' ' + st) >= 0) how = 'kw';
  });
  return how;
}
// textos de los valores elegidos (una palabra que eligió un valor no "sobró")
function chosen(r) { return ' ' + norm(r.pv && r.pv.desc ? r.pv.desc.join(' ') : '').replace(/[^a-z0-9ñ]+/g, ' ') + ' '; }
// la palabra ya está en el nombre o en las palabras clave del hallazgo (no "sobró")
function inName(F, w) { var t = ' ' + norm(F.label + ' ' + (F.keywords || '')).replace(/[^a-z0-9ñ]+/g, ' '); return t.indexOf(' ' + (w.length >= 6 ? w.slice(0, 5) : w)) >= 0; }
// valores elegidos solo por el comienzo de la palabra ("cuerpo" → ¿alto, medio o bajo?): se avisa
function post(top, res) {
  var F = top.it.f.fields || [], toks = res.q.split(' ');
  var pv = top.pv || (top.pv = { vals: {}, desc: [], used: {} });
  var rf = F.filter(function (f) { return f.id === 'recup'; })[0];
  if (rf && res.recup) {
    var yes = res.recup === 'si';
    pv.vals.recup = rf.type === 'bool' ? yes : (yes ? 'sí' : 'no'); pv.desc.push(yes ? 'pieza recuperada' : 'pieza no recuperada');
  }
  res.guess = res.guess || [];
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
  // "antro e incisura": varios sitios dichos en un campo de varios sitios
  F.forEach(function (f) {
    if (f.type !== 'locs' && f.type !== 'multi') return;
    var O = (Array.isArray(f.options) ? f.options : f.type === 'locs' ? (top.it.s.locations || []) : []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; });
    if (f.type === 'multi' && !(pv.vals[f.id] && pv.vals[f.id].length)) return;
    var cur = (pv.vals[f.id] || []).slice();
    O.forEach(function (o) { var w0 = o.l.replace(/\(.*?\)/g, '').trim().replace(/^colon /, ''); if (cur.indexOf(o.v) < 0 && w0.length >= 4 && (' ' + (res.full || res.q) + ' ').indexOf(' ' + w0 + ' ') >= 0 && !cur.some(function (c) { return norm(c).indexOf(w0) >= 0; })) cur.push(o.v); });
    if (cur.length > (pv.vals[f.id] || []).length && cur.length > 1) pv.vals[f.id] = cur;
  });
}
// opciones dichas tal cual ("ligadura" → Tratamiento: ligadura, no «Escaras post-ligadura») y conteos ("4 bandas", "2 clips")
function optsList(f) { return (Array.isArray(f.options) ? f.options : []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: norm(o.label || o.v) } : { v: o, l: norm(o) }; }); }
var COUNTN = { bandas: 'banda', banda: 'banda', clips: 'clip', clip: 'clip', hemoclips: 'clip', hemoclip: 'clip', fragmentos: 'frag', fragmento: 'frag', cordones: 'cordon', cordon: 'cordon' };
function exactAndCounts(top, res) {
  var F = top.it.f.fields || [], pv = ensurePv(top), txt = ' ' + (res.full || res.q) + ' ', toks = txt.trim().split(' ');
  toks.forEach(function (t) {
    if (t.length < 5 || isLocWord(t)) return;
    var ex = null, eo = null;
    F.some(function (f) { if (!/^(multi|chips)$/.test(f.type)) return false; var o = optsList(f).filter(function (o) { return norm(o.v) === t || o.l === t; })[0]; if (o) { ex = f; eo = o; return true; } return false; });
    if (!ex) return;
    var cur = pv.vals[ex.id];
    if (ex.type === 'multi') { cur = Array.isArray(cur) ? cur.slice() : []; if (cur.indexOf(eo.v) < 0) { cur.push(eo.v); pv.vals[ex.id] = cur; pv.desc.push(eo.l); } }
    else if (cur == null) { pv.vals[ex.id] = eo.v; pv.desc.push(eo.l); }
    F.forEach(function (f) {
      if (f === ex || pv.vals[f.id] == null || !Array.isArray(f.options)) return;
      var v = pv.vals[f.id], v0 = Array.isArray(v) ? v[0] : v, o2 = optsList(f).filter(function (o) { return o.v === v0; })[0];
      if (o2 && o2.l !== t && o2.l.split(/[\s\/()-]+/).indexOf(t) >= 0 && !o2.l.split(/[\s\/()-]+/).some(function (w) { return w !== t && w.length > 3 && toks.indexOf(w) >= 0; })) delete pv.vals[f.id];
    });
  });
  // campos sí/no nombrados ("se coloca endoloop")
  F.forEach(function (f) { if (f.type !== 'bool' || pv.vals[f.id] != null) return; var w0 = norm(f.label || '').split(/[^a-z0-9ñ]+/)[0]; if (w0 && w0.length >= 5 && toks.indexOf(w0) >= 0) { pv.vals[f.id] = true; pv.desc.push(f.label); } });
  // distancias: "hasta 25 cm", "a 10 cm del margen anal"
  var dm = txt.match(/ hasta (?:los |el )?(\d+(?:,\d+)?)cm /), dm2 = txt.match(/ (?:a )?(\d+(?:,\d+)?)cm del margen anal /);
  if (dm2 && (txt.match(/ margen/g) || []).length === 1) F.forEach(function (f) { if (/^(chips|select)$/.test(f.type) && pv.vals[f.id] != null && norm(f.id + ' ' + (f.label || '')).indexOf('margen') >= 0) delete pv.vals[f.id]; }); // "del margen anal" no es el margen de resección
  [[dm, /hasta|limite/], [dm2, /margen anal|distancia/]].forEach(function (p) {
    if (!p[0]) return; var n = +p[0][1].replace(',', '.');
    var nf = F.filter(function (f) { return f.type === 'num' && p[1].test(norm(f.id + ' ' + (f.label || '') + ' ' + (f.unit || ''))); })[0]; if (!nf) return;
    F.forEach(function (f) { if (f !== nf && (f.type === 'num' || f.type === 'size') && pv.vals[f.id] === n) delete pv.vals[f.id]; });
    pv.vals[nf.id] = n; pv.desc.push((nf.label || nf.id) + ' ' + p[0][1] + ' cm');
  });
  var re = /\b(\d+) (bandas?|clips?|hemoclips?|fragmentos?|cordones|cordon)\b/g, m;
  while ((m = re.exec(txt))) {
    var key = COUNTN[m[2]], n = +m[1];
    var nf = F.filter(function (f) { return /^(num|chips)$/.test(f.type) && norm(f.id + ' ' + (f.label || '')).indexOf(key) >= 0; })[0]; if (!nf) continue;
    F.forEach(function (f) { if (f !== nf && (f.type === 'num' || f.type === 'size') && pv.vals[f.id] === n) delete pv.vals[f.id]; });
    pv.vals[nf.id] = nf.type === 'chips' ? String(Math.min(n, 4)) : n; pv.desc.push(n + ' ' + m[2]);
  }
}
function ensurePv(r) { if (!r.pv) r.pv = { vals: {}, desc: [], used: {} }; return r.pv; }
// acción de campo de sección construida por la gramática (Hill, Kimura, Boston, línea Z, ureasa, retiro…)
function fieldAct(secId, vals, label) {
  var S = SECD(secId);
  return { it: { act: function () {
    var st = UI.state(), ss = st.sections[secId]; if (!ss) return; st._qc = st._qc || {};
    Object.keys(vals).forEach(function (k) { ss.v[k] = vals[k]; var f = DXS.secField(secId, k); if (f && (f.quality || f.qualityIf)) st._qc[secId + '|' + k] = 1; });
  }, fvk: 1, w: 'Campo · ' + (S ? S.title : '') }, label: label, sc: 1000, pv: null, text: '' };
}
function fieldLabel(d, r) {
  if (r.vals && d.id === 'boston') return 'Boston ' + r.label;
  if (r.vals) return d.label + ' ' + r.label;
  var f = DXS.secField(d.sec, d.fid); return (f ? f.label : d.label) + ' → ' + r.label;
}
function secOptionAct(secId, q) {
  var S = SECD(secId); if (!S || !CLIN_SECS[secId] || !secOk(secId)) return null;
  var toks = q.split(' ').filter(function (t) { return t.length >= 5 && !isLocWord(t) && !NONCLIN[t]; }); if (!toks.length) return null;
  var hit = null;
  (S.fields || []).some(function (f) {
    if (!/^(chips|select)$/.test(f.type) || /^(tecnica|contenido|eventos)$/.test(f.id)) return false;
    var o = optsList(f).filter(function (o) { return toks.some(function (t) { return norm(o.v) === t || o.l === t; }); })[0];
    if (o) { var v = {}; v[f.id] = o.v; hit = { vals: v, label: (f.label || f.id) + ' → ' + cap(o.l) }; return true; } return false;
  });
  return hit;
}
function locSec(q, sec) {
  var im = q.match(/\b(recto|ileon|duodeno|bulbo|estomago|esofago|piloro)\b/);
  if (im) { var id2 = im[1] === 'bulbo' ? 'duodeno' : im[1]; if (secOk(id2)) return id2; }
  for (var i = 0; i < LOC2SEC.length; i++) if (LOC2SEC[i][0].test(q) && secOk(LOC2SEC[i][1])) return LOC2SEC[i][1];
  return sec;
}
var SY_RE = /\bsydney\b(?:\s*(?:en\s*)?(\d)\s*frascos?)?|\bsydney\s*(\d)\b/;

// Una frase (grupo) → tarjetas. ctx: { items, sec, LRN }
function interpret(src, ctx) {
  var items = ctx.items, sec = ctx.sec, LRN = ctx.LRN;
  var q = prep(src), lk = learnKey(src), learned = '';
  if (lk && LRN.alias[lk]) { q = prep(LRN.alias[lk]); learned = 'alias'; } // lo enseñado en este equipo manda
  if (!q) return;
  if (LX.delTail(q)) return; // "pólipo de 3 mm en ciego… borra eso": la frase misma se descarta
  q = stripLead(q);
  q = LX.corrections(q, isLocWord);
  if (!q) return;
  // negación al comienzo: nunca agrega el hallazgo ("no se observan pólipos", "sin várices")
  var ng = LX.neg(q);
  if (ng && hasClin(ng.rest)) {
    if (/^(signos de )?varices( esofagicas)?( ni gastricas)?$/.test(ng.rest) && secOk('esofago')) { items.push({ kind: 'act', r: fieldAct('esofago', { sinVarices: true }, 'Sin várices esofágicas ni gástricas'), src: src, sec: 'esofago', q: q, anch: true, drop: [], alts: [], guess: [], named: 'label' }); return; }
    items.push({ kind: 'neg', src: src, sec: sec, label: 'Negado: «' + ng.rest + '» no se agrega' });
    return;
  }
  var nt = dropNegTail(q); q = nt.q;
  if (!hasClin(q) && !/\b\d/.test(q)) return; // sin vocabulario clínico: ruido del reconocedor o conversación → se ignora
  // escalas (con su valor y su casa) antes del buscador
  var X = DXS.extract(q), rest = X.q, fscales = [], made = 0;
  X.scales.forEach(function (h) {
    var d = h.d;
    if (d.kind !== 'field') { fscales.push(h); return; }
    if (h.r.amb) { items.push({ kind: 'bad', title: h.r.amb, src: src, sec: secOk(d.sec) ? d.sec : sec, q: h.raw, lk: '' }); made++; return; }
    if (!secOk(d.sec)) { items.push({ kind: 'bad', title: d.label + ': no corresponde a este examen', src: src, sec: sec, q: h.raw, lk: '' }); made++; return; }
    var vals = h.r.vals || {}; if (!h.r.vals) { vals[d.fid] = h.r.v; if (h.r.also) Object.keys(h.r.also).forEach(function (k) { vals[k] = h.r.also[k]; }); }
    items.push({ kind: 'act', r: fieldAct(d.sec, vals, fieldLabel(d, h.r)), scale: d.id, reg: d.reg ? d.reg(h.r.v) : null, src: src, sec: d.sec, q: h.raw, anch: true, drop: [], alts: [], guess: [], named: 'label' });
    made++;
  });
  var rc = /\bnorecup\b/.test(rest) ? 'no' : /\brecup\b/.test(rest) ? 'si' : '';
  rest = rest.replace(/\b(no)?recup\b/g, ' ').replace(/\s+/g, ' ').trim();
  var noun = rest.split(' ').some(nounWord) || learned;
  var inSec = locSec(rest, sec), res = null, host = null;
  if (noun) res = resolveLoose(inSec, rest);
  // escala de hallazgo sin hallazgo nombrado: va al hallazgo anterior si lo admite (Praga tras «Barrett»), si no a su hallazgo propio
  if (!noun && fscales.length) {
    var prevIt = null;
    for (var pi = items.length - 1; pi >= 0 && pi >= items.length - 3; pi--) { var pit = items[pi]; if (pit.kind === 'find' && fscales.every(function (h) { return h.r.amb || DXS.bindScale(pit.r.it.f, h); })) { prevIt = pit; break; } }
    if (prevIt) {
      fscales.forEach(function (h) { var b = DXS.bindScale(prevIt.r.it.f, h); if (b) { var pv = ensurePv(prevIt.r); Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else if (h.r.amb) prevIt.guess.push(h.r.amb); });
      prevIt.src += ', ' + src; refreshText(prevIt); return;
    }
    var h0 = fscales.filter(function (h) { return !!h.d.host; })[0];
    if (h0) { host = h0.d.host; var hs = host.sec && secOk(host.sec) ? host.sec : inSec; res = resolveLoose(hs, (host.q + ' ' + rest).trim()) || resolveLoose(hs, host.q); }
  }
  // "píloro deformado", "pliegues engrosados": opción de un campo de la sección dicha tal cual
  if (!res && noun) {
    var sf = secOptionAct(inSec, rest);
    if (sf) { items.push({ kind: 'act', r: fieldAct(inSec, sf.vals, sf.label), src: src, sec: inSec, q: rest, anch: true, drop: [], alts: [], guess: [], named: 'label' }); return; }
  }
  if (!res) {
    if (noun) items.push({ kind: 'bad', src: src, sec: sec, q: rest, lk: lk, noteDef: !!LRN.note[lk] });
    return;
  }
  res.recup = rc; res.full = rest;
  var pk = LRN.pick[lk];
  if (pk) { var pi2 = -1; res.r.forEach(function (x, i) { if (pi2 < 0 && !x.it.act && x.it.f && x.it.f.id === pk.f && x.it.s && x.it.s.id === pk.s) pi2 = i; }); if (pi2 > 0) res.r = [res.r[pi2]].concat(res.r.slice(0, pi2), res.r.slice(pi2 + 1)); if (pi2 >= 0) learned = learned || 'pick'; }
  // una escala nombrada manda: si el hallazgo propuesto no tiene ese campo, se usa el hallazgo de la escala
  if (!res.r[0].it.act && fscales.length && fscales.some(function (h) { return !h.r.amb && h.d.host && h.d.host.f && !DXS.bindScale(res.r[0].it.f, h); })) {
    var hh = fscales.filter(function (h) { return !h.r.amb && h.d.host && h.d.host.f; })[0], alt0 = res.r.filter(function (x) { return !x.it.act && x.it.f.id === hh.d.host.f; })[0];
    if (alt0) res.r = [alt0].concat(res.r.filter(function (x) { return x !== alt0; }));
    else { var hr = resolveLoose(hh.d.host.sec && secOk(hh.d.host.sec) ? hh.d.host.sec : inSec, hh.d.host.q); if (hr && !hr.r[0].it.act && hr.r[0].it.f.id === hh.d.host.f) { res = { r: hr.r, q: res.q, drop: res.drop.concat(rest.split(' ').filter(nounWord)), recup: rc }; host = hh.d.host; } }
  }
  // un grado suelto ("TNE tipo 1") o una escala elige entre candidatos parecidos el que la admite
  if (!learned && (X.grades.length || fscales.length) && !res.r[0].it.act) {
    var fits = function (x) { return !x.it.act && X.grades.every(function (g) { return DXS.bindGrade(x.it.f, g); }) && fscales.every(function (h) { return h.r.amb || DXS.bindScale(x.it.f, h); }); };
    if (!fits(res.r[0])) { var fb = res.r.filter(function (x) { return fits(x) && x.sc >= res.r[0].sc - 60; })[0]; if (fb) res.r = [fb].concat(res.r.filter(function (x) { return x !== fb; })); }
  }
  // un hallazgo nombrado por su nombre gana a uno que solo calza por palabras clave ("bulbo con erosiones" → Erosiones duodenales)
  if (!learned && !res.r[0].it.act && namedBy(res.r[0].it.f, rest) !== 'label') { var nl = res.r.filter(function (x) { return !x.it.act && namedBy(x.it.f, rest) === 'label' && x.sc >= res.r[0].sc - 80; })[0]; if (nl) res.r = [nl].concat(res.r.filter(function (x) { return x !== nl; })); }
  var top = res.r[0], alts = res.r.slice(1).filter(function (x) { return x.sc >= top.sc - 20 && !x.it.act && !top.it.act && (x.it.f.id !== top.it.f.id || x.it.s.id !== top.it.s.id); });
  if (!top.it.act && top.it.s && secOk(top.it.s.id) && !ctx.sec) ctx.setSec(top.it.s.id);
  var guess = [];
  if (!top.it.act) {
    res.guess = guess; post(top, res); exactAndCounts(top, res);
    // la resección no se dictó: el valor por defecto del hallazgo (p. ej. asa fría) quedaría afirmado → se avisa
    var rsf = (top.it.f.fields || []).filter(function (f) { return f.id === 'reseccion' && f.default && f.default !== 'no'; })[0];
    if (rsf && !(top.pv && top.pv.vals && top.pv.vals.reseccion) && !/\b(resec|asa|pinza|emr|uemr|esd|polipectom|extirp|extraid|recup|norecup|mucosectom|biops)/.test(norm(src) + ' ' + src)) guess.push('Resección no dictada: quedará «' + rsf.default + '» (valor habitual); revísalo');
    var pv = ensurePv(top);
    fscales.forEach(function (h) {
      if (h.r.amb) { guess.push(h.r.amb); return; }
      var b = DXS.bindScale(top.it.f, h);
      if (b) { Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else guess.push(h.d.label + ' ' + (h.r.label || '') + ' no corresponde a ' + top.it.f.label);
    });
    X.grades.forEach(function (g) {
      var b = DXS.bindGrade(top.it.f, g);
      if (b) { Object.assign(pv.vals, b.vals); pv.desc.push(b.desc); } else guess.push('«' + g.raw + '» sin escala: no se usó');
    });
    if (!Object.keys(pv.vals).length && !pv.desc.length) top.pv = null;
  }
  var asec = sec;
  if (top.it.act) { var wt = String(top.it.w || '').replace(/^Campo · /, ''), ws = RG.sections.filter(function (s) { return s.title === wt && secOk(s.id); })[0]; if (ws) asec = ws.id; else if (/ureasa|sydney/i.test(top.label)) asec = 'eda_proc'; }
  if (learned) { alts = []; res.drop = []; guess = []; }
  if (top.it.act && res.drop.length && res.drop.every(function (w) { return isLocWord(w) || !clinical(w); })) res.drop = [];
  var named = learned ? 'label' : top.it.act ? (hasClin(res.q) ? 'label' : '') : host ? 'label' : namedBy(top.it.f, rest);
  var scaled = !top.it.act && fscales.some(function (h) { return !h.r.amb && DXS.bindScale(top.it.f, h); });
  if (!named && scaled) named = 'kw'; // la escala dicha calza con el hallazgo
  // las alternativas solo cuentan si también se nombraron
  if (named === 'label' && !top.it.act) alts = alts.filter(function (a) { return a.it.f.id !== top.it.f.id && namedBy(a.it.f, rest) === 'label' && fscales.every(function (h) { return h.r.amb || !DXS.bindScale(top.it.f, h) || DXS.bindScale(a.it.f, h); }); });
  // propuesto en otra sección que la que se está dictando, sin sitio que lo diga: se avisa
  if (!top.it.act && ctx.sec && top.it.s.id !== ctx.sec && secOk(ctx.sec) && locSec(rest, '') !== top.it.s.id && (top.it.f.where || []).indexOf(ctx.sec) < 0 && !learned) guess.push('Dictado en ' + SECD(ctx.sec).title + '; va en ' + top.it.s.title);
  var it = { kind: top.it.act ? 'act' : 'find', anch: !!named, named: named, scaled: scaled, r: top, alts: alts, guess: guess, src: src, q: res.q, lk: lk, learned: learned,
    drop: res.drop.filter(function (w) { return w.length > 2 && clinical(w) && !isLocWord(w) && !GENERIC[w] && !(top.it.f && inName(top.it.f, w)) && chosen(top).indexOf(' ' + w.slice(0, 5)) < 0; }), sec: top.it.act ? asec : top.it.s.id };
  refreshText(it);
  items.push(it);
}
// el texto de la vista previa con los valores que agregó la gramática
function refreshText(it) { try { if (it.r && !it.r.it.act && RP.resolver && resolver(it.sec).preview) it.r.text = resolver(it.sec).preview(it.r); } catch (e) { } }

function parse(raw) {
  RES = {}; var LRN = learnGet();
  var st = UI.state() || { exam: 'eda' }, items = [], sec = '', secs = [];
  var setSec = function (id) { if (id && secOk(id)) { sec = id; if (secs.indexOf(id) < 0) secs.push(id); } };
  splitSegments(raw).forEach(function (seg) {
    var n0 = norm(seg).replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim(), n1 = LX.fillers(n0);
    // comandos de voz
    if (LX.isDelAll(n1)) { items = []; return; }
    if (LX.isDelLast(n1) || /^(borra|borrar|elimina|eliminar|anula|anular|quita|quitar|cancela) (lo|la|el|eso|esto)?\s*(ultim[oa]|anterior)?$/.test(n0)) { if (items.length) items.pop(); return; }
    if (/^(listo|fin del dictado|terminar( dictado)?|termine|eso es todo)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'stop', src: seg }); return; }
    if (/^(pausa|pausar|pausa dictado|deten(er)?( el)? dictado)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'pause', src: seg }); return; }
    if (/^(aplicar|aplica|aplicar (todo|al informe)|aplicalo)$/.test(n0)) { items.push({ kind: 'cmd', cmd: 'apply', src: seg }); return; }
    if (/^(sin biopsias|no se (toman|tomaron|toma|realizan|realizaron) biopsias|no (se tomaron|tomamos) biopsias|biopsias no|no biopsias)$/.test(n0.replace(LEAD, ''))) { items.push({ kind: 'nobx', src: seg, sec: '', ok: true }); return; }
    // título de sección al inicio
    var body = seg, nb = LX.base(n0).replace(LEAD, ''), hit = null;
    for (var i = 0; i < SEC_W.length; i++) { var m = nb.match(SEC_W[i][0]); if (m) { hit = { id: SEC_W[i][1], strip: SEC_W[i][2], len: m[0].length }; break; } }
    if (hit) {
      setSec(hit.id);
      var rest = nb.slice(hit.len).trim();
      if (hit.strip) {
        if (!rest) return; // solo cambia de sección
        if (NORMAL.test(rest)) { if (secOk(hit.id)) items.push({ kind: 'normal', sec: hit.id, src: seg, ok: true }); return; }
        var bn = LX.base(n0), kw = bn.split(' ').length - nb.split(' ').length + nb.slice(0, hit.len).trim().split(' ').length;
        body = dropWords(seg, kw);
      }
    }
    var nbody = norm(body);
    if (/^(conclusion|conclusiones|diagnostico|impresion diagnostica)\b/.test(nbody)) { items.push({ kind: 'concl', src: seg, sec: sec }); return; }
    var nb3 = LX.base(nbody).replace(LEAD, '');
    // "ciego y ascendente sin lesiones": sitios + normal
    var mN = nb3.match(/^(.*?)\s?((?:con |de |sin |y )?(?:mucosa |aspecto |de aspecto )?(?:normal(?:es)?|sin (?:lesiones|hallazgos|alteraciones|particularidades)(?: patologicas| significativas)?|aspecto normal|de caracteristicas normales|indemne))$/);
    if (NORMAL.test(nb3) || (mN && (!mN[1] || isLoc(mN[1]))) || /^(resto (del examen )?(normal|sin (lesiones|hallazgos)))$/.test(nb3)) { if (sec) items.push({ kind: 'normal', sec: sec, src: seg, ok: true }); return; }
    // biopsias: Sydney (frascos del protocolo) o frasco con sitio
    var nq = prep(body), sy = nq.match(SY_RE);
    if (sy && /\b(biopsias?|sydney)\b/.test(nq)) {
      var k = sy[1] || sy[2] || ''; items.push({ kind: 'sydney', k: RP.SYDNEY[k] ? k : '', sec: 'estomago', src: seg, ok: true, label: 'Biopsias protocolo Sydney' + (RP.SYDNEY[k] ? ' (' + RP.SYDNEY[k].label + ')' : '') });
      var after = nq.replace(/^.*?\bsydney\b(?:\s*(?:en\s*)?\d\s*frascos?)?/, '').trim();
      if (after && hasClin(after)) interpret(after, { items: items, sec: sec, LRN: LRN, setSec: setSec });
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
      if (i > 0 && groups.length && (CONT.test(q) || isLoc(p) || !q.split(' ').some(nounWord) || DXS.extract(q).scales.some(function (h) { return h.d.kind !== 'field'; }) && !DXS.extract(q).q.split(' ').some(nounWord))) { groups[groups.length - 1].push(p); return; }
      groups.push([p]);
    });
    if (pend) { if (groups.length) groups[groups.length - 1].push(pend); else groups.push([pend]); }
    var ctx = { items: items, sec: sec, LRN: LRN, setSec: function (id) { setSec(id); ctx.sec = sec; } };
    groups.forEach(function (g) { ctx.sec = sec; interpret(g.join(', '), ctx); });

  });
  // "atrofia que llega al ángulo… Kimura C2": la atrofia descrita es la de la escala, no una atrofia focal aparte
  items = items.filter(function (it, i) {
    if (it.kind !== 'find' || it.r.it.f.id !== 'est_atrofia_focal' || (it.r.pv && it.r.pv.vals && it.r.pv.vals.size)) return true;
    var nb = [items[i - 1], items[i + 1]].filter(Boolean);
    return !nb.some(function (x) { return x.scale === 'kimura'; });
  });
  items.forEach(function (it, i) {
    it.key = i + '|' + norm(it.src);
    if (it.kind === 'find' || it.kind === 'act') {
      var dropN = (it.drop || []).length, amb = (it.alts && it.alts.length) || (it.guess && it.guess.length);
      // verde: el hallazgo se nombró y no sobró nada clínico · ámbar: algo se adivinó · sin marcar: no comparte palabras con lo dicho
      it.status = it.named === 'label' && !dropN && !amb ? 'ok' : 'warn';
      if (!it.named || dropN >= 2 || (it.named === 'kw' && dropN && !it.scaled)) it.low = true;
    }
    else if (it.kind === 'bad') it.status = 'bad';
    else if (it.kind === 'frasco') it.status = it.ok ? 'ok' : 'warn';
    else if (it.kind === 'concl' || it.kind === 'cmd' || it.kind === 'neg') it.status = 'info';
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
  var st = UI.state(), n = 0, notes = 0, LRN = learnGet(), lch = false;
  RP.undoGroup(function () {
    items.forEach(function (it) {
      var c = choice[it.key] || {};
      var on = c.on != null ? c.on : (it.status === 'ok' || it.status === 'warn') && !it.low && it.kind !== 'normal' && it.kind !== 'neg';
      if (!on) return;
      try {
        if (it.kind === 'find' || it.kind === 'act') {
          var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r; resolver(it.sec).apply(r); n++;
          // «¿O era…?» elegido: la próxima vez esa frase va directo a ese hallazgo
          if (c.alt != null && it.lk && r.it.f && r.it.s) { LRN.pick[it.lk] = { f: r.it.f.id, s: r.it.s.id }; lch = true; }
        }
        else if (it.kind === 'nobx') { st.bxOn = false; st._qc = st._qc || {}; st._qc['dc|bx'] = 1; n++; }
        else if (it.kind === 'sydney') { RP.addSydney(it.k || (UI.hoja && UI.hoja.settings && String(UI.hoja.settings().sydney || '')) || '1'); n++; }
        else if (it.kind === 'frasco') { if (it.sitio) { RP.addFrasco(it.sitio, it.n || '', it.ex || undefined); n++; } }
        else if (it.kind === 'bad' && c.note && it.sec && st.sections[it.sec]) {
          var ss = st.sections[it.sec], t = cap(it.src.replace(/\s+/g, ' ')).replace(/[.\s]*$/, '.');
          ss.note = (ss.note ? ss.note.replace(/\s*$/, '') + ' ' : '') + t; notes++;
          if (it.lk && !LRN.note[it.lk]) { LRN.note[it.lk] = 1; lch = true; }
        }
      } catch (e) { console.error('dictexamen', e); }
    });
    RP.renderAll();
  });
  if (lch) learnSet(LRN);
  return { n: n, notes: notes };
}
// ================= Copiloto: lo que falta antes de cerrar el informe =================
// Mira lo dictado (aún sin aplicar) y el informe actual. lvl: 'falta' (se pide), 'conf' (valor asumido que conviene decir), 'info'.
function copilot(model) {
  var st = UI.state(), out = [], exs = examsOf(st.exam), its = model.items, q = st._qc || {};
  var acts = its.filter(function (it) { return it.kind === 'act'; }).map(function (it) { return norm(it.r.label); }).join(' | ');
  var said = function (re) { return re.test(acts); };
  var qi = []; try { qi = UI.hoja && UI.hoja.qualityItems ? UI.hoja.qualityItems() : []; } catch (e) { }
  var KEY = { retiro: 1, alcance: 1, ileo: 1 };
  qi.forEach(function (x) {
    if (x.ok || x.warn) return;
    var lab = norm(x.label);
    if (x.bost ? said(/boston/) : said(new RegExp(lab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split(' ')[0]))) return;
    if (x.empty) out.push({ lvl: 'falta', text: x.label, say: x.bost ? 'Boston' : x.label, hint: x.bost ? 'di «Boston 3 3 2»' : x.fid === 'retiro' ? 'di «tiempo de retiro 8 minutos»' : 'complétalo en el informe' });
    else if (x.bost || KEY[x.fid]) out.push({ lvl: 'conf', text: x.label + ' (valor por defecto)', hint: x.bost ? 'di «Boston 3 3 2»' : x.fid === 'retiro' ? 'di «tiempo de retiro 8 minutos»' : x.fid === 'alcance' ? 'di «se llega a ciego» o «íleon terminal normal»' : '' });
  });
  if (exs.indexOf('eda') >= 0 && st.sections.eda_proc && !said(/ureasa/) && !q['eda_proc|ureasa'] && !q['dc|ureasa'])
    out.push({ lvl: 'falta', text: 'Test de ureasa', say: 'test de ureasa', hint: 'di «ureasa negativo», «positivo» o «ureasa no realizado»' });
  var bxSaid = its.some(function (it) { return it.kind === 'sydney' || it.kind === 'frasco' || it.kind === 'nobx' || (it.kind === 'find' && it.r.pv && it.r.pv.vals && /recup/.test(JSON.stringify(it.r.pv.vals))); });
  if (!bxSaid && !q['dc|bx'] && !(st.frascos || []).some(function (f) { return f && f.sitio; }))
    out.push({ lvl: 'falta', text: 'Biopsias', say: 'biopsias', hint: 'di «biopsias Sydney», «biopsias de antro, 2 muestras» o «sin biopsias»' });
  // hallazgos dictados sin tamaño (si el hallazgo lo tiene)
  its.forEach(function (it) {
    if (it.kind !== 'find') return;
    var f = it.r.it.f, sz = (f.fields || []).filter(function (x) { return x.type === 'size'; })[0], v = it.r.pv && it.r.pv.vals || {};
    if (sz && !(v[sz.id] > 0)) out.push({ lvl: 'falta', text: 'Tamaño de ' + String(f.label || '').replace(/\s*\(.*?\)\s*/g, ' ').trim().toLowerCase() + (v.loc ? ' (' + v.loc + ')' : ''), say: 'el tamaño del ' + String(f.label || '').replace(/\(.*?\)/g, '').trim().toLowerCase(), hint: 'di por ejemplo «de 6 mm»' });
  });
  // secciones no dictadas: quedan con su texto normal
  var have = {}; its.forEach(function (it) { if (it.sec) have[it.sec] = 1; });
  var miss = SEC_ORDER.filter(function (id) { var s = SECD(id); return s && secOk(id) && !/_datos$|_proc$/.test(id) && id !== 'laringe' && !have[id]; }).map(function (id) { return SECD(id).title; });
  if (miss.length && its.length) out.push({ lvl: 'info', text: 'Sin dictar (quedan normales): ' + miss.join(', ') });
  return out;
}
// voz del copiloto: solo voces instaladas en el equipo (no se envía texto a internet)
function speak(txt) {
  try {
    var S = window.speechSynthesis; if (!S || !txt) return false;
    var vs = S.getVoices().filter(function (v) { return /^es/i.test(v.lang) && v.localService; });
    if (!vs.length) return false;
    var pick = vs.filter(function (v) { return /es-(CL|419|MX|US|AR|CO)/i.test(v.lang); })[0] || vs[0];
    var u = new SpeechSynthesisUtterance(txt); u.voice = pick; u.lang = pick.lang; u.rate = 1.05;
    S.cancel(); S.speak(u); return true;
  } catch (e) { return false; }
}
function joinY(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
UI.dictexamen = { parse: parse, apply: apply, copilot: copilot, learn: { get: learnGet, set: learnSet, count: learnCount, key: learnKey }, open: function (txt) { open(txt); } };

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
  var mapEl = mk('div', { class: 'dx-map', 'aria-hidden': 'true' });
  var copEl = mk('div', { class: 'dx-cop', 'aria-live': 'polite' });
  var KVOZ = 'endoinforme.v1.dxvoz', voz = (function () { try { return localStorage.getItem(KVOZ) !== '0'; } catch (e) { return true; } })();
  var vozB = mk('label', { class: 'dx-voz', title: 'Al decir «listo», el copiloto te dice en voz alta lo que falta (voz del equipo, sin internet)' }, [mk('input', { type: 'checkbox' }), mk('span', { text: 'Decírmelo en voz alta' })]);
  vozB.firstChild.checked = voz; vozB.firstChild.onchange = function () { voz = this.checked; try { localStorage.setItem(KVOZ, voz ? '1' : '0'); } catch (e) { } };
  var cards = mk('div', { class: 'dx-cards', 'aria-live': 'polite' });
  var sum = mk('span', { class: 'dx-sum' });
  var applyB = mk('button', { type: 'button', class: 'btn primary dx-apply', html: '✓ Aplicar al informe <span class="kbd">Ctrl Enter</span>', onclick: function () { doApply(); } });
  var consent = null;
  // motor de voz: el del navegador (Google/Apple/Microsoft) o el LOCAL (Whisper en este equipo, el audio no sale)
  var VL = UI.vozLocal, KMOT = 'endoinforme.v1.dxmotor';
  var motor = (function () { try { return localStorage.getItem(KMOT) === 'local' && VL && VL.supported() ? 'local' : 'nav'; } catch (e) { return 'nav'; } })();
  var privEl = mk('span', {});
  function privTxt() { privEl.textContent = motor === 'local' ? 'Voz local: el audio se procesa en este equipo y no sale de él. No dictes nombres ni RUT. La app no guarda el audio.' : WARN; }
  privTxt();
  var motEl = null;
  if (VL) {
    var mkOpt = function (k, label, sub) {
      var dis = k === 'local' && !VL.supported();
      var b = mk('button', { type: 'button', class: 'dx-mo' + (motor === k ? ' on' : ''), 'aria-pressed': motor === k ? 'true' : 'false', disabled: dis ? 'disabled' : null, title: dis ? VL.why() : sub, html: '<b>' + label + '</b><small>' + sub + '</small>', onclick: function () {
        if (motor === k) return; var was = listening; if (was) stopRec();
        motor = k; try { localStorage.setItem(KMOT, k); } catch (e) { }
        Array.prototype.forEach.call(motEl.querySelectorAll('.dx-mo'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        privTxt(); if (consent && k === 'local') { consent.remove(); consent = null; }
        micL.textContent = 'Toca para dictar' + (k === 'local' ? ' (voz local)' : '');
        if (k === 'local' && !VL.loaded()) micL.textContent = 'Toca para dictar: la primera vez se descarga el modelo de voz (~' + VL.models[VL.model()].mb + ' MB)';
      } });
      return b;
    };
    motEl = mk('div', { class: 'dx-mot', role: 'group', 'aria-label': 'Motor de voz' }, [mkOpt('nav', 'Voz del navegador', 'Rápida; el audio pasa por Google/Apple/Microsoft'), mkOpt('local', 'Voz local · beta', VL.supported() ? 'Whisper en este equipo: el audio no sale del computador' : VL.why())]);
  }
  var help = mk('details', { class: 'dx-help' }, [mk('summary', { text: 'Qué puedo decir' }), mk('div', { class: 'dx-hb' }, [
    mk('p', { html: 'Dicta como dictas siempre. Haz una pausa o di <b>«punto»</b> entre hallazgos. Nombra el órgano para cambiar de sección (<i>«Estómago: …»</i>).' }),
    mk('ul', {}, [
      mk('li', { html: '<b>Hallazgos con valores</b>: «hernia hiatal de 3 cm», «esofagitis Los Ángeles B», «úlcera bulbar de 10 mm Forrest 3», «pólipo de 6 mm en sigmoides, sésil, resecado con asa fría»' }),
      mk('li', { html: '<b>Campos y escalas</b>: «línea Z a 38 cm», «Hill 2», «Kimura C2», «Boston 3 3 2», «tiempo de retiro 8 minutos», «test de ureasa negativo»' }),
      mk('li', { html: '<b>Biopsias</b>: «biopsias Sydney» (tus frascos de siempre), «biopsias de antro, 2 muestras»' }),
      mk('li', { html: '<b>Normal</b>: «duodeno normal», «esófago sin lesiones»' }),
      mk('li', { html: '<b>En cualquier orden</b>: «volviendo al esófago, …» · las tarjetas se ordenan por órgano' }),
      mk('li', { html: '<b>Biopsias no</b>: «sin biopsias» · <b>Correcciones</b>: «borrar lo último»' }),
      mk('li', { html: '<b>Comandos</b>: <b>«listo»</b> (termina y el copiloto revisa lo que falta) · «pausa» · «aplicar»' }),
      mk('li', { html: '<b>Manos libres</b>: <b>F9</b> abre el panel y prende/apaga el micrófono. Un pedal USB configurado para enviar F9 sirve igual' })
    ]),
    (function () { var n = learnCount(); if (!n) return null; var p = mk('p', { class: 'dx-hn' }, ['Aprendido en este equipo: ' + n + (n === 1 ? ' frase. ' : ' frases. '), mk('button', { type: 'button', class: 'btn sm ghost', text: 'Olvidar lo aprendido', onclick: function () { if (!window.confirm('¿Olvidar las ' + n + ' frases aprendidas en este equipo?')) return; learnSet({ alias: {}, pick: {}, note: {} }); p.remove(); refresh(); } })]); return p; })(),
    mk('p', { class: 'dx-hn', text: 'La conclusión no se dicta: la app la arma con los hallazgos. Nada se aplica hasta que aprietas «Aplicar».' }),
    mk('button', { type: 'button', class: 'btn sm ghost', text: 'Probar con un ejemplo', onclick: function () { ta.value = exs.map(function (x) { return EX_TXT[x]; }).join('\n'); refresh(); } })
  ])]);
  var left = mk('div', { class: 'dx-l' }, [mk('div', { class: 'dx-mw' }, [micB, micL]), motEl, ta, interimEl, help]);
  var right = mk('div', { class: 'dx-r' }, [mapEl, path, cards, copEl]);
  var head = mk('div', { class: 'dx-h' }, [mk('span', { class: 'dx-ic', html: MIC_S }), mk('b', { text: 'Dictar examen' }), mk('span', { class: 'dx-ex', text: exs.map(function (x) { return x === 'eda' ? 'EDA' : 'Colonoscopia'; }).join(' + ') }),
    mk('button', { type: 'button', class: 'btn ghost sm dx-x', 'aria-label': 'Cerrar', text: '✕', onclick: function () { close(); } })]);
  var foot = mk('div', { class: 'dx-f' }, [mk('span', { class: 'dx-priv', html: LOCK }, [privEl]), sum, mk('button', { type: 'button', class: 'btn', text: 'Cancelar', onclick: function () { close(); } }), applyB]);
  var box = mk('div', { class: 'dx-box', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Dictar examen completo' }, [head, mk('div', { class: 'dx-b' }, [left, right]), foot]);
  var ov = mk('div', { class: 'ov dx-ov' }, [box]);
  ov.onclick = function (e) { if (e.target === ov) close(); };

  // el dictado por voz está apagado por defecto (aviso de privacidad): se activa aquí la primera vez
  function needConsent() { return motor !== 'local' && SR && UI.dictado && UI.dictado.isOn && !UI.dictado.isOn(); }
  if (needConsent()) {
    consent = mk('div', { class: 'dx-cons', role: 'note' }, [mk('span', { html: LOCK + ' <b>Activar dictado por voz.</b> ' + WARN }),
      mk('button', { type: 'button', class: 'btn primary sm', text: 'Activar y dictar', onclick: function () { UI.dictado.setOn(true); consent.remove(); consent = null; startRec(); } })]);
    left.insertBefore(consent, left.firstChild.nextSibling);
  }
  if (!SR && !(VL && VL.supported())) micB.disabled = true;

  // ---------- voz ----------
  function setListening(on) { listening = on; micB.classList.toggle('on', on); micB.setAttribute('aria-pressed', on ? 'true' : 'false'); micL.textContent = on ? 'Escuchando… (toca para pausar)' : (SR ? 'Toca para dictar' : micL.textContent); ov.classList.toggle('dx-live', on); }
  // ---------- voz local (Whisper en este equipo) ----------
  var localOn = false;
  function addLine(t) {
    var v = ta.value.replace(/\s+$/, '');
    ta.value = v + (v ? (/[.\n]$/.test(v) ? '\n' : '.\n') : '') + t;
    ta.scrollTop = ta.scrollHeight; refreshSoon(true);
  }
  function startLocal() {
    if (localOn) return;
    if (!VL.supported()) { RP.toast(VL.why(), 5000); return; }
    localOn = true; userStop = false; setListening(true); micL.textContent = 'Preparando la voz local…';
    VL.load(function (p) {
      if (p && p.status === 'progress' && p.total > 1e6) micL.textContent = 'Descargando el modelo de voz (solo la primera vez): ' + Math.round(100 * p.loaded / p.total) + ' %';
      else if (p && p.status === 'ready') micL.textContent = 'Cargando el modelo…';
    }).then(function () {
      if (!localOn) return;
      return VL.start({
        onText: function (t) { addLine(t); },
        onState: function (s) { micB.classList.toggle('hear', !!s.speaking); interimEl.textContent = s.queue ? 'Transcribiendo en este equipo…' : ''; },
        onError: function (er) { console.error('voz local', er); RP.toast('Voz local: no se pudo transcribir un trozo', 4000); }
      }).then(function () { if (localOn) micL.textContent = 'Escuchando (voz local)… toca para pausar'; else VL.stop(); });
    }).catch(function (er) {
      console.error('voz local', er); localOn = false; setListening(false);
      RP.toast(/Permission|NotAllowed/i.test(String(er && er.name || er)) ? 'Micrófono bloqueado: permite el acceso en el navegador' : 'No se pudo iniciar la voz local' + (navigator.onLine === false ? ' (la primera vez necesita internet para descargar el modelo)' : ''), 6000);
    });
  }
  function startRec(lang) {
    if (motor === 'local' && VL) { startLocal(); return; }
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
  function stopRec() { userStop = true; if (rec) { try { rec.stop(); } catch (e) { } } if (localOn) { localOn = false; try { VL.stop(); } catch (e) { } micB.classList.remove('hear'); } setListening(false); }
  micB.onclick = function () { if (listening) { stopRec(); announce(); } else startRec(); };

  // ---------- tarjetas ----------
  var tmr = null;
  function refreshSoon(fast) { clearTimeout(tmr); tmr = setTimeout(refresh, fast ? 60 : 260); }
  ta.oninput = function () { refreshSoon(); };
  function refresh() {
    var txt = ta.value + (interim ? '\n' + interim : '');
    try { model = parse(txt); } catch (e) { console.error('dictexamen parse', e); model = { items: [], secs: [] }; }
    // lo que aún se está reconociendo (interino) se muestra tenue
    if (interim) { var gs = norm(interim); model.items.forEach(function (it) { var k = norm(it.src); if (k && gs.indexOf(k) >= 0) it.ghost = true; }); }
    var cmds = model.items.filter(function (it) { return it.kind === 'cmd'; }).map(function (it) { return it.cmd; });
    draw();
    // comandos dichos en voz alta: se ejecutan una vez (y se quitan del texto)
    if (cmds.length && listening) {
      var last = cmds[cmds.length - 1];
      ta.value = ta.value.replace(/(^|[.\n]\s*)(listo|fin del dictado|terminar( dictado)?|termin[eé]|eso es todo|pausa(r)?|pausa dictado|aplicar( todo| al informe)?|aplica(lo)?)\s*\.?\s*$/i, '$1').replace(/\s+$/, '');
      if (last === 'apply') { stopRec(); setTimeout(doApply, 50); return; }
      stopRec(); if (last === 'stop') announce();
    }
  }
  function secTitle(id) { var s = SECD(id); return s ? s.title : 'General'; }
  // al terminar de dictar: el copiloto dice lo que falta
  function announce() {
    var f = copilot(model).filter(function (x) { return x.lvl === 'falta'; });
    copEl.classList.remove('ping'); void copEl.offsetWidth; copEl.classList.add('ping');
    if (!voz) return;
    speak(f.length ? 'Falta ' + joinY(f.slice(0, 4).map(function (x) { return x.say || x.text; })) + '.' : 'Informe completo. Revisa y aplica.');
  }
  function drawCopilot() {
    copEl.innerHTML = '';
    var L = model.items.filter(function (it) { return it.kind !== 'cmd'; }).length ? copilot(model) : [];
    if (!L.length && !model.items.length) return;
    var nF = L.filter(function (x) { return x.lvl === 'falta'; }).length;
    copEl.appendChild(mk('div', { class: 'dx-coph' }, [mk('b', { text: nF ? 'Copiloto · falta ' + nF : 'Copiloto · completo ✓' }), vozB]));
    var ul = mk('ul', {});
    L.forEach(function (x) { ul.appendChild(mk('li', { class: 'dx-' + x.lvl, title: x.hint ? 'Para dictarlo: ' + x.hint : '' }, [mk('span', { text: x.text })])); });
    if (L.length) copEl.appendChild(ul);
    var h1 = L.filter(function (x) { return x.lvl !== 'info' && /^di /.test(x.hint || ''); })[0];
    if (h1) copEl.appendChild(mk('div', { class: 'dx-coph2', text: '🎤 ' + h1.text + ': ' + h1.hint }));
    copEl.classList.toggle('done', !nF);
  }
  // mapa que se ilumina con lo dictado (antes de aplicar)
  var mapSeen = {};
  function drawMap() {
    var MF = UI.mapaFeature; if (!MF || !MF.preview) { mapEl.style.display = 'none'; return; }
    var list = [], nrm = {}, k = 0, seenNow = {};
    model.items.forEach(function (it) {
      if (it.kind === 'normal') nrm[it.sec] = 1;
      var c = choice[it.key] || {}, on = c.on != null ? c.on : !it.low; if (!on) return;
      // escalas dictadas (campos): se marcan donde corresponden en la anatomía
      if (it.kind === 'act') { var sc = it.reg || (it.scale ? null : scaleReg(it.r.label)); if (sc) { k++; seenNow[it.key] = 1; list.push({ uid: 'dx' + k, sec: sc[0], fid: '', reg: sc[1], label: it.r.label.replace(/\s*→\s*/, ' '), v: {}, n: k, fresh: !mapSeen[it.key] }); } return; }
      if (it.kind !== 'find') return;
      var r = c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r; if (!r.it.f || !r.it.s) return;
      k++; seenNow[it.key] = 1;
      list.push({ uid: 'dx' + k, sec: r.it.s.id, fid: r.it.f.id, v: r.pv && r.pv.vals || {}, n: k, fresh: !mapSeen[it.key] });
    });
    mapSeen = seenNow;
    var h = '';
    exs.forEach(function (ex) { try { h += '<div class="dx-mf">' + MF.preview(ex === 'eda' ? 'eda' : 'colono', list, nrm) + '</div>'; } catch (e) { } });
    mapEl.innerHTML = h;
  }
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
    // relato libre: se dicta en cualquier orden, las tarjetas quedan ordenadas por órgano (estable dentro de cada uno)
    var ord = function (it) { var i = SEC_ORDER.indexOf(it.sec || ''); return i < 0 ? -1 : i; };
    var sorted = vis.map(function (it, i) { return [it, i]; }).sort(function (a, b) { return ord(a[0]) - ord(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    var moved = sorted.some(function (it, i) { return it !== vis[i]; }); vis = sorted;
    if (!vis.length) {
      cards.appendChild(mk('div', { class: 'dx-empty' }, [mk('div', { class: 'dx-eic', html: MIC }), mk('p', { text: 'Lo que dictes aparecerá aquí, ya interpretado y listo para revisar.' }), mk('small', { text: 'Nada se agrega al informe hasta que aprietes «Aplicar».' })]));
    }
    var lastSec = null, nOn = 0, nWarn = 0, nBad = 0, newKeys = {};
    vis.forEach(function (it) {
      var gs = it.sec || '';
      if (gs !== lastSec) { cards.appendChild(mk('div', { class: 'dx-g', text: gs ? secTitle(gs) : 'Datos del examen' })); lastSec = gs; }
      var c = choice[it.key] || (choice[it.key] = it.noteDef ? { note: true, on: true } : {});
      var on = c.on != null ? c.on : (it.status === 'ok' || it.status === 'warn') && !it.low && it.kind !== 'normal' && it.kind !== 'concl' && it.kind !== 'neg';
      var title = '', vals = '', pv = '', note = '';
      var r = it.kind === 'find' || it.kind === 'act' ? (c.alt != null && it.alts[c.alt] ? it.alts[c.alt] : it.r) : null;
      if (r) { title = r.it.act ? r.label : r.label; vals = r.pv && r.pv.desc && r.pv.desc.length ? r.pv.desc.join(' · ') : ''; pv = r.text || ''; }
      else if (it.kind === 'normal') { title = secTitle(it.sec) + ': normal'; pv = 'Se mantiene el texto normal de la sección'; }
      else if (it.kind === 'sydney') { title = it.label; pv = 'Frascos según tu protocolo Sydney'; }
      else if (it.kind === 'frasco') { title = 'Biopsias' + (it.sitio ? ': ' + it.sitio : ''); vals = it.n ? it.n + (it.n === 1 ? ' muestra' : ' muestras') : ''; pv = it.warnTxt ? 'Revisar: ' + it.warnTxt : 'Nuevo frasco'; }
      else if (it.kind === 'nobx') { title = 'Sin biopsias'; pv = 'No se tomaron biopsias en este examen'; }
      else if (it.kind === 'concl') { title = 'Conclusión'; pv = 'No se dicta: la app la arma con los hallazgos'; }
      else if (it.kind === 'neg') { title = it.label; pv = 'Lo negado no se agrega al informe'; }
      else if (it.kind === 'bad') { title = it.title || 'No entendido'; pv = c.note ? 'Irá como texto en la nota de ' + (it.sec ? secTitle(it.sec) : 'la sección') : 'Toca «Como texto» para dejarlo tal cual en la nota de la sección, o dílo de otra forma'; }
      if (on && it.kind !== 'normal' && it.kind !== 'concl' && it.kind !== 'neg' && (it.kind !== 'bad' || c.note)) nOn++;
      if (it.status === 'warn') nWarn++; if (it.status === 'bad' && !c.note) nBad++;
      var isNew = !shownKeys[it.key]; newKeys[it.key] = 1;
      var chk = it.kind === 'normal' || it.kind === 'concl' || it.kind === 'neg' ? mk('span', { class: 'dx-ck i', 'aria-hidden': 'true', text: it.kind === 'normal' ? '✓' : 'i' })
        : it.kind === 'bad' ? mk('span', { class: 'dx-ck b', 'aria-hidden': 'true', text: '?' })
        : mk('input', { type: 'checkbox', class: 'dx-ck', 'aria-label': 'Incluir ' + title, onchange: function () { c.on = this.checked; draw(); } });
      if (chk.tagName === 'INPUT') chk.checked = on;
      var card = mk('div', { class: 'dx-c ' + it.status + (on ? '' : ' off') + (it.ghost ? ' ghost' : '') + (isNew ? ' new' : '') + ' k-' + it.kind }, [chk,
        mk('div', { class: 'dx-cb' }, [
          mk('div', { class: 'dx-ct' }, [mk('b', { text: title }), vals ? mk('span', { class: 'dx-v', text: vals }) : null, it.learned ? mk('span', { class: 'dx-lrn', title: 'Así lo corregiste antes en este equipo', text: 'aprendido' }) : null]),
          it.low ? mk('div', { class: 'dx-guess', text: 'Poco seguro: márcalo solo si es esto' }) : null,
          pv ? mk('div', { class: 'dx-pv', text: pv }) : null,
          mk('div', { class: 'dx-src', title: 'Lo que se dictó' }, ['«' + it.src.trim() + '»', it.drop && it.drop.length ? mk('span', { class: 'dx-drop', title: 'Palabras que no se usaron', text: ' sin usar: ' + it.drop.join(', ') }) : null]),
          it.guess && it.guess.length ? mk('div', { class: 'dx-guess', text: 'Revisa: ' + it.guess.join(' · ') }) : null,
          it.alts && it.alts.length ? mk('div', { class: 'dx-alts' }, [mk('span', { text: '¿O era…?' })].concat(it.alts.slice(0, 2).map(function (a, ai) {
            return mk('button', { type: 'button', class: 'chip' + (c.alt === ai ? ' on' : ''), text: a.label + (a.it.s ? ' · ' + a.it.s.title : ''), onclick: function () { c.alt = c.alt === ai ? null : ai; c.on = true; draw(); } });
          }))) : null,
          it.kind === 'bad' ? mk('div', { class: 'dx-alts' }, [mk('button', { type: 'button', class: 'chip' + (c.note ? ' on' : ''), disabled: !it.sec ? 'disabled' : null, text: c.note ? '✓ Como texto en ' + secTitle(it.sec) : 'Como texto' + (it.sec ? ' en ' + secTitle(it.sec) : ' (nombra la sección)'), onclick: function () { c.note = !c.note; c.on = c.note; draw(); } }), teach(it)]) : null
        ])]);
      if (chk.tagName === 'INPUT') card.onclick = function (e) { if (e.target.closest('button, input')) return; c.on = !on; draw(); };
      cards.appendChild(card);
    });
    if (moved) cards.insertBefore(mk('div', { class: 'dx-ord', text: '↕ Ordenado por órgano (lo dictaste en otro orden)' }), cards.firstChild);
    shownKeys = newKeys;
    drawMap(); drawCopilot();
    var last = cards.querySelector('.dx-c.new'); if (last && listening) last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    sum.textContent = vis.length ? nOn + ' para aplicar' + (nWarn ? ' · ' + nWarn + ' por revisar' : '') + (nBad ? ' · ' + nBad + ' no entendido' + (nBad > 1 ? 's' : '') : '') : '';
    applyB.disabled = !nOn;
  }
  // «Enseñar»: escribe cómo lo buscarías (como en Ctrl+K); la app lo recuerda para esa frase en este equipo
  function teach(it) {
    if (!it.lk) return null;
    var w = mk('span', { class: 'dx-teach' });
    var b = mk('button', { type: 'button', class: 'chip', text: 'Enseñar…', title: 'Escribe qué quisiste decir; la próxima vez lo entenderá', onclick: function () {
      w.innerHTML = '';
      var inp = mk('input', { type: 'text', class: 'dx-ti', placeholder: 'Ej.: pólipo sésil 6 mm', 'aria-label': 'Qué quisiste decir' });
      var ok = mk('button', { type: 'button', class: 'btn sm primary', text: 'Guardar', onclick: function () {
        var v = inp.value.trim(); if (!v) return;
        var L = learnGet(); L.alias[it.lk] = v; learnSet(L); refresh();
        RP.toast('Aprendido: la próxima vez «' + it.src.trim() + '» se entiende como «' + v + '»', 4500);
      } });
      inp.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); ok.click(); } if (e.key === 'Escape') { e.preventDefault(); draw(); } };
      w.appendChild(inp); w.appendChild(ok); setTimeout(function () { try { inp.focus(); } catch (e) { } }, 0);
    } });
    w.appendChild(b); return w;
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
    else if ((String(e.key).toLowerCase() === 'm' && e.ctrlKey && !e.shiftKey && !e.altKey) || e.key === 'F9') { e.preventDefault(); e.stopPropagation(); if (listening) { stopRec(); announce(); } else micB.click(); }
  }
  document.addEventListener('keydown', key, true);
  document.body.appendChild(ov);
  if (initial) ta.value = initial;
  refresh();
  if (motor === 'local' ? VL.loaded() && !initial : SR && !needConsent() && !initial) startRec(); else try { ta.focus(); } catch (e) { }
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
  // pedal USB / manos libres: F9 abre el panel (y empieza a escuchar); dentro del panel prende/apaga el micrófono
  if (e.key === 'F9' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.ov')) {
    var hm = document.getElementById('home');
    if (hm && !hm.classList.contains('out') && hm.offsetParent) return;
    e.preventDefault(); open(); return;
  }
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
