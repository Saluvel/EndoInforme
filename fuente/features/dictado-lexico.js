// Léxico de «Dictar examen» (lo usa features/dictexamen.js): del texto que entrega el reconocedor de voz (es-CL, casi
// sin puntuación, con términos médicos mal oídos) a un texto normalizado que se puede interpretar. Son TABLAS de datos
// (términos mal oídos, números hablados, unidades, muletillas, correcciones, comandos y negaciones) y funciones puras.
// Se carga antes que dictexamen.js (orden alfabético de features/). Sin lookbehind en las regex (Safari 15).
'use strict';
var UI = window.EndoUI; if (!UI) return;

function norm(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim(); }
function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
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
  q = q.replace(new RegExp('\\b(' + TENS + ') y (' + ONES + ')\\b', 'g'), function (m, a, b) { return String(NUM[a] + (NUM[b] || 1)); });
  // "un centímetro", "una hernia de un centímetro y medio": el artículo antes de una unidad es 1
  q = q.replace(new RegExp('\\b(?:un|una) (?=' + UNIT_W + '\\b)', 'g'), '1 ');
  q = q.replace(/\b[a-z]+\b/g, function (w) { return NUM[w] !== undefined ? String(NUM[w]) : w; });
  q = q.replace(/\b(\d+) (?:coma|punto) (\d+)\b/g, '$1,$2'); // "1 coma 5 cm"
  // "2 centímetros y medio" → 2,5cm · "centímetro y medio" ya es "1 cm y medio"
  q = q.replace(new RegExp('\\b(\\d+) ?(' + UNIT_W + ') y medio\\b', 'g'), function (m, n, u) { return n + ',5 ' + u; });
  q = q.replace(/\b(\d+) y medio\b/g, '$1,5');
  return q;
}
function units(q) {
  UNIT_RE.forEach(function (u) { q = q.replace(u[1], '$1' + u[0]); });
  q = q.replace(/\b(\d+(?:[.,]\d+)?) (?:por|x) (\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, '$1$3'); // "10 por 8 mm": el mayor diámetro, dicho primero
  q = q.replace(/\b(\d+(?:[.,]\d+)?)(mm|cm) (?:por|x) (\d+(?:[.,]\d+)?) ?(mm|cm)\b/g, '$1$2');
  return q;
}

// ---------- 2) Términos que el reconocedor oye mal ----------
// to: término correcto · from: lo que se oye · ctx: 'val' = solo si le sigue un valor de escala (número, romano, letra)
// (sin contexto, "gil" o "nais" serían cualquier cosa; con "tipo 2" detrás, es Hill / NICE)
var MISHEAR = [
  { to: 'hill', from: ['gil', 'gill', 'jill', 'jil', 'hil', 'hills', 'yil', 'yill', 'ill', 'hit', 'jil', 'chill', 'gil gil'], ctx: 'val' },
  { to: 'kimura', from: ['quimura', 'kimora', 'quimora', 'kimuro', 'chimura', 'ki mura', 'qui mura', 'kimura', 'kimula', 'quimula', 'kymura'] },
  { to: 'takemoto', from: ['takemoto', 'tacamoto', 'takamoto', 'take moto', 'taque moto', 'taquemoto', 'tacemoto', 'takemotto', 'tak emoto', 'ta kemoto'] },
  { to: 'forrest', from: ['forest', 'fores', 'forres', 'florest', 'forrest', 'forrester', 'forres t'] },
  { to: 'goligher', from: ['goliger', 'golijer', 'goligue', 'goliguer', 'golier', 'goliher', 'goligher', 'goli ger', 'gollier', 'goligen', 'golliger'] },
  { to: 'barrett', from: ['barret', 'barrets', 'barrette', 'baret', 'barrett', 'varret', 'barrel'] },
  { to: 'praga', from: ['plaga', 'braga', 'praga', 'praha'], ctx: 'praga' },
  { to: 'sydney', from: ['sidney', 'sidni', 'sindi', 'sydney', 'sidnei', 'sitney', 'sydni'] },
  { to: 'ureasa', from: ['urea sa', 'ure asa', 'urieasa', 'ureaza', 'uriasa', 'urasa', 'ureasa', 'urea asa', 'urea za'] },
  { to: 'pylori', from: ['helicobacter pylori', 'helico bacter pylori', 'helicobacter pilori', 'helicobacter', 'helico bacter', 'h pylori', 'hache pylori', 'pilori', 'piloris', 'pylori'] },
  { to: 'borrmann', from: ['borman', 'bormann', 'borrman', 'boorman', 'borrmann', 'bor man'] },
  { to: 'siewert', from: ['sievert', 'siebert', 'sibert', 'siewert', 'sivert', 'sieber'] },
  { to: 'zargar', from: ['sargar', 'zargar', 'zagar', 'sagar'], ctx: 'val' },
  { to: 'kodsi', from: ['kodsi', 'codsi', 'kotsi', 'cotsi', 'kodsy'] },
  { to: 'sakita', from: ['saquita', 'sakita', 'sakita miwa', 'saquita miwa', 'sakita miua', 'sakita mihua'] },
  { to: 'rutgeerts', from: ['rutgers', 'rutgeerts', 'rugers', 'rutgerts', 'rudgers', 'rotgers'] },
  { to: 'menetrier', from: ['menetrier', 'menetrie', 'menetriere', 'menetrie'] },
  { to: 'nice', from: ['nais', 'naiz', 'nice', 'nays'], ctx: 'val' },
  { to: 'jnet', from: ['jota net', 'j net', 'jinet', 'yinet', 'jeinet', 'jey net', 'jnet'] },
  { to: 'kudo', from: ['cudo', 'kudo'], ctx: 'val' },
  { to: 'lst', from: ['ele ese te', 'l s t', 'elesete'] },
  { to: 'toronto', from: ['toronto'] },
  { to: 'boston', from: ['boston', 'bostom', 'bostón'] },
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
  { to: 'diverticulos', from: ['diverticulos', 'diverticulosis', 'diverticulo'] },
  { to: 'erosiones', from: ['erociones', 'erosion'] },
  { to: 'eritema', from: ['eritemas'] },
  { to: 'duodeno', from: ['duodemo', 'duodenos'] },
  { to: 'lugol', from: ['lugol', 'lugo'] },
  { to: 'piloro', from: ['piloto', 'pilotos', 'pyloro'] },
  { to: 'bulbar', from: ['vulvar', 'bulvar', 'vulbar'] },
  { to: 'polipo', from: ['polito', 'polipo', 'poli po'] },
  { to: 'polipos', from: ['politos'] },
  { to: 'uceis', from: ['uceis', 'u ceis', 'useis'] }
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
// "no se observan pólipos", "sin várices": negación al comienzo de la frase → nunca agrega el hallazgo
var NEG = ['no se observan', 'no se observa', 'no se aprecian', 'no se aprecia', 'no se visualizan', 'no se visualiza', 'no se evidencian', 'no se evidencia', 'no se identifican', 'no se identifica',
  'no se ven', 'no se ve', 'no hay', 'no existen', 'no existe', 'no presenta', 'no veo', 'no observo', 'sin evidencia de', 'sin signos de', 'sin', 'ausencia de', 'no impresiona', 'descarta', 'se descarta', 'no'];
var NEG_RE = new RegExp('^(?:' + alt(NEG) + ')\\b ?');

// ---------- normalización completa ----------
// "Esófago: hernia hiatal de tres centímetros" → "esofago hernia hiatal de 3cm" (sin muletillas: ver fillers)
function base(text) {
  var q = norm(text).replace(/[,:;()"¿?¡!]/g, ' ').replace(/(\d)\.(\d)/g, '$1,$2').replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
  q = words2num(q);
  q = mishear(q);
  q = units(q);
  q = stems(q);
  q = q.replace(/\b([a-z]) ?- ?(\d)\b/g, '$1$2'); // "c-2" → "c2"
  q = q.replace(/\b([a-z]{3,})( \1\b)+/g, '$1'); // "pólipo pólipo de 5": repetición al dudar
  return q.replace(/\s+/g, ' ').trim();
}
// "pólipo de 5mm perdón 6mm en ciego" → "pólipo de 6mm en ciego"; "en antro perdón en cuerpo" → "en cuerpo"
function corrections(q, isLocWord) {
  var guard = 0, m;
  while ((m = q.match(CORR_RE)) && guard++ < 4) {
    var before = q.slice(0, m.index).trim(), after = q.slice(m.index + m[0].length).trim();
    if (!after) { q = before; break; }
    if (!before) { q = after; continue; }
    var bw = before.split(' '), aw = after.split(' '), a0 = aw[0] === 'en' || aw[0] === 'de' ? aw[1] : aw[0];
    if (/^\d/.test(a0 || '')) { // número: reemplaza el último número dicho
      for (var i = bw.length - 1; i >= 0; i--) if (/^\d/.test(bw[i])) { bw.splice(i, 1); if (i > 0 && /^(de|en|a)$/.test(bw[i - 1]) && (aw[0] === 'de' || aw[0] === 'en' || aw[0] === 'a')) bw.splice(i - 1, 1); break; }
      q = bw.join(' ') + ' ' + after;
    } else if (a0 && isLocWord && isLocWord(a0)) { // sitio: reemplaza el último sitio (con su preposición)
      for (var j = bw.length - 1; j >= 0; j--) if (isLocWord(bw[j])) { var k = j; while (k > 0 && /^(en|el|la|de|del|al|a|colon)$/.test(bw[k - 1])) k--; bw.splice(k, j - k + 1); break; }
      q = bw.join(' ') + ' ' + after;
    } else q = after; // otra cosa: se reinicia la frase
    q = q.replace(/\s+/g, ' ').trim();
  }
  return q;
}
UI.dxLex = { norm: norm, esc: esc, alt: alt, NUM: NUM, MISHEAR: MISHEAR, FILLERS: FILLERS, NONCLIN: NONCLIN, CORR: CORR, DEL_LAST: DEL_LAST, NEG: NEG,
  base: base, words2num: words2num, units: units, mishear: mishear, stems: stems, fillers: fillers, corrections: corrections,
  isDelLast: function (n) { return DEL_LAST_RE.test(n); }, delTail: function (n) { return DEL_TAIL_RE.test(' ' + n); }, isDelAll: function (n) { return DEL_ALL_RE.test(n); },
  neg: function (n) { var m = n.match(NEG_RE); return m ? { cue: m[0].trim(), rest: n.slice(m[0].length).trim() } : null; },
  mishearWords: function () { var o = []; MISHEAR.forEach(function (m) { m.from.forEach(function (f) { if (f.indexOf(' ') < 0) o.push(f); }); o.push(m.to); }); return o; } };
