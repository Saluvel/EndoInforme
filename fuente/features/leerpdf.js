/* ===== leerpdf.js — Texto de un PDF, dentro de la app y sin bibliotecas =====
   EndoPDF.leer(Uint8Array) → { tipo:'PDF', texto, avisos }
   No usa la tabla xref: recorre los objetos del archivo (sirve también si el PDF está algo dañado), abre los flujos de
   objetos, sigue el árbol de páginas y reconstruye las líneas por la posición de cada trozo de texto.
   Solo saca texto. PDF escaneado, con contraseña o con letras sin tabla de caracteres → error que dice qué hacer. */
'use strict';
var LE = window.EndoLeer; if (!LE) return;
var E = LE.E;
function Name(n) { this.n = n; } function Ref(n) { this.r = n; } function Cmd(c) { this.c = c; }
function Str(s) { this.s = s; } // bytes (latin1)
var WS = /[\x00\t\n\f\r ]/, DEL = /[\x00\t\n\f\r ()<>\[\]{}\/%]/;

// ---------- lector de objetos ----------
function Lex(s, p) { this.s = s; this.p = p || 0; }
Lex.prototype.ws = function () { var s = this.s; for (;;) { var c = s.charAt(this.p); if (c && WS.test(c)) this.p++; else if (c === '%') { while (this.p < s.length && !/[\r\n]/.test(s.charAt(this.p))) this.p++; } else return; } };
Lex.prototype.next = function (cont) { // cont: flujo de contenido (sin referencias «n g R»)
  this.ws(); var s = this.s, p = this.p, c = s.charAt(p); if (!c) return undefined;
  if (c === '/') { var e = p + 1; while (e < s.length && !DEL.test(s.charAt(e))) e++; this.p = e; return new Name(s.slice(p + 1, e).replace(/#([0-9a-fA-F]{2})/g, function (m, x) { return String.fromCharCode(parseInt(x, 16)); })); }
  if (c === '(') return this.str();
  if (c === '<' && s.charAt(p + 1) === '<') { this.p += 2; var d = {}; for (;;) { this.ws(); if (this.p >= s.length) return d; if (s.substr(this.p, 2) === '>>') { this.p += 2; return d; } var k = this.next(cont); if (!(k instanceof Name)) { if (k === undefined) return d; continue; } this.ws(); if (s.substr(this.p, 2) === '>>') continue; d['/' + k.n] = this.next(cont); } }
  if (c === '<') { var q = s.indexOf('>', p); if (q < 0) q = s.length; var hx = s.slice(p + 1, q).replace(/[^0-9a-fA-F]/g, ''); if (hx.length % 2) hx += '0'; var o = ''; for (var i = 0; i < hx.length; i += 2) o += String.fromCharCode(parseInt(hx.substr(i, 2), 16)); this.p = q + 1; return new Str(o); }
  if (c === '[') { this.p++; var a = []; for (;;) { this.ws(); if (this.p >= s.length) return a; if (s.charAt(this.p) === ']') { this.p++; return a; } var v = this.next(cont); if (v instanceof Cmd && v.c === '') this.p++; else a.push(v); } }
  if (/[0-9+\-.]/.test(c)) {
    var m = /^[+\-]*\d*\.?\d*(?:-\d*)?/.exec(s.substr(p, 40)); if (!m[0].length) m = [c];
    if (!cont && /^\d+$/.test(m[0])) { var r = /^(\d+)[\x00\t\n\f\r ]+(\d+)[\x00\t\n\f\r ]+R(?![A-Za-z])/.exec(s.substr(p, 40)); if (r) { this.p += r[0].length; return new Ref(+r[1]); } }
    this.p += m[0].length; return parseFloat(m[0].replace(/^[+\-]*-/, '-')) || 0;
  }
  if (/[\])}>{]/.test(c)) { this.p++; return new Cmd(c); }
  var z = p; while (z < s.length && !DEL.test(s.charAt(z))) z++; if (z === p) z++; this.p = z; var w = s.slice(p, z);
  return w === 'true' ? true : w === 'false' ? false : w === 'null' ? null : new Cmd(w);
};
Lex.prototype.str = function () {
  var s = this.s, p = this.p + 1, d = 1, o = '', ES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
  while (p < s.length) {
    var c = s.charAt(p);
    if (c === '\\') { var m = /^[0-7]{1,3}/.exec(s.substr(p + 1, 3)); if (m) { o += String.fromCharCode(parseInt(m[0], 8) & 255); p += 1 + m[0].length; continue; } var n = s.charAt(p + 1); if (n === '\r') { p += s.charAt(p + 2) === '\n' ? 3 : 2; continue; } if (n === '\n') { p += 2; continue; } o += ES[n] || n; p += 2; continue; }
    if (c === '(') d++; else if (c === ')' && --d === 0) { p++; break; }
    o += c; p++;
  }
  this.p = p; return new Str(o);
};

// ---------- archivo: objetos y flujos ----------
function toU8(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function abrir(u) {
  var s = LE.bin(u), O = {}, re = /(\d+)[\x00\t\n\f\r ]+(\d+)[\x00\t\n\f\r ]+obj/g, m, D = { O: O };
  function R(x) { var h = 0; while (x instanceof Ref && h++ < 20) x = O[x.r]; return x instanceof Ref ? null : x; }
  D.R = R;
  while ((m = re.exec(s))) {
    var lx = new Lex(s, m.index + m[0].length), v; try { v = lx.next(); } catch (e) { continue; }
    var ob = v; lx.ws();
    if (v && typeof v === 'object' && !(v instanceof Array) && s.substr(lx.p, 6) === 'stream') {
      var q = lx.p + 6; if (s.charAt(q) === '\r') q++; if (s.charAt(q) === '\n') q++;
      var L = v['/Length'], e2 = -1; if (typeof L === 'number' && /^[\r\n \t]*endstream/.test(s.substr(q + L, 24))) e2 = q + L; if (e2 < 0) { e2 = s.indexOf('endstream', q); if (e2 < 0) e2 = s.length; }
      ob = { d: v, a: q, b: e2 }; lx.p = e2;
    }
    O[+m[1]] = ob; re.lastIndex = Math.max(lx.p, m.index + m[0].length);
  }
  function filtros(st) { var f = R(st.d['/Filter']), p = R(st.d['/DecodeParms']); f = f == null ? [] : f instanceof Array ? f.map(R) : [f]; p = p == null ? [] : p instanceof Array ? p.map(R) : [p]; return { f: f, p: p }; }
  D.data = function (st) {
    if (st.x) return st.x; var F = filtros(st), d = st.u8 || u.subarray(st.a, st.b);
    F.f.forEach(function (f, i) {
      var n = f && f.n;
      if (n === 'FlateDecode' || n === 'Fl') { d = LE.inflate(d, 2); var p = F.p[i]; if (p && R(p['/Predictor']) >= 10) d = png(d, (R(p['/Columns']) || 1) * (R(p['/Colors']) || 1)); }
      else if (n === 'ASCII85Decode' || n === 'A85') d = a85(LE.bin(d)); else if (n === 'ASCIIHexDecode' || n === 'AHx') d = toU8(new Lex('<' + LE.bin(d).replace(/>[^]*$/, '') + '>').next().s);
      else if (n === 'LZWDecode' || n === 'LZW') d = lzw(d); else throw new Error('filtro ' + n);
    });
    return (st.x = d);
  };
  function png(d, col) { var o = [], pr = new Uint8Array(col); for (var i = 0; i + 1 <= d.length; i += col + 1) { var t = d[i], r = d.slice(i + 1, i + 1 + col); for (var j = 0; j < r.length; j++) { var a = j ? r[j - 1] : 0, b = pr[j], c = j ? pr[j - 1] : 0, pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); r[j] = r[j] + (t === 1 ? a : t === 2 ? b : t === 3 ? (a + b) >> 1 : t === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0); } o.push(r); pr = r; } var u8 = new Uint8Array(o.length * col); o.forEach(function (r, k) { u8.set(r, k * col); }); return u8; }
  function a85(t) { t = t.replace(/\s/g, '').replace(/^<~/, '').replace(/~>?[^]*$/, ''); var o = []; for (var i = 0; i < t.length;) { if (t.charAt(i) === 'z') { o.push(0, 0, 0, 0); i++; continue; } var g = t.substr(i, 5), n = g.length, v = 0; i += 5; while (g.length < 5) g += 'u'; for (var j = 0; j < 5; j++) v = v * 85 + (g.charCodeAt(j) - 33); var b = [(v / 16777216) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]; for (j = 0; j < n - 1; j++) o.push(b[j]); } return new Uint8Array(o); }
  function lzw(d) { var o = [], T, w = 9, bb = 0, bn = 0, prev = null; function rs() { T = []; for (var i = 0; i < 256; i++) T.push([i]); T.push(0, 0); w = 9; prev = null; } rs(); for (var i = 0; i < d.length;) { while (bn < w && i < d.length) { bb = ((bb << 8) | d[i++]) & 0xffffff; bn += 8; } if (bn < w) break; var c = (bb >> (bn - w)) & ((1 << w) - 1); bn -= w; if (c === 256) { rs(); continue; } if (c === 257) break; var e = T[c] || (prev ? prev.concat(prev[0]) : null); if (!e) break; for (var k = 0; k < e.length; k++) o.push(e[k]); if (prev) T.push(prev.concat(e[0])); prev = e; w = T.length >= 2047 ? 12 : T.length >= 1023 ? 11 : T.length >= 511 ? 10 : 9; } return new Uint8Array(o); }
  // cifrado (también el «sin permiso para copiar»): el texto está codificado
  if (/\/Encrypt[\x00\t\n\f\r ]+(\d+[\x00\t\n\f\r ]+\d+[\x00\t\n\f\r ]+R|<<)/.test(s)) throw E('El PDF está protegido. Ábrelo, elige Imprimir › Guardar como PDF y trae esa copia, o copia el texto y pégalo aquí.', 'clave');
  // flujos de objetos
  Object.keys(O).forEach(function (k) { var st = O[k]; if (!st || !st.d) return; var ty = R(st.d['/Type']); if (!ty || ty.n !== 'ObjStm') return; try { var t = LE.bin(D.data(st)), n = R(st.d['/N']), f = R(st.d['/First']), lx = new Lex(t), ix = [], i; for (i = 0; i < n; i++) ix.push([lx.next(true), lx.next(true)]); ix.forEach(function (x) { if (O[x[0]] === undefined || O[x[0]]._os) { var v = new Lex(t, f + x[1]).next(); O[x[0]] = v; if (v && typeof v === 'object') try { Object.defineProperty(v, '_os', { value: 1 }); } catch (e) { } } }); } catch (e) { console.warn('ObjStm', e); } });
  return D;
}

// ---------- letras ----------
var MAC = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»… ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';
var GL = { space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", quoteright: '’', quoteleft: '‘', parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '−', period: '.', slash: '/', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']', underscore: '_', braceleft: '{', bar: '|', braceright: '}', degree: '°', ordmasculine: 'º', ordfeminine: 'ª', questiondown: '¿', exclamdown: '¡', bullet: '•', endash: '–', emdash: '—', quotedblleft: '“', quotedblright: '”', guillemotleft: '«', guillemotright: '»', ellipsis: '…', mu: 'µ', plusminus: '±', lessequal: '≤', greaterequal: '≥', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl', dotlessi: 'ı', nbspace: ' ', periodcentered: '·', germandbls: 'ß' };
var AC = { acute: '\u0301', grave: '\u0300', dieresis: '\u0308', tilde: '\u0303', circumflex: '\u0302', cedilla: '\u0327' };
function glifo(n) { if (GL[n] != null) return GL[n]; if (/^[A-Za-z]$/.test(n)) return n; var m = /^([A-Za-z])(acute|grave|dieresis|tilde|circumflex|cedilla)$/.exec(n); if (m) return (m[1] + AC[m[2]]).normalize('NFC'); m = /^(?:uni|u)([0-9A-Fa-f]{4,6})$/.exec(n); return m ? String.fromCodePoint(parseInt(m[1], 16)) : n.indexOf('.') > 0 ? glifo(n.split('.')[0]) : ''; }
function be(s) { var o = ''; for (var i = 0; i + 1 < s.length; i += 2) o += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)); return o; }
function num(s) { var v = 0; for (var i = 0; i < s.length; i++) v = v * 256 + s.charCodeAt(i); return v; }
function cmap(t) {
  var lx = new Lex(t), M = { m: {}, len: {} }, pila = [], x, n = 0;
  while ((x = lx.next(true)) !== undefined && n++ < 400000) {
    if (!(x instanceof Cmd)) { pila.push(x); continue; }
    var i;
    if (x.c === 'endcodespacerange') pila.forEach(function (y) { if (y instanceof Str) M.len[y.s.length] = 1; });
    else if (x.c === 'endbfchar') { for (i = 0; i + 1 < pila.length; i += 2) if (pila[i] instanceof Str && pila[i + 1] instanceof Str) M.m[pila[i].s.length + ':' + num(pila[i].s)] = be(pila[i + 1].s); }
    else if (x.c === 'endbfrange') for (i = 0; i + 2 < pila.length; i += 3) { var a = pila[i], b = pila[i + 1], d = pila[i + 2]; if (!(a instanceof Str && b instanceof Str)) continue; var a0 = num(a.s), b0 = Math.min(num(b.s), a0 + 65535); for (var k = a0; k <= b0; k++) { var v; if (d instanceof Array) v = d[k - a0] instanceof Str ? be(d[k - a0].s) : ''; else { var z = be(d.s); v = z.slice(0, -1) + String.fromCharCode(z.charCodeAt(z.length - 1) + k - a0); } M.m[a.s.length + ':' + k] = v; } }
    pila = [];
  }
  return M;
}
function fuente(D, f) {
  if (!f) return null; if (f._f) return f._f; var R = D.R, F = { cid: false, w: {}, dw: 0.5, map: null, enc: [] }, st = R(f['/Subtype']), tu = R(f['/ToUnicode']), i;
  if (tu && tu.d) try { F.map = cmap(LE.bin(D.data(tu))); } catch (e) { }
  if (st && st.n === 'Type0') {
    F.cid = true; var de = R((R(f['/DescendantFonts']) || [])[0]) || {}, W = R(de['/W']) || []; F.dw = (R(de['/DW']) == null ? 1000 : R(de['/DW'])) / 1000;
    for (i = 0; i < W.length;) { var a = R(W[i]), b = R(W[i + 1]); if (b instanceof Array) { b.forEach(function (x, j) { F.w[a + j] = R(x) / 1000; }); i += 2; } else { var c = R(W[i + 2]); for (var k = a; k <= b && k < a + 70000; k++) F.w[k] = c / 1000; i += 3; } }
    var en = R(f['/Encoding']); F.uni = en && en.n && /UCS2|UTF16/.test(en.n);
  } else {
    var fc = R(f['/FirstChar']) || 0, ws = R(f['/Widths']) || [], sc = 0.001; if (st && st.n === 'Type3') { var fm = R(f['/FontMatrix']); if (fm) sc = Math.abs(R(fm[0])) || sc; } ws.forEach(function (x, j) { F.w[fc + j] = R(x) * sc; });
    var ec = R(f['/Encoding']), base = ec && ec.n ? ec.n : ec && R(ec['/BaseEncoding']) ? R(ec['/BaseEncoding']).n : '';
    for (i = 0; i < 256; i++) F.enc[i] = i < 32 ? '' : i < 128 ? String.fromCharCode(i) : base === 'MacRomanEncoding' ? MAC.charAt(i - 128) : (LE.W1252[i] || String.fromCharCode(i));
    var df = ec && !ec.n && R(ec['/Differences']); if (df) { var p = 0; df.forEach(function (x) { x = R(x); if (typeof x === 'number') p = x; else if (x instanceof Name) F.enc[p++] = glifo(x.n); }); }
  }
  try { Object.defineProperty(f, '_f', { value: F }); } catch (e) { } return F;
}
function mul(a, b) { return [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]; }

// ---------- contenido de una página → trozos con posición ----------
function correr(D, data, res, ctm, out, S, prof) {
  var R = D.R, lx = new Lex(data), st = [], G = { m: ctm, f: null, fs: 1, tc: 0, tw: 0, tz: 1, tl: 0, ts: 0 }, pila = [], tm = [1, 0, 0, 1, 0, 0], lm = tm, x;
  function mostrar(s) {
    var F = G.f || { enc: [], w: {}, dw: 0.5 }, i = 0, t = '', w = 0, m0 = mul([G.fs * G.tz, 0, 0, G.fs, 0, G.ts], mul(tm, G.m)), L = F.cid ? (F.map && F.map.len[1] && !F.map.len[2] ? 1 : 2) : 1;
    while (i < s.length) {
      var c = num(s.substr(i, L)), u = F.map ? F.map.m[L + ':' + c] : undefined; if (u === undefined && F.map && !F.cid) u = F.map.m['2:' + c];
      if (u === undefined || u === '\0') u = F.cid ? (F.uni ? String.fromCharCode(c) : '') : F.enc[c] || '';
      S.n++; if (!u) S.mal++; t += u;
      w += (F.w[c] == null ? F.dw : F.w[c]) * G.fs + G.tc + (L === 1 && c === 32 ? G.tw : 0); i += L;
    }
    w *= G.tz; tm = mul([1, 0, 0, 1, w, 0], tm); var m1 = mul(tm, G.m), h = Math.sqrt(m0[2] * m0[2] + m0[3] * m0[3]) || 1;
    if (t) out.push({ x: m0[4], x2: m1[4], y: m0[5], h: h, t: t, rot: Math.abs(m0[1]) > Math.abs(m0[0]) });
  }
  function td(a, b) { lm = mul([1, 0, 0, 1, a, b], lm); tm = lm; }
  while ((x = lx.next(true)) !== undefined) {
    if (!(x instanceof Cmd)) { pila.push(x); if (pila.length > 500) pila.shift(); continue; }
    var a = pila, n = a.length; pila = [];
    switch (x.c) {
      case 'q': st.push(Object.assign({}, G)); break;
      case 'Q': if (st.length) G = st.pop(); break;
      case 'cm': if (n >= 6) G.m = mul(a.slice(n - 6), G.m); break;
      case 'BT': tm = lm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': if (n >= 2 && a[n - 2] instanceof Name) { var fs = R(res['/Font']) || {}; G.f = fuente(D, R(fs['/' + a[n - 2].n])); G.fs = a[n - 1]; } break;
      case 'Tc': G.tc = a[0] || 0; break; case 'Tw': G.tw = a[0] || 0; break; case 'Tz': G.tz = (a[0] || 100) / 100; break; case 'TL': G.tl = a[0] || 0; break; case 'Ts': G.ts = a[0] || 0; break;
      case 'Td': td(a[0] || 0, a[1] || 0); break; case 'TD': G.tl = -(a[1] || 0); td(a[0] || 0, a[1] || 0); break;
      case 'Tm': if (n >= 6) tm = lm = a.slice(n - 6); break; case 'T*': td(0, -G.tl); break;
      case 'Tj': if (a[0] instanceof Str) mostrar(a[0].s); break;
      case "'": td(0, -G.tl); if (a[0] instanceof Str) mostrar(a[0].s); break;
      case '"': G.tw = a[0] || 0; G.tc = a[1] || 0; td(0, -G.tl); if (a[2] instanceof Str) mostrar(a[2].s); break;
      case 'TJ': (a[0] instanceof Array ? a[0] : []).forEach(function (y) { if (y instanceof Str) mostrar(y.s); else if (typeof y === 'number') tm = mul([1, 0, 0, 1, -y / 1000 * G.fs * G.tz, 0], tm); }); break;
      case 'Do': if (a[0] instanceof Name) { var o = R((R(res['/XObject']) || {})['/' + a[0].n]); if (o && o.d) { var ty = R(o.d['/Subtype']); if (ty && ty.n === 'Image') S.img++; else if (ty && ty.n === 'Form' && prof < 8) { var mt = (R(o.d['/Matrix']) || [1, 0, 0, 1, 0, 0]).map(R); try { correr(D, LE.bin(D.data(o)), R(o.d['/Resources']) || res, mul(mt, G.m), out, S, prof + 1); } catch (e) { console.warn(e); } } } } break;
      case 'BI': var q = lx.s.slice(lx.p).search(/[\s]EI(?=[\s]|$)/); lx.p = q < 0 ? lx.s.length : lx.p + q + 3; S.img++; break;
    }
  }
}
// ---------- trozos → líneas → párrafos ----------
function lineas(it) {
  it = it.filter(function (a) { return !a.rot; }); var L = [];
  it.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (a) { var l = null; for (var i = L.length - 1; i >= 0 && i > L.length - 4; i--) if (Math.abs(L[i].y - a.y) <= Math.min(L[i].h, a.h) * 0.45) { l = L[i]; break; } if (!l) { l = { y: a.y, h: a.h, it: [] }; L.push(l); } l.it.push(a); });
  return L.map(function (l) {
    l.it.sort(function (a, b) { return a.x - b.x; }); var t = '', e = null, col = [];
    l.it.forEach(function (a) { if (!a.t.trim() && e != null && a.x < e) return; // espacio dibujado encima
      if (e != null) { var g = a.x - e; if (g > a.h * 2.2 && t.trim()) { col.push(t.trim()); t = ''; } else if (g > a.h * 0.17 && !/\s$/.test(t) && !/^\s/.test(a.t)) t += ' '; } t += a.t; e = Math.max(e == null ? -1e9 : e, a.x2); });
    col.push(t.trim()); col = col.filter(Boolean);
    var x = l.it.filter(function (a) { return a.t.trim(); });
    return { y: l.y, h: l.h, x: x.length ? x[0].x : 0, x2: e || 0, t: col.length % 2 === 0 && col.every(function (c, i) { return i % 2 || (c.length <= 45 && !/[.:;]$/.test(c)); }) ? col.map(function (c, i) { return i % 2 ? c : (i ? '\n' : '') + c + ': '; }).join('') : col.join(' '), c: col.length };
  }).filter(function (l) { return l.t; });
}
function parrafos(L, W) { // W: ancho de la hoja; con puras líneas cortas el margen no se puede deducir de ellas
  var der = (W || 0) * 0.8, out = []; L.forEach(function (l) { der = Math.max(der, l.x2); });
  L.forEach(function (l, i) {
    var p = L[i - 1], T = window.EndoPegar && EndoPegar.empiezaTitulo;
    // sigue el mismo párrafo: la línea anterior llegó al margen (no cabía la primera palabra de esta) o esta parte en minúscula
    var w1 = (l.x2 - l.x) / Math.max(1, l.t.length) * (l.t.split(' ')[0].length + 1);
    var sig = p && p.y - l.y > 0 && p.y - l.y < Math.max(p.h, l.h) * 2.1 && Math.abs(p.h - l.h) < p.h * 0.25 && !/^([-•*·▪]|\d{1,2}[.)]\s)/.test(l.t) && !(T && T(l.t)) && ((p.x2 + w1 > der - p.h * 0.6 && !(/[.:]$/.test(p.t) && p.x2 < der * 0.8)) || (/^[a-záéíóúñ(]/.test(l.t) && !/[.:;]$/.test(p.t)));
    if (sig) { var k = out.length - 1; out[k] = /[a-záéíóúñ]-$/.test(out[k]) && /^[a-záéíóúñ]/.test(l.t) ? out[k].slice(0, -1) + l.t : out[k] + ' ' + l.t; } else { if (p && p.y - l.y > p.h * 2.1) out.push(''); out.push(l.t); }
  });
  return out;
}
function leer(u) {
  var D = abrir(u), R = D.R, O = D.O, pg = [], ks = Object.keys(O), S = { n: 0, mal: 0, img: 0 }, vis = [];
  function tipo(o, t) { var y = o && !o.d && R(o['/Type']); return !!y && y.n === t; }
  function baja(o, res, h) { o = R(o); if (!o || h > 40 || vis.indexOf(o) >= 0) return; vis.push(o); var r = R(o['/Resources']) || res; if (o['/Kids']) (R(o['/Kids']) || []).forEach(function (k) { baja(k, r, h + 1); }); else pg.push([o, r || {}]); }
  var cat = ks.map(function (k) { return O[k]; }).filter(function (o) { return tipo(o, 'Catalog'); }).pop(); if (cat) baja(cat['/Pages'], null, 0);
  if (!pg.length) ks.forEach(function (k) { if (tipo(O[k], 'Page')) pg.push([O[k], R(O[k]['/Resources']) || {}]); });
  if (!pg.length) throw E('No pude abrir este PDF. Ábrelo, elige Imprimir › Guardar como PDF y prueba con esa copia.', 'roto');
  // «Informe vivo» (vivo.js): el código de la hoja va también como enlace del PDF
  var vivo = ''; pg.forEach(function (p) { (R(p[0]['/Annots']) || []).forEach(function (a) { a = R(a); var x = a && R(a['/A']), l = x && R(x['/URI']); if (!vivo && l && /#v1\d{14,}$/.test(l.s || '')) vivo = l.s; }); });
  var P = pg.slice(0, 60).map(function (p) {
    var c = R(p[0]['/Contents']), t = (c instanceof Array ? c.map(R) : [c]).map(function (x) { try { return x && x.d ? LE.bin(D.data(x)) : ''; } catch (e) { console.warn(e); return ''; } }).join('\n'), it = [];
    correr(D, t, p[1], [1, 0, 0, 1, 0, 0], it, S, 0);
    // formularios PDF: lo escrito en cada casilla; vacía = espacio por llenar
    (R(p[0]['/Annots']) || []).forEach(function (a) { a = R(a); if (!a) return; var ft = R(a['/FT']) || R((R(a['/Parent']) || {})['/FT']), r = (R(a['/Rect']) || []).map(R), v = R(a['/V']); if (!ft || ft.n !== 'Tx' || r.length < 4) return; var h = Math.min(12, Math.abs(r[3] - r[1]) * 0.7), tx = v instanceof Str ? (/^\xfe\xff/.test(v.s) ? be(v.s.slice(2)) : v.s) : ''; it.push({ x: r[0], x2: r[2], y: Math.min(r[1], r[3]) + h * 0.35, h: h, t: tx.trim() ? tx : '____' }); });
    var LI = lineas(it), mb = (R(p[0]['/MediaBox']) || []).map(R); LI.W = mb.length === 4 ? Math.abs(mb[2] - mb[0]) : 595; return LI;
  });
  var tot = 0; P.forEach(function (L) { L.forEach(function (l) { tot += l.t.replace(/\W/g, '').length; }); });
  if (tot < 20 && !vivo) throw S.mal > 20 ? E('Este PDF usa letras que no se pueden traducir a texto. Ábrelo en Word, guárdalo como .docx y tráelo.', 'letras') : E('El PDF es una foto o un escaneo: no trae texto adentro. ' + LE.COMO, 'imagen');
  // encabezado y pie que se repiten en todas las páginas
  // (misma línea y misma altura en la hoja: «Mucosa normal.» repetido en otra parte no es un encabezado)
  if (P.length > 1) {
    var clave = function (l) { return l.t.replace(/\d+/g, '#') + '|' + Math.round(l.y / 4); }, C = {};
    P.forEach(function (L) { var v = {}; L.slice(0, 5).concat(L.slice(-4)).forEach(function (l) { v[clave(l)] = 1; }); Object.keys(v).forEach(function (k) { C[k] = (C[k] || 0) + 1; }); });
    var rep = function (l) { return C[clave(l)] >= Math.max(2, P.length * 0.6) && !(window.EndoPegar && EndoPegar.empiezaTitulo(l.t)); };
    P = P.map(function (L) { var i = 0, j = L.length; while (i < j && rep(L[i])) i++; while (j > i && rep(L[j - 1])) j--; var L2 = L.slice(i, j); L2.W = L.W; return L2; }); // solo desde el borde hacia adentro
  }
  var av = []; if (S.mal > S.n * 0.05) av.push('Algunas letras del PDF no se pudieron leer: revisa bien el texto.'); if (pg.length > 60) av.push('Leí solo las primeras 60 páginas.');
  return { tipo: 'PDF', texto: P.map(function (L) { return parrafos(L, L.W).join('\n'); }).reduce(function (a, b) { return a + (/[a-záéíóúñ,]\s*$/.test(a) && /^[a-záéíóúñ]/.test(b) ? ' ' : '\n\n') + b; }, '').replace(/^P[áa]gina \d+( de \d+)?$/gim, ''), avisos: av, vivo: vivo };
}
window.EndoPDF = { leer: leer };
