// Gramática de clasificaciones de «Dictar examen» (dictado-vozescalas.js; se carga después de dictado-lexico.js y antes de dictexamen.js). La usa features/dictexamen.js. Cada escala que la app maneja
// (Los Ángeles, Hill, Praga, Kimura-Takemoto, Forrest, París, NICE, JNET, Kudo, várices F1-F3, Sarin, Goligher,
// Boston, Toronto, Borrmann, Siewert, Zargar, Kodsi, Sakita-Miwa, Mayo, Rutgeerts, línea Z, ureasa, tiempo de retiro)
// se reconoce con su VALOR y su CASA anatómica (sección del informe, campo y región del mapa), antes del buscador:
// así una escala nunca se interpreta como otro hallazgo, y "tipo 2" / "grado 2" junto a una escala nunca es un tamaño.
// Se carga antes que dictexamen.js (orden alfabético de features/). Sin lookbehind (Safari 15).
'use strict';
var UI = window.EndoUI, RG = window.EndoApp && EndoApp._R, L = UI && UI.dxLex;
if (!UI || !RG || !L) return;
var norm = L.norm;
var ROM = ['', 'I', 'II', 'III', 'IV', 'V'];
var RN = { '0': 0, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, i: 1, ii: 2, iii: 3, iv: 4, v: 5 };
var LET = { a: 'a', b: 'b', be: 'b', ve: 'b', c: 'c', ce: 'c', se: 'c', d: 'd', de: 'd' };
// trozos de valor (texto ya normalizado por dxLex.base: números en cifras, "c-2" → "c2")
var R4 = '(iii|ii|iv|i|[1-4])', R5 = '(iii|ii|iv|v|i|[1-5])', R3 = '(iii|ii|i|[1-3])';
var LTR = '(a|b|c|d|be|ve|ce|se|de)';
function rn(x) { return RN[x] != null ? RN[x] : null; }
function lt(x) { return x ? LET[x] || x : ''; }
function romanOpt(max) { return function (m) { var n = rn(m[1]); return n >= 1 && n <= max ? { v: ROM[n], label: ROM[n] } : null; }; }
// palabras que pueden ir entre el nombre y el valor ("Hill tipo 2", "Los Ángeles grado B", "Kimura de tipo C2")
var CON = '(?:tipo|grado|clase|estadio|categoria|nivel|de|del|en|es|con|segun|sea|a|al)';
var KIM_REG = function (v) { return /^C-1$/.test(v) ? ['estomago', 'antro'] : /^C-2$/.test(v) ? ['estomago', 'angulo'] : /^C-3$|^O-/.test(v) ? ['estomago', 'cuerpo'] : null; };

// kind: 'field' = campo de sección (Hill, Kimura, Boston…) · 'finding' = campo de un hallazgo (host: el hallazgo que se
// agrega si no se nombra otro) · 'mod' = modificador del hallazgo de la frase o del anterior (París, NICE, JNET, Kudo).
// names: cómo se nombra ('' = el valor solo basta, con when) · keep: el nombre es el hallazgo y queda para el buscador.
var SCALES = [
  { id: 'hill', label: 'Hill', kind: 'field', sec: 'estomago', fid: 'hill', names: ['hill', 'valvula de hill', 'valvula gastroesofagica hill', 'clasificacion de hill'], val: R4, map: romanOpt(4), reg: function () { return ['esofago', 'ueg']; } },
  { id: 'kimura', label: 'Kimura-Takemoto', kind: 'field', sec: 'estomago', fid: 'kimura', names: ['kimura takemoto', 'kimura', 'clasificacion de kimura', 'atrofia kimura', 'atrofia'],
    val: '(c|ce|se|o|cerrad[oa]|abiert[oa]|open|close) ?([0-3])', strictName: { atrofia: '(c|o) ?([0-3])' },
    map: function (m) { var k = /^(o|abiert|open)/.test(m[1]) ? 'O' : 'C', n = +m[2]; if (k === 'O' && !n) return null; return { v: k + '-' + n, label: k + '-' + n }; }, reg: KIM_REG },
  { id: 'linz', label: 'Línea Z', kind: 'field', sec: 'esofago', fid: 'lineaZ', names: ['linea z', 'linea zeta', 'linea seta', 'linea escamocolumnar', 'union escamocolumnar', 'union escamo columnar', 'linea z irregular', 'linea z regular'],
    val: '(\\d+(?:,\\d+)?)(?:cm)?(?: (?:de|desde) (?:la |los )?(?:arcada(?: dentaria| dental)?|incisivos|ads))?(?: (regular|irregular))?',
    map: function (m) { var x = +m[1].replace(',', '.'); if (!(x >= 15 && x <= 50)) return null; var o = { v: x, label: String(m[1]) + ' cm' }; if (m[2]) { o.also = { zAspecto: m[2] }; o.label += ' · ' + m[2]; } return o; }, reg: function () { return ['esofago', 'ueg']; } },
  { id: 'ureasa', label: 'Test de ureasa', kind: 'field', sec: 'eda_proc', fid: 'ureasa', names: ['test rapido de ureasa', 'test de la ureasa', 'test de ureasa', 'test ureasa', 'prueba de ureasa', 'prueba rapida de ureasa', 'ureasa para pylori', 'ureasa', 'clo test', 'clotest'],
    val: '(positiv[oa]|\\+|mas|negativ[oa]|menos|no realizad[oa]|no se realiza|no se realizo|no se tomo|no)',
    map: function (m) { var x = m[1]; return /^(positiv|\+|mas)/.test(x) ? { v: 'pos', label: 'Positivo' } : /^(negativ|menos)/.test(x) ? { v: 'neg', label: 'Negativo' } : { v: 'no', label: 'No realizado' }; } },
  { id: 'retiro', label: 'Tiempo de retiro', kind: 'field', sec: 'col_datos', fid: 'retiro', names: ['tiempo de retiro', 'tiempo de retirada', 'tiempo retiro', 'retiro'], val: '(\\d+(?:,\\d+)?)(?:min)?',
    map: function (m) { var x = +m[1].replace(',', '.'); return x > 0 && x <= 90 ? { v: x, label: m[1] + ' min' } : null; } },
  { id: 'vellos', label: 'Vellosidades', kind: 'field', sec: 'duodeno', fid: 'vellos', names: ['vellosidades'], val: '(normales|atrofia parcial|atrofia total|atrofia|aplanadas|atroficas)',
    map: function (m) { return m[1] === 'normales' ? { v: 'normales', label: 'Normales' } : /parcial/.test(m[1]) ? { v: 'atrofia parcial', label: 'Atrofia parcial' } : /total|aplanadas/.test(m[1]) ? { v: 'atrofia total', label: 'Atrofia total' } : { amb: 'Atrofia de vellosidades: ¿parcial o total?' }; } },
  { id: 'boston', label: 'Boston', kind: 'field', sec: 'col_datos', fid: ['bost_d', 'bost_t', 'bost_i'], names: ['escala de boston', 'boston'],
    val: '(?:colon )?derecho ([0-3]) (?:colon )?transverso ([0-3]) (?:colon )?izquierdo ([0-3])|([0-3]) ?([0-3]) ?([0-3])|([0-3]) ([0-3])|(?:total )?([0-9])',
    map: function (m) {
      var a = m[1] != null ? [m[1], m[2], m[3]] : m[4] != null ? [m[4], m[5], m[6]] : null;
      if (!a && m[7] != null) return { amb: 'Boston «' + m[7] + ' ' + m[8] + '»: falta un segmento, di los tres («Boston 3 3 2»)' };
      if (!a && m[9] === '9') a = ['3', '3', '3']; if (!a && m[9] === '0') a = ['0', '0', '0'];
      if (!a) return { amb: 'Boston total ' + m[9] + ': di los tres segmentos («Boston 3 3 2»)' };
      return { vals: { bost_d: a[0], bost_t: a[1], bost_i: a[2] }, label: a.join('-') + ' (total ' + (+a[0] + +a[1] + +a[2]) + ')' };
    } },
  { id: 'toronto', label: 'Toronto', kind: 'field', sec: 'estomago', fid: ['tor_e', 'tor_ep', 'tor_a', 'tor_d'], names: ['escala de toronto', 'toronto'], val: '([0-3]) ?([0-3]) ?([0-3]) ?([0-3])',
    map: function (m) { return { vals: { tor_e: m[1], tor_ep: m[2], tor_a: m[3], tor_d: m[4] }, label: [m[1], m[2], m[3], m[4]].join('-') }; } },
  { id: 'la', label: 'Los Ángeles', kind: 'finding', fid: 'grado', host: { sec: 'esofago', q: 'esofagitis erosiva', f: 'eso_esofagitis_la' }, names: ['clasificacion de los angeles', 'los angeles'], val: LTR,
    map: function (m) { var x = lt(m[1]); return /^[abcd]$/.test(x) ? { v: x.toUpperCase(), label: x.toUpperCase() } : null; } },
  { id: 'la2', label: 'Los Ángeles', kind: 'finding', keep: true, fid: 'grado', host: { sec: 'esofago', q: 'esofagitis erosiva', f: 'eso_esofagitis_la' }, names: ['esofagitis erosiva', 'esofagitis por reflujo', 'esofagitis peptica', 'esofagitis'], val: '(a|b|c|d|be|ce)',
    map: function (m) { var x = lt(m[1]); return { v: x.toUpperCase(), label: x.toUpperCase() }; } },
  { id: 'forrest', label: 'Forrest', kind: 'finding', fid: 'forrest', host: { sec: '', q: 'ulcera peptica', f: 'hem_ulcera' }, names: ['clasificacion de forrest', 'forrest'],
    val: '(iii|ii|i|[1-3]) ?(a|b|c|be|ve|ce|se)?',
    map: function (m) { var n = rn(m[1]), x = lt(m[2]); if (n === 3) return { v: 'III', label: 'III' }; if (n === 1 && /^[ab]$/.test(x)) return { v: 'I' + x, label: 'I' + x }; if (n === 2 && /^[abc]$/.test(x)) return { v: 'II' + x, label: 'II' + x }; return { amb: 'Forrest ' + ROM[n] + ': ¿' + (n === 1 ? 'Ia o Ib' : 'IIa, IIb o IIc') + '?' }; } },
  { id: 'sakita', label: 'Sakita-Miwa', kind: 'finding', fid: 'sakita', host: { sec: '', q: 'ulcera peptica', f: 'hem_ulcera' }, names: ['sakita miwa', 'sakita'], val: '(a|h|hache|s|ese) ?([12])',
    map: function (m) { var k = { a: 'A', h: 'H', hache: 'H', s: 'S', ese: 'S' }[m[1]]; return { v: k + m[2], label: k + m[2] }; } },
  { id: 'goligher', label: 'Goligher', kind: 'finding', fid: 'grado', host: { sec: 'recto', q: 'hemorroides internas', f: 'cb_hemorroides_int' }, names: ['clasificacion de goligher', 'goligher'], val: R4, map: romanOpt(4) },
  { id: 'praga', label: 'Praga', kind: 'finding', fid: ['c', 'm'], host: { sec: 'esofago', q: 'barrett', f: 'eso_barrett' }, names: ['criterios de praga', 'clasificacion de praga', 'praga', ''], when: /\b(praga|barrett)\b/,
    val: '(?:c|ce|se) ?(\\d+(?:,\\d+)?)(?:cm)?(?: (?:y )?(?:m|eme) ?(\\d+(?:,\\d+)?)(?:cm)?)?|(?:m|eme) ?(\\d+(?:,\\d+)?)(?:cm)?',
    map: function (m) { var c = m[1] != null ? +m[1].replace(',', '.') : null, mm = m[2] != null ? +m[2].replace(',', '.') : m[3] != null ? +m[3].replace(',', '.') : null; if (c != null && mm != null && mm < c) return { amb: 'Praga C' + c + ' M' + mm + ': la M no puede ser menor que la C' }; var v = {}; if (c != null) v.c = c; if (mm != null) v.m = mm; return { vals: v, label: (c != null ? 'C' + c : '') + (mm != null ? (c != null ? ' ' : '') + 'M' + mm : '') }; } },
  { id: 'varf', label: 'Várices', kind: 'finding', fid: 'tam', host: { sec: 'esofago', q: 'varices esofagicas', f: 'hem_varices_eso' }, names: [''], when: /\bvarice/, val: '(?:f|efe) ?([1-3])',
    map: function (m) { var v = ['', 'pequeñas', 'medianas', 'grandes'][+m[1]]; return { v: v, label: 'F' + m[1] }; } },
  { id: 'sarin', label: 'Sarin', kind: 'finding', fid: ['sarin', 'gas'], host: { sec: 'estomago', q: 'varices gastricas', f: 'hem_varices_gas' }, names: ['clasificacion de sarin', 'sarin', ''], val: '(gov|igv|g o v|i g v) ?([12])',
    map: function (m) { var k = m[1].replace(/ /g, '').toUpperCase() + m[2]; return { v: k, label: k }; } },
  { id: 'borrmann', label: 'Borrmann', kind: 'finding', fid: 'borrmann', host: { sec: 'estomago', q: 'neoplasia gastrica avanzada', f: 'les_neo_gastrica_avanzada' }, names: ['clasificacion de borrmann', 'borrmann'], val: R5, map: romanOpt(5) },
  { id: 'siewert', label: 'Siewert', kind: 'finding', fid: 'siewert', host: { sec: 'estomago', q: 'neoplasia gastrica avanzada', f: 'les_neo_gastrica_avanzada' }, names: ['clasificacion de siewert', 'siewert'], val: R3, map: romanOpt(3) },
  { id: 'zargar', label: 'Zargar', kind: 'finding', fid: 'grado', host: { sec: 'esofago', q: 'esofagitis caustica', f: 'eso_caustica' }, names: ['clasificacion de zargar', 'zargar'], val: '(iii|ii|i|[0-3]) ?(a|b|be)?',
    map: function (m) { var n = rn(m[1]), x = lt(m[2]); if (n === 0) return { v: '0', label: '0' }; if (n === 1) return { v: 'I', label: 'I' }; if (/^[ab]$/.test(x)) return { v: ROM[n] + x, label: ROM[n] + x }; return { amb: 'Zargar ' + ROM[n] + ': ¿a o b?' }; } },
  { id: 'kodsi', label: 'Kodsi', kind: 'finding', fid: 'grado', host: { sec: 'esofago', q: 'candidiasis esofagica', f: 'eso_candidiasis' }, names: ['clasificacion de kodsi', 'kodsi'], val: R4, map: romanOpt(4) },
  { id: 'mayo', label: 'Mayo', kind: 'finding', fid: 'mayo', host: { sec: 'colon', q: 'colitis ulcerosa', f: 'eii_cu' }, names: ['mayo endoscopico', 'subpuntaje de mayo', 'mayo'], val: '([0-3])', map: function (m) { return { v: m[1], label: m[1] }; } },
  { id: 'rutgeerts', label: 'Rutgeerts', kind: 'finding', fid: 'rut', host: { sec: 'ileon', q: 'rutgeerts', f: 'eii_rutgeerts' }, names: ['rutgeerts'], val: '(?:i ?)?([0-4]) ?(a|b|be)?',
    map: function (m) { var v = 'i' + m[1] + (m[1] === '2' ? lt(m[2]) : ''); return { v: v, label: v }; } },
  // París: "0-IIa", "cero dos a", "uno s p" (0-Isp), mixtas "0-IIa+IIc" / "dos a más dos c"; sin letra es ambiguo
  { id: 'paris', label: 'París', kind: 'mod', fid: 'paris', host: { sec: '', q: 'polipo' }, names: ['clasificacion de paris', 'paris'],
    val: '(?:0|cero|o)? ?-? ?(iii|ii|i|[1-3]) ?(s ?p|ese pe|sp|s|p|a|b|c|ese|pe|be|ce)?(?: ?(?:\\+|mas) ?(?:0 ?-? ?)?(iii|ii|i|[1-3]) ?(s|a|b|c|ese|be|ce)?)?',
    map: function (m) {
      var one = function (nn, xx) { var n = rn(nn), x = { ese: 's', pe: 'p', 'ese pe': 'sp', 's p': 'sp', be: 'b', ce: 'c' }[xx] || xx || ''; if (n === 3 && !x) return 'III'; if (n === 1 && /^(s|p|sp)$/.test(x)) return 'I' + x; if (n === 2 && /^[abc]$/.test(x)) return 'II' + x; return null; };
      var a = one(m[1], m[2]); if (!a) return { amb: 'París ' + (ROM[rn(m[1])] ? '0-' + ROM[rn(m[1])] : m[1]) + ': ¿' + (rn(m[1]) === 1 ? 'Is, Ip o Isp' : 'IIa, IIb o IIc') + '?' };
      if (m[3]) { var b = one(m[3], m[4]); if (!b) return { amb: 'París 0-' + a + '+…: falta el segundo tipo' }; return { v: '0-' + a + '+' + b, label: '0-' + a + '+' + b }; }
      return { v: '0-' + a, label: '0-' + a };
    } },
  { id: 'nice', label: 'NICE', kind: 'mod', fid: 'nice', host: { sec: 'colon', q: 'polipo' }, names: ['clasificacion nice', 'nice'], val: R3, map: function (m) { var n = rn(m[1]); return n ? { v: String(n), label: String(n) } : null; } },
  { id: 'jnet', label: 'JNET', kind: 'mod', fid: 'jnet', host: { sec: 'colon', q: 'polipo' }, names: ['jnet'], val: '(1|2 ?a|2 ?b|3)', map: function (m) { var v = m[1].replace(/ /g, '').toUpperCase(); return { v: v, label: v }; } },
  { id: 'kudo', label: 'Kudo', kind: 'mod', fid: 'kudo', host: { sec: 'colon', q: 'polipo' }, names: ['pit pattern', 'kudo'], val: '(iii ?s|iii ?l|iv|v ?i|v ?n|ii|i|3 ?s|3 ?l|4|2|1)',
    map: function (m) { var x = m[1].replace(/ /g, ''); x = { '1': 'I', '2': 'II', '3s': 'IIIs', '3l': 'IIIL', '4': 'IV', i: 'I', ii: 'II', iiis: 'IIIs', iiil: 'IIIL', iv: 'IV', vi: 'Vi', vn: 'Vn' }[x]; return x ? { v: x, label: x } : null; } }
];
SCALES.forEach(function (d) {
  var nm = d.names.filter(Boolean).map(function (n) { return L.esc(n).replace(/ /g, '\\s'); }).sort(function (a, b) { return b.length - a.length; }).join('|');
  d.re = [];
  if (nm) d.re.push(new RegExp('(^|\\s)(' + nm + ')((?:\\s' + CON + ')*)\\s?(' + d.val + ')(?=\\s|$)', 'g'));
  if (d.names.indexOf('') >= 0) d.re.push(new RegExp('(^|\\s)()()(' + d.val + ')(?=\\s|$)', 'g'));
  d.vre = new RegExp('^(?:' + d.val + ')$');
  d.nre = nm ? new RegExp('(^|\\s)(' + nm + ')(?=\\s|$)') : null;
  if (d.strictName) { d.strict = {}; Object.keys(d.strictName).forEach(function (k) { d.strict[k] = new RegExp('^(?:' + d.strictName[k] + ')$'); }); }
});
var BYID = {}; SCALES.forEach(function (d) { BYID[d.id] = d; });

// "tipo 2", "grado III", "clase b" sin escala nombrada: valor que va al hallazgo (nunca un tamaño)
var GRADE_RE = /(^|\s)(tipo|grado|clase|estadio)\s(?:de\s)?(\d[a-c]?|iii|ii|iv|i|v|a|b|c|d|be|ce)(?=\s|$)/g;

// Busca las escalas en la frase normalizada. Devuelve lo que queda para el buscador (q), las escalas con su valor y
// los grados sueltos. Una escala nombrada sin valor reconocible vuelve con amb (se pide confirmar, nunca se inventa).
function extract(q) {
  var hits = [], s = ' ' + q + ' ';
  SCALES.forEach(function (d) {
    if (d.when && !d.when.test(q)) return;
    d.re.forEach(function (re) {
      re.lastIndex = 0; var m;
      while ((m = re.exec(s))) {
        var name = m[2] || '', vtxt = m[4], vm = d.vre.exec(vtxt);
        if (!vm) continue;
        if (d.strict && d.strict[name] && !d.strict[name].test(vtxt)) continue;
        var r = d.map(vm); if (!r) continue;
        var st = m.index + m[1].length, en = m.index + m[0].length;
        if (d.keep) st = m.index + m[1].length + name.length; // el nombre (el hallazgo) queda para el buscador
        hits.push({ d: d, r: r, st: st, en: en, raw: s.slice(m.index + m[1].length, en).trim() });
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
  });
  hits.sort(function (a, b) { return a.st - b.st || (b.en - b.st) - (a.en - a.st); });
  var keep = [], last = -1;
  hits.forEach(function (h) { if (h.st >= last) { keep.push(h); last = h.en; } });
  // nombres de escala sin valor reconocible ("Hill", "Forrest" a secas): se avisa, no se adivina
  SCALES.forEach(function (d) {
    if (!d.nre || d.keep) return;
    var m = d.nre.exec(s); if (!m) return;
    var st = m.index + m[1].length, en = st + m[2].length;
    var tail = s.slice(en).match(/^(?: (?:tipo|grado|clase|de|en|es))?(?: (?:\d{1,2}[a-c]?|iii|ii|iv|i|[a-d]|cero|uno|dos|tres)\b(?!mm|cm|min)){1,2}/);
    if (tail && !keep.some(function (h) { return h.st >= en && h.st < en + tail[0].length; })) en += tail[0].length;
    if (keep.some(function (h) { return st < h.en && en > h.st; })) return;
    if (d.id === 'kimura' && m[2] === 'atrofia') return; // "atrofia" sola es un hallazgo (atrofia focal), no Kimura
    if (d.id === 'retiro' && m[2] === 'retiro') return;
    // "c cero m dos praga": el nombre dicho después del valor ya leído no es otra escala
    if (en === st + m[2].length && keep.some(function (h) { return h.d === d && !h.r.amb; })) { keep.push({ d: d, r: { dup: 1 }, st: st, en: en, raw: '' }); return; }
    keep.push({ d: d, r: { amb: d.label + (en > st + m[2].length ? ' «' + s.slice(st, en).trim() + '»: valor no reconocido' : ': falta el valor') }, st: st, en: en, raw: s.slice(st, en).trim() });
  });
  keep.sort(function (a, b) { return a.st - b.st; });
  var out = '', pos = 0;
  keep.forEach(function (h) { out += s.slice(pos, h.st) + ' '; pos = h.en; });
  out += s.slice(pos);
  var grades = [];
  out = out.replace(GRADE_RE, function (m0, a, w, v) { grades.push({ word: w, raw: w + ' ' + v, n: /^\d/.test(v) ? +v.charAt(0) : rn(v), letter: /^\d[a-c]$/.test(v) ? v.charAt(1) : (LET[v] && !/^(iii|ii|iv|i|v)$/.test(v) ? LET[v] : '') }); return a + ' '; });
  return { q: out.replace(/\s+/g, ' ').trim(), scales: keep.filter(function (h) { return !h.r.dup; }).map(function (h) { return { d: h.d, r: h.r, raw: h.raw }; }), grades: grades };
}

// ---------- unir un valor a los campos de un hallazgo ----------
function optsOf(f) { return (Array.isArray(f.options) ? f.options : []).map(function (o) { return o && typeof o === 'object' ? { v: o.v, l: o.label || String(o.v) } : { v: o, l: String(o) }; }); }
function fieldOf(F, id) { return (F.fields || []).filter(function (f) { return f.id === id; })[0] || null; }
// escala nombrada → { fid: valor } en ese hallazgo (o null si el hallazgo no tiene ese campo)
function bindScale(F, hit) {
  var d = hit.d, r = hit.r; if (!F || r.amb) return null;
  if (r.vals) { var ok = Object.keys(r.vals).every(function (k) { return fieldOf(F, k); }); return ok ? { vals: r.vals, desc: d.label + ' ' + r.label } : null; }
  var ids = Array.isArray(d.fid) ? d.fid : [d.fid];
  for (var i = 0; i < ids.length; i++) {
    var f = fieldOf(F, ids[i]); if (!f) continue;
    var o = optsOf(f).filter(function (o) { return norm(o.v) === norm(r.v); })[0];
    if (o || f.type === 'num' || f.type === 'size') { var v = {}; v[f.id] = o ? o.v : r.v; return { vals: v, desc: d.label + ' ' + r.label }; }
  }
  return null;
}
// "tipo 2" / "grado III" / "grado b" → la opción del hallazgo que calza (Hernia tipo II, TNE gástrico tipo 2, várices F2, LA B…)
function bindGrade(F, g) {
  if (!F) return null;
  var forms = [];
  if (g.n != null) { forms.push(String(g.n)); if (ROM[g.n]) forms.push(ROM[g.n].toLowerCase()); if (g.letter) { forms.unshift(String(g.n) + g.letter, (ROM[g.n] || '').toLowerCase() + g.letter); } }
  else if (g.letter) forms.push(g.letter);
  var fl = (F.fields || []).filter(function (f) { return /^(chips|select)$/.test(f.type) && Array.isArray(f.options); });
  var pref = fl.filter(function (f) { return norm(f.id + ' ' + (f.label || '')).indexOf(g.word) >= 0 || (g.word === 'grado' && /goligher|kodsi|zargar|los angeles|intensidad/.test(norm(f.label || ''))); });
  var order = pref.concat(fl.filter(function (f) { return pref.indexOf(f) < 0; }));
  for (var i = 0; i < order.length; i++) {
    var f = order[i], O = optsOf(f);
    for (var k = 0; k < forms.length; k++) {
      var c = forms[k];
      var o = O.filter(function (o) { var V = norm(o.v), Lb = norm(o.l); return V === c || Lb === c || Lb.slice(-c.length - 1) === ' ' + c || (g.n && (Lb.indexOf('(f' + g.n + ')') >= 0 || V === 'g' + g.n)); })[0];
      if (o) { var v = {}; v[f.id] = o.v; return { vals: v, desc: (f.label || f.id) + ' ' + o.l, f: f }; }
    }
  }
  return null;
}
// texto de la opción elegida en un campo de sección (para la tarjeta)
function secField(secId, fid) { var s = RG.sections.filter(function (x) { return x.id === secId; })[0]; return s ? (s.fields || []).filter(function (f) { return f.id === fid; })[0] || null : null; }
function regOf(id, v) { var d = BYID[id]; return d && d.reg ? d.reg(v) : null; }
UI.dxScales = { regOf: regOf, SCALES: SCALES, byId: BYID, extract: extract, bindScale: bindScale, bindGrade: bindGrade, secField: secField,
  names: function () { var o = []; SCALES.forEach(function (d) { d.names.forEach(function (n) { if (n && o.indexOf(n.split(' ')[0]) < 0) o.push(n.split(' ')[0]); }); }); return o; } };
