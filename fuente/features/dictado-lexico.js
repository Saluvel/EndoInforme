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
  q = q.replace(/\bmedio (?:centimetro|cm)\b/g, '5 mm'); // "medio centímetro" ("tercio medio" no cambia)
  q = q.replace(new RegExp('\\b(?:un|una) (?=' + UNIT_W + '\\b)', 'g'), '1 ');
  q = q.replace(/(^|[a-zñ] )(?=(?:centimetro|cm) y medio\b)/g, function (m, a) { return a + '1 '; }); // "úlcera de centímetro y medio"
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
  { to: 'ureasa', from: ['urea sa', 'ure asa', 'urieasa', 'ureaza', 'uriasa', 'urasa', 'urea asa', 'urea za', 'uraesa', 'udeasa', 'urease'] },
  { to: 'test de ureasa', from: ['testaduraza', 'testa de ureasa', 'test a de ureasa', 'testa ureasa'] },
  { to: 'pylori', from: ['helicobacter pylori', 'helico bacter pylori', 'helicobacter pilori', 'helicobacter', 'helico bacter', 'h pylori', 'hache pylori', 'pilori', 'piloris'] },
  { to: 'borrmann', from: ['borman', 'bormann', 'borrman', 'boorman', 'bor man'] },
  { to: 'siewert', from: ['sievert', 'siebert', 'sibert', 'sivert', 'sieber'] },
  { to: 'zargar', from: ['sargar', 'zagar', 'sagar'], ctx: 'val' },
  { to: 'kodsi', from: ['codsi', 'kotsi', 'cotsi', 'kodsy'] },
  { to: 'sakita', from: ['saquita', 'sakita miwa', 'saquita miwa', 'sakita miua', 'sakita mihua'] },
  { to: 'rutgeerts', from: ['rutgers', 'rugers', 'rutgerts', 'rudgers', 'rotgers'] },
  { to: 'menetrier', from: ['menetrie', 'menetriere'] },
  { to: 'nice', from: ['nais', 'naiz', 'nays', 'naice', 'naise', 'naiss'], ctx: 'val' },
  { to: 'mayo', from: ['mallo', 'maio', 'mallos'], ctx: 'val' },
  { to: 'schatzki', from: ['chatski', 'chaski', 'shatski', 'schatski', 'chatzki', 'shatzki', 'satzki'] },
  { to: 'zenker', from: ['senker', 'zenquer', 'senquer', 'zenquer'] },
  { to: 'mallory weiss', from: ['malori weis', 'mallori weis', 'malory weiss', 'malory weis', 'mallory weis', 'malori weiss', 'malory vais', 'malori vais', 'mallory vais'] },
  { to: 'jnet', from: ['jota net', 'j net', 'jinet', 'yinet', 'jeinet', 'jey net'] },
  { to: 'kudo', from: ['cudo'], ctx: 'val' },
  { to: 'lst', from: ['ele ese te', 'l s t', 'elesete'] },
  { to: 'boston', from: ['bostom', 'bostón'] },
  // anatomía y hallazgos
  { to: 'hiatal', from: ['iatal', 'y a tal', 'hiatall', 'diatal', 'hiato tal'] },
  { to: 'esofagitis', from: ['esofaguitis', 'esofagitys', 'esofajitis', 'exofagitis', 'esorragitis', 'esofajiti', 'esofagiti'] },
  { to: 'esofago', from: ['exofago', 'esofogo', 'esofagos', 'esofao'] },
  { to: 'varices', from: ['barices', 'varises', 'barises', 'varice', 'barice'] },
  { to: 'hemorroides', from: ['emorroides', 'hemorroide', 'almorranas', 'emorroide'] },
  { to: 'antro', from: ['astro', 'andro', 'antros'] },
  { to: 'sigmoides', from: ['sigmoide', 'sigmoideo', 'sigmoidal', 'sigma', 'sigmoidea'] },
  { to: 'ileon', from: ['leon', 'ilion', 'ileo'], ctx: 'terminal' },
  { to: 'incisura', from: ['insisura', 'incisora', 'insisora', 'incisura angularis', 'insisura angularis'] },
  { to: 'cardias', from: ['cardia'] },
  { to: 'angiectasias', from: ['angiodisplasias', 'angio displasias', 'angiodisplasia', 'ectasias vasculares', 'angiectasia'] },
  { to: 'gastropatia', from: ['gastro patia', 'gastropatias', 'gastropopatia', 'gastropopati', 'gastro popatia', 'gastro popati', 'gastrotopatia'] },
  { to: 'sesil', from: ['cecil', 'cesil', 'sessil', 'sesiles'] },
  { to: 'diverticulos', from: ['diverticulosis', 'diverticulo'] },
  { to: 'erosiones', from: ['erociones', 'erosion'] },
  { to: 'eritema', from: ['eritemas'] },
  { to: 'duodeno', from: ['duodemo', 'duodenos', 'dodeno', 'buodeno', 'ludeno', 'pudeno', 'duedeno'] },
  { to: 'lugol', from: ['lugo'] },
  { to: 'piloro', from: ['piloto', 'pilotos', 'pyloro'] },
  { to: 'bulbar', from: ['vulvar', 'bulvar', 'vulbar'] },
  { to: 'polipo', from: ['polito', 'poli po', 'polpo'] },
  // lo que Whisper escribe mal (banco de voces, dic 2026)
  { to: 'ulcera', from: ['ulsera', 'ulseras', 'ulcer', 'usera'] },
  { to: 'biopsias', from: ['bioxias', 'biopseas', 'bioxia', 'biopsea', 'biopcias'] },
  { to: 'sin biopsias', from: ['simbiopsias', 'synbiopsias', 'simbioxias', 'sinbiopsias', 'simbiopsia'] },
  { to: 'spigelman', from: ['spicelman', 'spiegelman', 'espigelman', 'spigelmann'] },
  { to: 'festoneado', from: ['festonado', 'festoneada'] },
  { to: 'en antro', from: ['enantro'] },
  { to: 'eritema en', from: ['eritemen'] },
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
  'adenoma adenomatoso pliegues mucosa vascular pseudomembranas colonoscopio endoscopio esofagogastrica papila ampolla espiculado deprimida elevada plana ' +
  // dictado (dic 2026): términos que el reconocedor parte o deforma («hiper emia», «eosino filica», «li poma», «homo genea»)
  'hiperemia hipertensiva eosinofilica schatzki zenker mallory lipoma fisura esplenico hepatico homogenea externas internas linfangiectasias ' +
  'melanosis tatuaje glandulas fundicas ectasia diverticulosis proctitis telangiectasias pediculada semipediculada congestivo nodulares ' +
  'hiperplasicos hiperplasicas angulo retiro gastritis').split(' ');
var KNOWN = {}; NONCLIN.concat(('normal normales aspecto bordes borde forma lisa liso regular regulares irregular conservado conservada presencia ausencia signos ' +
  'inflamatorios inflamatoria internas interna externas externo pequeno pequena pequenos pequenas grande grandes multiples unico unica sin color calibre ' +
  'contenido liquido claro bilioso residuos restos limpio limpia observa observan aprecia aprecian evidencia identifica toman tomaron muestras muestra ' +
  'resecado resecada reseca resecan recupera recuperado asa fria caliente centimetros milimetros minutos tiempo retiro preparacion completa incompleta ' +
  'hasta llega llegamos segunda porcion tercio distal proximal medio superior inferior anterior posterior pared curvatura menor mayor cara ' +
  'esofagicas coli dos tres cuatro cinco seis siete ocho nueve diez cero uno ' +
  // palabras reales parecidas a términos (no se «corrigen»): hemático ≠ hepático, hipertensión ≠ hipertensiva…
  'cronica cronico cronicas cronicos hematico hematica hipertension hiperemica hiperemico glandular diverticulitis neoterminal ' +
  'bilioduodenal anastomotica anastomotico gastroparesia gastropexia gastrostomia retraccion eosinofilos lesional hepatica urea').split(' ')).forEach(function (w) { KNOWN[w] = 1; });
TERMS.forEach(function (w) { KNOWN[w] = 1; });
function sound(w) {
  return w.replace(/ch/g, '§').replace(/h/g, '').replace(/§/g, 'ch').replace(/g([ei])/g, 'j$1').replace(/qu/g, 'k').replace(/c([ei])/g, 's$1').replace(/c/g, 'k').replace(/z/g, 's')
    .replace(/^ps/, 's').replace(/v/g, 'b').replace(/ll/g, 'y').replace(/x(?=[^aeiou]|$)/g, 's').replace(/x/g, 'ks').replace(/(.)\1+/g, '$1');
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
    // (una palabra suelta no tolera más: «gastroparesia», «retracción» o «anastomótica» no son otro término; con más
    // diferencias solo se corrige dentro de una frase conocida, ver 2c)
    if (d === 1 && sw.length < 6) continue; if (d === 2 && t[0].length < 10) continue;
    if (d < bd) { bd = d; best = t[0]; tie = false; } else if (d === bd && best !== t[0] && stripEnd(best) !== stripEnd(t[0])) tie = true;
  }
  if (!best || tie) return w;
  fuzzyLog.push([w, best]); if (fuzzyLog.length > 50) fuzzyLog.shift();
  return best;
}
function fuzzy(q) { return q.replace(/[a-zñ]+/g, fuzzyWord); }

// ---------- 2c) Frases: palabras partidas, pegadas y términos de varias palabras ----------
// El reconocedor parte palabras largas («a trófica», «eritema tosa», «sub epitelial», «angio displasia»), las pega
// («metaplasiaintestinal», «hiatalde», «losangeles») o deforma un término de varias palabras («gastropopati crónica a
// trófica», «metaplasi intestinal»). Se juntan de 1 a 4 palabras seguidas y se comparan por cómo SUENAN, sin espacios,
// con los términos de una palabra (TERMS) y con estos términos de varias palabras. Mientras más largo el término, más
// diferencias se toleran (frase de 20+ letras: 3), siempre con la misma primera letra y un único candidato claro.
// Nunca se toca una ventana hecha solo de palabras conocidas, ni se «corrige» a un término que solo cambia una
// terminación (polipos/polipo), ni se absorbe una palabra conocida del borde al juntar con diferencias («pólipo ce sil»
// no es «polipos sil»).
var PHRASES = ['gastropatia cronica atrofica', 'gastropatia atrofica', 'gastropatia eritematosa', 'gastropatia erosiva', 'gastropatia congestiva',
  'gastropatia nodular', 'gastropatia hemorragica', 'gastropatia hipertensiva portal', 'gastropatia portal hipertensiva', 'gastritis cronica atrofica',
  'metaplasia intestinal', 'hernia hiatal', 'esofago de barrett', 'los angeles', 'kimura takemoto', 'lesion subepitelial', 'ulcera gastrica',
  'ulcera duodenal', 'ulcera bulbar', 'varices esofagicas', 'varices gastricas', 'estomago en sandia', 'ectasia vascular antral', 'mallory weiss',
  'anillo de schatzki', 'diverticulo de zenker', 'esofagitis eosinofilica', 'glandulas fundicas', 'colitis ulcerosa', 'enfermedad de crohn',
  'melanosis coli', 'angulo hepatico', 'angulo esplenico', 'valvula ileocecal', 'orificio apendicular', 'ileon terminal', 'extension lateral',
  'granular homogenea', 'tiempo de retiro', 'test de ureasa', 'protocolo sydney', 'segunda porcion', 'bulbo duodenal', 'incisura angularis',
  'union esofagogastrica', 'pinzamiento diafragmatico', 'duodenitis erosiva', 'colitis pseudomembranosa', 'polipo pediculado', 'polipo sesil'];
// palabras chicas que el reconocedor pega a un término: «hiatalde» → hiatal de, «enantro» → en antro
var GLUE = { de: 1, en: 1, del: 1, con: 1, el: 1, la: 1, sin: 1, y: 1 }; // sin «al»: «lesional», «hiatal» terminan así
var PH_T = [];
PHRASES.forEach(function (t) { PH_T.push({ t: t, k: sound(t.replace(/ /g, '')), nw: t.split(' ').length }); });
TERMS.forEach(function (t) { PH_T.push({ t: t, k: sound(t), nw: 1 }); });
// palabras conocidas largas («retiro», «contenido»): solo se juntan si calzan exacto («re tiro»)
Object.keys(KNOWN).forEach(function (w) { if (w.length >= 6 && TERMS.indexOf(w) < 0) PH_T.push({ t: w, k: sound(w), nw: 1, exact: 1 }); });
// diferencias toleradas según largo (sin espacios): término de varias palabras 18+ → 3, 12+ → 2, 7+ → 1; palabra partida 12+ → 2, 7+ → 1
function phCap(t) { return t.exact ? 0 : t.k.length >= 18 && t.nw > 1 ? 3 : t.k.length >= 12 ? 2 : t.k.length >= 7 ? 1 : 0; }
function isWord(x) { return /^[a-zñ]+$/.test(x); }
function sameStem(a, b) { var x = a.split(' '), y = b.split(' '); if (x.length !== y.length) return false; for (var i = 0; i < x.length; i++) if (stripEnd(x[i]) !== stripEnd(y[i])) return false; return true; }
// mejor término para las palabras w[i..i+n-1] (o null)
function phMatch(win) {
  var txt = win.join(' ');
  if (win.length === 1 && (KNOWN[win[0]] || win[0].length < 7)) return null; // una palabra suelta: solo si viene pegada
  if (win.every(function (x) { return KNOWN[x]; })) return null;
  var sk = sound(win.join('')), best = null, bd = 9, tie = false;
  for (var i = 0; i < PH_T.length; i++) {
    var T = PH_T[i];
    if (win.length === 1 && T.nw === 1) continue; // palabra contra palabra: eso lo hace fuzzy()
    if (T.k.charAt(0) !== sk.charAt(0)) continue;
    var cap = phCap(T), d = T.k === sk ? 0 : cap ? lev(sk, T.k, cap) : 1;
    if (d > cap) continue;
    if (d > 0 && win.length === 1) continue; // pegadas: solo si suenan igual («losangeles», «metaplasiaintestinal»)
    if (d > 0) { // con diferencias: no comerse una palabra del borde («de», «b», «pólipo») que no es parte del término
      var tw = ' ' + T.t + ' ', e0 = win[0], e1 = win[win.length - 1];
      if (((KNOWN[e0] || e0.length <= 2) && tw.indexOf(' ' + e0 + ' ') < 0) || ((KNOWN[e1] || e1.length <= 2) && tw.indexOf(' ' + e1 + ' ') < 0)) continue;
    }
    // una letra suelta al final es un valor de escala («forrest 2 b», «c 2»), no el final de una palabra partida
    if (win.length > 1 && win[win.length - 1].length === 1 && T.t.indexOf(' ' + win[win.length - 1]) < 0) continue;
    if (T.t === txt || sameStem(T.t, txt)) return { t: txt, d: 0, same: 1 }; // ya está bien dicho: no se toca
    // una palabra del borde que no aporta nada al sonido («eh esófago», «a antro»): no se junta
    if (win.length > 1 && (sound(win.slice(1).join('')) === T.k || sound(win.slice(0, -1).join('')) === T.k)) continue;
    if (d < bd) { bd = d; best = T.t; tie = false; } else if (d === bd && best !== T.t && stripEnd(best) !== stripEnd(T.t)) tie = true;
  }
  return best && !tie ? { t: best, d: bd } : null;
}
// «hiatalde» → «hiatal de», «enantro» → «en antro»: palabra desconocida = término + palabra chica (exacto)
function unglue(x) {
  if (x.length < 6 || KNOWN[x] || !isWord(x)) return null;
  for (var k = 2; k <= x.length - 2; k++) {
    var a = x.slice(0, k), b = x.slice(k);
    if (GLUE[b] && TERMS.indexOf(a) >= 0 && a.length >= 4) return a + ' ' + b;
    if (GLUE[a] && a.length >= 2 && TERMS.indexOf(b) >= 0 && b.length >= 4) return a + ' ' + b;
  }
  return null;
}
function phrases(q) {
  var w = q.split(' '), out = [], i = 0;
  while (i < w.length) {
    var best = null, bn = 0;
    for (var n = Math.min(4, w.length - i); n >= 1; n--) {
      var win = w.slice(i, i + n);
      if (!win.every(isWord)) continue;
      var m = phMatch(win);
      if (m && (!best || m.d < best.d)) { best = m; bn = n; }
    }
    if (best && best.same) { for (var k = 0; k < bn; k++) out.push(w[i + k]); i += bn; continue; }
    if (best) { fuzzyLog.push([w.slice(i, i + bn).join(' '), best.t]); if (fuzzyLog.length > 50) fuzzyLog.shift(); out.push(best.t); i += bn; continue; }
    var u = unglue(w[i]);
    out.push(u || w[i]); i++;
  }
  return out.join(' ');
}
// Reescrituras de frases ya corregidas (lo que el médico dice de otra forma que el informe)
var PH_RULES = [
  // «gastropatía crónica atrófica»: el informe ya escribe «crónica»; sin esto, «crónica» cortaba el hallazgo
  [/\bgastropatia cronica (?=(?:de aspecto |de tipo |tipo )?(?:atrofic|erosiv|eritematos|nodular|congestiv|hemorragic|hipertensiv))/g, 'gastropatia '],
  [/\bgastritis (?:cronica )?(?:de aspecto |tipo )?(atrofica|atrofico|erosiva|eritematosa|nodular|congestiva|hemorragica)\b/g, 'gastropatia $1'],
  // estómago en sandía = ectasia vascular antral (GAVE)
  [/\b(?:estomago (?:en|de) sandia|estomago sandia|watermelon(?: stomach)?)\b/g, 'ectasia vascular antral'],
  // Los Ángeles dicho con el nombre de la letra: «be», «ce», «de» (esta solo al final o antes de otra frase)
  [/\blos angeles (?:grado |tipo |clase )?(be|ce)\b(?! ?\d)/g, function (m, l) { return 'los angeles ' + l.charAt(0); }],
  [/\blos angeles (?:grado |tipo |clase )?de(?=$| (?:y|e|en|con|sin|se|hernia|hill|kimura|estomago|duodeno)\b)/g, 'los angeles d'],
  // París dicho en cifras: «paris 0 2 a», «pari 0 1 s», «paris 0 is» → «paris 0-iia», «paris 0-is»
  [/\b(?:paris|pari|parisi|baris) 0 ?-? ?(iii|ii|i|1|2|3) ?(ese pe|sp|ese|pe|be|ce|s|p|a|b|c)\b/g, function (m, r, l) { return 'paris 0-' + ({ 1: 'i', 2: 'ii', 3: 'iii' }[r] || r) + ({ 'ese pe': 'sp', ese: 's', pe: 'p', be: 'b', ce: 'c' }[l] || l); }],
  [/ ?\bplan[oa]s? elevad[oa]?s? con (?:una )?(?:zona |area )?(?:de )?depresion(?: central)?\b/g, function (m, i, q) { return /\b0-?i/.test(q) ? '' : ' paris 0-iia+iic'; }],
  // «pólipo cero dos a de doce milímetros»: sin decir París también es París (daba tamaño 0) (v1.2.80)
  [/\b((?:polipos?|lesion(?:es)?)(?: (?!de\b|con\b|en\b)[a-z]+){0,3}) 0 ?-? ?(iii|ii|i|1|2|3) ?(ese pe|sp|ese|pe|be|ce|s|p|a|b|c)\b(?! \d)/g, function (m, a, r, l) { return a + ' paris 0-' + ({ 1: 'i', 2: 'ii', 3: 'iii' }[r] || r) + ({ 'ese pe': 'sp', ese: 's', pe: 'p', be: 'b', ce: 'c' }[l] || l); }],
  // «plano elevado» es 0-IIa: con la París dicha sobra, y sin ella la dice
  [/\b((?:polipos?|lesion(?:es)?)(?: (?!de\b|con\b|en\b)[a-z]+){0,2}) plan[oa]s?(?: y)? (?:(?:discreta|leve|ligera)mente )?(?:sobre ?)?(?:elevad|solevantad)[oa]?s?\b/g, function (m, a, i, q) { return /\blst|granular|depresion|deprimid/.test(q) ? m : a + (/\b0-?i/.test(q) ? '' : ' paris 0-iia'); }],
  [/\bsuero(?: salino| fisiologico)? (?:e|y|mas) indigo\b/g, 'suero con indigo'],
  // «biopsias por cuatro» son 4 muestras, no un sitio «Por 4»
  [/\b(?:biopsias?|bx) por (\d{1,2})\b(?! ?(?:cm|mm|er))/g, '$1 biopsias'],
  [/\bhemorroides(?= (?:de )?grado (?:i{1,3}|iv|[1-4])\b)/g, 'hemorroides internas'], /* los grados son de las internas (Goligher) */
  [/\blesion(?: plana)? (?=(?:no )?granular\b)/g, 'lst '],
  [/(\bulceras?\b[^.;]*?) (?:altamente |muy )?sospechos[ao]s? (?:de|para) (?:neoplasia|malignidad|cancer|carcinoma|malignizacion|adenocarcinoma)\b/g, '$1 de aspecto maligno'],
  // el tamaño y el sitio no se pierden por lo que toca la lesión (lo que toca se pregunta)
  [/,? (?:que |y )?(?:compromete|comprometiendo|ocupa|rodea|abarca|invade|alcanza|toma|se extiende (?:a|al|hasta)) (?:parcialmente |en parte )?(?:a |al |el |la |hasta )*(?:orificio apendicular|valvula ileocecal)\b/g, function (m, i, q) { return /\b(?:lesion|lst|polipo|tumor|neoplasia|cancer|adenoma|masa)\b/.test(q.slice(0, i)) ? '' : m; }],
  [/\b((?:llega|avanza|progresa|alcanza|llegamos|llegando)\w*(?: (?:hasta|a|al|el))*) ciego (?:e|y|con) (?:se )?(?:(?:intuba|explora|visualiza|evalua)\w* )?(?:el |la )?(?:ileon|ileoscopia)(?: terminal| distal)?\b/g, '$1 ileon terminal'],
  [/\brutgeerts (?:de |score )?i (\d)\b/g, 'rutgeerts i$1'],
  // en la colitis izquierda o extensa el recto comprometido es lo habitual: no la deja en «recto superior»
  [/,? ?(?:con |y )?(?:el )?(?:recto comprometido|compromiso (?:del?|de) recto)\b/g, function (m, i, q) { return /\bcolitis ulcerosa\b/.test(q) && /\b(?:izquierda|extensa|pancolitis)\b/.test(q) ? '' : m; }],
  [/\bcon (?:una? )?cameron\b/g, 'con lesiones de cameron'],
  [/\b(?:tiempo (?:total )?de )?(?:retirada|retiro)(?: de| en)? (?=\d+(?:[.,]\d+)? ?min)/g, 'tiempo de retiro '],
  [/\bse (?:ligan|ligaron) (?:con )?(\d+) bandas\b/g, 'ligadura con $1 bandas'],
  // los tercios del esófago como los nombra el informe: «tercio medio y distal» no quedaba en ninguno
  [/\btercios? (proximal|superior|medio) (?:y|e) (?:el |tercio )?(medio|distal|inferior)\b(?! del (?:colon|cuerpo|antro|recto|sigmoides|estomago|ileon))/g, function (m, a, b) { var T = { proximal: 'superior', distal: 'inferior' }; return 'tercio ' + (T[a] || a) + ' y tercio ' + (T[b] || b); }],
  [/\besofago (proximal|superior|medio) (?:y|e) (medio|distal|inferior)\b/g, function (m, a, b) { var T = { proximal: 'superior', distal: 'inferior' }; return 'tercio ' + (T[a] || a) + ' y tercio ' + (T[b] || b) + ' del esofago'; }],
  [/\btercio (proximal|distal)\b(?! del (?:colon|cuerpo|antro|recto|sigmoides|estomago|ileon|duodeno))/g, function (m, a) { return 'tercio ' + (a === 'distal' ? 'inferior' : 'superior'); }]
];
function phRules(q) { PH_RULES.forEach(function (p) { q = q.replace(p[0], p[1]); }); return q.replace(/\s+/g, ' ').trim(); }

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

// ---------- 2d) Lo que Whisper escribe de otra forma que Chrome ----------
// Whisper pone cifras y códigos pegados («C3M5», «Kimura-Se uno») y a veces oye «Hill» como «y». Se lleva a la forma hablada
// que ya entiende el resto del léxico. Va antes de los números hablados.
var WH_RULES = [
  [/\bc(\d{1,2}) ?m(\d{1,2})\b/g, 'c $1 m $2'], // Praga «C3M5», «C0M2»
  [/\b(kimura(?: takemoto)?) (?:se|ce) ?(uno|una|une|un|dos|tres)\b/g, function (m, k, n) { return k + ' c ' + (/^un/.test(n) ? 'uno' : n); }],
  [/\b(kimura(?: takemoto)?) ?(?:seuna|seuno|ceuno|ceuna)\b/g, '$1 c uno'],
  // «Hill» oído como «y»: solo con «tipo N» al inicio de la frase o tras «retroflexión / retrovisión»
  [/^(?:y|i|io) ?tipo ([1-4]|uno|dos|tres|cuatro)\b/, 'hill tipo $1'],
  [/\b(retroflexion|retrovision|retrofixion) (?:y|i) (tipo )?([1-4]|uno|dos|tres|cuatro)\b/g, '$1 hill $2$3']
];
function whisperFmt(q) { WH_RULES.forEach(function (p) { q = q.replace(p[0], p[1]); }); return q; }

// ---------- capas apagables (para medir el aporte de cada una) ----------
// localStorage 'endoinforme.v1.dxcapas' = lista con las capas APAGADAS, p. ej. "frases,fuzzy" o "alt".
// frases = juntar palabras partidas y términos de varias palabras; fuzzy = corrección por sonido; alt = elegir entre versiones de Chrome.
function capaOff(n) { try { return (',' + (localStorage.getItem('endoinforme.v1.dxcapas') || '') + ',').indexOf(',' + n + ',') >= 0; } catch (e) { return false; } }

// ---------- normalización completa ----------
// "Esófago: hernia hiatal de tres centímetros" → "esofago hernia hiatal de 3cm" (sin muletillas: ver fillers)
function base(text) {
  var q = norm(text).replace(/(\d)[,.](\d)/g, '$1qdecq$2').replace(/[,:;()"¿?¡!]/g, ' ').replace(/qdecq/g, ',').replace(/(\d)\.(\d)/g, '$1,$2').replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  q = q.replace(/\b([a-z]{3,})-([a-z]{3,})\b/g, '$1 $2'); // «kimura-takemoto», «mallory-weiss»
  q = whisperFmt(q);
  q = words2num(q);
  q = mishear(q);
  if (!capaOff('frases')) {
    q = phrases(q); // palabras partidas, pegadas y términos de varias palabras
    q = mishear(q); // lo que quedó entero tras juntar («angio displasia» → angiodisplasia → angiectasias)
  }
  if (!capaOff('fuzzy')) q = fuzzy(q);
  if (!capaOff('frases')) q = phRules(q);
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
UI.dxLex = { capaOff: capaOff, fuzzy: fuzzy, fuzzyLog: fuzzyLog, phrases: phrases, phRules: phRules, PHRASES: PHRASES, unglue: unglue, lev: lev, sound: sound, TERMS: TERMS, norm: norm, esc: esc, alt: alt, NUM: NUM, MISHEAR: MISHEAR, FILLERS: FILLERS, NONCLIN: NONCLIN, CORR: CORR, DEL_LAST: DEL_LAST, NEG: NEG,
  base: base, whisperFmt: whisperFmt, words2num: words2num, negScan: negScan, own: own, units: units, mishear: mishear, stems: stems, fillers: fillers, corrections: corrections,
  isDelLast: function (n) { return DEL_LAST_RE.test(n); }, delTail: function (n) { return DEL_TAIL_RE.test(' ' + n); }, isDelAll: function (n) { return DEL_ALL_RE.test(n); },
  neg: function (n) { var m = n.match(NEG_RE); return m ? { cue: m[0].trim(), rest: n.slice(m[0].length).trim() } : null; },
  mishearWords: function () { var o = []; MISHEAR.forEach(function (m) { m.from.forEach(function (f) { if (f.indexOf(' ') < 0) o.push(f); }); o.push(m.to); }); return o; } };
