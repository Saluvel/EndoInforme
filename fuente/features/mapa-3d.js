// Mapa «Transparente»: modelo 3D propio del estómago y del colon, ya dibujado (assets/mapa3d-*.jpg; -osc: pantalla, -cla: sobre blanco para el informe).
// Los puntos se guardan siempre en las coordenadas del dibujo de siempre (GEO de mapa.js): de() y a() pasan de uno a otro por zona, así un punto marcado
// en un estilo cae en el mismo lugar en los demás. Lesiones en SVG: nítidas al acercar y sin cálculo.
var D = %%JSON:mapa3d%%; // por región: z zona · a eje [x, y, radio] en este dibujo · c el mismo eje en el dibujo de siempre (como se ve en pantalla)
var JPG = { eda0: '%%JPG:mapa3d-eda-osc%%', eda1: '%%JPG:mapa3d-eda-cla%%', colono0: '%%JPG:mapa3d-col-osc%%', colono1: '%%JPG:mapa3d-col-cla%%' };
var VB = { eda: [-30, -4, 166, 158], colono: [-37, -4, 204, 158] };
// rótulos [x, y, anclaje] y lugar del número cuando el hallazgo no trae un punto exacto
var L = { eso_sup: [58, 18, 'end'], eso_med: [58, 36, 'end'], eso_inf: [60, 50, 'end'], ueg: [68, 65, 'end'], fondo: [109, 52, 'start'], cuerpo: [112, 88, 'start'], angulo: [71, 95, 'end'], antro: [52, 121.5, 'middle'], piloro: [50, 86, 'end'], bulbo: [25, 93, 'end'], d2: [18, 124, 'end'],
  ileon: [45, 85, 'middle'], ciego: [1, 106, 'end'], asc: [2, 68, 'end'], hep: [7, 23, 'end'], transv: [66, 58, 'middle'], espl: [122, 11, 'start'], desc: [127, 66, 'start'], sigma: [113, 111, 'start'], recto: [86, 128, 'start'] };
var P = { d2: [27, 119], ciego: [17.7, 102], ileon: [43.5, 92.5], recto: [73.4, 119], cuerpo: [91, 84] };
var R = {}; ['eda', 'colono'].forEach(function (k) { Object.keys(D[k].r).forEach(function (id) { R[id] = D[k].r[id]; R[id].k = k; }); });
function marca(id) { var a = R[id].a; return P[id] || a[a.length >> 1]; }
var F = {};
function foto(k, papel) { // una sola vez: el SVG lleva solo la dirección
  var q = k + (papel ? 1 : 0); if (F[q]) return F[q];
  try { var s = atob(JPG[q]), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); F[q] = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); } catch (e) { F[q] = 'data:image/jpeg;base64,' + JPG[q]; }
  JPG[q] = ''; return F[q];
}
// posición a lo largo del eje (0-1; fuera de ese rango, en radios más allá del extremo) y al costado (en radios)
function largo(A) { if (!A.L) { A.L = [0]; for (var i = 1; i < A.length; i++) A.L[i] = A.L[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1]); } return A.L; }
function normales(A) { // promedio de los dos tramos de cada vértice: así el costado gira parejo en las curvas
  if (!A.N) A.N = A.map(function (p, i) { var a = A[Math.max(0, i - 1)], b = A[Math.min(A.length - 1, i + 1)], x = a[1] - b[1], y = b[0] - a[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  return A.N;
}
function ubica(A, q) {
  var S = largo(A), N = normales(A), n = A.length - 1, T = S[n], s = q.t < 0 ? q.t * A[0][2] : q.t > 1 ? T + (q.t - 1) * A[n][2] : q.t * T, i = 0; while (i < n - 1 && S[i + 1] < s) i++;
  var a = A[i], b = A[i + 1], l = S[i + 1] - S[i] || 1, t = (s - S[i]) / l, c = Math.max(0, Math.min(1, t)), r = (a[2] + (b[2] - a[2]) * c) * q.u;
  return [a[0] + (b[0] - a[0]) * t + (N[i][0] + (N[i + 1][0] - N[i][0]) * c) * r, a[1] + (b[1] - a[1]) * t + (N[i][1] + (N[i + 1][1] - N[i][1]) * c) * r];
}
function proyecta(A, x, y) { // la inversa de ubica(), por búsqueda: gruesa y luego fina
  var m = { d: 1e9, t: .5, u: 0 }, ve = function (t, u) { var p = ubica(A, { t: t, u: u }), d = Math.hypot(p[0] - x, p[1] - y) + (t < 0 ? -t : t > 1 ? t - 1 : 0) * .01; if (d < m.d) m = { d: d, t: t, u: u }; };
  for (var t = -1; t <= 2.001; t += t >= 0 && t < 1 ? .04 : .125) for (var u = -1.1; u <= 1.11; u += .2) ve(t, u);
  for (var h = .06, g = .12, k = 0; k < 12; k++, h *= .6, g *= .6) { var c = m; for (var i = -2; i < 3; i++) for (var j = -2; j < 3; j++) ve(Math.max(-1, Math.min(2, c.t + i * h / 2)), Math.max(-1.1, Math.min(1.1, c.u + j * g / 2))); }
  return m;
}
function pasa(A, B, x, y) { return ubica(B, proyecta(A, x, y)).map(function (v) { return Math.round(v * 10) / 10; }); }
// distancia al borde, positiva dentro del órgano (misma forma que la malla de mapa-arte.js)
var MAL = {};
function malla(k) {
  if (MAL[k]) return MAL[k];
  var V = VB[k], w = V[2], h = V[3], a = new Float32Array(w * h).fill(-99);
  Object.keys(D[k].r).forEach(function (id) {
    var A = D[k].r[id].a; for (var i = 0; i < A.length - 1; i++) {
      var p = A[i], q = A[i + 1], m = Math.max(p[2], q[2]) + 9, dx = q[0] - p[0], dy = q[1] - p[1], l2 = dx * dx + dy * dy || 1, x1 = Math.min(w - 1, Math.max(p[0], q[0]) + m - V[0]), y1 = Math.min(h - 1, Math.max(p[1], q[1]) + m - V[1]);
      for (var y = Math.max(0, Math.ceil(Math.min(p[1], q[1]) - m - V[1])); y <= y1; y++) for (var x = Math.max(0, Math.ceil(Math.min(p[0], q[0]) - m - V[0])); x <= x1; x++) {
        var X = x + V[0] - p[0], Y = y + V[1] - p[1], t = Math.max(0, Math.min(1, (X * dx + Y * dy) / l2)), d = p[2] + (q[2] - p[2]) * t - Math.hypot(X - dx * t, Y - dy * t); if (d > a[y * w + x]) a[y * w + x] = d;
      }
    }
  });
  return (MAL[k] = { a: a, w: w, h: h, V: V });
}
// ---------- lesiones ----------
var N = 0, f1 = function (v) { return Math.round(v * 100) / 100; };
function rnd(i) { var x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }
function mancha(x, y, r, s, am, n) { // contorno irregular y suave
  var p = [], i; n = n || 9; for (i = 0; i < n; i++) { var a = i / n * 6.2832, q = r * (1 - am + 2 * am * rnd(s + i * 3.7)); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
  var m = function (a, b) { return f1((a[0] + b[0]) / 2) + ' ' + f1((a[1] + b[1]) / 2); }, d = 'M' + m(p[n - 1], p[0]);
  for (i = 0; i < n; i++) d += 'Q' + f1(p[i][0]) + ' ' + f1(p[i][1]) + ' ' + m(p[i], p[(i + 1) % n]); return d + 'Z';
}
function grad(id, c, cx, cy) { return '<radialGradient id="' + id + '" cx="' + (cx || .36) + '" cy="' + (cy || .3) + '" r=".78">' + c.map(function (q) { return '<stop offset="' + q[0] + '" stop-color="' + q[1] + '"' + (q[2] != null ? ' stop-opacity="' + q[2] + '"' : '') + '/>'; }).join('') + '</radialGradient>'; }
function lesion(l, u, papel, MM) {
  var r = Math.max(l.mm * MM / 2, .8), x = l.x, y = l.y, s = (l.n || 1) * 7.3, B = papel ? '#8f2a17' : '#fff0d2', w = f1(Math.max(.16, Math.min(.42, r * .1))), h = '', C = function (x, y, r, f, ex) { return '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" fill="' + f + '"' + (ex || '') + '/>'; }, U = 'url(#' + u, bor = ' stroke="' + B + '" stroke-width="' + w + '"';
  var halo = function (x, y, q) { return C(x, y, q, U + 'h)'); }, brillo = function (x, y, q) { return '<ellipse cx="' + f1(x - q * .34) + '" cy="' + f1(y - q * .4) + '" rx="' + f1(q * .26) + '" ry="' + f1(q * .16) + '" transform="rotate(-35 ' + f1(x - q * .34) + ' ' + f1(y - q * .4) + ')" fill="#fff" opacity=".8"/>'; };
  if (l.t === 'varices') { // cordones que siguen el esófago
    var A = [].concat(R.eso_sup.a, R.eso_med.a.slice(1), R.eso_inf.a.slice(1), R.ueg.a.slice(1)), T = largo(A)[A.length - 1], nc = l.c || 3, t0 = Math.max(.04, (l.ini == null ? 14 : l.ini) / 66), g = Math.max(.5, l.mm * MM / 2 * .8);
    for (var i = 0; i < nc; i++) { var d = [], q = []; for (var t = t0 + i * .03; t < .9; t += 1.1 / T) { var b = ubica(A, { t: t, u: (i - (nc - 1) / 2) * .56 + Math.sin(t * T * .55 + i * 1.3) * .13 }); d.push(f1(b[0]) + ' ' + f1(b[1])); }
      d = 'M' + d.join('L'); h += '<path d="' + d + '" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="' + (papel ? '#4b2a72' : '#d9c2ff') + '" stroke-width="' + f1(g * 2 + .35) + '"/><path d="' + d + '" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="#8a5cc4" stroke-width="' + f1(g * 2) + '"/><path d="' + d + '" fill="none" stroke-linecap="round" stroke="#e6d4ff" stroke-width="' + f1(g * .5) + '" opacity=".75" transform="translate(' + f1(-g * .35) + ' 0)"/>'; }
    return h;
  }
  if ((l.t === 'diverticulos' || l.t === 'erosiones')) {
    var nn = l.c === 1 ? 1 : l.c || 6, e = l.t === 'erosiones', ra = e ? 4.6 : 5.2;
    for (var j = 0; j < nn; j++) { var an = j * 2.4 + s, k = nn === 1 ? 0 : ra * Math.sqrt((j + .3) / nn), X = x + Math.cos(an) * k * (e ? 1.1 : .75), Y = y + Math.sin(an) * k, q = Math.max(.6, r * (.75 + rnd(j + s) * .4));
      h += e ? C(X, Y, q * 1.9, U + 'r)') + '<path d="' + mancha(X, Y, q * .75, s + j * 5, .2, 7) + '" fill="#fff3d6" stroke="' + (papel ? '#a3221c' : '#ff5148') + '" stroke-width=".28"/>' : '<ellipse cx="' + f1(X) + '" cy="' + f1(Y) + '" rx="' + f1(q) + '" ry="' + f1(q * .82) + '" fill="' + U + 'd)" stroke="' + (papel ? '#6b1f14' : '#ffc9a8') + '" stroke-width=".3"/>'; }
    return h;
  }
  if (l.t === 'sesil') return halo(x, y, r * 1.9) + '<path d="' + mancha(x, y, r, s, .06) + '" fill="' + U + 'p)"' + bor + '/>' + brillo(x, y, r);
  if (l.t === 'pediculado') { var bx = x - r * 1.05, by = y - r * 1.15, hx = x + r * .55, hy = y + r * .35, pt = 'M' + f1(bx) + ' ' + f1(by) + 'Q' + f1(bx + r * .1) + ' ' + f1(by + r * .9) + ' ' + f1(hx) + ' ' + f1(hy);
    return halo(hx, hy, r * 1.9) + '<path d="' + pt + '" fill="none" stroke="' + B + '" stroke-linecap="round" stroke-width="' + f1(r * .56 + w * 2) + '"/><path d="' + pt + '" fill="none" stroke="#f0876a" stroke-linecap="round" stroke-width="' + f1(r * .56) + '"/><path d="' + mancha(hx, hy, r, s, .07) + '" fill="' + U + 'p)"' + bor + '/>' + brillo(hx, hy, r); }
  if (l.t === 'sub') { var ti = l.tin ? 'rgb(' + l.tin.join() + ')' : '#ff9e86'; return halo(x, y, r * 1.7) + C(x, y, r, ti, ' opacity=".8"') + C(x, y, r, U + 's)', bor) + brillo(x, y, r); }
  if (l.t === 'plano') { h = halo(x, y, r * 1.45) + '<path d="' + mancha(x, y, r, s, .1, 11) + '" fill="' + U + 'l)" stroke="' + B + '" stroke-width="' + w + '"/>'; var np = Math.min(26, Math.round(5 + r * 5)); for (var m = 1; m < np; m++) { var a2 = m * 2.4, q2 = r * .82 * Math.sqrt(m / np); h += C(x + Math.cos(a2) * q2, y + Math.sin(a2) * q2, Math.min(.42, r * .1), papel ? '#a8442a' : '#fff1d8', ' opacity=".6"'); } return h; }
  if (l.t === 'ulcera') return C(x, y, r * 1.9, U + 'r)') + '<path d="' + mancha(x, y, r, s, .08) + '" fill="#e8684c"' + bor + '/><path d="' + mancha(x, y, r * .7, s + 3, .1) + '" fill="' + U + 'u)"/>';
  if (l.t === 'masa') { h = C(x, y, r * 1.6, U + 'r)') + '<path d="' + mancha(x, y, r, s, .17, 13) + '" fill="' + U + 'p)"' + bor + '/>'; for (var v = 0; v < 16; v++) { var a3 = v * 2.4 + s, q3 = r * (.56 + .28 * rnd(v * 3 + s)), g3 = r * (.13 + .15 * rnd(s + v)); h += C(x + Math.cos(a3) * q3, y + Math.sin(a3) * q3, g3, U + 'n)'); }
    return h + '<path d="' + mancha(x, y, r * .46, s + 40, .24, 10) + '" fill="' + U + 'u)" stroke="#a83a24" stroke-width="' + w + '"/>'; }
  if (l.t === 'angio') { h = C(x, y, r * 1.5, U + 'r)'); for (var z = 0; z < 9; z++) { var a4 = z * .698 + s, a5 = a4 + (rnd(z + s) - .5) * .9, q4 = r * (.8 + .5 * rnd(z * 2 + s)); h += '<path d="M' + f1(x) + ' ' + f1(y) + 'Q' + f1(x + Math.cos(a5) * q4 * .6) + ' ' + f1(y + Math.sin(a5) * q4 * .6) + ' ' + f1(x + Math.cos(a4) * q4) + ' ' + f1(y + Math.sin(a4) * q4) + '" fill="none" stroke="' + (papel ? '#b01818' : '#ff4a45') + '" stroke-width="' + f1(Math.max(.22, r * .15)) + '" stroke-linecap="round"/>'; } return h + C(x, y, r * .26, papel ? '#b01818' : '#ff7a70'); }
  return '';
}
function grupo(k, papel, ls, MM) {
  var i = D[k].i, u = 't3' + (++N), h = '<g class="o-arte" aria-hidden="true"><image href="' + foto(k, papel) + '" x="' + i[0] + '" y="' + i[1] + '" width="' + i[2] + '" height="' + i[3] + '" preserveAspectRatio="none"/>';
  if (ls.length) h += '<defs><clipPath id="' + u + 'c"><path d="' + Object.keys(D[k].r).map(function (id) { return D[k].r[id].z; }).join('') + '"/></clipPath>' +
    grad(u + 'p', papel ? [[0, '#ffe2b0'], [.45, '#f5a04e'], [1, '#c4501f']] : [[0, '#fff6df'], [.42, '#ffc06a'], [1, '#ec6a32']]) + grad(u + 'l', [[0, '#ffd9a0', .8], [1, '#f58a4a', .72]]) + grad(u + 's', [[0, '#fff', .55], [.55, '#fff', .05], [1, '#5a1712', .35]]) +
    grad(u + 'n', [[0, '#fff3d4', .95], [.5, '#ffb765', .7], [1, '#a83417', .75]]) + grad(u + 'u', [[0, '#fffbe9'], [.7, '#f7e6b4'], [1, '#d9a565']], .5, .5) + grad(u + 'd', [[0, '#14060a'], [.7, '#2c0d12'], [1, '#7a3324']], .5, .5) +
    grad(u + 'h', papel ? [[0, '#c4501f', .35], [1, '#c4501f', 0]] : [[0, '#ffb45e', .75], [.55, '#ff9a4a', .28], [1, '#ff9a4a', 0]], .5, .5).replace('r=".78"', 'r=".5"') + grad(u + 'r', papel ? [[0, '#c21f1a', .6], [1, '#c21f1a', 0]] : [[0, '#ff3b30', .85], [.5, '#ff3b30', .4], [1, '#ff3b30', 0]], .5, .5).replace('r=".78"', 'r=".5"') +
    '</defs><g clip-path="url(#' + u + 'c)">' + ls.map(function (l) { return lesion(l, u, papel, MM); }).join('') + '</g>';
  return h + '</g>';
}
window.EndoMapa3D = { id: 'transparente', foto: foto, caja: function (k) { return D[k].i; }, eje: function (id) { return R[id].a; }, VB: VB, L: L, marca: marca, zona: function (id) { return R[id].z; }, malla: malla, grupo: grupo,
  de: function (id, x, y) { return pasa(R[id].c, R[id].a, x, y); }, // del dibujo de siempre (como se ve en pantalla) a este
  a: function (id, x, y) { return pasa(R[id].a, R[id].c, x, y); } };
