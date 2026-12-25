// Motor del mapa con relieve: calcula una superficie (altura por píxel) y la ilumina. Sin librerías, sin imágenes, sin internet.
// Misma geometría y mismas coordenadas que features/mapa.js (GEO), así los puntos ya guardados caen en el mismo lugar.
var Relieve = (function () {
  var MM = 1 / 3.6; // 1 unidad del mapa ≈ 3,6mm (colon ~5cm de ancho, estómago ~25cm de alto)
  var G = {
    eso: 'M51 2 C51 24 52 44 56.5 64',
    sto: 'M52.5 63 C47 54 31 52 24 62 C17 72 18.5 91 24 105 C30 121 43 130 59 129 C75 128 88 119 95.5 106 L100 104.4 L99 95.6 C90 99 78 103.5 68 103 C60 102.5 58 96 59 88 C60 79 61.5 71 61 63 Z',
    may: 'M52.5 63 C47 54 31 52 24 62 C17 72 18.5 91 24 105 C30 121 43 130 59 129 C75 128 88 119 95.5 106 L100 104.4',
    men: 'M61 63 C61.5 71 60 79 59 88 C58 96 60 102.5 68 103 C78 103.5 90 99 99 95.6',
    duo: 'M98 100.6 C106 93 115 95 116 106 C117 119 116 129 108 138 C102 144 92 144 85 140',
    col: 'M29 113 L29 38 C29 33 33 29 40 29 C52 29 58 38 70 38 C84 38 92 17 102 17 C107 17 110 21 110 29 L110 90 C110 104 98 101 88 104 C77 107.5 80 119 68 122.5 C67.6 130 67.5 138 67.4 145',
    app: 'M32 120 C37 128 36 134 31.5 138.5', ile: 'M55 98.6 C48 98 44 101 36.5 106.5'
  };
  var VISTA = { eda: [-35, -5, 170, 157], colono: [-14, -5, 170, 157] };
  // ---- utilidades ----
  // Recorre el contorno a pasos iguales. Cálculo propio: getPointAtLength del navegador tardaba ~0,7 s al abrir. Solo M, L, C y Z absolutos.
  function tramos(d) {
    var t = d.match(/[MLCZ]|-?[\d.]+/g), P = [], c = '', i = 0, x = 0, y = 0, x0 = 0, y0 = 0, n = function () { return +t[i++]; };
    var va = function (a, b) { var u = P[P.length - 1]; P.push([a, b, u ? u[2] + Math.hypot(a - u[0], b - u[1]) : 0]); x = a; y = b; };
    while (i < t.length) {
      if (/[MLCZ]/.test(t[i])) c = t[i++];
      if (c === 'Z') { va(x0, y0); c = ''; } else if (c === 'C') { var X = x, Y = y, a = n(), b = n(), e = n(), f = n(), g = n(), h = n(); for (var k = 1; k <= 60; k++) { var v = k / 60, u = 1 - v; va(u * u * u * X + 3 * u * u * v * a + 3 * u * v * v * e + v * v * v * g, u * u * u * Y + 3 * u * u * v * b + 3 * u * v * v * f + v * v * v * h); } } else { va(n(), n()); if (c === 'M') { x0 = x; y0 = y; c = 'L'; } }
    }
    return P;
  }
  function puntos(d, paso, flip, suave) {
    var T = tramos(d), L = T[T.length - 1][2], n = Math.ceil(L / paso), o = [], i;
    var en = function (s) { var a = 0, b = T.length - 1; while (b - a > 1) { var m = (a + b) >> 1; if (T[m][2] <= s) a = m; else b = m; } var A = T[a], B = T[b], f = B[2] > A[2] ? (s - A[2]) / (B[2] - A[2]) : 0; return { x: A[0] + (B[0] - A[0]) * f, y: A[1] + (B[1] - A[1]) * f }; };
    for (i = 0; i <= n; i++) { var s = L * i / n, p = en(s), a = en(Math.max(0, s - .6)), b = en(Math.min(L, s + .6)), tx = b.x - a.x, ty = b.y - a.y, q = Math.sqrt(tx * tx + ty * ty) || 1; if (flip) tx = -tx; tx /= q; ty /= q; o.push({ x: flip ? 130 - p.x : p.x, y: p.y, tx: tx, ty: ty, s: s }); }
    if (suave) { // redondea las esquinas y recalcula dirección, largo y curvatura
      for (var v = 0; v < suave; v++) { var c = o.map(function (p) { return [p.x, p.y]; }); for (i = 1; i < n; i++) { o[i].x = (c[i - 1][0] + 2 * c[i][0] + c[i + 1][0]) / 4; o[i].y = (c[i - 1][1] + 2 * c[i][1] + c[i + 1][1]) / 4; } }
      L = 0; for (i = 0; i <= n; i++) { if (i) L += Math.hypot(o[i].x - o[i - 1].x, o[i].y - o[i - 1].y); o[i].s = L; var A = o[Math.max(0, i - 2)], B = o[Math.min(n, i + 2)], qq = Math.hypot(B.x - A.x, B.y - A.y); o[i].tx = (B.x - A.x) / qq; o[i].ty = (B.y - A.y) / qq; }
      for (i = 0; i <= n; i++) { var A2 = o[Math.max(0, i - 2)], B2 = o[Math.min(n, i + 2)]; o[i].c = (A2.tx * B2.ty - A2.ty * B2.tx) / (B2.s - A2.s); }
    }
    o.L = L; return o;
  }
  var PERM = new Float32Array(65536); (function () { var s = 7; for (var i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; PERM[i] = s / 2147483647; } })();
  function ruido(x, y) { var xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); xi &= 255; yi &= 255; var x1 = (xi + 1) & 255, a = yi << 8, b = ((yi + 1) & 255) << 8, p = PERM[a + xi], q = PERM[b + xi]; p += (PERM[a + x1] - p) * u; q += (PERM[b + x1] - q) * u; return p + (q - p) * v; }
  function sm(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function smax(a, b, k) { var h = k - Math.abs(a - b); return h > 0 ? Math.max(a, b) + h * h / (4 * k) : Math.max(a, b); }
  function gauss(x, w) { x /= w; return Math.exp(-x * x); }
  function pliegue(u) { u = 2 * Math.abs(u - Math.round(u)); return 1 - Math.pow(u, 2.3); } // lomo redondo (1) con surco fino (0)
  function rnd(i) { var x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }
  function caja(a, w, h, r) { // desenfoque de caja en dos pasadas (Safari no tiene ctx.filter)
    r = Math.max(1, Math.round(r)); var t = new Float32Array(a.length), x, y, s, n = 2 * r + 1;
    for (y = 0; y < h; y++) { var o = y * w; s = a[o] * r; for (x = 0; x < r; x++) s += a[o + Math.min(w - 1, x)]; for (x = 0; x < w; x++) { s += a[o + Math.min(w - 1, x + r)]; t[o + x] = s / n; s -= a[o + Math.max(0, x - r)]; } }
    var c = new Float64Array(w), z = new Float32Array(a.length);
    for (x = 0; x < w; x++) c[x] = t[x] * r;
    for (y = 0; y < r; y++) for (x = 0; x < w; x++) c[x] += t[Math.min(h - 1, y) * w + x];
    for (y = 0; y < h; y++) { var A = Math.min(h - 1, y + r) * w, B = Math.max(0, y - r) * w, O = y * w; for (x = 0; x < w; x++) { c[x] += t[A + x]; z[O + x] = c[x] / n; c[x] -= t[B + x]; } }
    return z;
  }
  // ---- geometría ----
  var TUB = null, EST = null;
  function radCol(s, L, inn) { // ciego más ancho, haustras, recto liso y canal anal más angosto
    var f = 1 - sm(L - 27, L - 21, s), b = Math.pow(Math.pow(Math.sin(Math.PI * s / 6), 2) + .012, .3) * (1 - .8 * sm(.05, .45, inn || 0));
    return 5.7 + b * 1.25 * f + (1 - f) * .9 + 2.5 * (1 - sm(5, 13, s)) - 2.6 * sm(L - 7, L, s);
  }
  function tubos() {
    if (TUB) return TUB;
    TUB = {
      eso: { P: puntos(G.eso, .4, true, 4), r: function (s, L) { return 4.1 - .5 * gauss(s - L + 6, 3); }, t: 1 },
      duo: { P: puntos(G.duo, .4, true, 60), r: function (s, L, inn) { return 2 + 3.3 * sm(1.2, 8, s) - 1.2 * sm(13, 20, s) - .45 * sm(.1, .8, inn || 0) * sm(4, 9, s) * (1 - sm(14, 20, s)); }, t: 1 },
      col: { P: puntos(G.col, .4, false, 190), r: radCol, t: 1.15 },
      app: { P: puntos(G.app, .4, false, 4), r: function () { return 1.1; }, t: .7 },
      ile: { P: puntos(G.ile, .4, false, 4), r: function (s, L) { return 2.7 - 1.3 * sm(L - 6, L - 2, s); }, t: .9 }
    };
    return TUB;
  }
  function estomago() { // distancias al borde y a cada curvatura, en grilla de media unidad (suavizada al leer)
    if (EST) return EST;
    var B = puntos(G.sto, .6, true), A = puntos(G.may, .7, true), M = puntos(G.men, .7, true), x0 = 14, y0 = 40, w = 220, h = 200, pa = .5, sd = new Float32Array(w * h), v = new Float32Array(w * h);
    var dm = function (P, x, y) { var m = 1e9; for (var i = 1; i < P.length; i++) { var A = P[i - 1], B = P[i], ex = B.x - A.x, ey = B.y - A.y, l2 = ex * ex + ey * ey, t = l2 ? ((x - A.x) * ex + (y - A.y) * ey) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; var a = A.x + ex * t - x, b = A.y + ey * t - y, d = a * a + b * b; if (d < m) m = d; } return Math.sqrt(m); }; // a la línea, no a sus puntos: borde sin dientes
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
      var x = x0 + i * pa, y = y0 + j * pa, inn = false;
      for (var k = 0, q = B.length - 1; k < B.length; q = k++) if ((B[k].y > y) !== (B[q].y > y) && x < (B[q].x - B[k].x) * (y - B[k].y) / (B[q].y - B[k].y) + B[k].x) inn = !inn;
      var a = dm(A, x, y), b = dm(M, x, y); sd[j * w + i] = (inn ? 1 : -1) * dm(B, x, y); v[j * w + i] = b / (a + b + .001);
    }
    EST = { x0: x0, y0: y0, w: w, h: h, p: pa, sd: sd, v: v }; return EST;
  }
  function leer(E, a, x, y) { // B-spline cuadrática: sin quiebres en las luces
    var u = (x - E.x0) / E.p, v = (y - E.y0) / E.p, i = Math.round(u), j = Math.round(v); if (i < 1 || j < 1 || i > E.w - 2 || j > E.h - 2) return -99;
    var f = u - i, g = v - j, a0 = .5 * (.5 - f) * (.5 - f), a1 = .75 - f * f, a2 = .5 * (.5 + f) * (.5 + f), o = j * E.w + i, w = E.w;
    return .5 * (.5 - g) * (.5 - g) * (a[o - w - 1] * a0 + a[o - w] * a1 + a[o - w + 1] * a2) + (.75 - g * g) * (a[o - 1] * a0 + a[o] * a1 + a[o + 1] * a2) + .5 * (.5 + g) * (.5 + g) * (a[o + w - 1] * a0 + a[o + w] * a1 + a[o + w + 1] * a2);
  }
  // ---- vasos submucosos (tinte) ----
  function vasos(kind, V, W, H, k, les) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'); x.setTransform(k, 0, 0, k, -V[0] * k, -V[1] * k); x.lineCap = 'round'; x.lineJoin = 'round';
    var n = 0, rama = function (px, py, an, len, g, niv) {
      x.beginPath(); x.moveTo(px, py); var pasos = 5;
      for (var i = 0; i < pasos; i++) { an += (rnd(++n) - .5) * .75; px += Math.cos(an) * len / pasos; py += Math.sin(an) * len / pasos; x.lineTo(px, py); if (niv > 0 && i > 0 && rnd(++n) > .45) { var qx = px, qy = py; hijos.push([qx, qy, an + (rnd(++n) > .5 ? 1 : -1) * (.5 + rnd(++n) * .6), len * .6, g * .62, niv - 1]); } }
      x.lineWidth = g; x.stroke();
    }, hijos = [];
    var T = tubos(); x.strokeStyle = 'rgb(255,0,0)';
    if (kind === 'colono') T.col.P.forEach(function (p, i) { if (i % 9) return; var o = (rnd(i) - .5) * 9, a = Math.atan2(p.ty, p.tx) + (rnd(i + 50) - .5) * 2.6 + (i % 2 ? Math.PI : 0); hijos.push([p.x - p.ty * o, p.y + p.tx * o, a, 5.5, .25, 3]); });
    else {
      T.eso.P.forEach(function (p, i) { if (i % 8) return; var o = (rnd(i) - .5) * 6; hijos.push([p.x - p.ty * o, p.y + p.tx * o, Math.atan2(p.ty, p.tx) + (i % 2 ? Math.PI : 0), 6, .16, 1]); });
      for (var i = 0; i < 26; i++) hijos.push([31 + rnd(i) * 40, 98 + rnd(i + 30) * 28, rnd(i + 60) * 6.3, 4, .15, 2]);
    }
    var tope = 0; while (hijos.length && tope++ < 9000) rama.apply(null, hijos.shift());
    // angiodisplasias: ovillo de vasos en helecho
    x.strokeStyle = 'rgb(0,255,0)';
    les.forEach(function (l) { if (l.t !== 'angio') return; n = 900 + l.n * 31; var r = Math.max(l.mm, 3) * MM / 2; for (var i = 0; i < 9; i++) hijos.push([l.x, l.y, i * .698 + rnd(i + l.n), r * .95, r * .085, 2]); while (hijos.length) rama.apply(null, hijos.shift()); });
    return x.getImageData(0, 0, W, H).data;
  }
  // ---- dibujo ----
  var TONO = { eso: [236, 176, 160], sto: [226, 124, 110], ant: [234, 144, 126], duo: [234, 160, 130], col: [236, 150, 126], ile: [234, 164, 132] };
  function dibujar(cv, kind, V, W, H, les, o) {
    o = o || {}; var k = W / V[2], oi = o.ox || 0, oj = o.oy || 0, vw = o.vw || V[2], tapa = !!o.tapa, fo = o.fondo, N = W * H, T = tubos(), i, j, q, x, y, est = o.estilo || 'relieve', atlas = est === 'atlas', cris = est === 'cristal', papel = !!o.papel && est === 'relieve', hoja = !!o.papel;
    var sd = new Float32Array(N).fill(-99), S = new Float32Array(N), F = new Float32Array(N), D2 = new Float32Array(N).fill(1e9), org = new Uint8Array(N), gr = new Float32Array(N).fill(1);
    var tubo = function (key, id) {
      var t = T[key], P = t.P, L = P.L, R = key === 'col' ? 11 : 7.5, M = new Float32Array(N).fill(1e9), s1 = new Float32Array(N), f1 = new Float32Array(N), cap = new Uint8Array(N), kc = new Float32Array(N), ix = new Int16Array(N), n = P.length - 1;
      for (var a = 0; a <= n; a++) {
        var p = P[a], X0 = Math.max(0, Math.floor((p.x - R - V[0]) * k)), X1 = Math.min(W - 1, Math.ceil((p.x + R - V[0]) * k)), Y0 = Math.max(0, Math.floor((p.y - R - V[1]) * k)), Y1 = Math.min(H - 1, Math.ceil((p.y + R - V[1]) * k));
        for (var yy = Y0; yy <= Y1; yy++) { var dy = (yy + .5) / k + V[1] - p.y, oo = yy * W; for (var xx = X0; xx <= X1; xx++) { var dx = (xx + .5) / k + V[0] - p.x, d = dx * dx + dy * dy; if (d < M[oo + xx]) { M[oo + xx] = d; ix[oo + xx] = a; } } }
      }
      for (var c = 0; c < N; c++) {
        if (M[c] > 1e8) continue; var u = ix[c], A = P[u], xc = (c % W + .5) / k + V[0], yc = (Math.floor(c / W) + .5) / k + V[1], ta = (xc - A.x) * A.tx + (yc - A.y) * A.ty, Q = P[ta > 0 ? u + 1 : u - 1], f = 0; // pie exacto sobre el eje, entre dos puntos: sin escalones en las curvas
        if (!Q) { cap[c] = 1; Q = A; } else { var tb = (xc - Q.x) * Q.tx + (yc - Q.y) * Q.ty; f = ta === tb ? 0 : ta / (ta - tb); f = f < 0 ? 0 : f > 1 ? 1 : f; }
        var qx = xc - A.x - (Q.x - A.x) * f, qy = yc - A.y - (Q.y - A.y) * f, ux = A.tx + (Q.tx - A.tx) * f, uy = A.ty + (Q.ty - A.ty) * f; s1[c] = A.s + (Q.s - A.s) * f + (cap[c] ? ta : 0); f1[c] = qy * ux - qx * uy; kc[c] = (A.c + (Q.c - A.c) * f) * f1[c];
        var ss = Math.max(0, Math.min(L, s1[c])), r = t.r(ss, L, kc[c]), di = cap[c] ? Math.sqrt(M[c]) : Math.abs(f1[c]), e = di < r ? r * (1 - di * di / (r * r)) / 2 : r - di; if (e > sd[c]) { org[c] = id; S[c] = ss; F[c] = f1[c] / r; gr[c] = t.t; } sd[c] = sd[c] < -50 ? e : smax(sd[c], e, 1.2);
      }
    };
    var E = null, pw = papel ? .55 : 1;
    if (kind === 'eda') {
      E = estomago(); tubo('eso', 1); tubo('duo', 2);
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) { x = (i + .5) / k + V[0]; y = (j + .5) / k + V[1]; if (x < 20 || x > 118 || y < 46 || y > 136) continue; q = j * W + i; var e = leer(E, E.sd, x, y); if (e < -8) continue; var pdx = x - 30.5, pdy = y - 100; e -= 3.1 * Math.exp(-(pdx * pdx) / 7); if (e > sd[q]) { org[q] = 3; } sd[q] = sd[q] < -50 ? e : smax(sd[q], e, 2.6); }
    } else { tubo('ile', 5); tubo('app', 6); tubo('col', 4); }
    // pliegues gástricos: lomos redondeados con surco fino. Devuelve altura, brillo, cuerpo (1) o antro (0) y trama
    var gastrica = function (x, y, d, n1) {
      var v = leer(E, E.v, x, y), an = 1 - sm(-1, 1, (62 - x) / 9 + (y - 96) / 26);
      // pocos pliegues, anchos y redondos (los eligió Lucho); se apagan junto al cardias, donde se juntarían en punta
      var on = ruido(x * .06 + 3, y * .06 + 8) - .5, o2 = ruido(x * .17, y * .17 + 20) - .5;
      var fr = v * 6.2 + on * 1.5 + o2 * .35, u = Math.abs(fr - Math.round(fr)) * 2, rg = .5 + .5 * Math.cos(3.1416 * u);
      var dc = Math.hypot(x - 74, y - 61), dk = Math.hypot(x - 88, y - 72);
      var am = sm(.05, .3, v) * sm(.2, 4, d) * (.06 + .94 * an) * sm(3, 17, dc) * (1 - .8 * Math.exp(-dk * dk / 60));
      return [1.9 * am * rg * pw, am * (rg - .5) * .16, an, v * 44 + on * 5];
    };
    var vs = papel ? null : vasos(kind, V, W, H, k, les), va = papel && les.some(function (l) { return l.t === 'angio'; }) ? vasos(kind, V, W, H, k, les) : vs;
    var h = new Float32Array(N), C = new Float32Array(N * 3), br = new Float32Array(N), tr = atlas ? new Float32Array(N) : null, lm = cris ? new Float32Array(N) : null, Lc = T.col.P.L;
    for (j = 0; j < H; j++) for (i = 0; i < W; i++) {
      q = j * W + i; var d = sd[q], t = gr[q]; if (d < -t - .6) continue; x = (i + .5) / k + V[0]; y = (j + .5) / k + V[1];
      var id = org[q], s = S[q], f = F[q], c = TONO.sto, c2 = null, m = 0, z = 0, n1 = ruido(x * .35 + 9, y * .35 + 3), n2 = ruido(x * 1.3, y * 1.3 + 40), n3 = ruido(x * 4.1 + 7, y * 4.1), n4 = ruido(x * 9.3, y * 9.3 + 11);
      if (d > 0) {
        if (tr) tr[q] = s; z = -3.3 * (1 - Math.exp(-d / 2.4)) * pw; var en = sm(.1, 1.6, d);
        if (id === 1) { c = TONO.eso; var zz = 59.4 + 1.5 * Math.abs(((x / 2.6) % 1 + 1) % 1 - .5) * 2 + (n2 - .5) * 1.2; if (y > zz) { c = TONO.sto; z += .12; } z += pliegue(f * 2.1 + .5 + (ruido(s * .11, 5) - .5) * .7 + (n1 - .5) * .25) * .62 * en * pw * (1 - .5 * f * f); if (y > 56) { var we = sm(60, 67, y); if (we > 0) { var zg = gastrica(x, y, d, n1); z += (zg[0] - 3.3 * (1 - Math.exp(-d / 2.4)) * pw - z) * we; br[q] = zg[1] * we; } } }
        else if (id === 2) { // píloro, bulbo liso, pliegues de Kerckring
          c = TONO.duo; m = sm(17, 21, s); if (m > 0) { var pk = s / 2.15 + (ruido(s * .4, 3) - .5) * .8 + f * f * .3 + (n1 - .5) * .35, kp = Math.round(pk), ku = Math.abs(pk - kp) * 2.15; z += m * en * pw * 1.05 * gauss(ku, .5) * (1 - .75 * sm(.1, 1, (rnd(kp) > .5 ? f : -f) * (.6 + rnd(kp + 40)))); br[q] = m * .1 * gauss(ku, .35); }
          if (s < 5) { c2 = TONO.ant; m = 1 - s / 5; }
          var pa = Math.hypot(x - 15.9, (y - 119) * .85); if (pa < 3) { var pq = 1 - sm(1.1, 2.2, pa); z += (-3.3 * (1 - Math.exp(-d / 2.4)) * pw - z) * pq + 1.15 * gauss(pa, .95) * pw - .7 * gauss(pa, .26) * pw; br[q] = br[q] * (1 - pq) - .35 * gauss(pa, .26); c2 = [232, 128, 112]; m = .7 * pq; } // papila mayor
        } else if (id === 3) { // estómago: pliegues que siguen las curvaturas y se borran hacia el antro
          var ga2 = gastrica(x, y, d, n1), an = ga2[2]; if (tr) tr[q] = ga2[3]; z += ga2[0]; br[q] = ga2[1]; c2 = TONO.ant; m = 1 - an; z += (Math.abs(n3 - .5) - .2) * Math.min(.07, .007 * k) * (papel ? 0 : 1);
        } else if (id === 4) { // colon: pliegues semilunares, válvulas de Houston, válvula ileocecal
          c = TONO.col; var fa = 1 - sm(Lc - 27, Lc - 21, s), kk = Math.round(s / 6), bz = kk * 6, side = kk % 3 - 1, cu = (1 - f * f) * .9 * (kk % 2 ? 1 : -.7);
          var ds = s - bz - cu + (n1 - .5) * .7, wA = side === 0 ? .55 + .45 * f * f : sm(-.75, .9, f * side) * 1.15; z += fa * pw * 2.1 * wA * gauss(ds, .66) * sm(0, .8, d) * (kk > 1 ? 1 : .45); br[q] = -.1 * fa * gauss(ds - 1.3, .7);
          if (fa < 1) [[21.5, 1], [16.5, -1], [12, 1]].forEach(function (hv) { z += 1.7 * pw * gauss(s - Lc + hv[0] + f * f * .8, .7) * sm(-.35, .6, f * hv[1]); });
          var vi = Math.hypot((x - 35.4) * .8 + (y - 107) * .5, ((y - 107) * .85 - (x - 35.4) * .5) * 1.7); if (vi < 4.5) { z += 1.7 * gauss(vi - 1.5, .75) * pw; br[q] -= .25 * gauss(vi, .7); }
          var ap = Math.hypot(x - 31.6, y - 119.4); if (ap < 3) { z += .55 * gauss(ap - 1.2, .5) * pw; br[q] -= .4 * gauss(ap, .7); }
          c2 = [228, 120, 104]; m = sm(Lc - 9, Lc - 2, s);
        } else { c = TONO.ile; z += id === 5 ? .22 * Math.cos(s * 3.6 + f * f) * en * pw : 0; }
        z += ((n2 - .5) * (est === 'relieve' ? .055 : .1) + (n4 - .5) * Math.min(est === 'relieve' ? .012 : .03, .0012 * k)) * (papel ? .2 : 1);
      } else { z = .34 * Math.sqrt(Math.max(0, 1 - Math.pow(-d / t * 2 - 1, 2))); }
      var r = c[0], g = c[1], b = c[2]; if (c2) { r += (c2[0] - r) * m; g += (c2[1] - g) * m; b += (c2[2] - b) * m; }
      var tv = 1 + (n1 - .5) * .13 + (n3 - .5) * .05; r *= tv; g *= tv * (1 + (n2 - .5) * .06); b *= tv;
      if (vs && d > 0) { var a1 = vs[q * 4 + 3] / 255 * (vs[q * 4] / 255); if (a1 > 0) { a1 *= .34; r += (176 - r) * a1; g += (52 - g) * a1; b += (62 - b) * a1; } }
      if (d > 0 && d * k < 1) { var bl = 1 - d * k; r += (255 - r) * bl; g += (226 - g) * bl; b += (208 - b) * bl; }
      if (d <= 0) { var w = -d / t, mz = sm(.2, .52, w); r = 255 + (226 - 255) * mz; g = 226 + (132 - 226) * mz; b = 208 + (120 - 208) * mz; mz = sm(.62, 1, w); r += (150 - r) * mz; g += (62 - g) * mz; b += (66 - b) * mz; } // corte de la pared: mucosa clara, músculo y serosa
      h[q] = z; C[q * 3] = r; C[q * 3 + 1] = g; C[q * 3 + 2] = b;
    }
    // lesiones: modifican la altura y el color de la mucosa
    var som = new Float32Array(N), bor = papel || atlas ? new Float32Array(N) : null;
    les.forEach(function (l) { lesion(l, { V: V, W: W, H: H, k: k, sd: sd, S: S, F: F, org: org, h: h, C: C, som: som, bor: bor, br: br, va: va, papel: papel, lm: lm }); });
    if (va) for (q = 0; q < N; q++) { var ga = va[q * 4 + 1]; if (ga && sd[q] > 0) { ga = ga / 255 * va[q * 4 + 3] / 255; if (lm && ga > lm[q]) lm[q] = ga; C[q * 3] += (190 - C[q * 3]) * ga; C[q * 3 + 1] += (18 - C[q * 3 + 1]) * ga; C[q * 3 + 2] += (30 - C[q * 3 + 2]) * ga; h[q] += ga * .12; } }
    // luz
    var hb = caja(caja(h, W, H, k * .9), W, H, k * .9), hg = est === 'relieve' ? caja(caja(h, W, H, k * .32), W, H, k * .32) : null, mk = new Float32Array(N), lg = lm ? caja(caja(lm, W, H, k * .9), W, H, k * .9) : null, ctx = cv.getContext('2d'); cv.width = W; cv.height = H;
    for (q = 0; q < N; q++) mk[q] = sd[q] > -99 ? sm(-gr[q] - .5 / k, -gr[q] + .5 / k, sd[q]) : 0;
    var sh = papel || cris || hoja ? null : caja(caja(mk, W, H, k * 1.3), W, H, k * 1.3), im = ctx.createImageData(W, H), px = im.data, Lx = -.46, Ly = -.62, Lz = .64, Hx = -.27, Hy = -.36, Hz = .893, off = Math.round(k * 1.6), oc = Math.round(k * .8);
    for (j = 0; j < H; j++) for (i = 0; i < W; i++) {
      q = j * W + i; var A = mk[q], p4 = q * 4; if (tapa && A < 1) continue;
      if (A <= 0) { if (sh) { var so = sh[j >= off ? q - off * W : i]; if (so > .003) { px[p4] = 92; px[p4 + 1] = 40; px[p4 + 2] = 44; px[p4 + 3] = so * (atlas ? 40 : 84); } } continue; }
      var l1 = i ? q - 1 : q, l2 = i < W - 1 ? q + 1 : q, u1 = j ? q - W : q, u2 = j < H - 1 ? q + W : q, gx = (h[l2] - h[l1]) * k / 2, gy = (h[u2] - h[u1]) * k / 2; if (gx > 3) gx = 3; else if (gx < -3) gx = -3; if (gy > 3) gy = 3; else if (gy < -3) gy = -3;
      var nl = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * nl, ny = -gy * nl, df = nx * Lx + ny * Ly + nl * Lz, wr = (df + .35) / 1.35; if (wr < 0) wr = 0;
      var ao = 1 - .34 * Math.max(0, Math.min(1.6, hb[q] - h[q])), ex = (1 + br[q]) * (1 - som[q]), li = (.4 + .92 * wr) * ao * ex, sp = nx * Hx + ny * Hy + nl * Hz; sp = sp > 0 ? Math.pow(sp, 46) * .42 + Math.pow(sp, 9) * .06 : 0; if (sd[q] <= 0) sp *= .25;
      var R = C[q * 3], Gg = C[q * 3 + 1], B = C[q * 3 + 2];
      if (atlas) { // acuarela con contorno y achurado a tinta
        x = (i + .5) / k + V[0]; y = (j + .5) / k + V[1]; var D0 = sd[q], u0 = vw / 1000, gr1 = ruido(x * .28 + 30, y * .28), gr2 = ruido((i + oi) * .55, (j + oj) * .55), osc = Math.max(0, Math.min(1, 1.02 - wr * 1.05 + (1 - ao) * .9 + som[q] * 1.2)), va2 = D0 > 0 ? sm(.3, .8, hb[q] - h[q]) : 0;
        var lav = .56 + .1 * gr1 + .14 * osc; R = 255 - (255 - R) * lav * .92; Gg = 255 - (255 - Gg) * lav; B = 255 - (255 - B) * lav; var to = 1.04 - .2 * osc + (gr2 - .5) * .035; R *= to; Gg *= to; B *= to; if (D0 > 0) { var bo2 = .1 * gauss(D0 - .5, .5); Gg *= 1 - bo2; B *= 1 - bo2; }
        var ti = 0, gro = .8 + .7 * ruido(x * .5 + 70, y * .5);
        if (D0 > .15) { var pa2 = tr[q] / (vw / 175) + (gr1 - .5) * .8, li2 = Math.abs(pa2 - Math.floor(pa2) - .5) * 2, an2 = sm(.34, .95, osc) * .62; ti = an2 > .03 ? (1 - sm(an2 * .7, an2 * .7 + .3, li2)) * .7 : 0; ti = Math.max(ti, va2 * .62); }
        ti = Math.max(ti, (1 - sm(u0 * .5 * gro, u0 * 1.7 * gro, Math.abs(D0))) * .8, 1 - sm(u0 * 1.1 * gro, u0 * 2.8 * gro, Math.abs(D0 + gr[q] - u0 * 1.4)), bor[q] * .95);
        R += (58 - R) * ti; Gg += (34 - Gg) * ti; B += (36 - B) * ti; px[p4] = R; px[p4 + 1] = Gg; px[p4 + 2] = B; px[p4 + 3] = A * 255; continue;
      }
      if (cris) { // vidrio: brilla en los bordes y en los pliegues; la lesión se enciende por dentro
        var D1 = sd[q], pe = Math.min(1, Math.sqrt(gx * gx + gy * gy) * .62), bd = D1 > 0 ? Math.exp(-D1 / 1.5) : 1, fil = gauss(D1 + gr[q] * .5, gr[q] * .42), ve = vs && D1 > 0 ? vs[q * 4 + 3] / 255 * vs[q * 4] / 255 : 0, le = lm[q], gl = Math.min(1, lg[q] * 1.5), cu = D1 > 0 ? Math.max(0, h[q] - hb[q]) : 0;
        var in1 = .1 + .34 * bd + .42 * Math.pow(pe, 1.5) + .5 * fil + Math.min(.35, cu * .5), es = sp * (D1 > 0 ? .85 : .3), wl = .45 + .75 * wr;
        if (hoja) { var os = Math.min(.92, in1 * .78); R = 255 - 205 * os; Gg = 255 - 150 * os; B = 255 - 122 * os; var r2 = 214 * wl, g2 = 78 * wl, b2 = 44 * wl; R += (r2 - R) * le; Gg += (g2 - Gg) * le; B += (b2 - B) * le; px[p4 + 3] = A * 255; }
        else { R = 14 + 96 * in1 + 120 * Math.pow(in1, 3) + es * 230; Gg = 44 + 168 * in1 + 40 * Math.pow(in1, 3) + es * 245; B = 66 + 186 * in1 + es * 255; R += (240 - R) * ve * .3; Gg += (92 - Gg) * ve * .3; B += (140 - B) * ve * .3;
          R += gl * 150 * (1 - le); Gg += gl * 52 * (1 - le); B += gl * 6 * (1 - le); var tx = C[q * 3 + 1] / 150, r3 = 255 * Math.pow(wl, .5) + es * 60, g3 = (96 + 74 * tx) * wl + es * 210, b3 = (34 + 44 * tx) * wl + es * 180; R += (r3 - R) * le; Gg += (g3 - Gg) * le; B += (b3 - B) * le; var oa = Math.min(1, .62 + in1 * .5 + le); if (fo) { R = fo[0] + (Math.min(255, R) - fo[0]) * oa; Gg = fo[1] + (Math.min(255, Gg) - fo[1]) * oa; B = fo[2] + (Math.min(255, B) - fo[2]) * oa; oa = 1; } px[p4 + 3] = A * oa * 255; }
        px[p4] = R; px[p4 + 1] = Gg; px[p4 + 2] = B; continue;
      }
      if (papel) { // lámina impresa: clara, casi plana, con contorno fino en la lesión
        var lu = .62 + .46 * wr; lu *= ao; R = 255 - (255 - R) * .5; Gg = 255 - (255 - Gg) * .5; B = 255 - (255 - B) * .5; R *= lu * ex; Gg *= lu * ex; B *= lu * ex; var bo = bor[q]; if (bo > 0) { R += (40 - R) * bo; Gg += (30 - Gg) * bo; B += (34 - B) * bo; }
        if (sd[q] <= 0) { var wx = sm(.55, .95, -sd[q] / gr[q]); R += (120 - R) * wx; Gg += (92 - Gg) * wx; B += (92 - B) * wx; }
      } else { // mucosa húmeda: el surco se hunde en rojo, el lomo se aclara y brilla
        if (sd[q] > 0) {
          var hu2 = hb[q] - h[q], fi2 = hg[q] - h[q], su = Math.max(0, Math.min(1, hu2 * .75 + fi2 * 1.1)), lo2 = Math.max(0, Math.min(1, -hu2 * .8 - fi2 * .6)), qs = j >= oc && i >= oc ? q - oc * W - oc : q, cs = 1 - .3 * (1 - sm(-.3, 1.5, sd[qs]));
          R += (168 - R) * su * .55; Gg += (44 - Gg) * su * .6; B += (48 - B) * su * .55; R += (255 - R) * lo2 * .3; Gg += (190 - Gg) * lo2 * .26; B += (172 - B) * lo2 * .26; li *= cs * (1 - .32 * Math.max(0, Math.min(1, fi2 * 2.2)));
          var s2 = nx * Hx + ny * Hy + nl * Hz; s2 = s2 > 0 ? s2 : 0; sp = (Math.pow(s2, 70) * .5 + Math.pow(s2, 16) * .1) * (1 - su) * cs;
        }
        R = R * Math.pow(li, .78) + sp * 255; Gg = Gg * Math.pow(li, 1.2) + sp * 248; B = B * Math.pow(li, 1.16) + sp * 242;
      }
      px[p4] = R; px[p4 + 1] = Gg; px[p4 + 2] = B; px[p4 + 3] = A * 255;
    }
    ctx.putImageData(im, 0, 0);
    return { sd: sd, org: org, W: W, H: H, k: k, V: V };
  }
  function lesion(l, X) {
    var mm = l.mm, r = Math.max(mm * MM / 2, .55), V = X.V, k = X.k, W = X.W, sem = (l.n || 1) * 17.3, C = X.C, h = X.h;
    var pinta = function (q, c, a) { if (X.lm) { var am = Math.min(1, a * 1.25); if (am > X.lm[q]) X.lm[q] = am; } C[q * 3] += (c[0] - C[q * 3]) * a; C[q * 3 + 1] += (c[1] - C[q * 3 + 1]) * a; C[q * 3 + 2] += (c[2] - C[q * 3 + 2]) * a; };
    var linea = 1.1 / k, cont = function (q, dd) { if (X.bor) { var a = 1 - sm(linea * .5, linea * 1.6, Math.abs(dd)); if (a > X.bor[q]) X.bor[q] = a * .85; } };
    if (l.t === 'varices') { // cordones que siguen el esófago
      var T = tubos().eso.P.L, gz = Math.max(.45, mm * MM / 2 * .95), ini = l.ini == null ? 14 : l.ini, nc = l.c || 3;
      for (var q = 0; q < X.sd.length; q++) { if (X.org[q] !== 1 || X.sd[q] <= 0) continue; var s = X.S[q], of = X.F[q] * 4.1; if (s < ini - 3) continue;
        for (var a = 0; a < nc; a++) { var c0 = (a - (nc - 1) / 2) * 2.35 + Math.sin(s * .52 + a * 1.1) * .5 + Math.sin(s * 1.3 + a) * .14, gg = gz * (.78 + .3 * Math.sin(s * 1.5 + a * 1.7)) * sm(ini - 3 + a * 3, ini + 12 + a * 3, s) * (1 - .4 * sm(T - 5, T, s)); if (gg < .12) continue; var dd = Math.abs(of - c0); if (dd < gg) { h[q] += Math.sqrt(1 - dd * dd / (gg * gg)) * gg * 1.5; } pinta(q, [146, 98, 140], .6 * (1 - sm(gg * .5, gg * 1.25, dd))); cont(q, dd - gg); } }
      return;
    }
    var cad = [[l.x, l.y, r]];
    if ((l.t === 'diverticulos' || l.t === 'erosiones') && l.c !== 1) { cad = []; var nn = l.c || 6, ex = l.t === 'erosiones' ? 4.6 : 5.2; for (var e = 0; e < nn; e++) { var an = e * 2.4 + sem, ra = ex * Math.sqrt((e + .3) / nn); cad.push([l.x + Math.cos(an) * ra * (l.t === 'erosiones' ? 1.2 : .72), l.y + Math.sin(an) * ra, r * (.75 + rnd(e + l.n) * .4)]); } }
    cad.forEach(function (c, ci) {
      var cx = c[0], cy = c[1], r = c[2], R = r * 2.4 + 1.5, X0 = Math.max(0, Math.floor((cx - R - V[0]) * k)), X1 = Math.min(W - 1, Math.ceil((cx + R - V[0]) * k)), Y0 = Math.max(0, Math.floor((cy - R - V[1]) * k)), Y1 = Math.min(X.H - 1, Math.ceil((cy + R - V[1]) * k));
      var cq = Math.max(0, Math.min(X.H - 1, Math.round((cy - V[1]) * k))) * W + Math.max(0, Math.min(W - 1, Math.round((cx - V[0]) * k))), h0 = -3.2 * (X.papel ? .55 : 1), pie = l.t === 'pediculado', hx = cx + (pie ? r * .55 : 0), hy = cy + (pie ? r * .35 : 0), bx = cx - r * 1.05, by = cy - r * 1.15;
      for (var yy = Y0; yy <= Y1; yy++) for (var xx = X0; xx <= X1; xx++) {
        var q = yy * W + xx; if (X.sd[q] <= .05) continue; var x = (xx + .5) / k + V[0], y = (yy + .5) / k + V[1], dx = x - hx, dy = y - hy, d = Math.sqrt(dx * dx + dy * dy), an = Math.atan2(dy, dx), n = ruido(Math.cos(an) * 1.5 + sem + ci * 5, Math.sin(an) * 1.5 + 5), fq = 2.2 / Math.max(.6, r * .6), gx = (x * .8 + y * .6) * fq + sem, gy = (y * .8 - x * .6) * fq + 60, ng = .62 * ruido(gx, gy) + .38 * ruido(gx * .6 - gy * 1.9 + 90, gy * .6 + gx * 1.9 + 90), re = r * (.86 + .28 * n), u = d / re;
        if (l.t === 'sesil' || pie) {
          // sombra propia hacia abajo a la derecha
          var ds = Math.hypot(dx - r * .5, dy - r * .62) / re; X.som[q] = Math.max(X.som[q], (X.papel ? .16 : .42) * (1 - sm(.7, 1.35, ds)) * (u > 1 ? 1 : 0));
          if (pie) { var ex = hx - bx, ey = hy - by, tt = Math.max(0, Math.min(1, ((x - bx) * ex + (y - by) * ey) / (ex * ex + ey * ey))), dt = Math.hypot(x - bx - ex * tt, y - by - ey * tt), rt = r * (.3 + .45 * Math.pow(1 - tt, 3)), fa = 1 - (1 - tt) * sm(.15, 1, dt / rt); if (dt < rt && u > .96) { h[q] = h[q] * (1 - fa) + fa * (h0 + r * .5 * tt + Math.sqrt(1 - dt * dt / rt / rt) * rt * 1.2); pinta(q, [232, 146, 130], .85 * fa * sm(0, .5, tt)); X.br[q] *= 1 - fa; } if (u > 1 && tt > .02) cont(q, dt - rt); }
          if (u < 1) { var al = Math.sqrt(1 - u * u); h[q] = h[q] * (1 - sm(0, .5, al)) + sm(0, .5, al) * h0 + al * r * (pie ? 1.25 : 1.05) + (pie ? r * .5 : 0) + (ng - .5) * r * .2 * al; pinta(q, pie ? [206, 74, 74] : [218, 96, 90], .8); X.br[q] = (ng - .5) * .26; }
          cont(q, (u - 1) * re);
        } else if (l.t === 'sub') { var hz = r * (r < 1.3 ? .6 : .5), us = d / r; if (us < 1.25) { var cu2 = us < 1 ? Math.pow(1 - us * us, 1.4) : 0; h[q] = h[q] * (1 - .8 * sm(1.25, .8, us)) + h0 * .8 * sm(1.25, .8, us) + cu2 * hz * 1.9; if (l.tin) pinta(q, l.tin, .62 * sm(1, .7, us)); else if (X.lm) X.lm[q] = Math.max(X.lm[q], .55 * sm(1, .7, us)); X.br[q] *= .3; } X.som[q] = Math.max(X.som[q], (X.papel ? .12 : .26) * (1 - sm(.75, 1.3, Math.hypot(dx - r * .4, dy - r * .5) / r)) * (us > 1 ? 1 : 0)); cont(q, (us - 1) * r);
        } else if (l.t === 'plano') { var pl = 1 - sm(.8, 1, u); if (u < 1.05) { h[q] = h[q] * (1 - pl * .7) + h0 * pl * .7 + pl * (.45 + .1 * r) + pl * .5 * ruido(x * 1.5 + sem, y * 1.5); pinta(q, [214, 100, 96], .55 * pl); X.br[q] = X.br[q] * (1 - pl) + (ng - .5) * .12 * pl; } cont(q, (u - 1) * re); }
        else if (l.t === 'ulcera' || l.t === 'masa') {
          var ma = l.t === 'masa', al2 = ma ? .62 : .8, bd = gauss(u - 1, ma ? .3 : .24), hh = ma ? .75 : .42; h[q] = h[q] * (1 - sm(1.35, .9, u)) + sm(1.35, .9, u) * h0; h[q] += r * hh * bd * (ma ? .6 + 1.1 * ng : .8 + .4 * ng) - (u < al2 ? r * (ma ? .3 : .16) * (1 - u * u / al2 / al2) : 0); pinta(q, [186, 44, 46], .62 * (1 - sm(1.05, 1.7, u))); var fb = 1 - sm(al2 - .1, al2 + .05, u); pinta(q, ma ? [206, 176, 150] : [255, 240, 196], fb * (.86 + .14 * ng)); X.som[q] *= 1 - fb; if (ma && fb > 0) pinta(q, [120, 40, 38], fb * sm(.55, .8, ruido(x * 2.3, y * 2.3)) * .7); X.br[q] *= sm(.9, 1.4, u); cont(q, (u - 1.12) * re); cont(q, (u - al2) * re);
        } else if (l.t === 'erosiones') { pinta(q, [188, 40, 44], .75 * (1 - sm(.8, 1.7, u))); if (u < .7) { pinta(q, [246, 226, 190], 1 - sm(.4, .7, u)); h[q] -= .12; } h[q] += .22 * gauss(u - 1, .35); cont(q, (u - 1) * re); }
        else if (l.t === 'diverticulos') { var hu = 1 - sm(.62, 1, u); h[q] += r * .34 * gauss(u - 1.15, .22) - hu * r * 1.1; pinta(q, [58, 16, 22], hu * (X.papel ? .75 : .93)); cont(q, (u - .95) * re); }
        else if (l.t === 'angio') { pinta(q, [214, 60, 62], .3 * (1 - sm(.4, 1.3, u))); if (X.papel) cont(q, (u - 1.2) * re); }
      }
    });
  }
  // distancia al borde (positiva dentro del órgano) en una malla de 1 unidad: para ubicar lesiones y números
  var MAL = {};
  function malla(kind) {
    if (MAL[kind]) return MAL[kind];
    var V = VISTA[kind], w = V[2], h = V[3], a = new Float32Array(w * h).fill(-99), T = tubos(), E = kind === 'eda' ? estomago() : null;
    (kind === 'eda' ? ['eso', 'duo'] : ['ile', 'app', 'col']).forEach(function (key) {
      var t = T[key]; t.P.forEach(function (p) { var r = t.r(p.s, t.P.L, 0), R = r + 9; for (var y = Math.max(0, Math.ceil(p.y - R - V[1])); y <= Math.min(h - 1, p.y + R - V[1]); y++) for (var x = Math.max(0, Math.ceil(p.x - R - V[0])); x <= Math.min(w - 1, p.x + R - V[0]); x++) { var d = r - Math.hypot(x + V[0] - p.x, y + V[1] - p.y); if (d > a[y * w + x]) a[y * w + x] = d; } });
    });
    if (E) for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var e = leer(E, E.sd, i + V[0], j + V[1]); if (e > a[j * w + i]) a[j * w + i] = e; }
    return (MAL[kind] = { a: a, w: w, h: h, V: V });
  }
  return { dibujar: dibujar, malla: malla, VISTA: VISTA, MM: MM };
})();

// ---------- de los hallazgos del informe a lo que se dibuja ----------
// Solo se dibuja lo que tiene forma propia. Lo demás (gastritis, estenosis, restos…) queda con su número, sin inventar una lesión.
function has(x) { return x !== '' && x != null; }
function num(x, d) { var n = parseFloat(x); return isNaN(n) || n <= 0 ? d : n; }
function deParis(p, d) { p = String(p || ''); return !p ? d : /0-Is?p/.test(p) ? 'pediculado' : /^0-III/.test(p) ? 'ulcera' : /^0-Is/.test(p) ? 'sesil' : 'plano'; }
function cuantos(x, d) { if (!has(x)) return d; var n = parseInt(x, 10); if (n > 0) return Math.min(n, 6); x = String(x).toLowerCase(); return /^(unic|únic|aislad|una$)/.test(x) ? 1 : /^dos/.test(x) ? 2 : /pocas|escas/.test(x) ? 3 : /varias/.test(x) ? 4 : /multipl|múltipl|numeros|confluent|abundant/.test(x) ? 6 : d; }
var AMA = [240, 206, 110], BLA = [250, 232, 220], VIO = [150, 104, 160];
var P1 = function (t, mm, c, x) { return Object.assign({ t: t, mm: mm, k: c || 1 }, x || {}); };
var ulc = function (v) { return P1('ulcera', num(v.size, 8), cuantos(v.numero || v.n, 1)); };
var ero = function (v, f) { return P1('erosiones', num(v.size, 4), 1, { c: cuantos(v[f || 'n'], 6) }); };
var sub = function (mm, tin, n) { return function (v) { return P1('sub', num(v.size, mm), cuantos(v.n || v.numero || v.cant, n || 1), tin ? { tin: tin } : null); }; };
var FORMA = {
  col_polipo: function (v) { return P1(deParis(v.paris, 'sesil'), num(v.size, 6)); },
  col_polipos_mult: function (v) { return P1(deParis(v.paris, 'sesil'), num(v.smax, num(v.smin, 5)), cuantos(v.n, 3)); },
  col_poliposis: function (v) { return P1('sesil', num(v.smax, num(v.smin, 5)), 6); },
  col_lst: function (v) { return P1('plano', num(v.size, 20)); },
  col_neoplasia: function (v) { return P1(v.morf === 'ulcerada' ? 'ulcera' : 'masa', num(v.ext, 4) * 10); },
  col_subepitelial: sub(8), cb_lipoma: sub(15, AMA), cb_linfangioma: sub(12), cb_neumatosis: sub(8, null, 4), x_ileon_subepitelial: sub(8), cb_hnl: sub(3, null, 6),
  cb_papila: function (v) { return P1('sesil', num(v.size, 6)); }, cb_condilomas: function (v) { return P1('sesil', num(v.size, 5), cuantos(v.cant, 1)); },
  cb_diverticulos: function (v) { return P1('diverticulos', 6, 1, { c: v.cant === 'escasos' ? 3 : v.cant === 'abundantes' ? 9 : 6 }); }, hem_diverticular: function () { return P1('diverticulos', 6, 1, { c: 6 }); },
  cb_ulcera_solitaria: function (v) { return v.morf === 'polipoide' ? P1('sesil', num(v.size, 10)) : v.morf === 'eritematosa' ? null : P1('ulcera', num(v.size, 10)); },
  cb_actinica: function (v) { return (v.signos || []).indexOf('telangiectasias') < 0 ? null : P1('angio', 5, /aisladas/.test(v.tel_ext || '') ? 3 : 5); }, hem_actinica: function () { return P1('angio', 5, 5); },
  eii_cmv: function (v) { return P1('ulcera', num(v.tam, 10), cuantos(v.n, 1)); }, eii_displasia: function (v) { return P1(deParis(v.paris, 'plano'), num(v.tam, 10)); },
  hem_ulcera_rectal: ulc, hem_ulcera: ulc, est_ulcera_marginal: ulc, eso_ulcera: ulc, eso_viral: ulc, eso_pildora: function (v) { return P1('ulcera', num(v.size, 6), v.morf === 'unica' ? 1 : v.morf === 'kissing' ? 2 : 3); },
  hem_cameron: function (v) { return v.tipo === 'ulceras' ? ulc(v) : ero(v, 'numero'); }, hem_angiectasia: function (v) { return P1('angio', num(v.size, 5), cuantos(v.numero, 1)); },
  hem_varices_eso: function (v) { return v.estado === 'erradicadas' ? null : P1('varices', { 'pequeñas': 3, medianas: 5, grandes: 8 }[v.tam] || 5, 1, { c: Math.min(3, cuantos(v.cordones, 3)), ini: { 'tercio inferior': 40, 'tercios medio e inferior': 22, 'los tres tercios': 4 }[v.ext] || 30 }); },
  hem_varices_gas: sub(12, VIO, 3), x_varices_rectales: function (v) { return v.tipo === 'colopatia' ? null : P1('sub', v.tam === 'grandes' ? 9 : 6, 3, { tin: VIO }); },
  eso_esofagitis_la: function (v) { return P1('erosiones', { A: 3, B: 5, C: 6, D: 7 }[v.grado] || 4, 1, { c: v.numero === 'única' ? 1 : { A: 3, B: 4, C: 6, D: 8 }[v.grado] || 4 }); },
  eso_papiloma: sub(4), les_papiloma_escamoso: function (v) { return P1('sesil', num(v.size, 4), cuantos(v.n, 1)); }, eso_glicogenoacantosis: sub(4, BLA, 5), eso_inlet_patch: function (v) { return P1('plano', num(v.size, 10), cuantos(v.numero, 1)); },
  est_erosiones: ero, duo_erosiones: ero, est_gastropatia: function (v) { return /^erosiva/.test(v.tipo || '') ? P1('erosiones', 4, 1, { c: 6 }) : null; }, duo_duodenitis: function (v) { return v.tipo === 'erosiva' ? P1('erosiones', 4, 1, { c: 5 }) : null; },
  est_xantoma: sub(4, AMA), est_nodular: sub(3, null, 6), duo_hnl: sub(3, null, 6), duo_brunner: sub(8), x_heterotopia_bulbar: sub(4, null, 4), les_subepitelial: sub(15), les_pancreas_ectopico: sub(10), les_tne: sub(8),
  les_polipo_gastrico: function (v) { return P1(deParis(v.paris, 'sesil'), num(v.size, 5), cuantos(v.n, 1)); }, les_sup_gastrica: function (v) { return P1(deParis(v.paris, 'plano'), num(v.size, 15)); }, les_sup_esofagica: function (v) { return P1(deParis(v.paris, 'plano'), num(v.size, 15)); },
  les_neo_gastrica_avanzada: function (v) { return v.borrmann === 'IV' ? null : P1('masa', num(v.size, 40)); }, les_neo_esofagica_avanzada: function (v) { return P1('masa', num(v.cmh, 0) > num(v.cmd, 0) && num(v.cmd, 0) ? (v.cmh - v.cmd) * 10 : 40); },
  les_adenoma_duodenal: function (v) { return P1(deParis(v.paris, 'plano'), num(v.size, 12)); }, les_spigelman: function (v) { return P1('plano', num(v.size, 6), 5); }
};
function forma(fid, v) { var f = FORMA[fid]; try { return f ? f(v || {}) : null; } catch (e) { return null; } }
var T3 = window.EndoMapa3D; // Transparente: sus exámenes van como 'eda3' y 'colono3'
function es3(kind) { return kind.slice(-1) === '3'; }
function sdEn(kind, x, y) { var m = es3(kind) ? T3.malla(kind.slice(0, -1)) : Relieve.malla(kind), u = x - m.V[0], v = y - m.V[1], i = Math.floor(u), j = Math.floor(v), q = j * m.w + i, a = m.a; if (i < 0 || j < 0 || i > m.w - 2 || j > m.h - 2) return -99; u -= i; v -= j; return (a[q] * (1 - u) + a[q + 1] * u) * (1 - v) + (a[q + m.w] * (1 - u) + a[q + m.w + 1] * u) * v; }
// punto más cercano que queda dentro del órgano (se puede tocar un poco afuera, o venir de la ubicación escrita)
function meter(kind, x, y, mar) {
  if (sdEn(kind, x, y) >= mar) return [x, y];
  var mb = [x, y], ms = sdEn(kind, x, y); for (var d = 1; d < 16; d++) { var b = null, s = -99; for (var a = 0; a < 16; a++) { var X = x + Math.cos(a * .3927) * d, Y = y + Math.sin(a * .3927) * d, e = sdEn(kind, X, Y); if (e > s) { s = e; b = [X, Y]; } } if (s >= mar) return b; if (s > ms) { ms = s; mb = b; } }
  return mb;
}
function r1(x) { return Math.round(x * 10) / 10; }
// lesiones de un hallazgo en (x, y) del dibujo (ya reflejado). [] si no se dibuja
function lesiones(kind, fid, v, x, y) {
  var f = forma(fid, v); if (!f) return []; if (f.t === 'varices' && kind.indexOf('eda')) return [];
  var mm = Math.max(2.5, Math.min(f.t === 'masa' ? 60 : 70, f.mm)), r = Math.max(mm * Relieve.MM / 2, .55), c = meter(kind, x, y, f.t === 'varices' ? 0 : Math.min(3.4, r + .3)), out = [], n = f.k;
  var g = Math.max(2.6, r * 2.3);
  for (var i = 0; i < n; i++) {
    var p = [c[0], c[1]]; if (i) { var an = i * 2.4 + c[0], ra = g * Math.sqrt(i + .2); p = meter(kind, c[0] + Math.cos(an) * ra, c[1] + Math.sin(an) * ra, Math.min(2.4, r)); if (out.some(function (q) { return Math.hypot(q.x - p[0], q.y - p[1]) < r * 1.5; }) || sdEn(kind, p[0], p[1]) <= .4) continue; }
    var l = { t: f.t, mm: i ? r1(mm * (.7 + ((i * 37) % 10) / 33)) : mm, x: r1(p[0]), y: r1(p[1]) }; l.n = 1 + Math.round(l.x * 7 + l.y * 13) % 97; if (f.c) l.c = f.c; if (f.ini != null) l.ini = f.ini; if (f.tin) l.tin = f.tin; out.push(l);
  }
  return out;
}
function radio(l) { return l.t === 'varices' ? 1.4 : l.t === 'diverticulos' || l.t === 'erosiones' ? (l.c === 1 ? 1.4 : 5.2) : Math.max(l.mm * Relieve.MM / 2, .55) * (l.t === 'pediculado' ? 1.3 : 1); }

// ---------- dibujo por partes, guardado ----------
// El órgano se calcula una sola vez por estilo, en cuadros chicos para no trabar la pantalla. Cada lesión es un recorte que se pone encima.
var K = 6, KH = 11, KZ = 18, FONDO = [7, 22, 32], AIRE = 5; // px por unidad del mapa (KH: mapa grande en pantallas nítidas; KZ: acercado) · fondo de Cristal · margen de cálculo (unidades)
var ESTILOS = [{ id: 'transparente', n: 'Transparente', d: 'En tres dimensiones, como un cristal' }, { id: 'clasico', n: 'Clásico', d: 'El órgano por fuera, simple y claro' }, { id: 'relieve', n: 'Relieve', d: 'Pliegues y luz, como en la endoscopia' }, { id: 'atlas', n: 'Atlas', d: 'Tinta y acuarela, como un libro' }, { id: 'cristal', n: 'Cristal', d: 'Contornos de vidrio sobre fondo oscuro' }];
var HECHO = {}, ORDEN = [], COLA = [], rel = 0;
function influye(l, kind) { // caja que cambia una lesión, en unidades
  if (l.t === 'varices') return [66, 0, 84, 68];
  var r = l.t === 'diverticulos' || l.t === 'erosiones' ? 9.5 : Math.max(l.mm * Relieve.MM / 2, .55) * 2.4 + 2.2; return [l.x - r, l.y - r, l.x + r, l.y + r];
}
function cruza(a, b) { return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }
// caja en unidades → píxeles enteros de la grilla de K
function px(kind, k, c) { var V = Relieve.VISTA[kind], x = Math.max(0, Math.floor((c[0] - V[0]) * k)), y = Math.max(0, Math.floor((c[1] - V[1]) * k)); return [x, y, Math.min(Math.ceil(V[2] * k), Math.ceil((c[2] - V[0]) * k)) - x, Math.min(Math.ceil(V[3] * k), Math.ceil((c[3] - V[1]) * k)) - y]; }
function pieza(kind, est, papel, k, p, les, tapa) {
  var key = [kind, est, papel ? 1 : 0, k, p.join(','), tapa ? 1 : 0, les.length ? JSON.stringify(les) : ''].join('|'), h = HECHO[key];
  if (h) { if (h.les) { var i0 = ORDEN.indexOf(key); if (i0 >= 0) { ORDEN.splice(i0, 1); ORDEN.push(key); } } return h; }
  var V = Relieve.VISTA[kind]; h = HECHO[key] = { url: '', ok: false, les: les.length || k !== K, x: V[0] + p[0] / k, y: V[1] + p[1] / k, w: p[2] / k, h: p[3] / k, c: document.createElement('canvas'), n: 0 };
  h.c.width = p[2]; h.c.height = p[3]; if (h.les) { ORDEN.push(key); if (ORDEN.length > 90) { var v = ORDEN.shift(); delete HECHO[v]; } }
  var L = k === K ? 230 : 330, tr = [], mg = Math.round((k === KZ ? 3.2 : AIRE) * k);
  for (var y = 0; y < p[3]; y += L) for (var x = 0; x < p[2]; x += L) tr.push([x, y, Math.min(L, p[2] - x), Math.min(L, p[3] - y)]);
  h.n = tr.length;
  var uno = function (t) {
    var ox = p[0] + t[0] - mg, oy = p[1] + t[1] - mg, w = t[2] + 2 * mg, a = t[3] + 2 * mg, vv = [V[0] + ox / k, V[1] + oy / k, w / k, a / k], b = [vv[0], vv[1], vv[0] + vv[2], vv[1] + vv[3]], c = document.createElement('canvas');
    if (vacio(kind, b)) return;
    Relieve.dibujar(c, kind, vv, w, a, les.filter(function (l) { return cruza(influye(l, kind), b); }), { papel: papel, estilo: est, ox: ox, oy: oy, vw: V[2], tapa: tapa, fondo: FONDO });
    h.c.getContext('2d').drawImage(c, mg, mg, t[2], t[3], t[0], t[1], t[2], t[3]);
  };
  var fin = function () { h.url = h.c.toDataURL('image/png'); h.c = null; h.im = new Image(); var ya = function () { if (h.ok) return; h.ok = true; avisa(); }; h.im.onload = ya; h.im.src = h.url; if (h.im.complete) ya(); };
  tr.forEach(function (t) { COLA.push({ pr: tapa ? 0 : k === KZ ? 1 : k === KH ? 4 : papel ? 3 : 2, h: h, fn: function () { uno(t); if (!--h.n) fin(); } }); });
  if (tapa && p[2] * p[3] < 26000) { COLA = COLA.filter(function (j) { if (j.h !== h) return true; j.fn(); return false; }); } else anda();
  return h;
}
function vacio(kind, b) { for (var y = b[1]; y <= b[3]; y += 2) for (var x = b[0]; x <= b[2]; x += 2) if (sdEn(kind, x, y) > -7) return false; return true; }
function paso() { rel = 0; if (!COLA.length) return; var m = 0; for (var i = 1; i < COLA.length; i++) if (COLA[i].pr < COLA[m].pr) m = i; var j = COLA.splice(m, 1)[0]; var t0 = Date.now(); try { j.fn(); } catch (e) { console.error('dibujo del mapa', e); } anda(Date.now() - t0); }
function anda(ms) { if (!rel && COLA.length) rel = setTimeout(paso, Math.max(12, Math.min(250, ms || 0))); } // descansa tanto como trabajó: en un PC lento la app sigue respondiendo
var av = 0; function avisa() { if (!av) av = setTimeout(function () { av = 0; repinta(); }, 0); }
function img(h, cls) { return '<image class="' + (cls || '') + '" href="' + h.url + '" x="' + h.x + '" y="' + h.y + '" width="' + h.w + '" height="' + h.h + '" preserveAspectRatio="none"/>'; }
// contenido del grupo .o-arte. d: { k: examen, e: estilo, p: papel, l: [[lesiones de cada hallazgo]], z: caja de acercamiento }
function capas(d) {
  var V = Relieve.VISTA[d.k], todo = function (k) { return [0, 0, V[2] * k, V[3] * k]; }, b = pieza(d.k, d.e, d.p, K, todo(K), []), ok = b.ok, todas = [].concat.apply([], d.l), hd = b.ok && d.h && !d.z ? pieza(d.k, d.e, d.p, KH, todo(KH), []) : null;
  if (hd && !hd.ok) { ok = false; hd = null; } // mientras se afina, se ve el dibujo normal
  var out = b.ok ? img(hd || b) : '';
  if (b.ok) d.l.forEach(function (g) {
    if (!g.length) return; var c = g.map(function (l) { return influye(l, d.k); }).reduce(function (a, q) { return [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[2]), Math.max(a[3], q[3])]; });
    var ce = [c[0] - AIRE, c[1] - AIRE, c[2] + AIRE, c[3] + AIRE], ls = todas.filter(function (l) { return cruza(influye(l, d.k), ce); }), h = pieza(d.k, d.e, d.p, K, px(d.k, K, c), ls, true);
    if (hd) { var f = pieza(d.k, d.e, d.p, KH, px(d.k, KH, c), ls, true); if (f.url) h = f; else ok = false; }
    if (h.url) out += img(h); else ok = false;
  });
  if (d.z) { var h2 = pieza(d.k, d.e, d.p, KZ, px(d.k, KZ, [d.z[0], d.z[1], d.z[0] + d.z[2], d.z[1] + d.z[3]]), todas, false); if (h2.ok) out = '<g opacity="0">' + out + '</g>' + img(h2, 'o-det'); else ok = false; }
  return { html: out, base: b.ok, ok: ok };
}
function grupo(d, clasico) { if (d.e === 'transparente') return T3.grupo(d.k, d.p, [].concat.apply([], d.l), Relieve.MM); var c = capas(d); return '<g class="o-arte" aria-hidden="true"' + (c.ok ? '' : ' data-falta="' + JSON.stringify(d).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"') + '>' + (c.base ? c.html : clasico()) + '</g>'; }
function repinta() {
  Array.prototype.forEach.call(document.querySelectorAll('.o-arte[data-falta]'), function (g) {
    var c; try { c = capas(JSON.parse(g.getAttribute('data-falta'))); } catch (e) { return; }
    if (c.base) g.innerHTML = c.html; if (c.ok) g.removeAttribute('data-falta');
  });
}
// al imprimir: termina lo que falte de la hoja (si no alcanza a cargar, queda el dibujo simple con sus números)
window.addEventListener('beforeprint', function () { if (document.querySelector('#paper .o-arte[data-falta]')) { while (COLA.some(function (j) { return j.pr === 0 || j.pr === 3; })) { var i = 0; while (COLA[i].pr !== 0 && COLA[i].pr !== 3) i++; COLA.splice(i, 1)[0].fn(); } repinta(); } });

// ---------- estilo elegido por cada usuario ----------
var U = window.EndoUI;
var ENTRA = T3 ? 'transparente' : 'clasico'; // el que viene de entrada: Transparente (elegido por Lucho el 2026-12-25)
if (!T3) ESTILOS.shift();
function estilo() { var e = ''; try { e = U.hoja.settings().mapaEstilo; } catch (x) { } return ESTILOS.some(function (o) { return o.id === e; }) ? e : ENTRA; }
function elegir(e) { if (e === estilo()) return; U.gustos.poner('mapaEstilo', e === ENTRA ? undefined : e); U.mapa.renderAll(); }
document.addEventListener('endo:settings', function (ev) {
  var box = ev.detail && ev.detail.box; if (!box || box.querySelector('.mest')) return;
  var w = document.createElement('div'); w.className = 'mest'; w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', 'Estilo del mapa');
  w.innerHTML = '<b>Estilo del mapa</b><small>Cambia el mapa de la pantalla y el del informe, solo en tu usuario.</small><div class="mestl">' + ESTILOS.map(function (o) {
    return '<button type="button" role="radio" data-e="' + o.id + '">' + (o.id === 'clasico' ? U.mapaFeature.preview('eda', [], {}, { all: true, clasico: true, fig: { lab: function () { return ''; } } }).replace(/viewBox="[^"]*" class="/, 'viewBox="6 40 116 92" aria-hidden="true" class="mestv ').replace(/ role="img" aria-label="[^"]*"/, '') : '<svg class="mestv ' + o.id + '" viewBox="6 40 116 92" aria-hidden="true">' + grupo({ k: 'eda', e: o.id, p: false, l: [lesiones(o.id === 'transparente' ? 'eda3' : 'eda', 'les_polipo_gastrico', { paris: '0-Ip', size: 18 }, 88, 92)] }, function () { return ''; }) + '</svg>') + '<b>' + o.n + '</b><small>' + o.d + '</small></button>';
  }).join('') + '</div>';
  var bs = w.querySelectorAll('button'), pone = function () { Array.prototype.forEach.call(bs, function (b) { var on = b.getAttribute('data-e') === estilo(); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); };
  Array.prototype.forEach.call(bs, function (b, i) {
    b.addEventListener('click', function () { elegir(b.getAttribute('data-e')); pone(); });
    b.addEventListener('keydown', function (e) { var d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); var n = bs[(i + d + bs.length) % bs.length]; n.focus(); n.click(); });
  });
  var on = function () { if (!w.isConnected) { document.removeEventListener('endo:gustos', on); return; } pone(); }; document.addEventListener('endo:gustos', on);
  pone(); box.insertBefore(w, box.querySelector('.gus') || box.lastChild);
});
window.EndoArte = { estilo: estilo, elegir: elegir, estilos: ESTILOS, grupo: grupo, lesiones: lesiones, radio: radio, sd: sdEn, forma: forma, nitido: function () { return (window.devicePixelRatio || 1) * Math.min(820, window.innerHeight) / 154 > 6.5; }, listo: function () { return !COLA.length && !document.querySelector('.o-arte[data-falta]'); }, _motor: Relieve, _pieza: pieza };
