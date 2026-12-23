/* ===== leerdoc.js — Leer un documento del médico DENTRO de la app (Word, PDF, OpenOffice, RTF, HTML, texto) =====
   EndoLeer.leer(File | {name, bytes}) → Promise<{ tipo, texto, avisos: [], encabezado: bool }>
   Todo ocurre en este computador: el archivo no se sube, no se guarda y no se usa ninguna biblioteca externa
   (la CSP de la app no permite cargar código de otro lado). El tipo se reconoce por el contenido, no por la extensión.
   Hasta dónde llega: .docx/.docm/.dotx, .doc (Word 97-2003), .odt, .rtf, .html, .txt y PDF con texto.
   No lee: PDF escaneado o foto (no hay texto adentro), PDF o Word con contraseña, Word 6/95, .pages.
   Los espacios del documento (campos de formulario vacíos, listas desplegables sin elegir) salen como «____» o «[a/b/c]». */
'use strict';
var MAX = 25 * 1024 * 1024, OUT = 60 * 1024 * 1024;
function E(msg, cod) { var e = new Error(msg); e.cod = cod || 'formato'; e.claro = true; return e; }
function mapa(cs, base) { var o = {}; for (var i = 0; i < cs.length; i++) o[base + i] = cs[i]; return o; }
var W1252 = mapa('€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ', 128);
function ch1252(b) { return W1252[b] || String.fromCharCode(b); }
function bin(u8, a, b) { var s = '', i; a = a || 0; b = b == null ? u8.length : b; for (i = a; i < b; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(b, i + 0x8000))); return s; }
function u16(u, p) { return u[p] | (u[p + 1] << 8); }
function u32(u, p) { return (u[p] | (u[p + 1] << 8) | (u[p + 2] << 16) | (u[p + 3] << 24)) >>> 0; }

// ---------- inflate (RFC 1951): propio, para que ande igual en navegadores antiguos y sin conexión ----------
var LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
var DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
var CLO = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], FIX = null;
function huff(len) { var c = new Uint16Array(16), o = new Uint16Array(16), s = new Uint16Array(len.length), i; for (i = 0; i < len.length; i++) c[len[i]]++; c[0] = 0; for (i = 1; i < 16; i++) o[i] = o[i - 1] + c[i - 1]; for (i = 0; i < len.length; i++) if (len[i]) s[o[len[i]]++] = i; return { c: c, s: s }; }
function inflate(src, pos) {
  var p = pos || 0, bb = 0, bn = 0, out = new Uint8Array(Math.max(1024, src.length * 4)), n = 0;
  function need(k) { if (n + k <= out.length) return; if (n + k > OUT) throw E('El documento es demasiado grande para leerlo aquí.', 'grande'); var o = new Uint8Array(Math.min(OUT, Math.max(out.length * 2, n + k))); o.set(out); out = o; }
  function bits(k) { while (bn < k) { if (p >= src.length) throw new Error('fin'); bb |= src[p++] << bn; bn += 8; } var v = bb & ((1 << k) - 1); bb >>>= k; bn -= k; return v; }
  function sym(h) { var code = 0, first = 0, idx = 0; for (var l = 1; l < 16; l++) { code |= bits(1); var c = h.c[l]; if (code - c < first) return h.s[idx + (code - first)]; idx += c; first = (first + c) << 1; code <<= 1; } throw new Error('huffman'); }
  try {
    var last, t;
    do {
      last = bits(1); t = bits(2);
      if (t === 0) { bb = 0; bn = 0; var L = u16(src, p); p += 4; need(L); out.set(src.subarray(p, p + L), n); n += L; p += L; if (p > src.length) throw new Error('fin'); continue; }
      if (t === 3) throw new Error('bloque');
      var hl, hd, i;
      if (t === 1) { if (!FIX) { var a = new Uint8Array(288); for (i = 0; i < 288; i++) a[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; var d = new Uint8Array(30); for (i = 0; i < 30; i++) d[i] = 5; FIX = [huff(a), huff(d)]; } hl = FIX[0]; hd = FIX[1]; }
      else {
        var nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Uint8Array(19); for (i = 0; i < nc; i++) cl[CLO[i]] = bits(3);
        var hc = huff(cl), le = new Uint8Array(nl + nd); i = 0;
        while (i < nl + nd) { var s = sym(hc), prev = 0, r; if (s < 16) { le[i++] = s; continue; } if (s === 16) { prev = le[i - 1]; r = 3 + bits(2); } else if (s === 17) r = 3 + bits(3); else r = 11 + bits(7); while (r-- && i < nl + nd) le[i++] = prev; }
        hl = huff(le.subarray(0, nl)); hd = huff(le.subarray(nl));
      }
      for (;;) {
        var y = sym(hl); if (y === 256) break;
        if (y < 256) { need(1); out[n++] = y; continue; }
        y -= 257; if (y > 28) throw new Error('largo'); var ln = LB[y] + bits(LX[y]), z = sym(hd); if (z > 29) throw new Error('dist'); var ds = DB[z] + bits(DX[z]); if (ds > n) throw new Error('dist'); need(ln); for (i = 0; i < ln; i++) { out[n] = out[n - ds]; n++; }
      }
    } while (!last);
  } catch (e) { if (e.claro || !n) throw e; } // flujo cortado: se usa lo que alcanzó a salir
  return out.subarray(0, n);
}

// ---------- ZIP (docx, odt) ----------
function unzip(u) {
  var e = -1, i; for (i = u.length - 22; i >= 0 && i > u.length - 66000; i--) if (u32(u, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw E('El archivo está incompleto o dañado. Ábrelo en Word y guárdalo de nuevo.', 'roto');
  var n = u16(u, e + 10), p = u32(u, e + 16), F = {}, TD = new TextDecoder();
  for (i = 0; i < n && u32(u, p) === 0x02014b50; i++) { var nl = u16(u, p + 28), nm = TD.decode(u.subarray(p + 46, p + 46 + nl)); F[nm] = { m: u16(u, p + 10), cs: u32(u, p + 20), o: u32(u, p + 42) }; p += 46 + nl + u16(u, p + 30) + u16(u, p + 32); }
  return { names: Object.keys(F), get: function (nm) { var f = F[nm]; if (!f) return ''; var q = f.o + 30 + u16(u, f.o + 26) + u16(u, f.o + 28), d = u.subarray(q, q + f.cs); return TD.decode(f.m === 8 ? inflate(d) : d); } };
}
function xml(s) { var d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw E('El archivo está dañado por dentro. Ábrelo en Word y guárdalo de nuevo.', 'roto'); return d; }
function kids(n, name) { return Array.prototype.filter.call(n.childNodes, function (c) { return c.nodeType === 1 && (!name || c.localName === name); }); }
function find1(n, name) { var a = n.getElementsByTagNameNS('*', name); return a.length ? a[0] : null; }
function at(n, name) { if (!n) return null; for (var i = 0; i < n.attributes.length; i++) if (n.attributes[i].localName === name) return n.attributes[i].value; return null; }
// fila de tabla «Esófago | Mucosa normal» → «Esófago: Mucosa normal»
function fila(cs) {
  cs = cs.map(function (c) { return c.replace(/^\s+|\s+$/g, ''); }).filter(Boolean); if (!cs.length) return '';
  if (cs.length > 1 && cs.every(function (c, i) { return i % 2 || (c.length <= 45 && c.indexOf('\n') < 0); }) && cs.length % 2 === 0) { var o = []; for (var i = 0; i < cs.length; i += 2) o.push(cs[i].replace(/\s*:?\s*$/, ': ') + cs[i + 1]); return o.join('\n'); }
  return cs.join('\n');
}
var MARCA = { '\uf0a8': '☐', '\uf06f': '☐', '\uf0fe': '☒', '\uf078': '☒', '\uf0fc': '☒' };

function docx(u) {
  var z = unzip(u), main = z.names.filter(function (n) { return /^word\/document\d*\.xml$/.test(n); })[0];
  if (!main) { if (z.names.indexOf('content.xml') >= 0) return odt(z); if (z.names.some(function (n) { return /^(xl|ppt)\//.test(n); })) throw E('Es una planilla o una presentación. Pasa el texto a Word y prueba de nuevo.'); if (z.names.some(function (n) { return /\.iwa$/.test(n); })) throw E('Es un documento de Pages. En Pages usa Archivo › Exportar a › Word y trae ese archivo.'); throw E('No reconozco este archivo. Usa Word, PDF, OpenOffice, RTF o texto.'); }
  var body = find1(xml(z.get(main)), 'body'), L = [], img = false;
  function inl(p, st) { // texto de un párrafo, con los trozos en negrita marcados para reconocer títulos sin dos puntos
    kids(p).forEach(function (r) {
      var k = r.localName;
      if (k === 'del' || k === 'moveFrom' || k === 'Fallback' || k === 'pPr' || k === 'rPr') return;
      if (k === 'sdt') {
        var pr = kids(r, 'sdtPr')[0], ct = kids(r, 'sdtContent')[0];
        if (pr && kids(pr, 'showingPlcHdr').length) { st.add(ops(pr) || '____', false); return; }
        if (ct) inl(ct, st); return;
      }
      if (k === 'r') {
        var rp = kids(r, 'rPr')[0], b = rp && kids(rp, 'b')[0], bold = !!b && !/^(0|false|off)$/.test(at(b, 'val') || '');
        kids(r).forEach(function (c) {
          var q = c.localName;
          if (q === 'fldChar') { var ty = at(c, 'fldCharType'); if (ty === 'begin') { var fd = find1(c, 'ffData'); st.fld.push({ ins: true, res: '', form: !!fd && !!find1(fd, 'textInput'), dd: fd && find1(fd, 'ddList') }); } else if (ty === 'separate') { if (st.fld.length) st.fld[st.fld.length - 1].ins = false; } else if (ty === 'end') { var f = st.fld.pop(); if (f) st.add(f.dd ? ddl(f.dd) : f.form && !f.res.replace(/[\s\u2002\u00a0]/g, '') ? '____' : f.res, false); } return; }
          var tx = q === 't' ? c.textContent : q === 'tab' ? ' ' : q === 'br' || q === 'cr' ? (at(c, 'type') === 'page' ? '\n' : '\n') : q === 'noBreakHyphen' ? '-' : q === 'sym' ? (MARCA[String.fromCharCode(parseInt(at(c, 'char') || '0', 16))] || '') : '';
          if (q === 'drawing' || q === 'pict' || q === 'object' || q === 'AlternateContent') { img = true; Array.prototype.forEach.call(c.getElementsByTagNameNS('*', 'txbxContent'), function (tb) { for (var a = tb.parentNode; a && a !== c; a = a.parentNode) if (a.localName === 'Fallback' || a.localName === 'txbxContent') return; bloque(tb, L); }); return; }
          if (!tx) return;
          if (st.fld.length) { var f2 = st.fld[st.fld.length - 1]; if (!f2.ins) f2.res += tx; return; }
          st.add(tx, bold);
        });
        return;
      }
      if (k !== 'bookmarkStart' && k !== 'bookmarkEnd' && k !== 'proofErr') inl(r, st); // hyperlink, ins, smartTag, fldSimple…
    });
  }
  function ops(pr) { var d = kids(pr, 'dropDownList')[0] || kids(pr, 'comboBox')[0]; if (!d) return ''; var o = kids(d, 'listItem').filter(function (x) { return at(x, 'value'); }).map(function (x) { return at(x, 'displayText') || at(x, 'value'); }).filter(function (x) { return !/^elija|^seleccion/i.test(x); }); return o.length > 1 ? '[' + o.map(function (x) { return x.replace(/[\/\[\]\n]/g, ' ').trim(); }).join('/').slice(0, 78) + ']' : ''; }
  function ddl(d) { var o = kids(d, 'listEntry').map(function (x) { return at(x, 'val'); }).filter(Boolean); return o.length > 1 ? '[' + o.join('/').slice(0, 78) + ']' : '____'; }
  function par(p) {
    var st = { fld: [], t: '', neg: '', abierto: true, add: function (x, b) { if (this.abierto) { if (b || !x.trim()) this.neg += x; else this.abierto = false; } this.t += x; } };
    inl(p, st);
    // «ESÓFAGO Mucosa…» con el título en negrita y sin dos puntos
    var ng = st.neg.trim(), rest = st.t.slice(st.neg.length).trim();
    if (ng && rest && ng.length <= 45 && !/[:.;,]$/.test(ng) && !/^[:.;,]/.test(rest) && window.EndoPegar && EndoPegar.esTitulo && EndoPegar.esTitulo(ng)) return ng + ': ' + rest;
    return st.t;
  }
  function bloque(n, L) {
    kids(n).forEach(function (c) {
      var k = c.localName;
      if (k === 'p') { var t = par(c); L.push(t); }
      else if (k === 'tbl') Array.prototype.forEach.call(kids(c, 'tr'), function (tr) { var cs = []; (function celdas(x) { kids(x).forEach(function (y) { if (y.localName === 'tc') { var o = []; bloque(y, o); cs.push(o.join('\n')); } else if (y.localName === 'sdt' || y.localName === 'sdtContent') celdas(y); }); })(tr); L.push(fila(cs)); });
      else if (k === 'sdt' || k === 'sdtContent' || k === 'ins' || k === 'customXml') bloque(c, L);
    });
  }
  if (body) bloque(body, L);
  var t = L.join('\n');
  if (!t.replace(/\s/g, '') && img) throw E('El documento es solo una imagen: no trae texto que se pueda leer. ' + COMO, 'imagen');
  return { tipo: 'Word', texto: t, encabezado: z.names.some(function (n) { return /^word\/header\d*\.xml$/.test(n); }) };
}
function odt(z) {
  if (z.names.indexOf('META-INF/manifest.xml') >= 0 && /encryption-data/.test(z.get('META-INF/manifest.xml'))) throw E('El documento tiene contraseña. Guárdalo sin contraseña y prueba de nuevo.', 'clave');
  var b = find1(xml(z.get('content.xml')), 'text'), L = [];
  function tx(n) { var s = ''; Array.prototype.forEach.call(n.childNodes, function (c) { if (c.nodeType === 3) { s += c.nodeValue; return; } if (c.nodeType !== 1) return; var k = c.localName; if (k === 's') s += new Array((+at(c, 'c') || 1) + 1).join(' '); else if (k === 'tab') s += ' '; else if (k === 'line-break') s += '\n'; else if (k === 'placeholder') s += '____'; else if (k === 'annotation' || k === 'note' || k === 'tracked-changes') return; else s += tx(c); }); return s; }
  function blq(n, L) { kids(n).forEach(function (c) { var k = c.localName; if (k === 'p' || k === 'h') L.push(tx(c)); else if (k === 'table-row') { L.push(fila(kids(c, 'table-cell').map(function (d) { var o = []; blq(d, o); return o.join('\n'); }))); } else if (k !== 'tracked-changes' && k !== 'sequence-decls') blq(c, L); }); }
  if (b) blq(b, L); return { tipo: 'OpenOffice', texto: L.join('\n') };
}

// ---------- Word 97-2003 (.doc): contenedor OLE + tabla de piezas ----------
function doc97(u) {
  var ss = 1 << u16(u, 30), ms = 1 << u16(u, 32), cut = u32(u, 56), nF = u32(u, 44), dif = [], i, s;
  function off(k) { return (k + 1) * ss; }
  for (i = 0; i < 109; i++) { s = u32(u, 76 + i * 4); if (s < 0xfffffffa) dif.push(s); }
  var dx = u32(u, 68), g = 0; while (dx < 0xfffffffa && g++ < 5000 && off(dx) + ss <= u.length) { for (i = 0; i < ss / 4 - 1; i++) { s = u32(u, off(dx) + i * 4); if (s < 0xfffffffa) dif.push(s); } dx = u32(u, off(dx) + ss - 4); }
  var fat = []; dif.slice(0, nF).forEach(function (f) { for (var j = 0; j < ss / 4; j++) fat.push(u32(u, off(f) + j * 4)); });
  function chain(st) { var a = [], k = st, h = 0; while (k < 0xfffffffa && h++ < fat.length + 1) { a.push(u.subarray(off(k), off(k) + ss)); k = fat[k]; if (k == null) break; } return cat(a); }
  function cat(a) { var n = 0, o; a.forEach(function (x) { n += x.length; }); o = new Uint8Array(n); n = 0; a.forEach(function (x) { o.set(x, n); n += x.length; }); return o; }
  var dir = chain(u32(u, 48)), D = {}, root = null;
  for (i = 0; i + 128 <= dir.length; i += 128) { var nl = u16(dir, i + 64); if (!nl) continue; var nm = ''; for (var j = 0; j < nl - 2; j += 2) nm += String.fromCharCode(u16(dir, i + j)); var en = { t: dir[i + 66], s: u32(dir, i + 116), z: u32(dir, i + 120) }; if (en.t === 5) root = en; else if (!D[nm]) D[nm] = en; }
  if (D.EncryptedPackage || D.EncryptionInfo) throw E('El documento tiene contraseña. Guárdalo sin contraseña y prueba de nuevo.', 'clave');
  if (!D.WordDocument) throw E('Es un archivo antiguo de Office, pero no de Word. Pasa el texto a Word y prueba de nuevo.');
  var mini = null, mf = null;
  function stream(e) {
    if (!e) return null; if (e.z >= cut) return chain(e.s).subarray(0, e.z);
    if (!mini) { mini = chain(root.s); var m = chain(u32(u, 60)); mf = []; for (var q = 0; q < m.length; q += 4) mf.push(u32(m, q)); }
    var a = [], k = e.s, h = 0; while (k < 0xfffffffa && h++ < mf.length + 1) { a.push(mini.subarray(k * ms, k * ms + ms)); k = mf[k]; if (k == null) break; } return cat(a).subarray(0, e.z);
  }
  var w = stream(D.WordDocument), fl = u16(w, 10);
  if (u16(w, 0) !== 0xa5ec || u16(w, 2) < 0xc0) throw E('Es un Word muy antiguo (anterior a 1997). Ábrelo en Word y guárdalo como .docx.');
  if (fl & 0x100) throw E('El documento tiene contraseña. Guárdalo sin contraseña y prueba de nuevo.', 'clave');
  var tb = stream(D[fl & 0x200 ? '1Table' : '0Table']), p = u32(w, 0x1a2), end = p + u32(w, 0x1a6), ccp = u32(w, 0x4c), t = '';
  if (!tb) throw E('El archivo está incompleto. Ábrelo en Word y guárdalo como .docx.', 'roto');
  while (p < end && tb[p] === 1) p += 3 + u16(tb, p + 1);
  if (tb[p] !== 2) throw E('No pude leer este .doc. Ábrelo en Word y guárdalo como .docx.', 'roto');
  var n = (u32(tb, p + 1) - 4) / 12, cp = p + 5, pcd = cp + (n + 1) * 4;
  for (i = 0; i < n && t.length < ccp; i++) {
    var c0 = u32(tb, cp + i * 4), c1 = u32(tb, cp + i * 4 + 4), fc = u32(tb, pcd + i * 8 + 2), k; if (c1 <= c0) continue;
    if (fc & 0x40000000) { var o = (fc & 0x3fffffff) >>> 1; for (k = 0; k < c1 - c0; k++) t += ch1252(w[o + k]); }
    else for (k = 0; k < c1 - c0; k++) t += String.fromCharCode(u16(w, fc + k * 2));
  }
  t = t.slice(0, ccp);
  // campos: \x13 instrucción \x14 resultado \x15 · tablas: \x07 cierra celda y fila
  var out = '', fs = []; for (i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === '\x13') fs.push({ ins: '', res: '', on: true }); else if (c === '\x14') { if (fs.length) fs[fs.length - 1].on = false; } else if (c === '\x15') { var f = fs.pop(); if (f) { var r = /FORMTEXT/.test(f.ins) && !f.res.replace(/[\s\u2002\u00a0]/g, '') ? '____' : /FORMDROPDOWN/.test(f.ins) ? '____' : f.res; if (fs.length) fs[fs.length - 1].res += r; else out += r; } } else if (fs.length) { var h2 = fs[fs.length - 1]; if (h2.on) h2.ins += c; else h2.res += c; } else out += c; }
  // cada fila termina con dos marcas seguidas; dentro de la celda los párrafos son \r
  var res = [], buf = '', cel = [];
  for (i = 0; i < out.length; i++) { c = out.charAt(i); if (c !== '\x07') { buf += c; continue; } var ln = buf; if (!cel.length) { var q2 = null; void q2; } cel.push(ln); buf = ''; if (out.charAt(i + 1) === '\x07') { i++; var pre = cel[0].split('\r'); if (pre.length > 1) { res.push(pre.slice(0, -1).join('\n')); cel[0] = pre[pre.length - 1]; } res.push(fila(cel.map(function (x) { return x.replace(/\r/g, '\n'); }))); cel = []; } }
  res.push(buf);
  t = res.join('\n').replace(/[\r\x0b\x0c]/g, '\n').replace(/\x1e/g, '-').replace(/[\x00-\x08\x0e-\x1f]/g, '');
  return { tipo: 'Word 97-2003', texto: t };
}

// ---------- RTF ----------
function rtf(u) {
  var s = bin(u), i = 0, st = { skip: false, uc: 1 }, stack = [], out = '', sk = 0;
  var DEST = /^(fonttbl|colortbl|stylesheet|info|pict|header[lrf]?|footer[lrf]?|footnote|object|themedata|colorschememapping|datastore|latentstyles|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|fldinst|bkmkstart|bkmkend|pntext|listtext|filetbl|revtbl|deleted)$/;
  var CH = { par: '\n', line: '\n', sect: '\n', page: '\n', row: '\n', cell: '\t', tab: ' ', emdash: '—', endash: '–', bullet: '•', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', enspace: ' ', emspace: ' ' };
  var add = function (c) { if (sk > 0) { sk--; return; } if (!st.skip) out += c; };
  while (i < s.length) {
    var c = s.charAt(i);
    if (c === '{') { stack.push({ skip: st.skip, uc: st.uc }); i++; sk = 0; }
    else if (c === '}') { st = stack.pop() || st; i++; sk = 0; }
    else if (c === '\\') {
      var m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(s.substr(i, 60));
      if (m) {
        i += m[0].length; var w = m[1], v = m[2];
        if (DEST.test(w)) st.skip = true; else if (w === 'uc') st.uc = +v; else if (w === 'u') { sk = 0; var cu = +v; add(String.fromCharCode(cu < 0 ? cu + 65536 : cu)); sk = st.uc; } else if (w === 'bin') i += +v || 0; else if (CH[w]) { if (!st.skip) out += CH[w]; }
      } else {
        var d = s.charAt(i + 1);
        if (d === "'") { add(ch1252(parseInt(s.substr(i + 2, 2), 16) || 32)); i += 4; }
        else if (d === '*') { st.skip = true; i += 2; } else { if (d === '~') add(' '); else if (d === '_') add('-'); else if (d === '\n' || d === '\r') out += st.skip ? '' : '\n'; else if (/[\\{}]/.test(d)) add(d); i += 2; }
      }
    } else { if (c !== '\r' && c !== '\n') add(ch1252(s.charCodeAt(i))); i++; }
  }
  return { tipo: 'RTF', texto: out.split('\n').map(function (l) { return l.indexOf('\t') >= 0 ? fila(l.split('\t')) : l; }).join('\n') };
}

// ---------- HTML y texto ----------
function decod(u) {
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u); if (u[0] === 0xfe && u[1] === 0xff) return new TextDecoder('utf-16be').decode(u);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { return new TextDecoder('windows-1252').decode(u); }
}
function html(t) {
  var d = new DOMParser().parseFromString(t, 'text/html'), BL = /^(P|DIV|LI|UL|OL|H[1-6]|TABLE|TBODY|THEAD|SECTION|ARTICLE|BLOCKQUOTE|PRE)$/;
  function w(n) { var s = ''; Array.prototype.forEach.call(n.childNodes, function (c) { if (c.nodeType === 3) s += c.nodeValue.replace(/\s+/g, ' '); else if (c.nodeType === 1) { var k = c.tagName; if (/^(SCRIPT|STYLE|HEAD|TITLE|TEMPLATE)$/.test(k)) return; if (k === 'BR') s += '\n'; else if (k === 'TR') s += '\n' + fila(Array.prototype.map.call(c.children, function (x) { return w(x); })) + '\n'; else s += BL.test(k) ? '\n' + w(c) + '\n' : w(c); } }); return s; }
  return { tipo: 'HTML', texto: w(d.body).replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n') };
}

var COMO = 'En un Mac, ábrelo en Vista Previa, selecciona el texto y pégalo aquí. En Windows 11, usa Recortes › Acciones de texto.';
function leer(f) {
  var nombre = f.name || '';
  var P = f.bytes instanceof Uint8Array ? Promise.resolve(f.bytes) : f.size > MAX ? Promise.reject(E('El archivo pesa más de 25 MB. Guarda solo la plantilla, sin fotos.', 'grande')) : new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(new Uint8Array(r.result)); }; r.onerror = function () { no(E('No se pudo abrir el archivo. Si está en la nube, descárgalo primero.', 'abrir')); }; r.readAsArrayBuffer(f); });
  return P.then(function (u) {
    if (!u.length) throw E('El archivo está vacío.', 'vacio');
    var a = bin(u, 0, Math.min(1100, u.length)), R;
    try {
      if (a.slice(0, 2) === 'PK') R = docx(u);
      else if (a.indexOf('%PDF-') >= 0) R = window.EndoPDF.leer(u);
      else if (u32(u, 0) === 0xe011cfd0) R = doc97(u);
      else if (/^\s*\{\\rtf/.test(a)) R = rtf(u);
      else if (/^(\xff\xd8\xff|\x89PNG|GIF8|II\*|MM\0\*|BM)/.test(a) || /^.{4}ftyp(hei|mif|avif)/.test(a)) throw E('Es una foto: no trae texto que se pueda leer. ' + COMO, 'imagen');
      else {
        var t = decod(u); if (/\x00/.test(t.slice(0, 4000))) throw E('No reconozco este archivo. Usa Word, PDF, OpenOffice, RTF o texto.');
        R = /<(html|body|p|div|table|span)[\s>]/i.test(t.slice(0, 5000)) ? html(t) : { tipo: 'Texto', texto: t };
      }
    } catch (e) { if (e.claro) throw e; console.error('leerdoc', e); throw E('No pude leer este archivo. Ábrelo en Word y guárdalo como .docx, o copia el texto y pégalo aquí.', 'roto'); }
    R.texto = String(R.texto || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2002\u2003\u2009\t]/g, ' ').replace(/[\u200b-\u200f\ufeff\u00ad]/g, '').normalize('NFC');
    if (!R.texto.trim()) throw E('El documento no trae texto.', 'vacio');
    R.nombre = nombre; return R;
  });
}
window.EndoLeer = { leer: leer, inflate: inflate, E: E, COMO: COMO, W1252: W1252, bin: bin };
