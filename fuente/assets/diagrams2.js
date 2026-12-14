// Esquemas propios (SVG) que reemplazan, SOLO en la versión pública, las figuras de terceros
// del atlas (Emura/SACE 28 áreas, Kimura-Takemoto y EGGIM). La build personal no incluye este archivo.
(function () {
  'use strict';
  if (typeof EndoAtlas === 'undefined') return;
  var uri = function (svg) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); };
  var wrap = function (w, hgt, body, defs) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w * 2 + '" height="' + hgt * 2 + '" font-family="Helvetica,Arial,sans-serif">' + (defs ? '<defs>' + defs + '</defs>' : '') + '<rect width="' + w + '" height="' + hgt + '" rx="6" fill="#ffffff"/>' + body + '</svg>'; };
  var f1 = function (n) { return (Math.round(n * 10) / 10).toString(); };
  var T = function (x, y, s, o) { o = o || {}; return '<text x="' + f1(x) + '" y="' + f1(y) + '" font-size="' + (o.fs || 8) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.w ? ' font-weight="' + o.w + '"' : '') + (o.it ? ' font-style="italic"' : '') + ' fill="' + (o.c || '#333') + '">' + s + '</text>'; };

  // ---------- Estómago esquemático (vista anterior, forma de J) ----------
  // curvatura menor (píloro → cardias) y mayor (píloro → fondo → cardias) en coordenadas locales
  var LCS = [[[6, 114], [22, 118], [46, 126], [58, 111]], [[58, 111], [66, 99], [60, 62], [42, 30]]];
  var GCS = [[[6, 129], [30, 162], [80, 178], [112, 158]], [[112, 158], [140, 140], [147, 90], [135, 48]], [[135, 48], [126, 17], [100, 0], [80, 4]], [[80, 4], [66, 8], [58, 18], [54, 28]]];
  var STOM = 'M6 114 C22 118 46 126 58 111 C66 99 60 62 42 30 L54 28 C58 18 66 8 80 4 C100 0 126 17 135 48 C147 90 140 140 112 158 C80 178 30 162 6 129 Z';
  function cub(p, t) { var u = 1 - t; return [u * u * u * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t * t * t * p[3][0], u * u * u * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t * t * t * p[3][1]]; }
  function curve(segs) {
    var pts = [], L = [0];
    segs.forEach(function (s, k) { for (var i = k ? 1 : 0; i <= 60; i++) pts.push(cub(s, i / 60)); });
    for (var i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    var tot = L[L.length - 1];
    return function (u) {
      var d = Math.max(0, Math.min(1, u)) * tot, j = 1; while (j < L.length - 1 && L[j] < d) j++;
      var a = (d - L[j - 1]) / ((L[j] - L[j - 1]) || 1); return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * a, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * a];
    };
  }
  var LC = curve(LCS), GC = curve(GCS);
  // s: 0 píloro → 1 cardias (la curvatura mayor se reparte con más peso al cuerpo); t: 0 curvatura menor → 1 curvatura mayor
  var gw = function (s) { return s < .4 ? s * .875 : s < .82 ? .35 + (s - .4) * .29 / .42 : .64 + (s - .82) * 2; };
  function P(s, t) { var a = LC(s), b = GC(gw(s)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  // polígono en el espacio (s,t) → path
  function poly(st) { var d = ''; st.forEach(function (q, i) { var p = P(q[0], q[1]); d += (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }); return d + 'Z'; }
  function line(st) { var d = ''; st.forEach(function (q, i) { var p = P(q[0], q[1]); d += (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }); return d; }
  function rng(a, b, n, f) { var o = []; for (var i = 0; i <= n; i++) o.push(f(a + (b - a) * i / n)); return o; }
  function box(s0, s1, t0, t1) { return [].concat(rng(s0, s1, 16, function (s) { return [s, t0]; }), rng(t0, t1, 8, function (t) { return [s1, t]; }), rng(s1, s0, 16, function (s) { return [s, t1]; }), rng(t1, t0, 8, function (t) { return [s0, t]; })); }
  var SA = .4; // nivel del ángulo (incisura)
  var EDGE = '#8a3a40';
  var pylorus = '<path d="M3 112.5 L9 113.5 M3 130.5 L9 128.5" stroke="' + EDGE + '" stroke-width="2.4" stroke-linecap="round"/>';

  // ================= 1. EMURA / SACE: 28 áreas =================
  var RC = { P: '#7a5cc0', E: '#2f7fc1', A: '#e07b24', L: '#23996b', M: '#c0407a', U: '#138a9a', Lc: '#a8761a', D: '#5d6b7a' };
  var RN = [['P', 'Hipofaringe', '1'], ['E', 'Esófago y unión esofagogástrica', '2–5'], ['A', 'Píloro y antro', '6–10'], ['L', 'Cuerpo, tercio inferior', '11–14'], ['M', 'Cuerpo, tercio medio', '15–18'], ['U', 'Cuerpo superior, fondo y cardias', '19–22'], ['Lc', 'Curvatura menor en retroflexión', '23–26'], ['D', 'Duodeno', '27–28']];
  // posición de cada área: [región, x, y, posterior?, panel] — panel A: visión directa; B: retroflexión
  var SA_X = 100, SA_Y = 118, SB = .86, SB_X = 318, SB_Y = 50;
  var la = function (x, y) { return [SA_X + x, SA_Y + y]; }, lb = function (x, y) { return [SB_X + x * SB, SB_Y + y * SB]; };
  var AR = {
    1: ['P', 147, 25], 2: ['E', 147, 60], 3: ['E', 147, 88], 4: ['E', 147, 116], 5: ['E', 147, 143],
    6: ['A'].concat(la(14, 121)), 7: ['A'].concat(la(48, 139)), 8: ['A'].concat(la(34, 121)), 9: ['A', 0, 0, 1], 10: ['A'].concat(la(56, 163)),
    11: ['L'].concat(la(86, 110)), 12: ['L'].concat(la(62, 94)), 13: ['L', 0, 0, 1], 14: ['L'].concat(la(134, 126)),
    15: ['M'].concat(la(80, 66)), 16: ['M'].concat(la(57, 63)), 17: ['M', 0, 0, 1], 18: ['M'].concat(la(142, 84)),
    19: ['U'].concat(la(128, 37)),
    20: ['U'].concat(lb(110, 66), [0, 'B']), 21: ['U'].concat(lb(98, 20), [0, 'B']), 22: ['U'].concat(lb(66, 42), [0, 'B']),
    23: ['Lc'].concat(lb(49, 49), [0, 'B']), 24: ['Lc'].concat(lb(57, 72), [0, 'B']), 25: ['Lc'].concat(lb(57, 94), [0, 'B']), 26: ['Lc'].concat(lb(50, 114), [0, 'B']),
    27: ['D', 72, 240], 28: ['D', 49, 276]
  };
  // pared posterior: al lado de su par anterior
  (function () { [[9, 7], [13, 11], [17, 15]].forEach(function (q) { var a = AR[q[1]]; AR[q[0]] = [a[0], a[1] + 19, a[2] + 3, 1]; }); })();
  function zones() {
    var b = '';
    [['A', 0, SA], ['L', SA, .62], ['M', .62, .82], ['U', .82, 1]].forEach(function (z) { b += '<path d="' + poly(box(z[1], z[2], 0, 1)) + '" fill="' + RC[z[0]] + '" fill-opacity=".2"/>'; });
    [SA, .62, .82].forEach(function (s) { b += '<path d="' + line(rng(0, 1, 12, function (t) { return [s, t]; })) + '" fill="none" stroke="#b9a3a3" stroke-width=".7" stroke-dasharray="2.5 2"/>'; });
    return b;
  }
  var MUC = '#fbe3df', MUC2 = '#fdf3f1';
  function panelA(withZones) {
    var b = '', M = withZones ? MUC2 : MUC;
    // hipofaringe
    b += '<path d="M124 9 Q147 3 170 9 L159 40 Q147 45 135 40 Z" fill="' + M + '" stroke="' + EDGE + '" stroke-width="1.1"/>';
    b += '<path d="M130 13 Q134 30 140 38 M164 13 Q160 30 154 38" fill="none" stroke="#d9a3a3" stroke-width=".8"/>';
    // esófago
    b += '<path d="M140 42 L140 146 M154 42 L154 146" stroke="' + EDGE + '" stroke-width="1.1"/><rect x="140.5" y="42" width="13" height="106" fill="' + M + '"/>';
    b += '<path d="M140 141 l3 3 l2.6 -3 l2.6 3 l2.6 -3 l2.6 3 l1.6 -2" fill="none" stroke="#c46b6b" stroke-width=".8"/>';
    // estómago
    b += '<g transform="translate(' + SA_X + ',' + SA_Y + ')"><path d="' + STOM + '" fill="' + M + '" stroke="' + EDGE + '" stroke-width="1.3" stroke-linejoin="round"/>' + (withZones ? zones() : '') + pylorus + '</g>';
    b += '<rect x="141.2" y="143" width="11.6" height="9" fill="' + M + '"/>'; // continuidad esófago-cardias
    // duodeno: bulbo + 2ª porción
    b += '<path d="M104 233 C96 224 78 222 66 228 C54 234 50 244 48 254 C46 266 44 284 45 300 L60 300 C59 284 60 268 63 258 C66 250 74 248 84 249 C92 250 100 248 104 246 Z" fill="' + M + '" stroke="' + EDGE + '" stroke-width="1.1" stroke-linejoin="round"/>';
    return b;
  }
  // endoscopio en retroflexión (coordenadas locales del panel B)
  var SCOPE = 'M48 -26 L48 30 C56 64 98 84 110 108 C118 126 104 140 92 134 C80 128 78 112 82 100';
  function panelB(withZones) {
    var M = withZones ? MUC2 : MUC, b = '<g transform="translate(' + SB_X + ',' + SB_Y + ') scale(' + SB + ')">';
    b += '<path d="M41 -26 L41 34 M55 -26 L55 32" stroke="' + EDGE + '" stroke-width="1.2"/><rect x="41.6" y="-26" width="12.8" height="62" fill="' + M + '"/>';
    b += '<path d="' + STOM + '" fill="' + M + '" stroke="' + EDGE + '" stroke-width="1.4" stroke-linejoin="round"/>' + (withZones ? zones() : '') + pylorus;
    b += '<rect x="42.4" y="26" width="11.2" height="8" fill="' + M + '"/>';
    // campo de visión hacia el cardias / fondo
    b += '<path d="M82 98 L52 40 Q80 22 110 44 Z" fill="#fff6c2" fill-opacity=".6"/>';
    b += '<path d="' + SCOPE + '" fill="none" stroke="#3f4650" stroke-width="7" stroke-linecap="round"/><path d="' + SCOPE + '" fill="none" stroke="#7d8793" stroke-width="2.2" stroke-linecap="round"/>';
    b += '</g>';
    return b;
  }
  function dot(n, big) {
    var a = AR[n], c = RC[a[0]], r = big || 7.4, post = a[3] === 1;
    return '<circle cx="' + f1(a[1]) + '" cy="' + f1(a[2]) + '" r="' + r + '" fill="' + (post ? '#fff' : c) + '" stroke="' + (post ? c : '#fff') + '" stroke-width="' + (post ? 1.8 : 1.2) + '"' + (post ? ' stroke-dasharray="3 1.6"' : '') + '/>' +
      '<text x="' + f1(a[1]) + '" y="' + f1(a[2] + r * .37) + '" text-anchor="middle" font-size="' + f1(r * 1.02) + '" font-weight="700" fill="' + (post ? c : '#fff') + '">' + n + '</text>';
  }
  var emuraFig = (function () {
    var b = '';
    b += T(8, 15, 'Visión directa', { fs: 10, w: 700, c: '#222' }) + T(8, 26, '1–19 · 27–28', { fs: 7.5, c: '#666' });
    b += T(292, 15, 'Retroflexión', { fs: 10, w: 700, c: '#222' }) + T(292, 26, '20–26', { fs: 7.5, c: '#666' });
    b += '<line x1="282" y1="8" x2="282" y2="206" stroke="#e5e7eb" stroke-width="1"/>';
    b += panelA(true) + panelB(true);
    // rótulos anatómicos
    var g = { fs: 7.2, c: '#7b6f6f', it: 1 };
    b += T(120, 26, 'Hipofaringe', Object.assign({ a: 'end' }, g)) + T(133, 64, 'tercio sup.', Object.assign({ a: 'end' }, g)) + T(133, 92, 'tercio medio', Object.assign({ a: 'end' }, g)) + T(133, 120, 'tercio inf.', Object.assign({ a: 'end' }, g)) + T(133, 147, 'UEG', Object.assign({ a: 'end' }, g));
    b += T(166, 60, 'Esófago', Object.assign({}, g, { c: '#9b8f8f' }));
    b += T(188, 140, 'Fondo', g) + T(146, 222, 'Ángulo', Object.assign({ a: 'end' }, g)) + T(104, 226, 'Píloro', Object.assign({ a: 'middle' }, g)) + T(130, 298, 'Antro', g) + T(250, 180, 'Cuerpo', g);
    b += T(34, 226, 'Bulbo', Object.assign({ a: 'end' }, g)) + T(38, 300, '2ª porción', Object.assign({ a: 'end' }, g));
    b += T(365, 202, 'Endoscopio en retroflexión', Object.assign({ a: 'middle' }, g));
    for (var n = 1; n <= 28; n++) b += dot(n);
    // leyenda
    var y0 = 222;
    b += T(292, y0, 'Regiones', { fs: 8.5, w: 700, c: '#222' });
    RN.forEach(function (r, i) {
      var y = y0 + 13 + i * 11.2;
      b += '<circle cx="297" cy="' + (y - 2.8) + '" r="4" fill="' + RC[r[0]] + '"/>' + T(305, y, '<tspan font-weight="700" fill="' + RC[r[0]] + '">' + r[0] + '</tspan>  ' + r[1] + ' <tspan fill="#888">(' + r[2] + ')</tspan>', { fs: 7.6, c: '#333' });
    });
    var yw = y0 + 13 + 8 * 11.2 + 4;
    b += '<circle cx="297" cy="' + (yw - 2.8) + '" r="4" fill="#8b95a1"/>' + T(305, yw, 'pared anterior / curvaturas', { fs: 7.4, c: '#555' }) +
      '<circle cx="410" cy="' + (yw - 2.8) + '" r="3.6" fill="#fff" stroke="#8b95a1" stroke-width="1.5" stroke-dasharray="2.4 1.3"/>' + T(418, yw, 'pared posterior', { fs: 7.4, c: '#555' });
    return uri(wrap(500, 340, b));
  })();
  // miniaturas: mismo esquema, solo el área resaltada
  var thA = panelA(false), thB = panelB(false);
  function emuraThumb(n) {
    var a = AR[n], c = RC[a[0]], B = a[4] === 'B', b = '';
    var sc = B ? .5 : .29, tx = B ? -155 : 1, ty = B ? -6 : 1;
    b += '<g transform="translate(' + tx + ',' + ty + ') scale(' + sc + ')">' + (B ? thB : thA);
    for (var k = 1; k <= 28; k++) if ((AR[k][4] === 'B') === B && k !== n) b += '<circle cx="' + f1(AR[k][1]) + '" cy="' + f1(AR[k][2]) + '" r="' + (B ? 3.4 : 5) + '" fill="#d3d8de"/>';
    b += '<circle cx="' + f1(a[1]) + '" cy="' + f1(a[2]) + '" r="' + (B ? 28 : 46) + '" fill="' + c + '" fill-opacity=".28"/>' + dot(n, B ? 17 : 29) + '</g>';
    b += '<text x="96" y="50" text-anchor="middle" font-size="' + (a[0].length > 1 ? 19 : 22) + '" font-weight="700" fill="' + c + '">' + a[0] + n + '</text>';
    b += '<text x="96" y="66" text-anchor="middle" font-size="9" fill="#666">' + (B ? 'retroflexión' : 'directa') + '</text>';
    return uri(wrap(120, 90, b));
  }

  // ---------- utilidades de dibujo orgánico ----------
  function rnd(sd) { var s = sd; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  // curva cerrada suave (Catmull-Rom → Bézier) por los puntos dados
  function smooth(pts) {
    var n = pts.length, d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]);
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += ' C' + f1(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + f1(p1[1] + (p2[1] - p0[1]) / 6) + ' ' + f1(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + f1(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + f1(p2[0]) + ' ' + f1(p2[1]);
    }
    return d + 'Z';
  }
  function blob(R, cx, cy, r, k, irr) {
    var p = [], n = 12, e = irr || .35, a1 = (R() - .5) * e, a2 = (R() - .5) * e * .8, a3 = (R() - .5) * e * .5, f1_ = R() * 6.28, f2 = R() * 6.28, f3 = R() * 6.28, rot = R() * 6.28;
    for (var i = 0; i < n; i++) { var a = i / n * 6.283, rr = r * (1 + a1 * Math.sin(a + f1_) + a2 * Math.sin(2 * a + f2) + a3 * Math.sin(3 * a + f3)), x = Math.cos(a) * rr, y = Math.sin(a) * rr * (k || 1); p.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); }
    return smooth(p);
  }

  // ================= 2. KIMURA-TAKEMOTO =================
  var NA = '#ee9f93', NAE = '#c0675c', ATR = '#f8ebe0', BOR = '#c62828';
  var sst = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // borde cerrado: corta la curvatura menor en sL y la mayor en sG
  function closedSt(sL, sG) {
    var border = rng(0, 1, 24, function (t) { return [sG + (sL - sG) * Math.pow(1 - t, 1.7), t]; });
    return { area: [].concat(rng(0, sL, 20, function (s) { return [s, 0]; }), border.slice(1), rng(sG, 0, 12, function (s) { return [s, 1]; })), border: border };
  }
  // borde abierto: nace en la curvatura mayor, sube por la pared (t = w) y sobrepasa el cardias
  function openSt(w, sG) {
    var border = rng(0, 1, 36, function (u) { return [sG + (1 - sG) * u, w + (1 - w) * (1 - sst(u / .3))]; });
    return { area: [].concat(rng(0, 1, 24, function (s) { return [s, 0]; }), border.slice().reverse(), rng(sG, 0, 12, function (s) { return [s, 1]; })), border: border };
  }
  var KT = [['C-1', closedSt(.26, .2), 'leve'], ['C-2', closedSt(.56, .3), 'leve'], ['C-3', closedSt(.86, .36), 'moderada'], ['O-1', openSt(.24, .34), 'moderada'], ['O-2', openSt(.5, .32), 'grave'], ['O-3', openSt(.8, .28), 'grave']];
  var GR = { leve: '#2e8b57', moderada: '#b86e0b', grave: '#c62828' };
  function kimuraStomach(k, id) {
    var b = '<clipPath id="ka' + id + '"><path d="' + poly(k.area) + '"/></clipPath>';
    b += '<rect x="42" y="10" width="12" height="22" fill="' + NA + '"/><path d="M42 31 L42 10 M54 29 L54 10" stroke="' + NAE + '" stroke-width="1.3"/>';
    b += '<path d="' + STOM + '" fill="' + NA + '"/>';
    b += '<path d="' + STOM + '" fill="' + ATR + '" clip-path="url(#ka' + id + ')"/>';
    b += '<path d="' + line(rng(0, 1, 10, function (t) { return [SA, t]; })) + '" fill="none" stroke="#3a3a3a" stroke-width="1" stroke-dasharray="3.2 2.4"/>';
    b += '<path d="' + line(k.border) + '" fill="none" stroke="' + BOR + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
    b += '<path d="' + STOM + '" fill="none" stroke="' + NAE + '" stroke-width="1.3" stroke-linejoin="round"/>' + pylorus.replace(new RegExp(EDGE, 'g'), NAE);
    return b;
  }
  var kimuraFig = (function () {
    var b = '', W = 140, H = 124, sc = .6, sw = 147 * sc;
    var row = function (y, t1, t2) { return T(12, y, t1, { fs: 9.5, w: 700, c: '#222' }) + T(76, y, t2, { fs: 7.8, c: '#666' }); };
    b += row(16, 'Cerrado (C)', 'el borde queda en la curvatura menor, sin pasar el cardias');
    b += row(16 + H + 18, 'Abierto (O)', 'el borde sobrepasa el cardias y avanza por las paredes');
    KT.forEach(function (k, i) {
      var c = i % 3, r = Math.floor(i / 3), x = 10 + c * W, y = 22 + r * (H + 18);
      b += '<g transform="translate(' + f1(x + (W - sw) / 2) + ',' + y + ') scale(' + sc + ')">' + kimuraStomach(k[1], i) + '</g>';
      b += '<text x="' + (x + W / 2) + '" y="' + (y + 120) + '" text-anchor="middle" font-size="12" font-weight="700" fill="#222">' + k[0] + '<tspan font-size="8.5" font-weight="700" fill="' + GR[k[2]] + '">  ' + k[2] + '</tspan></text>';
    });
    // rótulos guía en el primer esquema
    var x0 = 10 + (W - sw) / 2, ang = P(SA, 0);
    b += '<line x1="' + f1(x0 + ang[0] * sc - 4) + '" y1="' + f1(22 + ang[1] * sc - 2) + '" x2="' + f1(x0 + 8) + '" y2="' + f1(22 + ang[1] * sc - 14) + '" stroke="#777" stroke-width=".6"/>' + T(x0 + 8, 22 + ang[1] * sc - 16, 'ángulo', { fs: 7, c: '#444', it: 1, a: 'end' });
    var y = 22 + 2 * (H + 18) - 2;
    b += '<rect x="12" y="' + (y - 7.5) + '" width="13" height="9" rx="1.5" fill="' + ATR + '" stroke="#d8c3b3" stroke-width=".7"/>' + T(30, y, 'mucosa atrófica', { fs: 7.8, c: '#444' });
    b += '<rect x="102" y="' + (y - 7.5) + '" width="13" height="9" rx="1.5" fill="' + NA + '"/>' + T(120, y, 'no atrófica', { fs: 7.8, c: '#444' });
    b += '<line x1="176" y1="' + (y - 3) + '" x2="194" y2="' + (y - 3) + '" stroke="' + BOR + '" stroke-width="2.6" stroke-linecap="round"/>' + T(199, y, 'borde atrófico', { fs: 7.8, c: '#444' });
    b += '<line x1="266" y1="' + (y - 3) + '" x2="284" y2="' + (y - 3) + '" stroke="#3a3a3a" stroke-width="1" stroke-dasharray="3.2 2.4"/>' + T(289, y, 'nivel del ángulo', { fs: 7.8, c: '#444' });
    return uri(wrap(430, y + 9, b));
  })();
  // correlato endoscópico esquemático (luz blanca) + perfil de la pared
  var kimuraEndo = (function () {
    var b = '', cx = 172, cy = 86, R = 72, Rn = rnd(19);
    var bord = 'M' + (cx - 16) + ' ' + (cy - R - 6) + ' C' + (cx - 2) + ' ' + (cy - 36) + ' ' + (cx - 34) + ' ' + (cy - 6) + ' ' + (cx - 10) + ' ' + (cy + 22) + ' C' + (cx + 6) + ' ' + (cy + 40) + ' ' + (cx + 4) + ' ' + (cy + 56) + ' ' + (cx + 22) + ' ' + (cy + R + 6);
    var defs = '<clipPath id="kc"><circle cx="' + cx + '" cy="' + cy + '" r="' + R + '"/></clipPath><clipPath id="katr"><path d="' + bord + ' L' + (cx + R + 10) + ' ' + (cy + R + 10) + ' L' + (cx + R + 10) + ' ' + (cy - R - 10) + ' Z"/></clipPath>' +
      '<radialGradient id="kv" cx=".5" cy=".5" r=".5"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>';
    b += '<g clip-path="url(#kc)"><rect x="' + (cx - R) + '" y="' + (cy - R) + '" width="' + 2 * R + '" height="' + 2 * R + '" fill="#e5806e"/>';
    // mucosa no atrófica: textura areolar suave
    for (var i = 0; i < 46; i++) b += '<path d="' + blob(Rn, cx - R + Rn() * R * 1.3, cy - R + Rn() * 2 * R, 3.5 + Rn() * 3.5, 1, .5) + '" fill="#ee9483" opacity=".7"/>';
    // mucosa atrófica: pálida, con red vascular submucosa ramificada
    b += '<g clip-path="url(#katr)"><rect x="' + (cx - R) + '" y="' + (cy - R) + '" width="' + 2 * R + '" height="' + 2 * R + '" fill="#f5dccd"/>';
    var vs = ['', '', '', ''];
    var tree = function (x, y, a, len, dep) {
      var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, bn = (Rn() - .5) * len * .5;
      vs[Math.min(3, 3 - dep)] += 'M' + f1(x) + ' ' + f1(y) + ' Q' + f1((x + x2) / 2 - Math.sin(a) * bn) + ' ' + f1((y + y2) / 2 + Math.cos(a) * bn) + ' ' + f1(x2) + ' ' + f1(y2);
      if (dep > 0) { tree(x2, y2, a + .3 + Rn() * .45, len * (.62 + Rn() * .15), dep - 1); tree(x2, y2, a - .3 - Rn() * .45, len * (.62 + Rn() * .15), dep - 1); }
    };
    [[cx + 70, cy - 40, 3.5], [cx + 74, cy + 22, 3.1], [cx + 26, cy + 76, 4.3], [cx + 40, cy - 78, 2], [cx + 6, cy - 20, 1.2]].forEach(function (q) { tree(q[0], q[1], q[2], 26, 3); });
    [3.2, 2.2, 1.5, 1].forEach(function (w, i) { b += '<path d="' + vs[i] + '" fill="none" stroke="#8466ad" stroke-width="' + w + '" stroke-linecap="round" opacity=".62"/>'; });
    b += '</g>';
    b += '<path d="' + bord + '" fill="none" stroke="#fff" stroke-width="3.4" opacity=".55"/><path d="' + bord + '" fill="none" stroke="' + BOR + '" stroke-width="1.9" stroke-dasharray="5 3"/>';
    b += '<rect x="' + (cx - R) + '" y="' + (cy - R) + '" width="' + 2 * R + '" height="' + 2 * R + '" fill="url(#kv)"/></g>';
    b += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="#2b2b2b" stroke-width="2.6"/>';
    // rótulos con líneas guía
    var lab = function (px, py, tx, ty, t1, t2, t3, c, end) {
      var lx = end ? tx + 4 : tx - 4;
      return '<polyline points="' + px + ',' + py + ' ' + lx + ',' + (ty - 3) + '" fill="none" stroke="#666" stroke-width=".7"/><circle cx="' + px + '" cy="' + py + '" r="2" fill="#fff" stroke="#333" stroke-width=".9"/>' +
        T(tx, ty, t1, { fs: 9, w: 700, c: c, a: end ? 'end' : 'start' }) + T(tx, ty + 11, t2, { fs: 7.6, c: '#555', a: end ? 'end' : 'start' }) + T(tx, ty + 21, t3, { fs: 7.6, c: '#555', a: end ? 'end' : 'start' });
    };
    b += lab(cx + 44, cy - 30, 258, 30, 'Mucosa atrófica', 'pálida y delgada,', 'vasos visibles', '#6d4f98');
    b += lab(cx - 2, cy + 24, 258, 112, 'Borde atrófico', 'cambio de color', 'y de nivel', BOR);
    b += lab(cx - 44, cy + 12, 92, 120, 'Mucosa no atrófica', 'rojiza y lisa,', 'sin vasos visibles', '#b8483a', 1);
    b += T(cx, 172, 'Visión endoscópica (luz blanca)', { fs: 7.4, c: '#777', it: 1, a: 'middle' });
    // perfil de la pared
    var px = 344, py = 40, M = 'M' + px + ' ' + py + ' L' + (px + 50) + ' ' + py + ' C' + (px + 58) + ' ' + py + ' ' + (px + 58) + ' ' + (py + 7) + ' ' + (px + 66) + ' ' + (py + 7) + ' L' + (px + 118) + ' ' + (py + 7);
    b += T(px, py - 16, 'Perfil de la pared', { fs: 9, w: 700, c: '#222' });
    b += '<rect x="' + px + '" y="' + py + '" width="118" height="22" fill="#fbe6d4"/>';
    b += '<path d="' + M + ' L' + (px + 118) + ' ' + (py + 11) + ' L' + px + ' ' + (py + 11) + ' Z" fill="#e5806e"/>';
    b += '<path d="M' + (px + 56) + ' ' + (py + 4.5) + ' C' + (px + 58) + ' ' + (py + 7) + ' ' + (px + 62) + ' ' + (py + 7) + ' ' + (px + 66) + ' ' + (py + 7) + ' L' + (px + 118) + ' ' + (py + 7) + ' L' + (px + 118) + ' ' + (py + 11) + ' L' + (px + 56) + ' ' + (py + 11) + ' Z" fill="#f5dccd"/>';
    b += '<rect x="' + px + '" y="' + (py + 22) + '" width="118" height="9" fill="#c98470"/>';
    b += '<path d="M' + (px + 72) + ' ' + (py + 14) + ' q9 -3 18 0 t18 0" fill="none" stroke="#8466ad" stroke-width="1.8" stroke-linecap="round"/>';
    b += '<path d="' + M + '" fill="none" stroke="' + EDGE + '" stroke-width="1.1"/>';
    b += '<line x1="' + (px + 58) + '" y1="' + (py - 6) + '" x2="' + (px + 58) + '" y2="' + (py + 34) + '" stroke="' + BOR + '" stroke-width="1" stroke-dasharray="3 2"/>';
    b += T(px + 26, py + 44, 'no atrófica', { fs: 7.4, c: '#b8483a', a: 'middle' }) + T(px + 90, py + 44, 'atrófica', { fs: 7.4, c: '#6d4f98', a: 'middle' });
    ['Mucosa delgada y deprimida:', 'se transparentan los vasos', 'de la submucosa (violeta).', '', 'Para tipificar, seguir el', 'borde por la curvatura menor,', 'del antro hacia el cardias.'].forEach(function (s, i) { if (s) b += T(px, py + 62 + i * 10.5, s, { fs: 7.4, c: '#555' }); });
    return uri(wrap(472, 180, b, defs));
  })();

  // ================= 3. EGGIM =================
  // territorios en el espacio (s,t), centro de la etiqueta y puntaje del ejemplo
  var TER = [['Antro', 'curvatura menor', box(.06, .34, 0, .42), [.2, .2], 1], ['Antro', 'curvatura mayor', box(.06, .34, .58, 1), [.2, .8], 2], ['Incisura', 'ángulo', box(.37, .47, 0, .36), [.42, .17], 1], ['Cuerpo', 'curvatura menor', box(.56, .8, 0, .36), [.68, .17], 0], ['Cuerpo', 'curvatura mayor', box(.52, .78, .64, 1), [.65, .83], 1]];
  var TC = '#1f8f83', MIF = '#dff3f0', MIS = '#86c9c0';
  // parches de MI dentro de un territorio (puntaje 0, 1 o 2)
  function miPatches(st, n, sd) { var R = rnd(sd), o = ''; for (var i = 0; i < n; i++) { var s = st[0] + (R() - .5) * st[2], t = st[1] + (R() - .5) * st[3], p = P(s, t); o += '<path d="' + blob(R, p[0], p[1], 2.6 + R() * 2.2, .85) + '" fill="' + MIF + '" stroke="' + MIS + '" stroke-width=".5"/>'; } return o; }
  var eggimFig = (function () {
    var b = '', ox = 74, oy = 30, k = .92;
    b += T(10, 16, 'Territorios (ejemplo)', { fs: 9.5, w: 700, c: '#222' });
    b += '<g transform="translate(' + ox + ',' + oy + ') scale(' + k + ')"><rect x="42" y="8" width="12" height="24" fill="' + MUC + '"/><path d="M42 31 L42 8 M54 29 L54 8" stroke="' + EDGE + '" stroke-width="1.2"/><path d="' + STOM + '" fill="' + MUC + '" stroke="' + EDGE + '" stroke-width="1.3" stroke-linejoin="round"/>' + pylorus;
    var spread = [[.2, .3], [.2, .3], [.07, .28], [.18, .28], [.18, .28]];
    TER.forEach(function (t, i) {
      var d = poly(t[2]);
      b += '<clipPath id="te' + i + '"><path d="' + d + '"/></clipPath><path d="' + d + '" fill="#ffffff" fill-opacity=".6"/>';
      b += '<g clip-path="url(#te' + i + ')">' + miPatches([t[3][0], t[3][1], spread[i][0], spread[i][1]], [0, 4, 12][t[4]], 11 + i * 7) + '</g>';
      b += '<path d="' + d + '" fill="none" stroke="' + TC + '" stroke-width="1.1" stroke-dasharray="3.2 1.8"/>';
    });
    b += '</g>';
    var C = function (st) { var p = P(st[0], st[1]); return [ox + p[0] * k, oy + p[1] * k]; };
    var badge = function (n, x, y) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="7.5" fill="' + TC + '" stroke="#fff" stroke-width="1.3"/>' + T(x, y + 3.2, n, { fs: 9, w: 700, c: '#fff', a: 'middle' }); };
    // [x, y del rótulo, extremo de la línea guía]
    var LB = [[8, 192, 66, 186], [150, 222, 147, 210], [8, 140, 52, 134], [8, 62, 68, 56], [216, 112, 214, 106]];
    TER.forEach(function (t, i) {
      var p = C(t[3]), q = LB[i];
      b += '<line x1="' + f1(p[0]) + '" y1="' + f1(p[1]) + '" x2="' + q[2] + '" y2="' + q[3] + '" stroke="#7a8a88" stroke-width=".7"/>';
      b += T(q[0], q[1] - 3, t[0], { fs: 8, w: 700, c: '#17665e' }) + T(q[0], q[1] + 7, t[1], { fs: 7.2, c: '#555' });
      b += badge(String(t[4]), p[0], p[1]);
    });
    // puntaje por territorio
    var x0 = 292;
    b += '<line x1="280" y1="8" x2="280" y2="224" stroke="#e5e7eb" stroke-width="1"/>';
    b += T(x0, 16, 'Puntaje por territorio', { fs: 9.5, w: 700, c: '#222' });
    [['0', 'sin metaplasia intestinal (MI)', 0], ['1', 'MI ≤ 30 % de la superficie', 3], ['2', 'MI > 30 % de la superficie', 11]].forEach(function (r, i) {
      var y = 25 + i * 30, R = rnd(5 + i * 9);
      b += '<rect x="' + x0 + '" y="' + y + '" width="24" height="24" rx="3" fill="' + MUC + '" stroke="#e2b9b2" stroke-width=".6"/>';
      for (var j = 0; j < r[2]; j++) b += '<path d="' + blob(R, x0 + 4.5 + R() * 15, y + 4.5 + R() * 15, 2.4 + R() * 1.6, .85) + '" fill="' + MIF + '" stroke="' + MIS + '" stroke-width=".5"/>';
      b += badge(r[0], x0 + 38, y + 12) + T(x0 + 51, y + 15, r[1], { fs: 7.8, c: '#333' });
    });
    // escala total 0-10
    var yb = 136, cw = 15.4;
    b += T(x0, yb - 16, 'Total EGGIM = suma (0–10)', { fs: 9.5, w: 700, c: '#222' });
    for (var i = 0; i <= 10; i++) b += '<rect x="' + f1(x0 + i * cw) + '" y="' + (yb - 7) + '" width="' + f1(cw - 1.6) + '" height="16" rx="2.5" fill="' + (i >= 5 ? '#d84a3a' : (i === 0 ? '#4f9f6c' : '#e2ad35')) + '"/>' + T(x0 + i * cw + (cw - 1.6) / 2, yb + 4.5, String(i), { fs: 8, w: 700, c: '#fff', a: 'middle' });
    b += '<path d="M' + f1(x0 + 5 * cw - .8) + ' ' + (yb - 12) + ' L' + f1(x0 + 5 * cw - .8) + ' ' + (yb + 13) + '" stroke="#222" stroke-width="1.5"/>';
    b += T(x0 + (cw - 1.6) / 2, yb + 21, 'bajo', { fs: 7.2, c: '#3f7f55', a: 'middle' }) + T(x0 + 2.5 * cw + 2, yb + 21, 'intermedio', { fs: 7.2, c: '#946b0c', a: 'middle' });
    b += '<rect x="' + f1(x0 + 5 * cw - 1) + '" y="' + (yb + 13) + '' + '" width="' + f1(6 * cw - .6) + '" height="26" rx="3" fill="#fdecea" stroke="#d84a3a" stroke-width=".9"/>';
    b += T(x0 + 5 * cw + 4, yb + 24, '≥ 5: alto riesgo', { fs: 8.4, w: 700, c: '#b3261e' }) + T(x0 + 5 * cw + 4, yb + 34.5, '≈ OLGIM III–IV', { fs: 7.4, c: '#b3261e' });
    b += '<rect x="' + x0 + '" y="' + (yb + 50) + '" width="' + f1(11 * cw - 1.6) + '" height="34" rx="4" fill="#f4f8f8" stroke="#d3e3e1" stroke-width=".7"/>';
    b += T(x0 + 7, yb + 63, 'Ejemplo del esquema:', { fs: 7.6, w: 700, c: '#17665e' }) + T(x0 + 7, yb + 75, '1 + 2 + 1 + 0 + 1 = 5 → alto riesgo', { fs: 7.6, c: '#333' });
    return uri(wrap(472, 232, b));
  })();
  // signos de metaplasia intestinal (luz blanca, NBI, magnificación)
  var miSigns = (function () {
    var S = 96, gap = 10, b = '', defs = '', R = rnd(31);
    var X = function (i) { return 8 + i * (S + gap); }, Y = 10;
    function panel(i, title, sub, body) {
      var x = X(i), y = Y;
      defs += '<clipPath id="ms' + i + '"><rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" rx="6"/></clipPath>';
      b += '<g clip-path="url(#ms' + i + ')">' + body(x, y) + '</g><rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" rx="6" fill="none" stroke="#2b2b2b" stroke-width="1.3"/>';
      b += '<circle cx="' + (x + 10) + '" cy="' + (y + 10) + '" r="6.5" fill="#fff" stroke="#2b2b2b" stroke-width=".8"/>' + T(x + 10, y + 13, 'ABCD'[i], { fs: 8, w: 700, c: '#222', a: 'middle' });
      b += T(x + S / 2, y + S + 14, title, { fs: 8.8, w: 700, c: '#222', a: 'middle' });
      sub.forEach(function (s, j) { b += T(x + S / 2, y + S + 25 + j * 9.5, s, { fs: 7.3, c: '#555', a: 'middle' }); });
    }
    panel(0, 'Luz blanca', ['placas blanquecinas,', 'levemente elevadas'], function (x, y) {
      var s = '<rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="#e5806e"/>';
      for (var i = 0; i < 34; i++) s += '<path d="' + blob(R, x + R() * S, y + R() * S, 4 + R() * 4, 1, .5) + '" fill="#ee9483" opacity=".75"/>';
      [[24, 26, 8], [62, 20, 6], [74, 52, 9], [36, 62, 7], [58, 80, 6], [16, 84, 5], [86, 84, 5], [12, 46, 4], [46, 40, 4]].forEach(function (q) {
        var d = blob(R, x + q[0], y + q[1], q[2], .8, .55);
        s += '<path d="' + d + '" fill="#c96656" opacity=".45" transform="translate(.8,1.4)"/><path d="' + d + '" fill="#f6e6dc" stroke="#fff7f1" stroke-width=".8"/>';
      });
      return s;
    });
    panel(1, 'NBI', ['parches claros en mosaico', '(patrón parcheado)'], function (x, y) {
      var s = '<rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="#6f5136"/>';
      for (var i = 0; i < 40; i++) s += '<path d="' + blob(R, x + R() * S, y + R() * S, 3 + R() * 3, 1, .5) + '" fill="#86623f" opacity=".8"/>';
      [[22, 24, 9], [50, 16, 6], [78, 26, 8], [30, 50, 8], [62, 46, 10], [88, 58, 6], [18, 76, 7], [46, 78, 9], [74, 84, 7], [8, 50, 5], [42, 34, 4], [64, 68, 4.5], [90, 8, 5]].forEach(function (q) { s += '<path d="' + blob(R, x + q[0], y + q[1], q[2], .85, .6) + '" fill="#bfc9a8" stroke="#dfe8cf" stroke-width=".8"/>'; });
      return s;
    });
    // giros epiteliales (patrón túbulo-velloso); con LBC: borde azul claro
    var quad = function (g, t) { var u = 1 - t; return [u * u * g[0] + 2 * u * t * g[2] + t * t * g[4], u * u * g[1] + 2 * u * t * g[3] + t * t * g[5]]; };
    function gyri(x, y, G, wd, lbcOf) {
      var s = '<rect x="' + x + '" y="' + y + '" width="' + S + '" height="' + S + '" fill="#9a6a52"/>';
      G.forEach(function (g) { var d = 'M' + f1(x + g[0]) + ' ' + f1(y + g[1]) + ' Q' + f1(x + g[2]) + ' ' + f1(y + g[3]) + ' ' + f1(x + g[4]) + ' ' + f1(y + g[5]); s += '<path d="' + d + '" fill="none" stroke="#7b4a36" stroke-width="' + f1(wd + 3.4) + '" stroke-linecap="round"/>'; });
      G.forEach(function (g) {
        var d = 'M' + f1(x + g[0]) + ' ' + f1(y + g[1]) + ' Q' + f1(x + g[2]) + ' ' + f1(y + g[3]) + ' ' + f1(x + g[4]) + ' ' + f1(y + g[5]);
        if (lbcOf(g)) s += '<path d="' + d + '" fill="none" stroke="#7fdcee" stroke-width="' + f1(wd + 3) + '" stroke-linecap="round"/>';
        s += '<path d="' + d + '" fill="none" stroke="#e8cdb5" stroke-width="' + f1(wd) + '" stroke-linecap="round"/>';
      });
      return s;
    }
    var GC_ = [], r, c;
    for (r = 0; r < 9; r++) { var xx = -6 - R() * 12; while (xx < S + 4) { var hl = 8 + R() * 9, cy0 = (r + .5) * 11 + (R() - .5) * 2, bend = (R() < .5 ? -1 : 1) * (4 + R() * 6); GC_.push([xx, cy0 + (R() - .5) * 3, xx + hl, cy0 + bend, xx + 2 * hl, cy0 + (R() - .5) * 3]); xx += 2 * hl + 6 + R() * 3; } }
    panel(2, 'NBI + magnificación', ['patrón túbulo-velloso', 'con crestas azul claro'], function (x, y) {
      return gyri(x, y, GC_, 4.4, function (g) { return g[2] + g[3] * 1.2 > 92; }) + '<rect x="' + (x + 50) + '" y="' + (y + 50) + '" width="36" height="36" rx="2" fill="none" stroke="#fff" stroke-width="1.3"/>';
    });
    var GD = [[-8, 16, 20, 4, 44, 14], [54, 18, 76, 30, 104, 16], [-8, 46, 12, 58, 32, 46], [42, 44, 56, 34, 72, 46], [82, 46, 92, 56, 104, 44], [-8, 76, 18, 64, 46, 74], [56, 78, 80, 88, 104, 74], [-8, 104, 22, 94, 50, 104], [60, 104, 82, 96, 104, 104]];
    var wos = quad(GD[5], .72), lbcP = quad(GD[3], .5);
    panel(3, 'Detalle: LBC y WOS', ['LBC: fina línea azul en el borde', 'WOS: sustancia blanca opaca'], function (x, y) {
      var s = gyri(x, y, GD, 15, function () { return true; });
      [[wos[0], wos[1], 7.5], [88, 49, 5]].forEach(function (q, i) { s += '<path d="' + blob(rnd(3 + i), x + q[0], y + q[1], q[2] + 2, .6, .4) + '" fill="#ffffff" opacity=".55"/><path d="' + blob(rnd(7 + i), x + q[0], y + q[1], q[2], .55, .45) + '" fill="#ffffff"/>'; });
      return s;
    });
    var xd = X(3), yd = Y;
    var arrow = function (x1, y1, x2, y2) { var a = Math.atan2(y2 - y1, x2 - x1), h = 5; return '<line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2 - Math.cos(a) * 3) + '" y2="' + f1(y2 - Math.sin(a) * 3) + '" stroke="#fff" stroke-width="3"/><line x1="' + f1(x1) + '" y1="' + f1(y1) + '" x2="' + f1(x2 - Math.cos(a) * 3) + '" y2="' + f1(y2 - Math.sin(a) * 3) + '" stroke="#1d1d1d" stroke-width="1.2"/><path d="M' + f1(x2) + ' ' + f1(y2) + ' L' + f1(x2 - h * Math.cos(a - .42)) + ' ' + f1(y2 - h * Math.sin(a - .42)) + ' L' + f1(x2 - h * Math.cos(a + .42)) + ' ' + f1(y2 - h * Math.sin(a + .42)) + ' Z" fill="#1d1d1d" stroke="#fff" stroke-width=".6"/>'; };
    var tag = function (x, y, t, c) { return '<rect x="' + f1(x - 14) + '" y="' + f1(y - 8.5) + '" width="28" height="12" rx="3" fill="#fff" stroke="#333" stroke-width=".5"/>' + T(x, y, t, { fs: 8, w: 700, c: c, a: 'middle' }); };
    b += '<g clip-path="url(#ms3)">' + arrow(xd + 70, yd + 61, xd + lbcP[0] + 4, yd + lbcP[1] + 9.5) + tag(xd + 76, yd + 65, 'LBC', '#0b6f86') + arrow(xd + 54, yd + 90, xd + wos[0] + 5, yd + wos[1] + 4) + tag(xd + 66, yd + 92, 'WOS', '#444') + '</g>';
    // conector C → D (zoom)
    var xc = X(2);
    b += '<path d="M' + (xc + 86) + ' ' + (yd + 50) + ' L' + xd + ' ' + yd + ' M' + (xc + 86) + ' ' + (yd + 86) + ' L' + xd + ' ' + (yd + S) + '" stroke="#9aa3ad" stroke-width=".7" stroke-dasharray="2.5 2"/>';
    return uri(wrap(8 + 4 * S + 3 * gap + 8, Y + S + 46, b, defs));
  })();

  // ---------- reemplazo en EndoAtlas (solo versión pública) ----------
  var E = EndoAtlas.emura = EndoAtlas.emura || {};
  E.figs = [{ src: emuraFig, cap: 'Fotodocumentación sistemática de 28 áreas (SACE): visión directa (1–19, 27–28) y retroflexión (20–26); colores por región. Punto lleno: pared anterior o curvatura; punto de borde punteado: pared posterior. Esquema propio (EndoInforme). Basado en: Emura F, et al. Dig Endosc 2020;32:168-79; Yao K. Ann Gastroenterol 2013;26:11-22 (SSS).' }];
  if (E.rows) E.rows = E.rows.map(function (r) { var n = parseInt(r[0], 10); return [r[0], r[1], AR[n] ? emuraThumb(n) : '']; });
  E.rowsCap = 'Miniaturas: esquemas propios (EndoInforme) con el área resaltada. Texto adaptado del documento de posición WEO (Emura F, et al. Dig Endosc 2020;32:168-79).';
  (EndoAtlas.kimura = EndoAtlas.kimura || {}).figs = [
    { src: kimuraFig, cap: 'Extensión del borde atrófico (línea roja) según Kimura-Takemoto: tipos cerrados C-1 a C-3 y abiertos O-1 a O-3. En pálido, la mucosa atrófica; la línea de puntos marca el nivel del ángulo. Esquema propio (EndoInforme). Basado en: Kimura K, Takemoto T. Endoscopy 1969;1:87-97.' },
    { src: kimuraEndo, cap: 'Cómo se ve el borde atrófico con luz blanca: mucosa atrófica pálida y delgada, con vasos submucosos visibles, frente a mucosa no atrófica rojiza y lisa; el borde combina cambio de color y de nivel. Esquema propio (EndoInforme).' }];
  (EndoAtlas.eggim = EndoAtlas.eggim || {}).figs = [
    { src: eggimFig, cap: 'EGGIM: 5 territorios (antro curvatura menor y mayor, incisura, cuerpo curvatura menor y mayor), cada uno 0 (sin MI), 1 (≤ 30 %) o 2 (> 30 %); total 0–10, alto riesgo ≥ 5. Esquema propio (EndoInforme). Basado en: Pimentel-Nunes P, et al. Endoscopy 2016;48:723-30.' },
    { src: miSigns, cap: 'Signos de metaplasia intestinal. A luz blanca: placas blanquecinas; B NBI: patrón parcheado; C NBI con magnificación: crestas azul claro (LBC); D detalle de LBC y sustancia blanca opaca (WOS). Esquema propio (EndoInforme). Basado en: Uedo N, et al. Endoscopy 2006;38:819-24.' }];
})();
