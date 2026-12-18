// Léxico de «Dictar examen» (lo usa features/dictexamen.js): del texto que entrega el reconocedor de voz (es-CL, casi
// sin puntuación, con términos médicos mal oídos) a un texto normalizado que se puede interpretar. Son TABLAS de datos
// (términos mal oídos, números hablados, unidades, muletillas, correcciones, comandos y negaciones) y funciones puras.
// Se carga antes que dictexamen.js (orden alfabético de features/). Sin lookbehind en las regex (Safari 15).
'use strict';
var UI = window.EndoUI; if (!UI) return;

function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function alt(list) { return list.slice().sort(function (a, b) { return b.length - a.length; }).map(function (w) { return esc(w).replace(/ /g, '\\s+'); }).join('|'); }

// ---------- 1) Números hablados ----------
var NUM = { cero: 0, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
  dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintiun: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26,
  veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100 };
var TENS = 'treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa', ONES = 'uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve';
// unidades: lo que se oye → como se escribe (pegado al número: "4cm", "6mm", "8min")
var UNITS = [
  ['mm', ['milimetros', 'milimetro', 'milimetricos', 'milimetrico', 'mm', 'milis', 'mili', 'ml de diametro']],
  ['cm', ['centimetros', 'centimetro', 'cm', 'cms', 'centis', 'centi']],
  ['min', ['minutos', 'minuto', 'min', 'mins']]
];
var UNIT_RE = UNITS.map(function (u) { return [u[0], new RegExp('\\b(\\d+(?:[.,]\\d+)?) ?(?:' + alt(u[1]) + ')\\b', 'g')]; });
var UNIT_W = '(?:' + UNITS.map(function (u) { return alt(u[1]); }).join('|') + ')';
function words2num(q) {
  q = q.replace(new RegExp('\\b(' + TENS + ') y (' + ONES + ')\\b', 'g'), function (m, a, b) { return String(NUM[a] + (own(NUM, b) ? NUM[b] : 1)); });
  // "un centímetro", "una hernia de un centímetro y medio": el artículo antes de una unidad es 1
  q = q.replace(new RegExp('\\b(?:un|una) (?=' + UNIT_W + '\\b)', 'g'), '1 ');
  q = q.replace(/\b[a-z]+\b/g, function (w) { return own(NUM, w) ? String(NUM[w]) : w; });
  q = q.replace(/\b(\d+) (?:coma|punto) (\d+)\b/g, '$1,$2'); // "1 coma 5 cm"
  // "2 centímetros y medio" → 2,5cm · "centímetro y medio" ya es "1 cm y medio"
  q = q.replace(new RegExp('\\b(\\d+) ?(' + UNIT_W + ') y medio\\b', 'g'), function (m, n, u) { return n + ',5 ' + u; });
  q = q.replace(/\b(\d+) y medio\b/g, '$1,5');
  return q;
}
function units(q) {
  UNIT_RE.forEach(function (u) { q = q.replace(u[1], '$1' + u[0]); });
  // "10 por 8 mm": el mayor diámetro primero; el segundo va como «x8mm» (solo llena la 2ª dimensión si el hallazgo la tiene)
  q = q.replace(/\b(\d+(?:[.,]\d+)?) (?:por|x) (\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, '$1$3 x$2$3');
  q = q.replace(/\b(\d+(?:[.,]\d+)?)(mm|cm) (?:por|x) (\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, '$1$2 x$3$4');
  return q;
}

// ---------- 2) Términos que el reconocedor oye mal ----------
// to: término correcto · from: lo que se oye · ctx: 'val' = solo si le sigue un valor de escala (número, romano, letra)
// (sin contexto, "gil" o "nais" serían cualquier cosa; con "tipo 2" detrás, es Hill / NICE)
var MISHEAR = [
  { to: 'hill', from: ['gil', 'gill', 'jill', 'jil', 'hil', 'hills', 'yil', 'yill', 'ill', 'hit', 'chill', 'gil gil'], ctx: 'val' },
  { to: 'kimura', from: ['quimura', 'kimora', 'quimora', 'kimuro', 'chimura', 'ki mura', 'qui mura', 'kimula', 'quimula', 'kymura'] },
  { to: 'takemoto', from: ['tacamoto', 'takamoto', 'take moto', 'taque moto', 'taquemoto', 'tacemoto', 'takemotto', 'tak emoto', 'ta kemoto'] },
  { to: 'forrest', from: ['forest', 'fores', 'forres', 'florest', 'forrester', 'forres t'] },
  { to: 'goligher', from: ['goliger', 'golijer', 'goligue', 'goliguer', 'golier', 'goliher', 'goli ger', 'gollier', 'goligen', 'golliger'] },
  { to: 'barrett', from: ['barret', 'barrets', 'barrette', 'baret', 'varret', 'barrel'] },
  { to: 'praga', from: ['plaga', 'braga', 'praha'], ctx: 'praga' },
  { to: 'sydney', from: ['sidney', 'sidni', 'sindi', 'sidnei', 'sitney', 'sydni'] },
  { to: 'ureasa', from: ['urea sa', 'ure asa', 'urieasa', 'ureaza', 'uriasa', 'urasa', 'urea asa', 'urea za'] },
  { to: 'pylori', from: ['helicobacter pylori', 'helico bacter pylori', 'helicobacter pilori', 'helicobacter', 'helico bacter', 'h pylori', 'hache pylori', 'pilori', 'piloris'] },
  { to: 'borrmann', from: ['borman', 'bormann', 'borrman', 'boorman', 'bor man'] },
  { to: 'siewert', from: ['sievert', 'siebert', 'sibert', 'sivert', 'sieber'] },
  { to: 'zargar', from: ['sargar', 'zagar', 'sagar'], ctx: 'val' },
  { to: 'kodsi', from: ['codsi', 'kotsi', 'cotsi', 'kodsy'] },
  { to: 'sakita', from: ['saquita', 'sakita miwa', 'saquita miwa', 'sakita miua', 'sakita mihua'] },
  { to: 'rutgeerts', from: ['rutgers', 'rugers', 'rutgerts', 'rudgers', 'rotgers'] },
  { to: 'menetrier', from: ['menetrie', 'menetriere'] },
  { to: 'nice', from: ['nais', 'naiz', 'nays'], ctx: 'val' },
  { to: 'jnet', from: ['jota net', 'j net', 'jinet', 'yinet', 'jeinet', 'jey net'] },
  { to: 'kudo', from: ['cudo'], ctx: 'val' },
  { to: 'lst', from: ['ele ese te', 'l s t', 'elesete'] },
  { to: 'boston', from: ['bostom', 'bostón'] },
  // anatomía y hallazgos
  { to: 'hiatal', from: ['iatal', 'y a tal', 'hiatall', 'diatal', 'hiato tal'] },
  { to: 'esofagitis', from: ['esofaguitis', 'esofagitys', 'esofajitis', 'exofagitis'] },
  { to: 'esofago', from: ['exofago', 'esofogo', 'esofagos'] },
  { to: 'varices', from: ['barices', 'varises', 'barises', 'varice', 'barice'] },
  { to: 'hemorroides', from: ['emorroides', 'hemorroide', 'almorranas', 'emorroide'] },
  { to: 'antro', from: ['astro', 'andro', 'antros'] },
  { to: 'sigmoides', from: ['sigmoide', 'sigmoideo', 'sigmoidal', 'sigma', 'sigmoidea'] },
  { to: 'ileon', from: ['leon', 'ilion', 'ileo'], ctx: 'terminal' },
  { to: 'incisura', from: ['insisura', 'incisora', 'insisora', 'incisura angularis', 'insisura angularis'] },
  { to: 'cardias', from: ['cardia'] },
  { to: 'angiectasias', from: ['angiodisplasias', 'angio displasias', 'angiodisplasia', 'ectasias vasculares', 'angiectasia'] },
  { to: 'gastropatia', from: ['gastro patia', 'gastropatias'] },
  { to: 'sesil', from: ['cecil', 'cesil', 'sessil', 'sesiles'] },
  { to: 'diverticulos', from: ['diverticulosis', 'diverticulo'] },
  { to: 'erosiones', from: ['erociones', 'erosion'] },
  { to: 'eritema', from: ['eritemas'] },
  { to: 'duodeno', from: ['duodemo', 'duodenos'] },
  { to: 'lugol', from: ['lugo'] },
  { to: 'piloro', from: ['piloto', 'pilotos', 'pyloro'] },
  { to: 'bulbar', from: ['vulvar', 'bulvar', 'vulbar'] },
  { to: 'polipo', from: ['polito', 'poli po'] },
  { to: 'polipos', from: ['politos'] },
  { to: 'uceis', from: ['u ceis', 'useis'] }
];
// lo que viene después de un nombre de escala: "tipo 2", "grado iii", "c 1", "b", "be"…
var VAL_AHEAD = '(?= (?:(?:tipo|grado|clase|estadio) )?(?:[0-4]\\b|[0-4][a-c]\\b|i{1,3}[abc]?\\b|iv\\b))';
var CTX = {
  val: VAL_AHEAD,
  praga: '(?= (?:c|ce|se) ?\\d)',
  terminal: '(?= terminal\\b)',
  '': ''
};
var MISH_RE = MISHEAR.map(function (m) { return [new RegExp('\\b(?:' + alt(m.from) + ')\\b' + (CTX[m.ctx || ''] || ''), 'g'), m.to]; });
function mishear(q) { MISH_RE.forEach(function (p) { q = q.replace(p[0], p[1]); }); return q; }


// ---------- 3) Adjetivos: masculino/femenino/plural → raíz (el buscador compara por inicio de palabra) ----------
// "gastropatía de aspecto erosivo" debe calzar con "Erosiva"; "aspecto eritematoso" con "Eritematosa"
var STEMS = ['erosiv', 'eritematos', 'atrofic', 'congestiv', 'hemorragic', 'edematos', 'ulcerad', 'elevad', 'deprimid', 'aftoid', 'serpiginos', 'friabl', 'exudativ', 'hiperplasic', 'granular'];
var STEM_RE = new RegExp('\\b(' + STEMS.join('|') + ')(?:o|a|os|as|e|es)\\b', 'g');
function stems(q) { return q.replace(STEM_RE, '$1'); }

// ---------- 4) Muletillas, ruido y relleno ----------
// frases que no aportan nada al hallazgo (se quitan antes de buscar)
var FILLERS = [
  'se observa', 'se observan', 'se aprecia', 'se aprecian', 'se visualiza', 'se visualizan', 'se evidencia', 'se evidencian', 'se identifica', 'se identifican',
  'se objetiva', 'se objetivan', 'se encuentra', 'se encuentran', 'se ve', 'se ven', 'se constata', 'se constatan', 'se describe', 'se describen', 'se pesquisa', 'se pesquisan',
  'observo', 'observamos', 'aprecio', 'vemos', 'veo', 'destaca', 'destacan', 'llama la atencion', 'presencia de', 'presenta', 'presentan', 'hay', 'existe', 'existen',
  'impresiona', 'impresionan', 'compatible con', 'sugerente de', 'sugerentes de', 'a nivel de la', 'a nivel del', 'a nivel de', 'a nivel', 'aproximadamente', 'aprox', 'de tamano', 'que mide', 'que miden',
  'mide', 'miden', 'midiendo', 'tamano', 'mas o menos', 'alrededor de', 'cerca de', 'un', 'una', 'unos', 'unas', 'que', 'el cual', 'la cual', 'los cuales', 'las cuales', 'lo que',
  'eh', 'em', 'mm hm', 'este', 'bueno', 'ya', 'ok', 'okey', 'entonces', 'pues', 'tipo como', 'como que', 'digamos', 'o sea que', 'vale', 'listo ya', 'a ver', 'veamos'
];
var FILL_RE = new RegExp('\\b(?:' + alt(FILLERS) + ')\\b', 'g');
function fillers(q) { return q.replace(FILL_RE, ' ').replace(/\s+/g, ' ').trim(); }
// palabras que nunca son clínicas aunque aparezcan en algún rótulo de la app (para decidir qué es ruido)
var NONCLIN = ('paciente pacientes quien cual encuentra encuentran se el la los las un una unos unas de del al a en con y e o u que por para sin no si es son esta estan este esta ' +
  'bueno ya vamos ver ahora luego despues entonces bien ok listo aqui alla ahi eso esto lo le les me mi su sus tu nos mas muy poco algo todo toda todos todas otro otra otros otras ' +
  'tiene tienen tenia hay hace hizo dice dijo valdo doctor doctora dr dra senor senora examen informe dictado dictar texto nota cosa cosas parte vez veces como cuando donde ' +
  'tipo grado clase aspecto estadio nivel tamano tambien ademas realiza realizan realizo efectua efectuan coloca colocan aplica deja dejan luz hasta tolero tolera toleraron toleracion puede pueden podemos mover mueve muevo movemos pasamos pasar seguimos sigue favor gracias tranquilo tranquila').split(' ');

// ---------- 2b) Términos médicos mal oídos que no están en la tabla: corrección por parecido ----------
// Se compara por cómo SUENA (en español c/s/z, b/v, h muda, ll/y, qu/k suenan igual) y por pocas letras de diferencia.
// Solo palabras de 5+ letras, que no sean palabras comunes, con UN término claramente más cercano: «erosiba» → erosiva,
// «angiodisplacia» → angiodisplasia, «cecil» → sesil. Nunca toca números ni palabras conocidas («color» no es colon).
var TERMS = ('eritematosa eritematoso erosiva erosivo erosiones erosion gastropatia duodenitis esofagitis metaplasia intestinal subepitelial hernia hiatal ' +
  'varices esofagicas esofagica esofago estomago gastrico gastrica ulcera ulceras ulcerosa atrofica atrofico atrofia polipo polipos sesil pediculado semipediculado ' +
  'barrett candidiasis xantoma xantomas diverticulos diverticulo diverticular angiodisplasia angiodisplasias angiectasia angiectasias hemorroides polipectomia ' +
  'mucosectomia pseudopolipos colitis proctitis ascendente descendente transverso sigmoides ciego ileon ileocecal apendicular antro cuerpo fondo incisura cardias ' +
  'piloro bulbo duodeno duodenal retrovision retroflexion lesion lesiones extension lateral granular hemorragica friable edematosa congestiva nodular nodularidad ' +
  'linfangiectasia melanosis fibrina estigmas sangrado coagulo biopsias biopsia ureasa sydney kimura takemoto forrest goligher boston paris hill praga ' +
  'hiperplasico hiperplasica neoplasia estenosis anastomosis cicatriz eritema exudado hematina hemostasia esclerosis ligadura escleroterapia argon clip clips ' +
  'adenoma adenomatoso pliegues mucosa vascular pseudomembranas colonoscopio endoscopio esofagogastrica papila ampolla espiculado deprimida elevada plana').split(' ');
var KNOWN = {}; NONCLIN.concat(('normal normales aspecto bordes borde forma lisa liso regular regulares irregular conservado conservada presencia ausencia signos ' +
  'inflamatorios inflamatoria internas interna externas externo pequeno pequena pequenos pequenas grande grandes multiples unico unica sin color calibre ' +
  'contenido liquido claro bilioso residuos restos limpio limpia observa observan aprecia aprecian evidencia identifica toman tomaron muestras muestra ' +
  'resecado resecada reseca resecan recupera recuperado asa fria caliente centimetros milimetros minutos tiempo retiro preparacion completa incompleta ' +
  'hasta llega llegamos segunda porcion tercio distal proximal medio superior inferior anterior posterior pared curvatura menor mayor cara ' +
  'esofagicas coli dos tres cuatro cinco seis siete ocho nueve diez cero uno').split(' ')).forEach(function (w) { KNOWN[w] = 1; });
TERMS.forEach(function (w) { KNOWN[w] = 1; });
function sound(w) {
  return w.replace(/ch/g, '§').replace(/h/g, '').replace(/§/g, 'ch').replace(/qu/g, 'k').replace(/c([ei])/g, 's$1').replace(/c/g, 'k').replace(/z/g, 's')
    .replace(/v/g, 'b').replace(/ll/g, 'y').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1');
}
function lev(a, b, cap) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
  for (i = 1; i <= a.length; i++) { var c = [i], mn = i; for (j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (c[j] < mn) mn = c[j]; } if (mn > cap) return cap + 1; p = c; }
  return p[b.length];
}
var TSND = TERMS.map(function (t) { return [t, sound(t)]; });
function stripEnd(w) { return w.replace(/(es|os|as|s|o|a|e)$/, ''); }
var KSTRIP = {}; Object.keys(KNOWN).forEach(function (w) { KSTRIP[stripEnd(w)] = 1; });
var fuzzyLog = [];
function fuzzyWord(w) {
  if (w.length < 5 || /\d/.test(w) || KNOWN[w] || KSTRIP[stripEnd(w)]) return w;
  var sw = sound(w), best = null, bd = 9, tie = false;
  for (var i = 0; i < TSND.length; i++) {
    var t = TSND[i], d = t[1] === sw ? 0 : lev(sw, t[1], 2);
    if (d > 2) continue;
    // 1 diferencia desde 6 letras; 2 solo en términos largos (10+); igual sonido vale siempre
    if (d === 1 && sw.length < 6) continue; if (d === 2 && t[0].length < 10) continue;
    if (d < bd) { bd = d; best = t[0]; tie = false; } else if (d === bd && best !== t[0] && stripEnd(best) !== stripEnd(t[0])) tie = true;
  }
  if (!best || tie) return w;
  fuzzyLog.push([w, best]); if (fuzzyLog.length > 50) fuzzyLog.shift();
  return best;
}
function fuzzy(q) { return q.replace(/[a-zñ]+/g, fuzzyWord); }

// ---------- 5) Correcciones y comandos ----------
// "pólipo de 5 perdón 6 mm": lo que sigue a la corrección reemplaza lo último del mismo tipo (número, sitio) o la frase entera
var CORR = ['perdon', 'no perdon', 'digo', 'mejor dicho', 'o sea', 'corrijo', 'correccion', 'quiero decir', 'mas bien', 'no no', 'no mejor'];
var CORR_RE = new RegExp('\\b(?:' + alt(CORR) + ')\\b');
// "borra eso", "borrar lo último"…: quita lo anterior (o, al final de una frase, esa misma frase)
var DEL_LAST = ['borra eso', 'borrar eso', 'borra esto', 'borra lo ultimo', 'borrar lo ultimo', 'borra lo anterior', 'borrar lo anterior', 'borra la ultima', 'borrar la ultima',
  'elimina eso', 'eliminar eso', 'elimina lo ultimo', 'eliminar lo ultimo', 'elimina lo anterior', 'eliminar lo anterior', 'anula eso', 'anular eso', 'anula lo ultimo', 'anular lo ultimo', 'anula', 'anular',
  'quita eso', 'quitar eso', 'quita lo ultimo', 'quitar lo ultimo', 'quita lo anterior', 'cancela eso', 'cancelar eso', 'cancela lo ultimo', 'descarta eso', 'descartar eso', 'olvida eso', 'no eso no',
  'borra', 'borrar', 'elimina', 'eliminar', 'quita', 'quitar', 'cancela', 'eso no va', 'eso no'];
var DEL_ALL = ['borra todo', 'borrar todo', 'elimina todo', 'eliminar todo', 'empezar de nuevo', 'empecemos de nuevo', 'de nuevo desde el principio', 'cancela todo', 'cancelar todo'];
var DEL_LAST_RE = new RegExp('^(?:' + alt(DEL_LAST) + ')$'), DEL_TAIL_RE = new RegExp('\\s(?:' + alt(DEL_LAST.filter(function (x) { return / /.test(x); })) + ')$');
var DEL_ALL_RE = new RegExp('^(?:' + alt(DEL_ALL) + ')$');
// Negaciones: "no se observan pólipos", "se descarta úlcera", "antro no impresiona úlcera", "pero no hay várices",
// "sin signos rojos". Se buscan ANTES de quitar las muletillas ("se observa", "impresiona", "presenta" son relleno: sin
// esta regla, "no impresiona úlcera" quedaba en "no úlcera" o en "úlcera"). Lo negado nunca agrega un hallazgo.
var NEG = ['no se observan', 'no se observa', 'no se aprecian', 'no se aprecia', 'no se visualizan', 'no se visualiza', 'no se evidencian', 'no se evidencia', 'no se identifican', 'no se identifica',
  'no se objetivan', 'no se objetiva', 'no se encuentran', 'no se encuentra', 'no se constatan', 'no se constata', 'no se ven', 'no se ve', 'no se logran ver', 'no se logra ver', 'no se describen', 'no se describe',
  'pero no hay', 'no hay', 'no existen', 'no existe', 'no presentan', 'no presenta', 'no tienen', 'no tiene', 'no veo', 'no vemos', 'no observo', 'no observamos', 'no aprecio',
  'no impresionan', 'no impresiona', 'no aparecen', 'no aparece', 'no se trata de', 'no corresponde a', 'no es',
  'sin evidencias de', 'sin evidencia de', 'sin signos de', 'sin presencia de', 'sin imagenes de', 'ausencia de', 'se descartan', 'se descarta', 'descartan', 'descarta', 'descartamos', 'sin', 'ni', 'no'];
var NEG_RE = new RegExp('^(?:' + alt(NEG) + ')\\b ?');
var NEG_W = NEG.map(function (c) { return c.split(' '); }).sort(function (a, b) { return b.length - a.length; });
// dónde termina lo negado: "no hay várices | en el esófago", "sin signos rojos | y con…"
var NEG_STOP = /^(y|e|con|pero|en|se|que|aunque|salvo|excepto|resecad\w*|recup|norecup|\d.*)$/;
function cueAt(w, i) {
  for (var k = 0; k < NEG_W.length; k++) { var c = NEG_W[k], ok = true; for (var j = 0; j < c.length; j++) if (w[i + j] !== c[j]) { ok = false; break; } if (ok) return c.length; }
  return 0;
}
// Separa lo negado de lo afirmado. isContent(w): la palabra nombra algo clínico (si lo negado no nombra nada, "no
// confluentes", se deja tal cual: es una descripción). Devuelve { q: lo afirmado, negs: [{ cue, words }] }.
function negScan(q, isContent) {
  var w = String(q || '').split(' ').filter(Boolean), keep = [], negs = [];
  for (var i = 0; i < w.length; i++) {
    var c = cueAt(w, i);
    if (!c) { keep.push(w[i]); continue; }
    var j = i + c, sc = [];
    while (j < w.length && sc.length < 5 && !NEG_STOP.test(w[j]) && !(sc.length && cueAt(w, j))) { sc.push(w[j]); j++; }
    if (sc.some(isContent)) { negs.push({ cue: w.slice(i, i + c).join(' '), words: sc }); i = j - 1; continue; }
    keep.push(w[i]);
  }
  // al final: "esofagitis no", "úlcera descartada"
  var n = keep.length, last = keep[n - 1] || '';
  if (n > 1 && (last === 'no' || /^descartad[oa]s?$/.test(last))) {
    var k0 = n - 2; while (k0 > 0 && n - 1 - k0 < 4 && !NEG_STOP.test(keep[k0 - 1])) k0--;
    var sc2 = keep.slice(k0, n - 1);
    if (sc2.some(isContent)) { negs.push({ cue: last, words: sc2 }); keep = keep.slice(0, k0); }
  }
  return { q: keep.join(' '), negs: negs };
}

// ---------- normalización completa ----------
// "Esófago: hernia hiatal de tres centímetros" → "esofago hernia hiatal de 3cm" (sin muletillas: ver fillers)
function base(text) {
  var q = norm(text).replace(/(\d)[,.](\d)/g, '$1qdecq$2').replace(/[,:;()"¿?¡!]/g, ' ').replace(/qdecq/g, ',').replace(/(\d)\.(\d)/g, '$1,$2').replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  q = words2num(q);
  q = mishear(q);
  q = fuzzy(q);
  q = units(q);
  q = stems(q);
  q = q.replace(/\b([a-z]) ?- ?(\d)\b/g, '$1$2'); // "c-2" → "c2"
  q = q.replace(/\b([a-z]{3,})( \1\b)+/g, '$1'); // "pólipo pólipo de 5": repetición al dudar
  return q.replace(/\s+/g, ' ').trim();
}
// Correcciones dichas al vuelo: lo que sigue a "perdón", "digo", "o sea"… reemplaza lo último del mismo tipo dicho antes
// ("de 5 perdón 6 mm", "c dos no perdón c uno", "en el descendente no, perdón, en el ascendente", "pediculado perdón
// sésil", "grande o sea pequeño"). Si lo corregido es un hallazgo distinto, la frase parte de nuevo con él. Nunca se
// pierde el hallazgo dicho antes de la corrección por corregir solo un valor.
var ART = /^(en|de|del|el|la|los|las|a|al|un|una|tipo|grado)$/;
function corrections(q, isLocWord, isNoun) {
  var guard = 0, m;
  while ((m = q.match(CORR_RE)) && guard++ < 4) {
    var before = q.slice(0, m.index).trim(), after = q.slice(m.index + m[0].length).trim();
    if (!after) { q = before; break; }
    if (!before) { q = after; continue; }
    var bw = before.split(' '), aw = after.split(' '), ai = 0;
    while (ai < aw.length - 1 && ART.test(aw[ai])) ai++;
    var a0 = aw[ai] || '', i, j;
    if (/^\d/.test(a0)) { // número: reemplaza el último número dicho
      for (i = bw.length - 1; i >= 0; i--) if (/^\d/.test(bw[i])) { bw.splice(i, 1); if (i > 0 && /^(de|en|a)$/.test(bw[i - 1]) && ai > 0) bw.splice(i - 1, 1); break; }
      q = bw.join(' ') + ' ' + after;
    } else if (/^[a-z]\d$/.test(a0) || (/^[a-z]$/.test(a0) && /^\d/.test(aw[ai + 1] || ''))) { // "c 1", "o2": letra y número de una escala
      for (i = bw.length - 1; i >= 0; i--) {
        if (/^[a-z]\d$/.test(bw[i])) { bw.splice(i, 1); break; }
        if (/^[a-z]$/.test(bw[i]) && /^\d/.test(bw[i + 1] || '')) { bw.splice(i, 2); break; }
      }
      q = bw.join(' ') + ' ' + aw.slice(ai).join(' ');
    } else if (isLocWord && isLocWord(a0)) { // sitio: reemplaza el último sitio (con su preposición)
      for (j = bw.length - 1; j >= 0; j--) if (isLocWord(bw[j])) { var k = j; while (k > 0 && /^(en|el|la|de|del|al|a|colon|y|e)$/.test(bw[k - 1])) k--; while (k > 0 && isLocWord(bw[k - 1])) { k--; while (k > 0 && /^(en|el|la|de|del|al|a|colon|y|e)$/.test(bw[k - 1])) k--; } bw.splice(k, j - k + 1); break; }
      q = bw.join(' ') + ' ' + after;
    } else if (isNoun && isNoun(a0)) q = after; // otro hallazgo: la frase parte de nuevo
    else { // un adjetivo ("sésil", "pequeño"): reemplaza la última palabra que describe (no sitio, número ni preposición)
      for (i = bw.length - 1; i > 0; i--) if (!/^\d/.test(bw[i]) && !ART.test(bw[i]) && !(isLocWord && isLocWord(bw[i])) && !(isNoun && isNoun(bw[i]))) { bw.splice(i, 1); break; }
      q = bw.join(' ') + ' ' + aw.slice(ai).join(' ');
    }
    q = q.replace(/\s+/g, ' ').trim();
  }
  return q;
}
UI.dxLex = { fuzzy: fuzzy, fuzzyLog: fuzzyLog, sound: sound, TERMS: TERMS, norm: norm, esc: esc, alt: alt, NUM: NUM, MISHEAR: MISHEAR, FILLERS: FILLERS, NONCLIN: NONCLIN, CORR: CORR, DEL_LAST: DEL_LAST, NEG: NEG,
  base: base, words2num: words2num, negScan: negScan, own: own, units: units, mishear: mishear, stems: stems, fillers: fillers, corrections: corrections,
  isDelLast: function (n) { return DEL_LAST_RE.test(n); }, delTail: function (n) { return DEL_TAIL_RE.test(' ' + n); }, isDelAll: function (n) { return DEL_ALL_RE.test(n); },
  neg: function (n) { var m = n.match(NEG_RE); return m ? { cue: m[0].trim(), rest: n.slice(m[0].length).trim() } : null; },
  mishearWords: function () { var o = []; MISHEAR.forEach(function (m) { m.from.forEach(function (f) { if (f.indexOf(' ') < 0) o.push(f); }); o.push(m.to); }); return o; } };
