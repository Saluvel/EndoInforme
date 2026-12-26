/* ===== entredos.js — «Entre dos» (v1.2.80) =====
   La ⓘ de París, Kimura-Takemoto y JNET abre un dibujo que se transforma al arrastrar, justo en el grado marcado. Siempre se ven
   dos vecinas y qué las separa, y abajo la frase que quedaría en este informe. «Usar …» marca la opción de siempre.
   Nunca propone el grado: si no hay nada marcado, espera a que el médico lo ponga. En esófago escamoso el corte de París es 1,2mm.
   Los dibujos de París y JNET son esquemas propios; el estómago es el mismo de «El borde se arrastra» (borde.js). */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M || !U.borde) return;
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function lim(a, b, x) { return Math.max(a, Math.min(b, x)); }
function sua(a, b, x) { x = lim(0, 1, (x - a) / (b - a)); return x * x * (3 - 2 * x); }
function tramo(T, p) { for (var i = 1; i < T.length; i++) if (p <= T[i][0]) { var a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; }
function f1(n) { return Math.round(n * 10) / 10; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// ---------- las tres escalas: grados en orden y qué separa a cada par de vecinas ----------
var ES = {
  'París': { nom: 'París', g: ['0-IIc', '0-IIb', '0-IIa', '0-Is', '0-Isp', '0-Ip'], dib: paris, dif: function (a, b, esca) {
    var c = esca ? '1,2mm' : '2,5mm', p = esca ? '' : 'la pinza cerrada', T = {
      '0-IIc|0-IIb': ['Hundida bajo la mucosa', 'Al mismo nivel: solo cambia el color'], '0-IIb|0-IIa': ['Al mismo nivel: solo cambia el color', 'Se eleva, pero no más de ' + (p || c)],
      '0-IIa|0-Is': ['No supera ' + (p ? p : c), 'Supera ' + (p ? p + ' (' + c + ')' : c)], '0-Is|0-Isp': ['La base es tan ancha como la cabeza', 'La base es algo más angosta'],
      '0-Isp|0-Ip': ['Base algo más angosta, sin tallo', 'Cuelga de un tallo'], '0-Is|0-Ip': ['La base es tan ancha como la cabeza', 'Cuelga de un tallo'] }; return T[a + '|' + b] || ['', ''];
  } },
  'Kimura-Takemoto': { nom: 'Kimura-Takemoto', corto: 'Kimura', g: ['C-0', 'C-1', 'C-2', 'C-3', 'O-1', 'O-2', 'O-3'], dib: kimura, dif: function (a) {
    return { 'C-0': ['Sin borde atrófico', 'El borde está en el antro'], 'C-1': ['El borde no pasa el ángulo', 'Pasa el ángulo hacia el cuerpo'], 'C-2': ['Bajo la mitad de la curvatura menor', 'Sobre la mitad, sin pasar el cardias'], 'C-3': ['No sobrepasa el cardias', 'Sobrepasa el cardias'],
      'O-1': ['Entre curvatura menor y pared anterior', 'Sobre la pared anterior'], 'O-2': ['Sobre la pared anterior', 'Entre pared anterior y curvatura mayor'] }[a];
  } },
  JNET: { nom: 'JNET', g: ['1', '2A', '2B', '3'], dib: jnet, dif: function (a) {
    return { '1': ['Vasos invisibles, puntos regulares', 'Vasos visibles, en red regular'], '2A': ['Calibre y distribución regulares', 'Calibre variable, distribución irregular'], '2B': ['Superficie irregular, aún con patrón', 'Zonas amorfas, vasos gruesos cortados'] }[a];
  } }
};
// tipos que no son un punto de la escala: de qué dibujo parten y qué se les suma (mm). d: hundimiento central y su ancho; b: nódulo; r: borde elevado; e: excavación
var MIX = { '0-IIa+IIc': ['0-IIa', { d: 1.25, w: .44 }], '0-IIa+Is': ['0-IIa', { b: 2.9 }], '0-Is+IIc': ['0-Is', { d: 1.5, w: .4 }], '0-IIc+IIa': ['0-IIc', { r: 1.9 }],
  '0-III': ['0-IIc', { e: 1.5 }], '0-IIc+III': ['0-IIc', { d: 1.9, w: .3 }], '0-III+IIc': ['0-IIc', { e: .9, d: 1.2, w: .5 }] };
var CERO = { d: 0, w: .4, b: 0, r: 0, e: 0 };
var B = null; // panel abierto

// ---------- París: perfil de la pared, con la pinza cerrada como regla ----------
var Y0 = 142, MM = 11, CX = 214;
function svgParis(esca) {
  var c = esca ? 1.2 : 2.5, yc = Y0 - c * MM;
  return '<svg viewBox="0 0 360 198" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs>' +
    [['m', '#f7c3bb', '#eda49c'], ['s', '#fdeee1', '#f6dcc8'], ['u', '#cf8a77', '#b3705f'], ['t', '#f3f6f8', '#8794a0'], ['c', '#dfe5ea', '#7d8a96']].map(function (g) { return '<linearGradient id="ed-' + g[0] + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + g[1] + '"/><stop offset="1" stop-color="' + g[2] + '"/></linearGradient>'; }).join('') +
    '<linearGradient id="ed-l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e98a83"/><stop offset=".55" stop-color="#cf5f62"/><stop offset="1" stop-color="#b2464f"/></linearGradient><clipPath id="ed-cl"><path data-e="clp"/></clipPath>' +
    '<pattern id="ed-esp" width="5" height="30" patternUnits="userSpaceOnUse" patternTransform="skewX(-14)"><rect width="1.6" height="30" fill="#6e7b87" opacity=".45"/></pattern><pattern id="ed-gla" width="11" height="9" patternUnits="userSpaceOnUse"><path d="M1 6q2.500-4 5 0M6.500 2q2-3 4 0" fill="none" stroke="#7d2a35" stroke-width="1" opacity=".15"/></pattern></defs>' +
    '<path d="M-400 ' + (Y0 + 28) + 'H760V' + (Y0 + 42) + 'H-400Z" fill="url(#ed-u)"/><path d="M-400 ' + (Y0 + 42) + 'H760V210H-400Z" fill="#9f5f52"/><path d="M-400 ' + (Y0 + 33) + 'H760M-400 ' + (Y0 + 38) + 'H760" stroke="#a4614f" stroke-width="1" opacity=".5"/>' +
    '<path d="M-400 ' + (Y0 + 13) + 'H760V' + (Y0 + 28) + 'H-400Z" fill="url(#ed-s)"/><path data-e="muc" fill="url(#ed-m)"/><path data-e="sup" fill="none" stroke="#c9786f" stroke-width="1.3" opacity=".75"/><ellipse data-e="som" cy="' + (Y0 + 3) + '" ry="5" fill="#7d2a35"/>' +
    '<path data-e="les" fill="url(#ed-l)" stroke="#8c313c" stroke-width="1.300" stroke-linejoin="round"/><g clip-path="url(#ed-cl)"><rect x="110" y="0" width="210" height="190" fill="url(#ed-gla)"/><ellipse data-e="bri" fill="#fff" opacity=".34"/></g>' +
    (esca ? '' : '<g data-e="pin"><path d="M-400 ' + (Y0 - 2.15 * MM) + 'H60V' + (Y0 - .35 * MM) + 'H-400Z" fill="url(#ed-c)"/><path d="M-400 ' + (Y0 - 2.15 * MM) + 'H60V' + (Y0 - .35 * MM) + 'H-400Z" fill="url(#ed-esp)"/><path d="M58 ' + (Y0 - 2.2 * MM) + 'h14v' + 1.9 * MM + 'h-14z" fill="#8a97a3"/>' +
      '<path d="M72 ' + (Y0 - 1.25 * MM) + 'C74 ' + (Y0 - 2.5 * MM) + ' 92 ' + (Y0 - 2.5 * MM) + ' 104 ' + (Y0 - 2.5 * MM) + 'C118 ' + (Y0 - 2.5 * MM) + ' 128 ' + (Y0 - 1.9 * MM) + ' 129 ' + (Y0 - 1.25 * MM) + 'C128 ' + (Y0 - .6 * MM) + ' 118 ' + Y0 + ' 104 ' + Y0 + 'C92 ' + Y0 + ' 74 ' + Y0 + ' 72 ' + (Y0 - 1.25 * MM) + 'Z" fill="url(#ed-t)" stroke="#6e7b87" stroke-width="1.200"/><path d="M76 ' + (Y0 - 1.25 * MM) + 'H128" stroke="#5d6a76" stroke-width="1.300"/><circle cx="80" cy="' + (Y0 - 1.25 * MM) + '" r="2.600" fill="#5d6a76"/></g>') +
    '<g data-e="g1"><path d="M' + (esca ? 60 : 96) + ' ' + yc + 'H350" class="gu" stroke-width="2" stroke-dasharray="6 4"/><text x="12" y="' + (yc - (esca ? 9 : 12)) + '">' + (esca ? '1,2mm (escamoso)' : 'pinza cerrada, 2,5mm') + '</text></g>' +
    '<g data-e="g0"><path d="M' + (esca ? 60 : 96) + ' ' + Y0 + 'H350" class="gu" stroke-width="2" stroke-dasharray="6 4"/><text x="348" y="' + (Y0 - 9) + '" text-anchor="end">nivel de la mucosa</text></g>' +
    '<g data-e="g2" class="gu" stroke-width="2" stroke-linecap="round"><path data-e="b1"/><path data-e="b2"/><text data-e="t1" stroke="none">cabeza</text><text data-e="t2" stroke="none">base</text></g></svg>';
}
function paris(p, x) {
  var k = B.e, S = function (id, a) { Object.keys(a).forEach(function (n) { k[id].setAttribute(n, a[n]); }); }, i, u;
  var H = tramo(B.esca ? [[0, -1.5], [.9, -.35], [1.35, 0], [1.65, 0], [2.1, .3], [3, 1.2], [4, 4.4], [5, 7.2], [6, 9.4]] : [[0, -1.7], [.9, -.35], [1.35, 0], [1.65, 0], [2.1, .45], [3, 2.5], [4, 5.4], [5, 7.2], [6, 9.4]], p) * MM - x.e * MM;
  var W = tramo([[0, 58], [2, 62], [3, 60], [4, 47], [5, 41], [6, 36]], p), r = tramo([[0, 1], [3.8, 1], [4.15, .86], [5, .55], [5.5, .26], [6, .2]], p), m = tramo([[0, 5], [2, 5], [3, 3.2], [4, 2.3], [6, 2]], p);
  var bell = function (z, a) { return Math.exp(-Math.pow(z / a, 2) * 1.6); }, dom = function (z, a) { return Math.exp(-Math.pow(z / a, 4) * 1.4); }, mas = function (z) { return MM * (x.b * dom(z - .26, .33) + x.r * (bell(Math.abs(z) - .78, .22)) - x.d * dom(z, x.w)); }; // lo que suman los tipos mixtos
  var N = 26, top = [], hw = function (u) { return W * Math.pow(1 - Math.pow(u, m), 1 / m) * (r + (1 - r) * sua(.24, .66, u)); };
  if (H > 0) { for (i = 0; i < N; i++) { u = 1 - Math.pow(1 - i / N, 1.6); top.push([-hw(u), Y0 - H * u]); } var z = top[N - 1]; for (i = 1; i < 14; i++) { u = -1 + i / 7; top.push([-z[0] * u, Y0 - H + (H - (Y0 - z[1])) * Math.pow(Math.abs(u), m)]); } for (i = N - 1; i >= 0; i--) top.push([-top[i][0], top[i][1]]); }
  else for (i = 0; i <= 2 * N; i++) { u = -1 + i / N; top.push([u * W, Y0 - H * (1 - Math.pow(Math.abs(u), 4))]); }
  top = top.map(function (q) { return [q[0], q[1] - mas(q[0] / W)]; });
  var b = H > 0 ? W * r : W, bot = [], hondo = function (z) { var y = Y0 + (6.5 - Math.min(0, H)) * (1 - Math.pow(Math.abs(z), 4)); return x.d ? Math.max(y, Y0 - H - mas(z * b / W) + 5 * (1 - Math.pow(Math.abs(z), 4))) : y; }; for (i = 0; i <= 16; i++) { u = 1 - i / 8; bot.push([u * b, hondo(u)]); }
  var d = 'M' + top.concat(bot).map(function (q) { return f1(CX + q[0]) + ' ' + f1(q[1]); }).join('L') + 'Z'; S('les', { d: d }); S('clp', { d: d });
  // la mucosa cede un poco bajo la zona deprimida
  var h = Math.max(0, -H), sup = 'M-400 ' + Y0 + 'H' + f1(CX - W) + (H < 0 ? 'C' + f1(CX - W * .8) + ' ' + Y0 + ' ' + f1(CX - W * .8) + ' ' + f1(Y0 + h) + ' ' + f1(CX - W * .5) + ' ' + f1(Y0 + h) + 'H' + f1(CX + W * .5) + 'C' + f1(CX + W * .8) + ' ' + f1(Y0 + h) + ' ' + f1(CX + W * .8) + ' ' + Y0 + ' ' + f1(CX + W) + ' ' + Y0 : 'H' + f1(CX + W)) + 'H760';
  var y1 = Y0 + 13, y2 = f1(y1 + h * .55); S('muc', { d: sup + 'V' + y1 + 'H' + f1(CX + W) + 'C' + f1(CX + W * .7) + ' ' + y1 + ' ' + f1(CX + W * .7) + ' ' + y2 + ' ' + CX + ' ' + y2 + 'C' + f1(CX - W * .7) + ' ' + y2 + ' ' + f1(CX - W * .7) + ' ' + y1 + ' ' + f1(CX - W) + ' ' + y1 + 'H-400Z' }); S('sup', { d: sup });
  S('som', { cx: CX, rx: f1(b + 6), opacity: H > 0 ? .16 : 0 }); S('bri', { cx: f1(CX - W * .34), cy: f1(Y0 - H * .8), rx: f1(W * .34), ry: f1(Math.max(0, H * .1) * (x.d || x.b ? .4 : 1)), transform: 'rotate(-8 ' + f1(CX - W * .34) + ' ' + f1(Y0 - H * .8) + ')' });
  // solo se enciende la referencia que decide entre las dos vecinas
  var o1 = sua(2.2, 2.45, p) * (1 - sua(3.55, 3.8, p)), o2 = sua(3.6, 3.85, p); k.g0.style.opacity = 1 - sua(2.2, 2.45, p); k.g1.style.opacity = o1; if (k.pin) k.pin.style.opacity = .3 + .7 * o1; k.g2.style.opacity = o2;
  if (o2) { var L = function (x, y) { return 'M' + f1(CX - x) + ' ' + f1(y - 5) + 'V' + f1(y + 5) + 'M' + f1(CX - x) + ' ' + f1(y) + 'H' + f1(CX + x) + 'M' + f1(CX + x) + ' ' + f1(y - 5) + 'V' + f1(y + 5); }; S('b1', { d: L(W, Y0 - H - 9) }); S('b2', { d: L(b, Y0 + 9) }); S('t1', { x: f1(CX + W + 9), y: f1(Y0 - H - 4) }); S('t2', { x: f1(CX + Math.max(b, 14) + 11), y: Y0 + 14 }); }
}

// ---------- Kimura-Takemoto: el estómago de «El borde se arrastra», con las marcas que deciden ----------
var HITOS = [[2, [[68.2, 98.6], [57, 89.5]], ['ángulo']], [3, [[69.6, 79], [58, 73.5]], ['mitad de la', 'curvatura menor']], [4, [[72.6, 62], [60, 62]], ['cardias']]];
function kimura(p) {
  var W = B.W, H = B.H, D = B.D, x = B.cx, V = U.borde.dibuja(x, B.cv.width, B.cv.height, D, lim(0, 6, p - .5)); if (!V) return;
  var s = B.cv.width / V[2], X = function (v) { return (v - V[0]) * s; }, Y = function (v) { return (v - V[1]) * s; }, est = getComputedStyle(B.m), ac = est.getPropertyValue('--accent').trim() || '#0d7480', ti = est.getPropertyValue('--stInk').trim() || '#5b3d3c', fo = est.getPropertyValue('--st1').trim() || '#fff';
  x.font = '600 ' + 14 * D + 'px ' + est.fontFamily; x.lineCap = x.lineJoin = 'round'; x.textBaseline = 'middle';
  var punto = function (q) { x.beginPath(); x.arc(X(q[0]), Y(q[1]), 4.6 * D, 0, 6.29); x.fillStyle = ac; x.fill(); x.lineWidth = 1.8 * D; x.strokeStyle = '#fff'; x.stroke(); }, raya = function (a, b, g, c) { x.beginPath(); x.moveTo(X(a[0]), Y(a[1])); x.lineTo(X(b[0]), Y(b[1])); x.lineWidth = g * D; x.strokeStyle = c; x.stroke(); };
  var letra = function (t, X0, Y0, al) { x.textAlign = al; x.lineWidth = 4 * D; x.strokeStyle = fo; x.strokeText(t, X0, Y0); x.fillStyle = ti; x.fillText(t, X0, Y0); };
  HITOS.forEach(function (h) { var o = 1 - sua(.5, .72, Math.abs(p - h[0])); if (!o) return; x.globalAlpha = o; raya(h[1][0], h[1][1], 4, '#fff'); raya(h[1][0], h[1][1], 2, ac); punto(h[1][0]); h[2].forEach(function (t, i) { letra(t, X(h[1][1][0]) - 6 * D, Y(h[1][1][1]) + (i - (h[2].length - 1) / 2) * 17 * D, 'right'); }); });
  var o = sua(4.3, 4.5, p); if (o) { x.globalAlpha = o; x.setLineDash([1.5 * D, 5 * D]); raya([70.4, 86], [109, 86], 2, 'rgba(255,255,255,.95)'); x.setLineDash([]); [[70.4, 86], [91.5, 86], [109, 86]].forEach(punto); letra('menor', X(70.4) - 9 * D, Y(86), 'right'); letra('mayor', X(109) + 9 * D, Y(86), 'left'); raya([91.5, 86], [101, 52], 3.4, '#fff'); raya([91.5, 86], [101, 52], 1.8, ac); punto([91.5, 86]); letra('pared anterior', X(102.5), Y(50.5), 'left'); }
  x.globalAlpha = 1;
}

// ---------- JNET: patrón de vasos y superficie dibujado (no es una foto) ----------
var CEL = null, CALC = null;
function semilla() { if (CEL) return; var s = 11, az = function () { return (s = (s * 9301 + 49297) % 233280) / 233280; }; CEL = []; for (var j = -1; j < 11; j++) for (var i = -1; i < 17; i++) CEL.push({ x: i * 25 + (j % 2 ? 12.5 : 0), y: j * 22, a: az() * 6.28, d: .4 + az() * .8, s: az() * 2 - 1, g: az() * 2 - 1, f: [az() * 6.28, az() * 6.28, az() * 6.28], o: az() * 3.14, c: az(), j: az() - .5, k: az() - .5 }); CALC = [22, 27, 36, 47, 58, 63, 71].map(function (i) { return CEL[i]; }); }
function mez(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; }
function grosor(c, irr) { return lim(.7, 6.6, 3 * (1 + irr * c.g * 1.05 + c.j * .1)); }
function jnet(p) {
  semilla(); var x = B.cx, dp = B.D, Wd = B.W, Hd = B.H, fw = Wd * .67, fh = Hd - 16, x0 = 10, y0 = 8, z = Math.max(fw / 236, fh / 182), cc = 24 * z; x.setTransform(dp, 0, 0, dp, 0, 0); x.globalAlpha = 1; x.fillStyle = '#0c0a0b'; x.fillRect(0, 0, Wd, Hd);
  x.save(); x.beginPath(); [[x0 + cc, y0], [x0 + fw - cc, y0], [x0 + fw, y0 + cc], [x0 + fw, y0 + fh - cc], [x0 + fw - cc, y0 + fh], [x0 + cc, y0 + fh], [x0, y0 + fh - cc], [x0, y0 + cc]].forEach(function (q, i) { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath(); x.clip();
  var vis = sua(.72, 1.25, p), irr = sua(1.75, 2.75, p), amo = sua(2.92, 3.6, p), rad = amo * 74;
  x.fillStyle = p < 1.4 ? mez([196, 184, 146], [178, 146, 104], sua(.5, 1.4, p)) : mez([178, 146, 104], [150, 108, 78], sua(1.6, 3.2, p)); x.fillRect(x0, y0, fw, fh); x.translate(x0, y0); x.scale(z, z); var mx = fw / z / 2 + 8, my = fh / z / 2, g;
  if (amo) { g = x.createRadialGradient(mx, my, rad * .2, mx, my, rad * 1.15); g.addColorStop(0, 'rgba(222,203,168,' + .95 * amo + ')'); g.addColorStop(.72, 'rgba(206,180,142,' + .8 * amo + ')'); g.addColorStop(1, 'rgba(206,180,142,0)'); x.fillStyle = g; x.beginPath(); x.ellipse(mx, my, rad * 1.2, rad * 1.02, .2, 0, 6.29); x.fill(); }
  x.lineJoin = 'round'; x.lineCap = 'round';
  CEL.forEach(function (c) {
    var X = c.x + Math.cos(c.a) * c.d * irr * 11 + c.j * 1.6, Y = c.y + Math.sin(c.a) * c.d * irr * 11 + c.k * 1.6; if (X > fw / z + 24 || Y > fh / z + 24) return; var dc = Math.hypot((X - mx) / 1.12, Y - my), fuera = amo ? sua(rad * .78, rad * 1.02, dc) : 1; if (!fuera) return;
    var n = 22, r = 9.4 * (1 + irr * c.s * .42), e = 1.24 + irr * c.k * .7, or = .18 + irr * (c.o - 1.57), am = .035 + irr * .24, P = [];
    for (var i = 0; i < n; i++) { var t = i / n * 6.283, q = r * (1 + am * (Math.sin(2 * t + c.f[0]) + .7 * Math.sin(3 * t + c.f[1]) + .4 * Math.sin(5 * t + c.f[2]))), a = Math.cos(t) * q * e, b = Math.sin(t) * q; P.push([X + a * Math.cos(or) - b * Math.sin(or), Y + a * Math.sin(or) + b * Math.cos(or)]); }
    var traza = function (k) { x.beginPath(); for (var i = 0; i <= n * k; i++) { var A = P[i % n], E = P[(i + 1) % n], Q = [(A[0] + E[0]) / 2, (A[1] + E[1]) / 2]; if (i) x.quadraticCurveTo(A[0], A[1], Q[0], Q[1]); else x.moveTo(Q[0], Q[1]); } };
    if (vis) { x.globalAlpha = vis * fuera; traza(1); x.fillStyle = mez([240, 226, 190], [178, 140, 100], irr * c.c); x.fill(); x.strokeStyle = mez([112, 58, 40], [78, 32, 28], irr * (1 - c.c * .5)); var cerca = amo && dc < rad * 1.5; x.lineWidth = grosor(c, irr) * (cerca ? 1 + amo * .7 : 1); traza(cerca ? 1 - amo * (.35 + c.c * .35) : 1); x.stroke(); x.globalAlpha = vis * fuera * .55; x.fillStyle = mez([176, 142, 98], [120, 82, 60], irr); x.beginPath(); x.ellipse(X, Y, r * e * .42, r * .2, or, 0, 6.29); x.fill(); }
    if (vis < 1) { x.globalAlpha = (1 - vis) * .85; x.fillStyle = '#8f8260'; x.beginPath(); x.arc(X, Y, 2.900, 0, 6.29); x.fill(); x.globalAlpha = (1 - vis) * .4; x.strokeStyle = '#e4dab6'; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, 6, 0, 6.29); x.stroke(); }
  });
  x.globalAlpha = 1; g = x.createRadialGradient(mx - 22, my - 26, 10, mx, my, 150); g.addColorStop(0, 'rgba(255,248,224,.3)'); g.addColorStop(.45, 'rgba(255,248,224,0)'); g.addColorStop(1, 'rgba(20,8,6,.62)'); x.fillStyle = g; x.fillRect(-20, -20, 620, 420); x.restore();
  B.calT.textContent = vis < .4 ? 'Vasos no visibles' : 'Calibre de los vasos'; CALC.forEach(function (c, i) { var I = B.cal[i].style; I.setProperty('--g', f1(grosor(c, irr) * (1 + amo * .5) / 6.6 * 10) / 10); I.setProperty('--a', vis * (amo && i % 3 === 1 ? 1 - amo * .85 : 1)); });
}

// ---------- la frase de este informe, con cada grado ----------
function frase(g) {
  if (B.fr[g]) return B.fr[g]; var r; if (B.fi) { var v = Object.assign({}, B.fi.v); v[B.f.id] = g; r = C.frase(B.sec, Object.assign({}, B.fi, { v: v, ot: null, oc: null })); }
  else { var a = B.v[B.f.id], q = B.v.grado; try { B.v[B.f.id] = g; if (g !== a) B.v.grado = ''; r = C.frase(B.sec, null); } finally { B.v[B.f.id] = a; if (q !== undefined) B.v.grado = q; else delete B.v.grado; } }
  return (B.fr[g] = { t: String(r.t || ''), c: (r.c || []).filter(Boolean).join('\n') });
}
function trozos(t, ln) { return ln ? t.split('\n') : t.replace(/([.:]) +(?=[A-ZÁÉÍÓÚÑ])/g, '$1\n').split('\n'); }
function marca(a, b) { // palabras de a que cambian respecto de b
  var x = a.split(' '), y = b.split(' '), i = 0, j = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; while (j < x.length - i && j < y.length - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
  var m = x.slice(i, x.length - j).join(' '); return esc(x.slice(0, i).join(' ')) + (m ? (i ? ' ' : '') + '<b>' + esc(m) + '</b>' : '') + (j ? ' ' + esc(x.slice(x.length - j).join(' ')) : '');
}
function compara(a, b, ln) { // solo las frases que cambian de un grado a otro
  var A = trozos(a, ln), Q = trozos(b, ln), na = A.filter(function (x) { return Q.indexOf(x) < 0; }), nq = Q.filter(function (x) { return A.indexOf(x) < 0; }); if (!na.length) return ''; return na.map(function (x, i) { return marca(x, nq[Math.min(i, nq.length - 1)] || ''); }).join(' ');
}
function escribe() {
  if (!B.toco) { B.fra.innerHTML = '<span>Todavía no hay un grado marcado. Aquí verás la frase.</span>'; return; }
  var g = B.mix || B.G[B.i], otra = B.mix ? MIX[B.mix][0] : B.G[B.i === B.par ? B.par - 1 : B.par], a = frase(g), b = frase(otra), t = compara(a.t, b.t), c = compara(a.c, b.c, true);
  B.fra.innerHTML = '<span>' + (t || esc(trozos(a.t)[0] || '')) + (c ? '<em>' + c + '</em>' : '') + '</span>'; B.fra.classList.remove('cam'); void B.fra.offsetWidth; B.fra.classList.add('cam');
}

// ---------- mover ----------
function nom(g) { return (B.k === 'JNET' ? 'JNET ' : '') + g; }
function real(x) { // de la posición en el riel al dibujo completo (en colitis no hay 0-Isp: el riel salta y el dibujo pasa igual)
  var n = B.G.length, c = B.G.map(function (g) { return B.S.g.indexOf(g) + .5; }), u = x - .5, i = lim(0, n - 2, Math.floor(u)), f = u - i; return x <= .5 ? c[0] + u : x >= n - .5 ? c[n - 1] + x - n + .5 : c[i] + (c[i + 1] - c[i]) * f;
}
function pinta() { if (!B) return; B.S.dib(real(B.p), B.x); }
function poner(x) {
  var n = B.G.length; B.p = x = lim(.02, n - .02, x); pinta();
  var c = lim(.5, n - .5, x), o = (c - Math.floor(c) - .5) * 2, w = B.riel.clientWidth / n, X = lim(0, n - 1, Math.floor(c) + Math.pow(o, 5) / 2) * w; B.bot.style.transform = 'translateX(' + X + 'px)'; B.botF.style.transform = 'translateX(' + -X + 'px)'; // imán
  var b = lim(1, n - 1, Math.round(x)), i = Math.floor(x), cam = b !== B.par || i !== B.i || B.sucio; if (b !== B.par || B.sucio) { B.par = b; rotula(); }
  B.i = i; if (cam) { [B.pa, B.pb].forEach(function (q, s) { var on = !B.mix && B.toco && i === b - 1 + s; q.classList.toggle('si', on); }); B.riel.setAttribute('aria-valuenow', i); B.riel.setAttribute('aria-valuetext', B.mix || B.G[i]); boton(); escribe(); B.sucio = false; }
  B.agu.style.transform = 'translateX(' + lim(-1, 1, (x - b) * 2) * (B.pares.clientWidth / 2 - 18) + 'px)';
}
function rotula() {
  var b = B.par, D = B.S.dif(B.G[b - 1], B.G[b], B.esca) || ['', '']; B.pares.classList.toggle('una', !!B.mix);
  if (B.mix) { var o = B.ops.filter(function (o) { return o.v === B.mix; })[0] || {}; B.pa.firstChild.textContent = B.mix; B.pa.lastChild.textContent = String(o.hint || '').replace(/^Mixta: /, '').replace(/(\d) (mm|cm)\b/g, '$1$2').replace(/^./, function (x) { return x.toUpperCase(); }); }
  else [B.pa, B.pb].forEach(function (q, s) { q.firstChild.textContent = nom(B.G[b - 1 + s]); q.lastChild.textContent = D[s]; q._g = b - 1 + s; });
}
function boton() {
  var g = B.mix || B.G[B.i], u = B.usar; u.disabled = !B.toco; u.textContent = !B.toco ? 'Arrastra hasta lo que viste' : (g === B.antesV ? 'Dejar ' : 'Usar ') + (B.S.corto || B.S.nom) + ' ' + g; [].forEach.call(B.otras.children, function (c) { if (c._v) { c.classList.toggle('on', c._v === B.mix); c.setAttribute('aria-pressed', c._v === B.mix); } }); B.riel.classList.toggle('sin', !B.toco || !!B.mix);
}
function toca() { B.pista.classList.remove('on'); if (!B.toco) { B.toco = true; B.sucio = true; } }
function ir(a, ms, x) { // a: posición del riel; x: lo que suma un tipo mixto
  cancelAnimationFrame(B.anim); var b = B, de = B.p, x0 = B.x, x1 = x || CERO, mez = function (k) { var r = {}; Object.keys(CERO).forEach(function (n) { var z = x1[n] === undefined ? (n === 'w' ? x0.w : 0) : x1[n]; r[n] = x0[n] + (z - x0[n]) * k; }); return r; };
  if (quieto() || ms <= 0) { B.x = mez(1); return poner(a); } var t0 = performance.now(), paso = function (t) { if (B !== b) return; var k = lim(0, 1, (t - t0) / ms), s = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; B.x = mez(s); poner(de + (a - de) * s); if (k < 1) B.anim = requestAnimationFrame(paso); }; B.anim = requestAnimationFrame(paso);
}
function aGrado(i, ms) { toca(); if (B.mix) { B.mix = ''; B.sucio = true; } ir(i + .5, ms || 280); }
function aMixta(g) { toca(); if (B.mix === g) return; B.mix = g; B.sucio = true; ir(B.G.indexOf(MIX[g][0]) + .5, 300, MIX[g][1]); }
function arrastre(el, abs) {
  var x0 = null, p0 = 0, mov = false;
  el.addEventListener('pointerdown', function (e) { if (e.button) return; x0 = e.clientX; p0 = B.p; mov = false; if (abs) { var R = el.getBoundingClientRect(), i = lim(0, B.G.length - 1, Math.floor((e.clientX - R.left) / R.width * B.G.length)); aGrado(i, 260); p0 = i + .5; } });
  el.addEventListener('pointermove', function (e) { if (x0 === null) return; var dx = e.clientX - x0; if (!mov) { if (Math.abs(dx) < 4) return; mov = true; toca(); cancelAnimationFrame(B.anim); if (B.mix) { B.mix = ''; B.sucio = true; } B.x = Object.assign({}, CERO); try { el.setPointerCapture(e.pointerId); } catch (_) { } B.esc.classList.add('ag'); } poner(p0 + dx / el.clientWidth * B.G.length * (abs ? 1 : .85)); });
  var fin = function () { if (x0 === null) return; x0 = null; B.esc.classList.remove('ag'); if (mov) ir(Math.floor(B.p) + .5, 160); }; el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
}

// ---------- abrir, usar y cerrar ----------
function busca(v) { var st = U.state(), r = null; Object.keys(st.sections).some(function (k) { var s = st.sections[k]; if (s.v === v) r = { sec: k, fi: null }; else (s.findings || []).some(function (f) { if (f.v === v) r = { sec: k, fi: f }; return !!r; }); return !!r; }); return r; }
function abre(o) { // o: { k, f, v, box, tabla }
  var S = ES[o.k], q = S && !B && !C.plantilla() && o.v && busca(o.v); if (!q) return false;
  var ops = C.opts(o.f) || [], tiene = function (g) { return ops.some(function (x) { return x.v === g; }); }, G = S.g.filter(tiene), val = String(o.v[o.f.id] || ''), otras = ops.filter(function (x) { return MIX[x.v] && G.indexOf(MIX[x.v][0]) >= 0; }); if (G.length < 2) return false;
  var ov = mk('div', 'ov tbov edov'), m = mk('div', 'modal tbm edm'), h = mk('div', 'tbh'), x = mk('button', 'btn ghost sm', '✕'), e = mk('div', 'edesc'), riel = mk('div', 'edriel'), pares = mk('div', 'edpar'), fra = mk('div', 'edfra'), ot = mk('div', 'edotras'), pie = mk('div', 'edpie'), us = mk('button', 'btn primary edusar'), ta = mk('button', 'btn ghost', 'Tabla completa');
  m.tabIndex = -1; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Comparar grados de ' + S.nom); h.appendChild(mk('h2', '', S.nom)); x.setAttribute('aria-label', 'Cerrar'); x.type = us.type = ta.type = 'button'; x.onclick = function () { cierra(); }; if (U.tuto) U.tuto(h, null, 'entredos', 1); h.appendChild(x);
  var esca = o.k === 'París' && q.fi && q.fi.fid === 'les_sup_esofagica' && String(o.v.epit || 'escamoso') === 'escamoso';
  B = { o: o, k: o.k, S: S, f: o.f, v: o.v, sec: q.sec, fi: q.fi, G: G, ops: ops, ov: ov, m: m, esc: e, riel: riel, pares: pares, fra: fra, otras: ot, usar: us, esca: esca, p: 0, i: -1, par: -1, x: Object.assign({}, CERO), mix: '', toco: !!val, sucio: true, antesV: val, fr: {}, anim: 0, e: {}, antes: document.activeElement };
  if (o.k === 'París') { e.innerHTML = svgParis(esca); [].forEach.call(e.querySelectorAll('[data-e]'), function (z) { B.e[z.getAttribute('data-e')] = z; }); }
  else { B.cv = mk('canvas'); B.cx = B.cv.getContext('2d'); B.cv.setAttribute('aria-hidden', 'true'); e.appendChild(B.cv); if (o.k === 'JNET') { e.classList.add('osc'); var ca = mk('div', 'edcal'); B.calT = mk('span'); var ci = mk('div'); B.cal = [0, 1, 2, 3, 4, 5, 6].map(function () { var i = mk('i'); ci.appendChild(i); return i; }); ca.appendChild(B.calT); ca.appendChild(ci); e.appendChild(ca); } }
  var pis = mk('div', 'edpista'); pis.innerHTML = '<svg viewBox="0 0 20 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3 1.500 7 5 11M15 3l3.500 4L15 11M2 7h16"/></svg>Arrastra'; e.appendChild(pis); B.pista = pis;
  var fila = function () { var f = mk('div', 'f'); G.forEach(function (g) { f.appendChild(mk('span', '', g)); }); return f; }, bot = mk('div', 'bot'), bf = fila(); bot.style.width = 100 / G.length + '%'; bf.style.width = G.length * 100 + '%'; bot.appendChild(bf); riel.appendChild(fila()); riel.appendChild(bot); B.bot = bot; B.botF = bf;
  riel.tabIndex = 0; riel.setAttribute('role', 'slider'); riel.setAttribute('aria-label', 'Grado de ' + S.nom); riel.setAttribute('aria-valuemin', 0); riel.setAttribute('aria-valuemax', G.length - 1);
  var car = function () { var b = mk('button'); b.type = 'button'; b.appendChild(mk('b')); b.appendChild(mk('span')); b.onclick = function () { if (!B.mix) aGrado(b._g, 300); }; pares.appendChild(b); return b; }; B.pa = car(); B.pb = car(); var ag = mk('div', 'edagu'); B.agu = mk('i'); ag.appendChild(B.agu); pares.appendChild(ag);
  if (otras.length) { ot.appendChild(mk('span', '', 'Mixtas y otras')); otras.forEach(function (z) { var b = mk('button', 'chip', z.label || z.v); b.type = 'button'; b._v = z.v; b.title = z.hint || ''; b.onclick = function () { if (B.mix === z.v) aGrado(B.G.indexOf(MIX[z.v][0]), 260); else aMixta(z.v); }; ot.appendChild(b); }); } else ot.hidden = true;
  var fr = mk('div', 'edfr'); fr.appendChild(mk('small', '', 'Así queda en el informe')); fr.appendChild(fra); fra.setAttribute('aria-live', 'polite'); us.onclick = usa; ta.onclick = function () { var t = B.o.tabla; cierra(); t(); }; pie.appendChild(ta); pie.appendChild(us);
  [h, e, riel, ot, pares, fr, pie].forEach(function (z) { m.appendChild(z); }); ov.appendChild(m); document.body.appendChild(ov); ov.addEventListener('pointerdown', function (z) { if (z.target === ov) { z.preventDefault(); cierra(); } });
  arrastre(e, false); arrastre(riel, true); riel.addEventListener('keydown', function (z) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[z.key]; if (z.key === 'Enter' && B.toco) { z.preventDefault(); return usa(); } if (z.key === 'Home') { z.preventDefault(); return aGrado(0, 300); } if (z.key === 'End') { z.preventDefault(); return aGrado(G.length - 1, 300); } if (!d) return; z.preventDefault(); aGrado(lim(0, G.length - 1, B.i + (B.toco ? d : 0)), 220); });
  var t = document.getElementById('toast'); if (t) t.classList.remove('show'); U.tablero.ubica(ov, m, 600, q.sec + '|' + (q.fi ? q.fi.uid : '') + '|'); document.addEventListener('keydown', teclas, true); window.addEventListener('resize', mide);
  var i0 = G.indexOf(val), b = B; if (i0 < 0 && MIX[val]) { B.mix = val; B.x = Object.assign({}, CERO, MIX[val][1]); i0 = G.indexOf(MIX[val][0]); } mide(true); poner(lim(0, G.length - 1, i0) + .5); riel.focus({ preventScroll: true }); pis.classList.add('on');
  if (o.k === 'Kimura-Takemoto') U.borde.carga().then(function () { if (B === b) pinta(); }, function (er) { console.error('entredos', er); });
  return true;
}
function mide(callado) { if (!B) return; B.W = B.esc.clientWidth; B.H = B.esc.clientHeight; B.D = Math.min(2.5, window.devicePixelRatio || 1); if (B.cv) { var w = Math.round(B.W * B.D), h = Math.round(B.H * B.D); if (B.cv.width !== w || B.cv.height !== h) { B.cv.width = w; B.cv.height = h; } } if (callado !== true) { U.tablero.ubica(B.ov, B.m, 600); poner(B.p); } }
function usa() { // marca la opción de siempre; si ya estaba puesta, queda confirmada
  if (!B || !B.toco) return; var g = B.mix || B.G[Math.floor(B.p)], b = B, f = b.f, ig = String(b.v[f.id] || '') === g, ch = [].filter.call(b.o.box.querySelectorAll('.chips > .chip'), function (c) { return c._v === g; })[0]; cierra(true);
  if (b.fi) { if (ig) { C.dicho(b.fi.uid, [f.id]); U.hoja.refresh(); if (ch) ch.classList.remove('lapiz'); } else if (ch && ch.isConnected) ch.click(); else { M.snapshot(); b.v[f.id] = g; C.dicho(b.fi.uid, [f.id]); U.rapido.renderAll(); } }
  else { var st = U.state(); st._qc = st._qc || {}; st._qc[b.sec + '|' + f.id] = 1; if (!ig) { M.snapshot(); b.v[f.id] = g; if (f.id === 'kimura') b.v.grado = ''; U.rapido.renderAll(); } else U.hoja.refresh(); }
  if (ch && ch.isConnected) { ch.classList.add('edya'); setTimeout(function () { ch.classList.remove('edya'); }, 700); }
}
function encima(o) { var L = document.querySelectorAll('.ov'); return L[L.length - 1] !== o; } // hay otra ventana sobre esta
function teclas(e) {
  if (!B || encima(B.ov)) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cierra(); }
  else if (e.key === 'Tab') { var Q = [].filter.call(B.m.querySelectorAll('button,[tabindex="0"]'), function (x) { return x.offsetParent && !x.disabled; }), i = Q.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); Q[(i < 0 ? 0 : i + (e.shiftKey ? Q.length - 1 : 1)) % Q.length].focus(); }
}
function cierra() {
  if (!B) return; var b = B; cancelAnimationFrame(b.anim); B = null; document.removeEventListener('keydown', teclas, true); window.removeEventListener('resize', mide); b.ov.remove(); U.tablero.vuelve(b.ov);
  try { if (b.antes && b.antes.isConnected) b.antes.focus({ preventScroll: true }); } catch (e) { }
}
// la pregunta que separa dos grados vecinos (la usa corrigen.js)
function criterio(f, a, b, fid) {
  var k = f.id === 'paris' || /^Par[ií]s/.test(f.label || '') ? 'París' : f.id === 'jnet' ? 'JNET' : /kimura/i.test(f.id) ? 'Kimura-Takemoto' : '', S = ES[k]; if (!S) return ''; a = String(a); b = String(b);
  var i = S.g.indexOf(a), j = S.g.indexOf(b); if (i < 0 || j < 0 || Math.abs(i - j) !== 1) return ''; var D = S.dif(S.g[Math.min(i, j)], S.g[Math.max(i, j)], false); return D && D[0] ? S.g[Math.min(i, j)] + ': ' + D[0].charAt(0).toLowerCase() + D[0].slice(1) + '. ' + S.g[Math.max(i, j)] + ': ' + D[1].charAt(0).toLowerCase() + D[1].slice(1) + '.' : '';
}
U.entredos = { criterio: function (f, a, b, fid) { return /^les_sup_esofagica$/.test(fid) ? '' : criterio(f, a, b, fid); }, abre: abre, cierra: cierra, abierto: function () { return !!B; }, ve: function () { return B && { k: B.k, g: B.toco ? B.mix || B.G[B.i] : '', p: B.p, G: B.G, esca: B.esca }; } };
