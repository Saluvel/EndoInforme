/* ===== qr.js — Código QR, sin bibliotecas (v1.2.80) =====
   EndoQR.matriz([{ t: 'texto' } o { n: 'solo dígitos' }, …]) → { n, f: ['1011…', …], v, e } o null si no cabe. Versiones 1 a 20, corrección M y, si no
   cabe en 10, L. Sigue ISO/IEC 18004; se comprobó con un lector independiente (ver casos 405 y 406). */
var EC = { M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26], L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28] };
var NB = { M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16], L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8] };
var EX = [], LG = []; (function () { var x = 1; for (var i = 0; i < 255; i++) { EX[i] = x; LG[x] = i; x <<= 1; if (x & 256) x ^= 285; } for (i = 255; i < 512; i++) EX[i] = EX[i - 255]; })();
function mul(a, b) { return a && b ? EX[LG[a] + LG[b]] : 0; }
function crudos(v) { var r = (16 * v + 128) * v + 64; if (v >= 2) { var a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; }
function cabe(v, e) { return Math.floor(crudos(v) / 8) - EC[e][v] * NB[e][v]; }
function gen(n) { var g = [1]; for (var i = 0; i < n; i++) { var o = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { o[j] ^= g[j]; o[j + 1] ^= mul(g[j], EX[i]); } g = o; } return g; }
function resto(d, g) { var n = g.length - 1, r = d.concat(new Array(n).fill(0)); for (var i = 0; i < d.length; i++) { var c = r[i]; if (c) for (var j = 0; j <= n; j++) r[i + j] ^= mul(g[j], c); } return r.slice(d.length); }
function bytes(t) { return Array.prototype.slice.call(new TextEncoder().encode(t)); }
function bitsDe(S, v) {
  var b = [], pon = function (x, n) { for (var i = n - 1; i >= 0; i--) b.push(x >>> i & 1); };
  S.forEach(function (s) {
    if (s.n != null) { pon(1, 4); pon(s.n.length, v < 10 ? 10 : 12); for (var i = 0; i < s.n.length; i += 3) { var q = s.n.substr(i, 3); pon(+q, q.length * 3 + 1); } }
    else { var B = bytes(s.t); pon(4, 4); pon(B.length, v < 10 ? 8 : 16); B.forEach(function (x) { pon(x, 8); }); }
  }); return b;
}
function alinea(v) { if (v === 1) return []; var n = Math.floor(v / 7) + 2, st = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, o = [6]; for (var p = v * 4 + 10; o.length < n; p -= st) o.splice(1, 0, p); return o; }
function matriz(S) {
  if (typeof S === 'string') S = [{ t: S }]; var v, e, b; busca: for (var q = 0; q < 2; q++) for (v = q ? 9 : 1; v <= (q ? 20 : 10); v++) { e = q ? 'L' : 'M'; b = bitsDe(S, v); if (b.length <= cabe(v, e) * 8) break busca; }
  if (!b || v > 20 || b.length > cabe(v, e) * 8) return null; var cap = cabe(v, e) * 8, i, j, k;
  for (i = 0; i < 4 && b.length < cap; i++) b.push(0); while (b.length % 8) b.push(0); for (i = 0; b.length < cap; i++) for (j = 7; j >= 0; j--) b.push((i % 2 ? 17 : 236) >> j & 1);
  var D = []; for (i = 0; i < b.length; i += 8) { var x = 0; for (j = 0; j < 8; j++) x = x << 1 | b[i + j]; D.push(x); }
  var nb = NB[e][v], ne = EC[e][v], tot = Math.floor(crudos(v) / 8), cortos = nb - tot % nb, lc = Math.floor(tot / nb) - ne, g = gen(ne), BD = [], BE = [], p = 0;
  for (i = 0; i < nb; i++) { var d = D.slice(p, p + lc + (i < cortos ? 0 : 1)); p += d.length; BD.push(d); BE.push(resto(d, g)); }
  var R = []; for (i = 0; i <= lc; i++) for (j = 0; j < nb; j++) if (i < BD[j].length) R.push(BD[j][i]); for (i = 0; i < ne; i++) for (j = 0; j < nb; j++) R.push(BE[j][i]);
  var n = v * 4 + 17, m = [], fj = []; for (i = 0; i < n; i++) { m.push(new Array(n).fill(0)); fj.push(new Array(n).fill(0)); }
  var pon = function (x, y, c) { if (x < 0 || y < 0 || x >= n || y >= n) return; m[y][x] = c ? 1 : 0; fj[y][x] = 1; };
  for (i = 0; i < n; i++) { pon(6, i, i % 2 === 0); pon(i, 6, i % 2 === 0); }
  [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) { for (var a = -4; a <= 4; a++) for (var z = -4; z <= 4; z++) { var h = Math.max(Math.abs(a), Math.abs(z)); pon(c[0] + a, c[1] + z, h !== 2 && h !== 4); } });
  var A = alinea(v); A.forEach(function (a, ia) { A.forEach(function (z, iz) { if ((ia === 0 && iz === 0) || (ia === 0 && iz === A.length - 1) || (ia === A.length - 1 && iz === 0)) return; for (var s = -2; s <= 2; s++) for (var t = -2; t <= 2; t++) pon(a + s, z + t, Math.max(Math.abs(s), Math.abs(t)) !== 1); }); });
  var fmt = function (mk) { var d = (e === 'L' ? 1 : 0) << 3 | mk, r = d; for (var i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; var f = (d << 10 | r) ^ 0x5412, B = function (i) { return f >>> i & 1; }; for (i = 0; i <= 5; i++) pon(8, i, B(i)); pon(8, 7, B(6)); pon(8, 8, B(7)); pon(7, 8, B(8)); for (i = 9; i < 15; i++) pon(14 - i, 8, B(i)); for (i = 0; i < 8; i++) pon(n - 1 - i, 8, B(i)); for (i = 8; i < 15; i++) pon(8, n - 15 + i, B(i)); pon(8, n - 8, 1); };
  fmt(0); if (v >= 7) { var r = v; for (i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25; var w = v << 12 | r; for (i = 0; i < 18; i++) { var c = w >>> i & 1, a = n - 11 + i % 3, z = Math.floor(i / 3); pon(a, z, c); pon(z, a, c); } }
  k = 0; for (var der = n - 1; der >= 1; der -= 2) { if (der === 6) der = 5; for (var ver = 0; ver < n; ver++) for (j = 0; j < 2; j++) { var X = der - j, Y = ((der + 1) & 2) === 0 ? n - 1 - ver : ver; if (!fj[Y][X] && k < R.length * 8) { m[Y][X] = R[k >>> 3] >>> (7 - (k & 7)) & 1; k++; } } }
  var MK = [function (x, y) { return (x + y) % 2; }, function (x, y) { return y % 2; }, function (x) { return x % 3; }, function (x, y) { return (x + y) % 3; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2; }, function (x, y) { return x * y % 2 + x * y % 3; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2; }];
  var tapa = function (t) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!fj[y][x] && MK[t](x, y) === 0) m[y][x] ^= 1; }, mejor = 0, min = Infinity;
  for (i = 0; i < 8; i++) { tapa(i); fmt(i); var pe = pena(m, n); if (pe < min) { min = pe; mejor = i; } tapa(i); } tapa(mejor); fmt(mejor);
  return { n: n, v: v, e: e, f: m.map(function (l) { return l.join(''); }) };
}
function pena(m, n) {
  var p = 0, osc = 0, i, j; var linea = function (L) { var c = 1, s = L.join(''); for (var i = 1; i <= n; i++) if (L[i] === L[i - 1]) c++; else { if (c >= 5) p += c - 2; c = 1; } var x = -1; while ((x = s.indexOf('1011101', x + 1)) >= 0) if (/^0000/.test(s.substr(x + 7) + '0000') || /0000$/.test('0000' + s.slice(0, x))) p += 40; };
  for (i = 0; i < n; i++) { linea(m[i]); var C = []; for (j = 0; j < n; j++) { C.push(m[j][i]); osc += m[i][j]; if (i && j && m[i][j] === m[i - 1][j] && m[i][j] === m[i][j - 1] && m[i][j] === m[i - 1][j - 1]) p += 3; } linea(C); }
  return p + Math.floor(Math.abs(osc * 20 - n * n * 10) / (n * n)) * 10;
}
function svg(q, o) { // borde blanco de 4 cuadros incluido: sin él muchos teléfonos no lo leen
  var d = ''; q.f.forEach(function (f, y) { f.replace(/1+/g, function (r, x) { d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + r.length + 'v1h-' + r.length + 'z'; return r; }); });
  return '<svg viewBox="0 0 ' + (q.n + 8) + ' ' + (q.n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="' + (o || 'Código QR') + '"><path fill="#fff" d="M0 0h' + (q.n + 8) + 'v' + (q.n + 8) + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
}
window.EndoQR = { matriz: matriz, svg: svg };
