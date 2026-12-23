/* ===== fotomotor.js — Motor del editor de fotos (v1.2.65) =====
   Convierte la foto original + sus ajustes en la imagen que va al informe. NO destructivo: el original (p.base) nunca
   se toca; p.ed guarda solo los ajustes, así que siempre se puede volver atrás. Todo corre en el computador, sin
   librerías ni internet, y el mismo código dibuja la vista previa y la imagen final (lo que se ve es lo que se imprime).
   ed = { a: enderezar (°), c: recorte {x,y,w,h} 0-1 sobre la foto ya rotada, adj: {ajuste: -100..100},
          ann: [{t,p:[[x,y]…] 0-1 sobre el ORIGINAL,c,s,x}], cal: mm por píxel del original }
   Las anotaciones van en coordenadas del original: al recortar o rotar siguen pegadas a la lesión. */
var U = window.EndoUI; if (!U || !U.rapido) return;
function cv(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function dims(s) { return { w: s.naturalWidth || s.width, h: s.naturalHeight || s.height }; }
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
function blank() { return { a: 0, c: null, adj: {}, ann: [], cal: 0 }; }
function get(p) { return Object.assign(blank(), p.ed || {}); }
function clean(ed) { // sin ceros; null si no queda nada (la foto vuelve a ser la original)
  if (!ed) return null; var a = {}; Object.keys(ed.adj || {}).forEach(function (k) { if (ed.adj[k]) a[k] = ed.adj[k]; });
  var c = ed.c && (ed.c.x > .001 || ed.c.y > .001 || ed.c.w < .998 || ed.c.h < .998) ? ed.c : null;
  return ed.a || c || Object.keys(a).length || (ed.ann || []).length || ed.cal ? { a: ed.a || 0, c: c, adj: a, ann: ed.ann || [], cal: ed.cal || 0 } : null;
}
// ---------- geometría ----------
// marco = foto rotada en pasos de 90°; el enderezado gira la imagen dentro del marco
function geom(d, rot, ed, max, full) {
  var sw = rot % 180 !== 0, FW = sw ? d.h : d.w, FH = sw ? d.w : d.h, c = (!full && ed.c) || { x: 0, y: 0, w: 1, h: 1 };
  var cw = c.w * FW, ch = c.h * FH, s = Math.min(max / Math.max(cw, ch), Math.max(1, Math.min(2, 700 / Math.max(cw, ch)))); // un recorte chico se amplía un poco (no más de 2×)
  var t = (rot + (ed.a || 0)) * Math.PI / 180, co = Math.cos(t), si = Math.sin(t);
  var g = { w: Math.max(1, Math.round(cw * s)), h: Math.max(1, Math.round(ch * s)), s: s, t: t, d: d, tx: FW * s / 2 - c.x * FW * s, ty: FH * s / 2 - c.y * FH * s, FW: FW, FH: FH };
  g.map = function (q) { var x = (q[0] * d.w - d.w / 2) * s, y = (q[1] * d.h - d.h / 2) * s; return [x * co - y * si + g.tx, x * si + y * co + g.ty]; };
  g.inv = function (q) { var x = q[0] - g.tx, y = q[1] - g.ty; return [((x * co + y * si) / s + d.w / 2) / d.w, ((-x * si + y * co) / s + d.h / 2) / d.h]; };
  return g;
}
function halve(src, k) { // reducciones grandes en pasos (más nítido)
  var d = dims(src), w = d.w, h = d.h, s = src;
  while (k < .45) { var t = cv(w / 2, h / 2), x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h, 0, 0, t.width, t.height); s = t; w = t.width; h = t.height; k *= 2; }
  return s;
}
function geo(src, g) {
  var c = cv(g.w, g.h), x = c.getContext('2d', { willReadFrequently: true }), s = halve(src, g.s);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.translate(g.tx, g.ty); x.rotate(g.t); x.drawImage(s, -g.d.w * g.s / 2, -g.d.h * g.s / 2, g.d.w * g.s, g.d.h * g.s); x.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}
// ---------- luz, color y detalle ----------
function box1(a, b, w, h, r) { // desenfoque horizontal de a en b, transpuesto (dos pasadas = las dos direcciones)
  var n = 2 * r + 1;
  for (var y = 0; y < h; y++) {
    var o = y * w, s = a[o] * r, x; for (x = 0; x < r; x++) s += a[o + Math.min(x, w - 1)];
    for (x = 0; x < w; x++) { s += a[o + Math.min(x + r, w - 1)]; b[x * h + y] = s / n; s -= a[o + Math.max(x - r, 0)]; }
  }
}
function blur(a, w, h, r) { r = Math.max(1, Math.round(r)); var t = new Float32Array(a.length), o = new Float32Array(a); for (var i = 0; i < 2; i++) { box1(o, t, w, h, r); box1(t, o, h, w, r); } return o; }
function blurBig(a, w, h, r) { // radios grandes: en miniatura y de vuelta, suave y rápido
  var k = Math.max(1, Math.floor(r / 5)); if (k < 2) return blur(a, w, h, r);
  var W = Math.ceil(w / k), H = Math.ceil(h / k), m = new Float32Array(W * H), x, y;
  for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var s = 0, n = 0; for (var j = y * k; j < Math.min(h, y * k + k); j += 2) for (var i = x * k; i < Math.min(w, x * k + k); i += 2) { s += a[j * w + i]; n++; } m[y * W + x] = s / n; }
  m = blur(m, W, H, r / k); var o = new Float32Array(a.length);
  for (y = 0; y < h; y++) {
    var fy = clamp((y + .5) / k - .5, 0, H - 1), y0 = fy | 0, y1 = Math.min(H - 1, y0 + 1), wy = fy - y0;
    for (x = 0; x < w; x++) { var fx = clamp((x + .5) / k - .5, 0, W - 1), x0 = fx | 0, x1 = Math.min(W - 1, x0 + 1), wx = fx - x0; o[y * w + x] = (m[y0 * W + x0] * (1 - wx) + m[y0 * W + x1] * wx) * (1 - wy) + (m[y1 * W + x0] * (1 - wx) + m[y1 * W + x1] * wx) * wy; }
  }
  return o;
}
function on(adj) { for (var k in adj) if (adj[k]) return true; return false; }
function color(c, adj) {
  if (!on(adj)) return c;
  var v = function (k) { return (adj[k] || 0) / 100; }, w = c.width, h = c.height, N = w * h, L = Math.max(w, h), x = c.getContext('2d'), im = x.getImageData(0, 0, w, h), d = im.data, i, j;
  var den = v('den'), sha = v('sha'), cla = v('cla'), vas = v('vas'), luz = v('luz'), sh = v('som'), hi = v('alt'), sat = v('sat'), con = v('con');
  if (den > 0) for (var k = 0; k < 3; k++) { // ruido: promedia solo con vecinos parecidos (los bordes se conservan)
    var a = new Float32Array(N); for (i = 0, j = k; i < N; i++, j += 4) a[i] = d[j]; var bl = blur(a, w, h, L / 700);
    for (i = 0, j = k; i < N; i++, j += 4) { var q = (bl[i] - a[i]) / 16; d[j] = a[i] + (bl[i] - a[i]) * den * Math.exp(-q * q); }
  }
  var Y = new Float32Array(N); for (i = 0, j = 0; i < N; i++, j += 4) Y[i] = d[j] * .3 + d[j + 1] * .59 + d[j + 2] * .11;
  var fine = sha ? blur(Y, w, h, L / 900) : null, mid = cla || sh || hi || luz ? blurBig(Y, w, h, L * .018) : null, big = luz ? blurBig(Y, w, h, L * .09) : null, G = null, Gm = null;
  if (vas) { G = new Float32Array(N); for (i = 0; i < N; i++) G[i] = d[i * 4 + 1]; Gm = blurBig(G, w, h, L * .011); }
  // curva de exposición y contraste (una sola tabla para los tres canales: no cambia el color)
  var T = new Float32Array(1025), ex = Math.pow(2, v('exp') * 1.5), kn = 1 - .2 * clamp((ex - 1) * 2, 0, 1);
  for (i = 0; i <= 1024; i++) { var z = i / 1024 * 1.6 * ex; z = z <= kn ? z : kn > .995 ? Math.min(1, z) : kn + (1 - kn) * (1 - Math.exp(-(z - kn) / (1 - kn))); // hombro suave: los brillos no se queman de golpe
    if (con > 0) { var s1 = z < .5 ? 2 * z * z : 1 - 2 * (1 - z) * (1 - z); z += (s1 - z) * con; } else if (con < 0) z = .42 + (z - .42) * (1 + con * .6); T[i] = z * 255; }
  var gr = 1 + v('tem') * .22 + v('tin') * .06, gg = 1 - v('tin') * .16, gb = 1 - v('tem') * .22 + v('tin') * .06, id = 1024 / (255 * 1.6);
  for (i = 0, j = 0; i < N; i++, j += 4) {
    var r = d[j], g = d[j + 1], b = d[j + 2], y = Y[i], m = y < 5 ? 0 : y > 26 ? 1 : (y - 5) / 21, f = 1, u; // m: el marco negro de la torre no se toca
    if (luz) { u = 118 / (big[i] + 22); if (u > 2.6) u = 2.6; f *= 1 + (u - 1) * luz * .75 * (u > 1 ? m : 1); }
    if (sh || hi) { var l = mid[i] / 255; if (sh) { u = 1 - l; f *= 1 + sh * (sh > 0 ? 1.1 : .6) * u * u * u * m; } if (hi) { u = clamp((Math.max(l, y / 255) - .5) / .5, 0, 1); f *= 1 + hi * .42 * u * u * (3 - 2 * u); } }
    r *= f; g *= f; b *= f;
    var e = 0; if (sha) { u = y - fine[i]; e += u * sha * 2.2 * (Math.abs(u) < 1.2 ? .3 : 1); } if (cla) e += (y - mid[i]) * cla * .75; if (e) { e = clamp(e, -60, 60) * m; r += e; g += e; b += e; }
    if (vas) { u = (G[i] - Gm[i]) * vas * m; r += u * .35; g += u * 2.1; b += u * 1.6; }
    r = T[clamp(r * gr * id, 0, 1024) | 0]; g = T[clamp(g * gg * id, 0, 1024) | 0]; b = T[clamp(b * gb * id, 0, 1024) | 0];
    if (sat) { y = r * .3 + g * .59 + b * .11; u = 1 + sat; r = y + (r - y) * u; g = y + (g - y) * u; b = y + (b - y) * u; }
    d[j] = r; d[j + 1] = g; d[j + 2] = b;
  }
  x.putImageData(im, 0, 0); return c;
}
// ---------- automático ----------
function stats(src) {
  var d = dims(src), k = 200 / Math.max(d.w, d.h), c = cv(d.w * k, d.h * k), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(halve(src, k), 0, 0, c.width, c.height);
  var a = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, H = new Array(256).fill(0), n = 0, cs = 0, cn = 0, es = 0, en = 0;
  for (var y = 0; y < h; y++) for (var i = 0; i < w; i++) { var j = (y * w + i) * 4, l = a[j] * .3 + a[j + 1] * .59 + a[j + 2] * .11; if (l < 18) continue; H[l | 0]++; n++; var q = Math.hypot((i - w / 2) / w, (y - h / 2) / h); if (q < .2) { cs += l; cn++; } else if (q > .36) { es += l; en++; } }
  var pc = function (p) { var t = n * p, s = 0; for (var i = 0; i < 256; i++) { s += H[i]; if (s >= t) return i / 255; } return 1; };
  return { n: n, a: pc(.02), m: pc(.5), z: pc(.98), dif: cn && en ? Math.abs(Math.log2((cs / cn) / (es / en))) : 0 };
}
// Solo luz y nitidez, con mano suave: nunca cambia el color de la mucosa
function auto(src) {
  var s = stats(src); if (s.n < 200) return { sha: 20 };
  var e = clamp(Math.log2(.42 / Math.max(.05, s.m)) * .6, -.45, .85), r = { sha: 25, cla: 12 }; if (s.z * Math.pow(2, e) > 1.12) e = Math.max(-.2, Math.log2(1.12 / s.z));
  if (Math.abs(e) > .06) r.exp = Math.round(e / 1.5 * 100); if (s.z - s.a < .72) r.con = Math.round(clamp((.72 - (s.z - s.a)) * 80, 4, 28)); if (s.z > .92) r.alt = -30; if (s.dif > .55) r.luz = Math.round(clamp(s.dif * 28, 15, 45));
  return r;
}
// recorte automático: el área más grande con imagen (deja fuera el marco negro y los textos de la torre)
function autoCrop(src, rot, a) {
  var d = dims(src), e = blank(); e.a = a || 0; var g = geom(d, rot, e, 180, true), c = geo(src, g), w = c.width, h = c.height, p = c.getContext('2d').getImageData(0, 0, w, h).data, M = new Uint8Array(w * h), i;
  for (i = 0; i < w * h; i++) M[i] = Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) > 34 ? 1 : 0;
  var best = null, st = [];
  for (i = 0; i < w * h; i++) if (M[i] === 1) {
    var b = { n: 0, col: new Int32Array(w), row: new Int32Array(h) }; st.push(i); M[i] = 2;
    while (st.length) { var q = st.pop(), x = q % w, y = (q / w) | 0; b.n++; b.col[x]++; b.row[y]++; if (x && M[q - 1] === 1) { M[q - 1] = 2; st.push(q - 1); } if (x < w - 1 && M[q + 1] === 1) { M[q + 1] = 2; st.push(q + 1); } if (y && M[q - w] === 1) { M[q - w] = 2; st.push(q - w); } if (y < h - 1 && M[q + w] === 1) { M[q + w] = 2; st.push(q + w); } }
    if (!best || b.n > best.n) best = b;
  }
  if (!best || best.n < w * h * .06) return null;
  var lim = function (A, m) { var x0 = 0, x1 = A.length - 1; while (x0 < x1 && A[x0] < m) x0++; while (x1 > x0 && A[x1] < m) x1--; return [x0, x1 + 1]; }; // una línea suelta pegada a la imagen no agranda el recorte
  var X = lim(best.col, Math.max(2, h * .05)), Yy = lim(best.row, Math.max(2, w * .05)), r = { x: X[0] / w, y: Yy[0] / h, w: (X[1] - X[0]) / w, h: (Yy[1] - Yy[0]) / h };
  return r.w < .15 || r.h < .15 || (r.w > .97 && r.h > .97) ? null : r;
}
// ---------- anotaciones ----------
var FONT = '"Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif';
function mmTxt(mm) { return '≈ ' + String(mm >= 10 ? Math.round(mm) : Math.round(mm * 2) / 2).replace('.', ',') + 'mm'; } // unidad pegada, como en el informe
function len(d, q) { return Math.hypot((q[1][0] - q[0][0]) * d.w, (q[1][1] - q[0][1]) * d.h); }
function dark(c) { return /^#0/.test(c); }
function rectPts(a) { var p = a.p[0], q = a.p[1]; return [p, [q[0], p[1]], q, [p[0], q[1]]]; }
function tag(x, txt, px, py, fs, col, center) {
  x.font = '700 ' + fs + 'px ' + FONT; x.textBaseline = 'middle'; x.textAlign = 'left'; var w = x.measureText(txt).width, L = center ? px - w / 2 : px;
  x.lineJoin = 'round'; x.lineWidth = fs * .24; x.strokeStyle = dark(col) ? 'rgba(255,255,255,.92)' : 'rgba(5,10,14,.85)'; x.strokeText(txt, L, py); x.fillStyle = col; x.fillText(txt, L, py);
  return { x: L, y: py - fs * .62, w: w, h: fs * 1.24 };
}
// env: { map(pt)→px, u: escala (1/1000 del lado mayor), d: dimensiones del original, img: imagen ya procesada para la lupa, toImg(px)→px de img, k: escala img }
function draw(x, a, env) {
  var P = a.p.map(env.map), u = env.u, lw = (a.s === 1 ? 2.6 : a.s === 3 ? 7.5 : 4.6) * u, col = a.c || '#ffe14d', halo = dark(col) ? 'rgba(255,255,255,.85)' : 'rgba(5,10,14,.6)', t = a.t, i;
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  function stroke() { x.strokeStyle = halo; x.lineWidth = lw * 1.75; x.stroke(); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); }
  if (t === 'hide') { x.beginPath(); rectPts(a).map(env.map).forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); x.closePath(); x.fillStyle = '#000'; x.fill(); }
  else if (t === 'arrow') {
    var A = P[0], B = P[1], an = Math.atan2(B[1] - A[1], B[0] - A[0]), D = Math.hypot(B[0] - A[0], B[1] - A[1]), hl = Math.min(lw * 4.6, D * .6), cx = Math.cos(an), sy = Math.sin(an);
    var shape = function () { x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0] - cx * hl * .75, B[1] - sy * hl * .75); }, head = function () { x.beginPath(); x.moveTo(B[0], B[1]); [.46, -.46].forEach(function (o) { x.lineTo(B[0] - Math.cos(an + o) * hl, B[1] - Math.sin(an + o) * hl); }); x.closePath(); };
    x.strokeStyle = halo; shape(); x.lineWidth = lw * 1.75; x.stroke(); head(); x.lineWidth = lw * .8; x.stroke(); x.strokeStyle = x.fillStyle = col; shape(); x.lineWidth = lw; x.stroke(); head(); x.fill();
  } else if (t === 'line') { x.beginPath(); x.moveTo(P[0][0], P[0][1]); x.lineTo(P[1][0], P[1][1]); stroke(); }
  else if (t === 'pen') { x.beginPath(); P.forEach(function (q, i) { if (!i) x.moveTo(q[0], q[1]); else { var n = P[i + 1]; if (n) x.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2); else x.lineTo(q[0], q[1]); } }); stroke(); }
  else if (t === 'rect') { x.beginPath(); rectPts(a).map(env.map).forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); x.closePath(); stroke(); }
  else if (t === 'oval') { var p = a.p[0], q = a.p[1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, rx = Math.abs(q[0] - p[0]) / 2, ry = Math.abs(q[1] - p[1]) / 2; x.beginPath(); for (i = 0; i < 64; i++) { var z = env.map([mx + rx * Math.cos(i / 32 * Math.PI), my + ry * Math.sin(i / 32 * Math.PI)]); x[i ? 'lineTo' : 'moveTo'](z[0], z[1]); } x.closePath(); stroke(); }
  else if (t === 'text') tag(x, a.x || '', P[0][0], P[0][1], (a.s === 1 ? 24 : a.s === 3 ? 48 : 34) * u, col);
  else if (t === 'num') { var R = (a.s === 1 ? 15 : a.s === 3 ? 30 : 21) * u; x.beginPath(); x.arc(P[0][0], P[0][1], R, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = R * .16; x.strokeStyle = halo; x.stroke(); x.font = '800 ' + R * 1.25 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = dark(col) ? '#fff' : '#0a1116'; x.fillText(a.x || '1', P[0][0], P[0][1] + R * .06); }
  else if (t === 'rule' || t === 'cal') {
    var e = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]) + Math.PI / 2, k = lw * 2.4; x.setLineDash(t === 'cal' ? [lw * 2.2, lw * 2] : []);
    x.beginPath(); x.moveTo(P[0][0], P[0][1]); x.lineTo(P[1][0], P[1][1]); stroke(); x.setLineDash([]); x.beginPath(); P.forEach(function (q) { x.moveTo(q[0] - Math.cos(e) * k, q[1] - Math.sin(e) * k); x.lineTo(q[0] + Math.cos(e) * k, q[1] + Math.sin(e) * k); }); stroke();
    var mm = t === 'cal' ? a.mm : env.cal ? len(env.d, a.p) * env.cal : 0, fs = (a.s === 1 ? 22 : a.s === 3 ? 42 : 30) * u, up = Math.sin(e) > 0 ? -1 : 1;
    if (mm) tag(x, t === 'cal' ? 'Ref. ' + String(mm).replace('.', ',') + 'mm' : mmTxt(mm), (P[0][0] + P[1][0]) / 2 + Math.cos(e) * up * fs * 1.5, (P[0][1] + P[1][1]) / 2 + Math.sin(e) * up * fs * 1.1, fs, col, true);
  } else if (t === 'zoom') {
    var r = Math.max(4, Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1])), K = a.k || 2.2, R2 = r * K, C = P[2], an2 = Math.atan2(C[1] - P[0][1], C[0] - P[0][0]), D2 = Math.hypot(C[0] - P[0][0], C[1] - P[0][1]);
    lw *= .7; x.beginPath(); x.arc(P[0][0], P[0][1], r, 0, 7); stroke();
    if (D2 > r + R2) { x.beginPath(); x.moveTo(P[0][0] + Math.cos(an2) * r, P[0][1] + Math.sin(an2) * r); x.lineTo(C[0] - Math.cos(an2) * R2, C[1] - Math.sin(an2) * R2); stroke(); }
    x.save(); x.beginPath(); x.arc(C[0], C[1], R2, 0, 7); x.fillStyle = '#000'; x.fill(); x.clip();
    if (env.img) { var o = env.toImg(P[0]), ir = r * env.k; x.imageSmoothingQuality = 'high'; x.drawImage(env.img, o[0] - ir, o[1] - ir, ir * 2, ir * 2, C[0] - R2, C[1] - R2, R2 * 2, R2 * 2); }
    x.restore(); x.beginPath(); x.arc(C[0], C[1], R2, 0, 7); stroke();
  }
  x.restore();
}
function drawAll(x, ann, env) { ann.forEach(function (a) { if (a.t === 'hide') draw(x, a, env); }); ann.forEach(function (a) { if (a.t !== 'hide' && !(a.t === 'cal' && !a.show)) draw(x, a, env); }); }
// ---------- imagen final ----------
function render(src, rot, ed, max) {
  ed = Object.assign(blank(), ed || {}); var g = geom(dims(src), rot || 0, ed, max), c = color(geo(src, g), ed.adj);
  if (ed.ann.length) {
    var x = c.getContext('2d'), im = null;
    ed.ann.forEach(function (a) { if (a.t === 'hide') draw(x, a, { map: g.map, u: 1, d: g.d }); }); // primero lo oculto: la lupa tampoco puede mostrarlo
    if (ed.ann.some(function (a) { return a.t === 'zoom'; })) { im = cv(c.width, c.height); im.getContext('2d').drawImage(c, 0, 0); }
    drawAll(x, ed.ann, { map: g.map, u: Math.max(c.width, c.height) / 1000, d: g.d, cal: ed.cal, img: im, toImg: function (q) { return q; }, k: 1 });
  }
  return c;
}
// ¿la imagen lleva realce digital que hay que declarar en la leyenda? (brillo, contraste, nitidez y recorte no cuentan)
function enhanced(ed) { var a = (ed && ed.adj) || {}; return (a.vas || 0) >= 10 || Math.abs(a.sat || 0) > 15 || Math.abs(a.tem || 0) > 12 || Math.abs(a.tin || 0) > 12 || (a.cla || 0) > 40; }
function rotCrop(c) { return c ? { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w } : null; } // al rotar 90° a la derecha el recorte acompaña a la imagen
U.fotomotor = { blank: blank, get: get, clean: clean, geom: geom, geo: geo, color: color, on: on, auto: auto, autoCrop: autoCrop, draw: draw, drawAll: drawAll, render: render, enhanced: enhanced, rotCrop: rotCrop, len: len, mmTxt: mmTxt, rectPts: rectPts, stats: stats, cv: cv, dims: dims, clamp: clamp };
