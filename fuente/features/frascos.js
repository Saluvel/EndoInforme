// Frascos con su número: «frasco 2: pólipo de transverso», «…resecado con asa fría (frasco 1)». El número va escrito en el tubo: el informe lleva el mismo, o se pregunta (v1.2.80)
(function () {
'use strict';
var U = window.EndoUI; if (!U) return;
var NUM = { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8 };
var FR = 'frascos?\\s*(?:n(?:[°ºo]|[uú]mero)?\\.?\\s*)?#?\\s*(\\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho)(?![a-záéíóúñ\\d])(?!\\s*(?:mm|cm|muestras|frascos|fragmentos)(?![a-z])|\\s*biopsias?(?!\\s+(?:de|del)\\s)|[.,]\\d)';
var POL = /\b(?:polip\w*|lesion(?:es)?|lst|pieza|adenoma)\b/, OTR = /\b(ulceras?|neoplasias?|tumor(?:es)?|tumoracion|masas?|angiectasias?|erosion(?:es)?|estenosis|barrett|nodulos?|placas?)\b/;
var PROPIO = /\d\s*(?:mm|cm)\b|resec|\basa\b|pinza|paris|sesil|pedicul|\bemr\b|\besd\b|mucosect|polipect/, TEJ = /biops|muestr|resec|\basa\b|pinza|\bemr\b|\besd\b|mucosect|polipect|extirp|extra|recuper|histolog|anatomia/;
function nrm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function sitios(x, ex) { try { return window.EndoPrimer._t.sitios(x, ex, 1) || []; } catch (e) { return []; } }
function num(x) { return NUM[nrm(x)] || +x; }
// ¿nombra una lesión que ya está descrita en otra frase? «frasco 2: pólipo de transverso»
function nombra(c, resto) {
  var q = nrm(c), r = nrm(resto), mm = /(\d+(?:[.,]\d+)?)\s*mm/.exec(q), ya = mm && (r.match(/(?:[^.;\n]|\.(?=\d))+/g) || []).some(function (g) { return POL.test(g) && new RegExp('(?:^|\\D)' + mm[1].replace(/[.,]/, '[.,]') + '\\s*(?:mm|mil)').test(g); }); if (PROPIO.test(q) && !(POL.test(q) && ya)) return '';
  if (/^(?:(?:el|la|los|las|ambos|ambas|todos|todas|dos|tres|cuatro|\d)\s+)*(?:polip|lesion|lst|pieza|adenoma)/.test(q) || POL.test(q) && q.split(/\s+/).length < 9 && !/biops/.test(q)) return /polip|lesion|\blst\b|adenoma/.test(r) ? 'pol' : ''; var m = /^(?:(?:el|la|los|las)\s+)?(\w+)/.exec(q), o = m && OTR.exec(m[1]); return o && new RegExp('\\b' + o[1].slice(0, 5)).test(nrm(resto)) ? 'otra' : ''; }
// «la úlcera» de otra frase: en qué sitio está
function suSitio(c, resto, ex) { var S = [], w = OTR.exec(nrm(c)); (resto.match(/(?:[^.;\n]|\.(?=\d))+/g) || []).forEach(function (g) { if (!S.length && w && nrm(g).indexOf(w[1].slice(0, 5)) >= 0) S = sitios(g, ex); }); return S; }
// Lee los números de frasco. modo 'D' (dictado): devuelve el texto sin los rótulos, con cada muestra en su frase. modo 'T' (informe pegado): solo quita los que van detrás de lo que rotulan
function rotulos(t, modo, ex) {
  t = String(t || ''); if (!/frasco/i.test(t)) return { t: t, J: [] };
  var J = [], ult = '', ante = '', SI = U.dictexamen && U.dictexamen._t && U.dictexamen._t.sito, SOLO = SI && new RegExp('^(?:(?:\\d+\\s+)?(?:biopsias?|muestras?|bx)\\s+)?(?:(?:de|del|en)\\s+)?(?:(?:el|la)\\s+)?(' + SI + '(?:(?:\\s*,\\s*(?:y\\s+|e\\s+)?|\\s+(?:y|e)\\s+)(?:(?:de|del)\\s+)?(?:(?:el|la)\\s+)?' + SI + ')*)\\s*[,(:]?\\s*(?:(?:x|por)\\s*)?(\\d{1,2})?\\s*(?:muestras?|biopsias?|fragmentos?)?\\s*\\)?\\s*$', 'i');
  t = t.replace(new RegExp('(' + FR + ')\\s*[.)\\]]?\\s*[-–—:=]+\\s*(?=\\S)', 'gi'), '$1: ').replace(new RegExp('(^|[.;\\n]\\s*)(' + FR + ')\\.[ \\t]+(?=(?:' + (SI || 'antro') + '|p[oó]lipos?(?![a-z])|biopsias?\\s+de\\s))', 'gi'), '$1$2: ');
  // sin dos puntos, el número va antes («frasco 1 antro») o detrás («resecado con asa fría frasco 1») de lo que rotula: lo dice el último del texto
  var ul = null, mu, ru = new RegExp(FR + '[ \\t]*([^.;\\n]*)', 'gi'), tras; while ((mu = ru.exec(t))) { ul = mu[2]; ru.lastIndex = mu.index + 7; } tras = ul != null && !/[a-záéíóúñ]{3}/i.test(ul);
  var out = t.replace(/(?:[^.;\n]|\.(?=\d))+/g, function (f, off, todo) {
    var L = [], m, re = new RegExp(FR, 'gi'); while ((m = re.exec(f))) L.push({ n: num(m[1]), a: m.index, z: m.index + m[0].length });
    if (!L.length) { if (/\S/.test(f)) { ante = f; if (sitios(f, ex).length) ult = f; } return f; }
    var a0 = f.slice(0, L[0].a), d0 = f.slice(L[0].z), resto = todo.slice(0, off) + ' ' + todo.slice(off + f.length); if (/^\s*(?:y|e|,|al?|-|\/)\s*\d/.test(d0)) return f; // «frascos 1 y 2: antro y cuerpo»: queda como está
    var cab = /^\s*(?:[-–—•*·]\s*)?(?:(?:se\s+)?(?:toman?|obtienen|env[ií]an?|recuperan?|realizan?)\s+(?:(?:\d+|m[uú]ltiples)\s+)?)?(?:(?:las\s+)?biopsias?|muestras|procedimientos?|histolog[ií]a)?\s*(?:en|:|,|\()?\s*$/i.test(a0);
    if (/^\s*:/.test(d0) || !tras && cab && /[a-záéíóúñ]{3}/i.test(d0) && !/^\s*[),]?\s*(?:y|e)\s/i.test(d0)) {
      L.forEach(function (x, i) { x.c = f.slice(x.z, L[i + 1] ? L[i + 1].a : f.length).replace(/^[\s:,(\-–—]+/, '').replace(/[\s,(]+(?:(?:y|e|en|el)\s*)?$/i, '').replace(/^([^(]*)\)$/, '$1'); if (x.c) J.push({ n: x.n, q: x.c, ref: nombra(x.c, resto) }); });
      if (modo === 'T') return f.replace(new RegExp('(' + FR + '[\\s:.\\-–—]*)([^,(:]+?)(?=\\s*(?:[,(:]|\\d|frasco|$))', 'gi'), function (z, a, n, c) { if (nombra(c, resto) !== 'otra' || sitios(c, ex).length) return z; var S = suSitio(c, resto, ex); return S.length ? z + ' de ' + S.join(' y ') : z; }); // «Frasco 1: úlcera, 4 muestras»: es la del antro
      return a0.replace(/(?:biopsias?|muestras|en|:|,|\(|\s)+$/i, '') + L.map(function (x) {
        if (!x.c) return ''; var s = SOLO && SOLO.exec(x.c), r = nombra(x.c, resto); if (s) return '. Biopsias de ' + s[1] + (s[2] ? ' ' + s[2] + ' muestras' : '');
        if (r === 'pol') return ''; if (r) { var S = sitios(x.c, ex), k = /(\d{1,2})\s*(?:muestras?|biopsias?)/i.exec(x.c); if (!S.length) S = suSitio(x.c, resto, ex); if (S.length) return '. Biopsias de ' + S.join(' y ') + (k ? ' ' + k[1] + ' muestras' : ''); }
        return PROPIO.test(nrm(x.c)) || /^biops/i.test(x.c) ? '. ' + x.c : '. frasco ' + x.n + ' ' + x.c;
      }).join('').replace(/^\s*\.\s*/, a0.trim() ? '. ' : ' ');
    }
    var o = '', bx = 0;
    L.forEach(function (x, i) {
      var b = f.slice(i ? L[i - 1].z : 0, x.a).replace(/[\s,(\[]+(?:en(?:\s+el)?\s*)?$/i, ''), v = b.replace(/^[\s),\]]+/, ''), q = nrm(v), hay = /[a-z]{3}/.test(q), solo = hay && !TEJ.test(q) && i && bx || hay && SOLO && SOLO.test(v.replace(/^(?:(?:y|e)\s+)+/i, '')) && !/^\s*(?:hasta|en)\s/i.test(v);
      var d = hay ? sitios(b, ex).length ? b : (POL.test(q) || OTR.test(q) ? '' : ante) + ' ' + b : ante; if (!sitios(d, ex).length) d = ult + ' ' + d;
      var te = TEJ.test(hay ? q : nrm(ante)) || solo; J.push({ n: x.n, q: d.replace(/[\s,(\[]+$/, ''), mal: te ? 0 : 1 });
      if (solo) v = 'Biopsias de ' + v.replace(/^(?:(?:y|e|biopsias?|muestras?|de|del)\s+)+/i, ''); else if (i) v = v.replace(/^(?:y|e)\s+/i, '');
      if (hay && /\bbiops|\bmuestr/.test(q)) bx = 1;
      if (modo === 'T' && !te) { o += (i ? ' ' : '') + f.slice(i ? L[i - 1].z : 0, x.z); return; }
      o += hay ? (i ? '. ' + v : solo ? ' ' + v : b) : i ? '' : /^\s*/.exec(b)[0]; if (modo === 'T' && hay && /resec|\basa\b|pinza|\bemr\b|\besd\b|mucosect|polipect|extirp/.test(q) && !/recuper|biops|histol|muestr|no se resec/.test(q)) o += ', se recupera';
    });
    var fin = f.slice(L[L.length - 1].z).replace(/^[\s),\]]+/, ''); if (/[a-záéíóúñ\d]/i.test(fin)) { var fy = SOLO && /\bbiops|\bmuestr/.test(nrm(ante + ' ' + o)) && SOLO.exec(fin.replace(/^(?:y|e)\s+/i, '')); o += fy ? '. Biopsias de ' + fy[1] + (fy[2] ? ' ' + fy[2] + ' muestras' : '') : (/[a-záéíóúñ\d]\s*$/i.test(o) ? tras ? '. ' : ', ' : '') + fin; }
    if (/\S/.test(o)) { ante = o; if (sitios(o, ex).length) ult = o; } return o;
  });
  return { t: (modo === 'T' ? out : out.replace(/[ \t]*[(\[][ \t]*(?=[.;,\n]|$)/g, '').replace(/(^|[.;\n]\s*)(?:se\s+(?:toman?|obtienen|realizan?)\s+)?(?:las\s+)?(?:biopsias?|muestras)\s*[:.;]\s*(?=biopsias? de )/gi, '$1')).replace(/([.;])[ \t]*\.(?=\s|$)/g, '$1'), J: J };
}
function hall(st, u) { var r = null; Object.keys(st.sections).forEach(function (k) { (st.sections[k].findings || []).forEach(function (x) { if (x.uid === u) r = x; }); }); return r; }
function esta(t, s) { var k = clave(s); return t.indexOf(k) >= 0 || /^\w{4,}/.test(t) && k.indexOf(t.replace(/[ .]+$/, '')) === 0; }
function clave(s) { return nrm(s).replace(/^(?:colon|union) /, '').replace(/ (?:gastrico|duodenal|del duodeno)$/, ''); }
function punta(f, j, st) {
  var t = nrm(f.sitio), p = POL.test(t), jp = POL.test(nrm(j.q)), v = 0, x = f.src && hall(st, String(f.src).split('#')[0]), mm = /(\d+(?:[.,]\d+)?)\s*mm/.exec(j.q), tg = /#\s?(\d+)/.exec(j.q); if (!t) return 0;
  if (tg && t.indexOf('#' + tg[1]) >= 0) return 9; var k = j.S.filter(function (s) { return esta(t, s); }).length; if (j.S.length && !k) return 0; if (jp && !p) return 0; if (k) v += 2 + k / 10; if (p === jp) v++; if (mm && x && x.v && +x.v.size === +mm[1].replace(',', '.')) v += 2; return j.S.length || jp && p ? v : 0;
}
// Pone los frascos en el orden de sus números y junta los que comparten uno. Devuelve lo que no se pudo cumplir, para preguntarlo
function ordena(J, ex) {
  var st = U.state(), malos = [], RP = U.rapido; if (!J || !J.length || !RP) return malos; J = J.filter(function (j) { return !j.mal; }).map(function (j) { return { n: j.n, q: j.q, ref: j.ref, S: sitios(j.q, ex) }; });
  var une = function (G) { var r = G[0].src; st._frJoin = st._frJoin || {}; G.slice(1).forEach(function (f) { st._frJoin[f.src] = r; }); }, casa = function () {
    var us = [], F = st.frascos; J.forEach(function (j) { var b = 0, w = null; F.forEach(function (f) { if (us.indexOf(f) >= 0) return; var v = punta(f, j, st); if (v > b) { b = v; w = f; } }); j.f = w; if (w) us.push(w); });
  };
  // «frasco 1: ambos pólipos», «pólipos de ciego y transverso»: un tubo con varias piezas
  J.forEach(function (j) {
    var q = nrm(j.q); if (!j.ref && !/^(?:los |todos |ambos )/.test(q) || !/\b(?:polipos|lesiones|piezas)\b/.test(q)) return;
    var G = st.frascos.filter(function (f) { return f.src && POL.test(nrm(f.sitio)) && (!j.S.length || j.S.some(function (s) { return nrm(f.sitio).indexOf(clave(s)) >= 0; })); }); if (G.length > 1) { une(G); j.junto = 1; }
  });
  // la pieza que tiene frasco se recuperó
  casa(); J.forEach(function (j) {
    if (j.f || !POL.test(nrm(j.q))) return; Object.keys(st.sections).some(function (k) { return (st.sections[k].findings || []).some(function (x) { var v = x.v || {}, l = nrm([].concat(v.loc || [], v.locs || []).join(' ') + ' ' + k); if (!('recup' in v) || !v.reseccion && !v.manejo || v.reseccion === 'no' || v.manejo === 'no' || v.recup === 'sí' || v.recup === 'no' || j.S.length && !j.S.some(function (s) { return l.indexOf(clave(s)) >= 0; })) return false; v.recup = 'sí'; return true; }); });
  });
  U.mapa.renderAll(); casa();
  // el mismo número dicho dos veces: es el mismo tubo
  var V = {}, hubo = 0; J.forEach(function (j) { if (!j.f) return; var a = V[j.n]; if (!a) { V[j.n] = j; return; } if (ex === 'ambos' && a.f.ex !== j.f.ex) return; if (a.f.src && j.f.src && a.f !== j.f) { une([a.f, j.f]); hubo = 1; j.f = null; } else if (a.f !== j.f && !a.f.src && !j.f.src) { a.f.sitio = a.f.sitio + ' y ' + j.f.sitio.charAt(0).toLowerCase() + j.f.sitio.slice(1); a.f.n = +a.f.n && +j.f.n ? +a.f.n + +j.f.n : ''; a.f.manual = true; st.frascos.splice(st.frascos.indexOf(j.f), 1); j.f = null; } });
  if (hubo) { U.mapa.renderAll(); J.forEach(function (j) { if (j.f && st.frascos.indexOf(j.f) < 0) j.f = null; }); }
  J.forEach(function (j) { if (!j.f && !j.junto && !V[j.n] && (POL.test(nrm(j.q)) || j.S.length)) malos.push('Frasco ' + j.n + ': ' + j.q.replace(/\s+/g, ' ').trim()); });
  var K = J.filter(function (j) { return j.f && st.frascos.indexOf(j.f) >= 0; }); if (!K.length) return malos;
  var F = st.frascos.filter(function (f) { return String(f.sitio || '').trim(); }), vac = st.frascos.filter(function (f) { return F.indexOf(f) < 0; }), rot = K.map(function (j) { return j.f; }), libres = F.filter(function (f) { return rot.indexOf(f) < 0; }), G = [], exs = ex === 'ambos' ? ['eda', 'colono'] : [''];
  exs.forEach(function (e) { var de = function (f) { return !e || (f.ex || (f.src ? '' : 'eda')) === e; }, k = K.filter(function (j) { return de(j.f); }).sort(function (a, b) { return a.n - b.n; }), l = libres.filter(de), base = G.length; while (k.length || l.length) { if (k.length && (k[0].n <= G.length - base + 1 || !l.length)) { var x = k.shift(); if (G.indexOf(x.f) < 0) { G.push(x.f); if (!e && x.n !== G.length) malos.push('Frasco ' + x.n + ' (' + x.f.sitio + '): en el informe es el frasco ' + G.length); } } else G.push(l.shift()); } });
  F.forEach(function (f) { if (G.indexOf(f) < 0) G.push(f); });
  if (G.some(function (f, i) { return f !== F[i]; })) { G.forEach(function (f) { f.pos = 1; }); st.frascos = G.concat(vac); U.mapa.renderAll(); }
  return malos;
}
// en «Traer mi informe», «Frasco 2: pólipo de transverso» no es otro frasco: es la pieza de ese pólipo. Se deja en blanco, con el mismo largo
function refs(f, t) {
  if (!/^\s*(?:[-–—•*·]\s*)?(?:(?:biopsias?|muestras)\s*:?\s*)?frascos?\s*\S/i.test(f)) return f; var resto = t.replace(f, ' '), L = [], m, re = new RegExp(FR, 'gi'); while ((m = re.exec(f))) L.push([m.index, m.index + m[0].length]);
  for (var i = L.length - 1; i >= 0; i--) { var z = L[i + 1] ? L[i + 1][0] : f.length, c = f.slice(L[i][1], z).replace(/^[\s:,(\-–—.]+/, ''); if (c && nombra(c, resto) === 'pol') f = f.slice(0, L[i][0]) + f.slice(L[i][0], z).replace(/\S/g, ' ') + f.slice(z); }
  return f;
}
U.frn = { rotulos: rotulos, refs: refs, ordena: ordena, nombra: nombra, FR: FR };
})();
