/* ===== borde.js — «El borde se arrastra» (v1.2.80) =====
   Kimura-Takemoto, EGGIM y Praga se informan mirando el órgano. Junto a sus opciones hay un botón «En el mapa»: el borde de la
   atrofia se arrastra y salta de C-0 a O-3, cada territorio del EGGIM pasa de 0 a 1 a 2 con un toque, y las manillas C y M suben
   sobre una regla en cm. Escribe los mismos campos de siempre y la hoja cambia al lado. También al revés: tocar la opción mueve
   el borde. No sugiere el grado: traduce lo que el médico dibuja. Es un esquema, no una medida del área.
   Imágenes propias (assets/borde-*.jpg y .png: mucosa normal, atrófica y columnar, con su máscara). */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M) return;
var IMG = { stoN: 'data:image/jpeg;base64,%%JPG:borde-stoN%%', stoA: 'data:image/jpeg;base64,%%JPG:borde-stoA%%', stoM: 'data:image/png;base64,%%PNG:borde-stoM%%',
  esoN: 'data:image/jpeg;base64,%%JPG:borde-esoN%%', esoB: 'data:image/jpeg;base64,%%JPG:borde-esoB%%', esoM: 'data:image/png;base64,%%PNG:borde-esoM%%' };
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function lim(a, b, x) { return Math.max(a, Math.min(b, x)); }
var R_STO = [-8, 44, 134, 92], R_ESO = [48, 30, 50, 35], UEG = 60, ALTO = 24; // rectángulos de cada dibujo y alto de la regla, en unidades del mapa
var CL = ['C-0', 'C-1', 'C-2', 'C-3', 'O-1', 'O-2', 'O-3'];
var KT = ['Sin atrofia', 'Limitada al antro', 'Curvatura menor, tercio inferior del cuerpo', 'Curvatura menor, tercio superior del cuerpo', 'Sobrepasa el cardias', 'Pared anterior del cuerpo', 'Extensa: cuerpo y fondo'];
var EG = { ame: 'eg_ame', ama: 'eg_ama', inc: 'eg_inc', cme: 'eg_cme', cma: 'eg_cma' };

// ---------- borde atrófico: una curva por grado, y todo lo intermedio ----------
var KF = [
  [[33.6, 95], [33.8, 97.4], [34, 99.8], [34.2, 102.2], [34.4, 104.6], [34.6, 107]], [[62, 100.6], [60.4, 105.6], [59.2, 110.4], [58.2, 115], [57.4, 120], [56.6, 126.4]],
  [[70.2, 91.5], [74.4, 99], [77.2, 106], [78.2, 113.4], [77.6, 121.6], [76.2, 131]], [[68.2, 69.5], [75.6, 78.6], [82, 89.6], [86, 101], [88, 112.4], [88.4, 126]],
  [[79.4, 58], [83.4, 68.4], [86.4, 80.6], [88.6, 93], [92, 106], [96, 121.6]], [[84.6, 53.6], [92.2, 64.4], [96.2, 77.6], [96.8, 91.6], [98, 104], [102, 115]],
  [[91.4, 51], [101.4, 60.6], [105.4, 73.6], [105.8, 87], [104.6, 99], [106.4, 109]]], N = 30, TABLA = null;
function curva(tt) {
  var a = Math.min(5, Math.floor(tt)), f = tt - a, P = KF[a].map(function (p, i) { var q = KF[a + 1][i]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }), o = [];
  var g = function (j) { return P[lim(0, 5, j)]; };
  for (var i = 0; i <= N; i++) { var u = i / N * 5, k = Math.min(4, Math.floor(u)), s = u - k, p0 = g(k - 1), p1 = g(k), p2 = g(k + 1), p3 = g(k + 2); o.push([0, 1].map(function (e) { return .5 * (2 * p1[e] + (p2[e] - p0[e]) * s + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * s * s + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * s * s * s); })); }
  return o;
}
function masCerca(x, y) { // el borde que pasa por debajo del dedo
  if (!TABLA) { TABLA = []; for (var n = 0; n <= 120; n++) TABLA.push(curva(n / 20)); }
  var mejor = 1e9, r = [B.t, .5]; TABLA.forEach(function (c, i) { c.forEach(function (p, j) { var d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y) + (i / 20 - B.t) * (i / 20 - B.t) * .4; if (d < mejor) { mejor = d; r = [i / 20, j / N]; } }); }); return r;
}
// ---------- territorios del EGGIM ----------
var TE = {
  ame: { n: 'Antro, curvatura menor', c: [48.6, 104], g: [[35.5, 97.4], [44, 99.6], [53, 101.4], [60.4, 101.6], [59.4, 110.4], [48, 108], [36, 102.6]] },
  ama: { n: 'Antro, curvatura mayor', c: [55.6, 117], g: [[36.4, 104], [47.6, 109.4], [59.2, 111.8], [68, 111.4], [70.6, 127.6], [61.6, 125.4], [51.6, 120], [42, 112]] },
  inc: { n: 'Incisura', c: [68.4, 103.4], g: [[62, 101.8], [67.4, 100.6], [70.8, 96.4], [71.4, 91.4], [77.6, 94.6], [76.4, 102.6], [70, 109.6], [61, 110.4]] },
  cme: { n: 'Cuerpo, curvatura menor', c: [77.4, 79.6], g: [[70, 67.6], [81.4, 65.8], [85.4, 76], [84.4, 86.6], [79, 93.4], [72.2, 89.4], [71, 78]] },
  cma: { n: 'Cuerpo, curvatura mayor', c: [93.6, 95], g: [[84, 66.4], [106.4, 68], [109, 82], [106.4, 98], [97, 113.6], [84.6, 124.2], [72.6, 127.4], [70.2, 111.4], [78, 103.4], [79.6, 95], [86, 87.4], [87.2, 76]] } };
function azar(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function dentro(g, x, y) { var d = false; for (var i = 0, j = g.length - 1; i < g.length; j = i++) if ((g[i][1] > y) !== (g[j][1] > y) && x < (g[j][0] - g[i][0]) * (y - g[i][1]) / (g[j][1] - g[i][1]) + g[i][0]) d = !d; return d; }
function orilla(g, x, y) { var m = 1e9; g.forEach(function (a, i) { var b = g[(i + 1) % g.length], l = (b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]), u = lim(0, 1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l); m = Math.min(m, Math.hypot(x - a[0] - u * (b[0] - a[0]), y - a[1] - u * (b[1] - a[1]))); }); return m; }
function placas() { // siempre en el mismo lugar
  Object.keys(TE).forEach(function (k, q) {
    var T = TE[k]; if (T.p) return; T.p = []; var xs = T.g.map(function (p) { return p[0]; }), ys = T.g.map(function (p) { return p[1]; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), meta = k === 'cma' ? 40 : k === 'ama' ? 24 : 15;
    for (var i = 0; i < 1500 && T.p.length < meta; i++) {
      var x = x0 + azar(i + q * 977) * (x1 - x0), y = y0 + azar(i * 3.3 + q * 577 + 9) * (y1 - y0), r = 1.05 + azar(i * 7.7 + q) * 1.5, f = []; if (!(Math.hypot(x - T.c[0], y - T.c[1]) > 3.4 + r && dentro(T.g, x, y) && orilla(T.g, x, y) > r * .8 && T.p.every(function (p) { return Math.hypot(p.x - x, p.y - y) > (p.r + r) * .92; }))) continue;
      for (var j = 0; j < 9; j++) f.push(.74 + azar(i * 1.9 + j * 5.3 + q) * .5); T.p.push({ x: x, y: y, r: r, f: f });
    }
    T.p.sort(function (a, b) { return azar(a.x) - azar(b.x); });
  });
}

// ---------- dibujo ----------
var im = null, capa = null, chica = null;
function nuevo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function recortar(img, mas, sombra) { // color (jpg) + transparencia (png)
  var w = img.naturalWidth, h = img.naturalHeight, c = nuevo(w, h), x = c.getContext('2d'); x.drawImage(mas, 0, 0, w, h); var m = x.getImageData(0, 0, w, h).data; x.drawImage(img, 0, 0); var d = x.getImageData(0, 0, w, h); for (var i = 0; i < m.length; i += 4) d.data[i + 3] = m[i]; x.putImageData(d, 0, 0);
  if (!sombra) return c; var o = nuevo(w, h), y = o.getContext('2d'); y.shadowColor = 'rgba(70,22,20,.3)'; y.shadowBlur = w * .016; y.shadowOffsetY = w * .006; y.drawImage(c, 0, 0); return o;
}
function carga() {
  if (im) return Promise.resolve(im); var I = {};
  return Promise.all(Object.keys(IMG).map(function (k) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { I[k] = i; ok(); }; i.onerror = no; i.src = IMG[k]; }); })).then(function () {
    capa = nuevo(1, 1); chica = nuevo(1, 1); im = { stoN: recortar(I.stoN, I.stoM, true), stoA: recortar(I.stoA, I.stoM), esoN: recortar(I.esoN, I.esoM, true), esoB: recortar(I.esoB, I.esoM) }; return im;
  });
}
function encuadre(w, h, k) { var r = w / h, a = [0, 45.6, 0, 88.2], b = [0, 33, 0, 31.4]; a[2] = a[3] * r; a[0] = 116.6 - a[2]; if (r > 1.7) a[0] = 72 - a[2] / 2 - 8; b[2] = b[3] * r; b[0] = 74.8 - b[2] / 2; return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
function izq(y) { return 71.1 + (60 - y) * .108; }
function der(y) { return 78.2 + (60 - y) * .145; }
function pintar(x, w, h, V, o) {
  var D = o.D || B.D, s = w / V[2], px = function (v) { return (v - V[0]) * s; }, py = function (v) { return (v - V[1]) * s; };
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
  var poner = function (g, i, r) { g.drawImage(i, px(r[0]), py(r[1]), r[2] * s, r[3] * s); };
  if (o.cam < 1) { x.globalAlpha = 1; poner(x, im.stoN, R_STO); }
  if (o.cam > 0) { x.globalAlpha = o.cam; poner(x, im.esoN, R_ESO); x.globalAlpha = 1; }
  // zona alterada: se recorta con un borde suave, como en la mucosa de verdad
  var zona = function (img, r, forma, q) {
    if (capa.width !== w || capa.height !== h) { capa.width = w; capa.height = h; } var cw = Math.max(2, Math.round(w / q)), ch = Math.max(2, Math.round(h / q)); chica.width = cw; chica.height = ch;
    var g = chica.getContext('2d'); g.setTransform(cw / w, 0, 0, ch / h, 0, 0); g.fillStyle = '#000'; g.beginPath(); forma(g); g.fill();
    var l = capa.getContext('2d'); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h); l.imageSmoothingEnabled = true; l.drawImage(chica, 0, 0, w, h); l.globalCompositeOperation = 'source-in'; poner(l, img, r); x.drawImage(capa, 0, 0);
  };
  var P, i, linea = function (g, P) { g.beginPath(); P.forEach(function (p, i) { if (i) g.lineTo(px(p[0]), py(p[1])); else g.moveTo(px(p[0]), py(p[1])); }); };
  x.lineCap = x.lineJoin = 'round';
  if (o.modo === 'atrofia') {
    if (o.t > .02) { P = curva(o.t); zona(im.stoA, R_STO, function (g) {
      P.forEach(function (p, i) { var q = P[Math.min(N, i + 1)], a = P[Math.max(0, i - 1)], l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, e = Math.sin(i * 1.7) * .5 + Math.sin(i * .83 + 2) * .5, X = p[0] - (q[1] - a[1]) / l * e, Y = p[1] + (q[0] - a[0]) / l * e; if (i) g.lineTo(px(X), py(Y)); else g.moveTo(px(X), py(Y)); });
      var f = P[N], z = P[0]; g.lineTo(px(f[0]), py(150)); g.lineTo(px(-20), py(150)); g.lineTo(px(-20), py(30)); g.lineTo(px(z[0]), py(30)); }, 5); }
    if (o.rieles > .01) for (i = 1; i < 7; i++) { linea(x, curva(i)); x.strokeStyle = 'rgba(255,255,255,' + .6 * o.rieles + ')'; x.lineWidth = 1.3 * D; x.setLineDash([1.5 * D, 5 * D]); x.stroke(); x.setLineDash([]); }
    P = curva(o.t); if (capa.width !== w || capa.height !== h) { capa.width = w; capa.height = h; } var l = capa.getContext('2d'); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h); l.lineCap = 'round'; linea(l, P);
    l.strokeStyle = '#fff'; l.lineWidth = 6.4 * D; l.stroke(); l.strokeStyle = '#0d7480'; l.lineWidth = 3 * D; l.stroke(); l.globalCompositeOperation = 'destination-in'; poner(l, im.stoA, R_STO); x.drawImage(capa, 0, 0);
  }
  if (o.modo === 'metaplasia') Object.keys(TE).forEach(function (k) {
    var T = TE[k], a = B.egA[k];
    T.p.forEach(function (p, i) {
      var z = lim(0, 1, (a * T.p.length - i) / 2.4); if (!z) return; var r = p.r * s * z * (2 - z), X = px(p.x), Y = py(p.y);
      var forma = function (dx, dy, m) { x.beginPath(); for (var j = 0; j <= 9; j++) { var q = j % 9, q1 = (j + 1) % 9, A = q * Math.PI * 2 / 9, E = (q + 1) * Math.PI * 2 / 9, ra = r * p.f[q] * m, rb = r * p.f[q1] * m, ax = X + dx + Math.cos(A) * ra, ay = Y + dy + Math.sin(A) * ra, bx = X + dx + Math.cos(E) * rb, by = Y + dy + Math.sin(E) * rb; if (j) x.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2); else x.moveTo((ax + bx) / 2, (ay + by) / 2); } x.closePath(); };
      forma(.12 * s, .2 * s, 1.05); x.fillStyle = 'rgba(110,34,30,.36)'; x.fill(); var g = x.createRadialGradient(X - r * .3, Y - r * .4, r * .1, X, Y, r * 1.2); g.addColorStop(0, 'rgba(253,240,231,.96)'); g.addColorStop(.75, 'rgba(249,228,216,.94)'); g.addColorStop(1, 'rgba(238,204,190,.86)'); forma(0, 0, 1); x.fillStyle = g; x.fill();
    });
    linea(x, T.g); x.closePath(); if (B.des.k === k && B.des.a > 0) { x.fillStyle = 'rgba(255,255,255,' + B.des.a * .4 + ')'; x.fill(); } x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1.4 * D; x.setLineDash([2 * D, 4.5 * D]); x.stroke(); x.setLineDash([]);
  });
  if (o.modo === 'barrett' && o.cam > .25) {
    var K = ALTO / B.reg; x.globalAlpha = Math.min(1, (o.cam - .25) / .75);
    if (o.m > .02) zona(im.esoB, R_ESO, function (g) {
      for (var i = 0; i <= 40; i++) { var u = i / 40, pr = Math.max.apply(0, [[.2, .66], [.53, 1], [.86, .42]].map(function (b) { return b[1] * Math.exp(-Math.pow((u - b[0]) / .125, 2)); })), y = UEG - (o.c + (o.m - o.c) * pr) * K + (Math.sin(u * 21) + Math.sin(u * 37 + 1)) * .16, X = izq(y) - .6 + u * (der(y) - izq(y) + 1.2); if (i) g.lineTo(px(X), py(y)); else g.moveTo(px(X), py(y)); }
      g.lineTo(px(84), py(64)); g.lineTo(px(66), py(64)); }, 2.6);
    var est = getComputedStyle(B.m), tinta = est.getPropertyValue('--ink3').trim() || '#5e6e81', fondo = getComputedStyle(B.esc).backgroundColor, rx = 86.4, eje = function () { x.beginPath(); x.moveTo(px(rx), py(UEG)); x.lineTo(px(rx), py(UEG - ALTO - .8)); x.stroke(); };
    x.strokeStyle = fondo; x.lineWidth = 5 * D; eje(); x.strokeStyle = tinta; x.fillStyle = tinta; x.lineWidth = 1.4 * D; eje(); x.font = '600 ' + 13 * D + 'px ' + getComputedStyle(document.body).fontFamily; x.textBaseline = 'middle';
    var salto = B.reg > 13 ? 3 : B.reg > 7 ? 2 : 1, top = Math.round(B.reg / salto) * salto;
    for (i = 0; i <= top; i += salto) { var y = py(UEG - i * K); x.beginPath(); x.moveTo(px(rx), y); x.lineTo(px(rx) + 7 * D, y); x.stroke(); if (y > 10 * D) { var T = i ? i === top ? i + 'cm' : String(i) : 'UEG'; x.save(); x.strokeStyle = fondo; x.lineWidth = 5 * D; x.strokeText(T, px(rx) + 12 * D, y); x.restore(); x.fillText(T, px(rx) + 12 * D, y); } }
    var raya = function (v, a, b) { var y = UEG - v * K; x.beginPath(); x.moveTo(px(a), py(y)); x.lineTo(px(b), py(y)); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5 * D; x.stroke(); x.strokeStyle = '#0d7480'; x.lineWidth = 2.4 * D; x.stroke(); };
    raya(o.c, 67.4, der(UEG - o.c * K) + .3); raya(o.m, izq(UEG - o.m * K) - .3, 83.4); x.globalAlpha = 1;
  }
}
var B = null; // panel abierto
function sitio(e, x, y) { e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
function cuadro() {
  if (!B || !B.listo) return; B.V = encuadre(B.W, B.H, B.cam); var V = B.V, s = B.W / V[2], X = function (v) { return (v - V[0]) * s; }, Y = function (v) { return (v - V[1]) * s; }, K = ALTO / B.reg;
  pintar(B.cx, B.cv.width, B.cv.height, V, { modo: B.modo, t: B.t, cam: B.cam, rieles: B.rieles, c: B.cA, m: B.mA });
  var p = curva(B.t)[Math.round(lim(.12, .88, B.sPer) * N)]; sitio(B.pk, X(p[0]), Y(p[1])); sitio(B.pc, X(67.2), Y(UEG - B.cA * K)); sitio(B.pm, X(83.4), Y(UEG - B.mA * K));
  B.terr.forEach(function (b) { var c = TE[b._k].c; sitio(b, X(c[0]), Y(c[1])); });
}
function suave(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
function sale(k) { return 1 - Math.pow(1 - k, 3); }
function mover(ms, fn, ease, fin) { var b = B; if (quieto() || ms <= 0) { fn(1); cuadro(); if (fin) fin(); return; } var i = performance.now(), p = function (a) { if (B !== b) return; var k = lim(0, 1, (a - i) / ms); fn((ease || suave)(k)); cuadro(); if (k < 1) requestAnimationFrame(p); else if (fin) fin(); }; requestAnimationFrame(p); }

// ---------- lo que dice el informe ----------
function est() { return U.state().sections.estomago; }
var QUE = ''; // con dos Barrett en el informe: el de la tarjeta desde donde se abrió
function barr() { var s = U.state().sections.esofago, L = s ? s.findings.filter(function (f) { return f.fid === 'eso_barrett'; }) : []; return L.filter(function (f) { return f.uid === QUE; })[0] || L[0] || null; }
function HAS(x) { return x !== '' && x != null; }
function cmDe(x) { return parseFloat(String(x == null ? '' : x).replace(',', '.')) || 0; } // «1,5» escrito en la tarjeta
function lee() {
  var v = (est() || { v: {} }).v, b = barr(), e = {}; Object.keys(EG).forEach(function (k) { e[k] = v.eggim_on ? lim(0, 2, parseInt(v[EG[k]], 10) || 0) : 0; });
  return { k: Math.max(0, CL.indexOf(v.kimura)), eg: e, on: !!v.eggim_on, c: b ? Math.max(0, cmDe(b.v.c)) : 0, m: b ? Math.max(0, cmDe(b.v.m)) : 0, hayB: !!b, hc: !b || HAS(b.v.c), hm: !b || HAS(b.v.m) };
}
function dicho(s, id) { var st = U.state(); st._qc = st._qc || {}; st._qc[s + '|' + id] = 1; }
function hecho() { B.sucio = true; U.hoja.guarda(); U.hoja.refresh(); }
function ponK(k) { var s = est(); if (!s) return; if (s.v.kimura === CL[k]) { dicho('estomago', 'kimura'); return U.hoja.refresh(); } M.snapshot(); s.v.kimura = CL[k]; s.v.grado = ''; dicho('estomago', 'kimura'); B.d.k = k; hecho(); }
function ponE(k, n) { var s = est(); if (!s) return; M.snapshot(); if (!s.v.eggim_on) { s.v.eggim_on = true; Object.keys(EG).forEach(function (q) { s.v[EG[q]] = '0'; }); } s.v[EG[k]] = String(n); Object.keys(EG).forEach(function (q) { dicho('estomago', EG[q]); }); B.d.eg[k] = n; B.d.on = true; hecho(); }
function ponB(c, m, otro) {
  var b = barr(); if (!b) { if (!m) return; C.pon('esofago', 'eso_barrett', { c: c, m: m }, [B.q === 'c' ? 'm' : 'c']); B.d.hc = B.d.hm = true; B.sucio = true; B.gesto = true; }
  else { var ks = ['c', 'm'].filter(function (k) { if (!HAS(b.v[k]) && k !== B.q) return false; /* el que no se tocó y nadie dijo, sigue por llenar */ return !HAS(b.v[k]) || cmDe(b.v[k]) !== (k === 'c' ? c : m); }); if (!ks.length) return B.q ? C.dicho(b.uid, B.q) : 0; if (!B.gesto || otro) { M.snapshot(); B.gesto = true; } ks.forEach(function (k) { b.v[k] = k === 'c' ? c : m; B.d['h' + k] = true; }); C.dicho(b.uid, ks); hecho(); }
  B.d.c = c; B.d.m = m; B.d.hayB = true;
}

// ---------- movimiento y lectura ----------
function escribe() {
  var d = B.d, k, g, s, p; if (B.modo === 'atrofia') { k = 'Kimura-Takemoto'; var n = Math.round(B.tFin); g = CL[n]; s = KT[n]; p = 'Arrastra el borde'; B.pk.setAttribute('aria-valuenow', n); B.pk.setAttribute('aria-valuetext', CL[n]); [].forEach.call(B.ctl.querySelectorAll('.chip'), function (b, i) { b.classList.toggle('on', i === n); b.setAttribute('aria-pressed', i === n); }); }
  else if (B.modo === 'metaplasia') { k = 'EGGIM'; var t = 0; Object.keys(EG).forEach(function (q) { t += d.eg[q]; }); g = d.on ? t + '/10' : '—'; s = B.ult ? TE[B.ult].n + ': ' + d.eg[B.ult] : d.on ? 'Cinco territorios' : 'Sin evaluar'; p = 'Toca un territorio'; B.terr.forEach(function (b) { var v = d.eg[b._k]; b.setAttribute('data-v', v); b.firstChild.textContent = v; b.setAttribute('aria-label', TE[b._k].n + ', ' + v); }); }
  else { k = 'Praga'; var cT = d.hc ? String(d.c).replace('.', ',') : '?', mT = d.hm ? String(d.m).replace('.', ',') : '?'; g = d.hayB ? 'C' + cT + 'M' + mT : '—'; s = !d.hayB ? 'Sin Barrett informado' : !d.hc ? 'Falta C: arrástralo o usa sus flechas' : !d.hm ? 'Falta M: arrástralo o usa sus flechas' : d.m < 1 ? 'Línea Z irregular' : d.m >= 3 ? 'Segmento largo' : 'Segmento corto'; p = d.hayB ? 'Arrastra C y M' : 'Arrastra M para agregarlo'; B.nc.textContent = 'C ' + cT + (d.hc ? 'cm' : ''); B.nm.textContent = 'M ' + mT + (d.hm ? 'cm' : ''); [[B.pc, d.c, d.hc], [B.pm, d.m, d.hm]].forEach(function (a) { a[0].setAttribute('aria-valuenow', a[1]); a[0].setAttribute('aria-valuetext', a[2] ? a[1] + 'cm' : 'por llenar'); }); }
  B.lk.textContent = k; B.ls.textContent = s; B.lp.textContent = p; if (B.lg.textContent !== g) { B.lg.textContent = g; B.lg.classList.remove('pop'); void B.lg.offsetWidth; if (!quieto()) B.lg.classList.add('pop'); }
}
function irT(k, ms) { var a = B.t, yo = ++B.tok; B.tFin = B.tMeta = k; escribe(); mover(ms || 220, function (e) { if (yo === B.tok) B.t = a + (k - a) * e; }, sale); }
function irE(k, n) { var a = B.egA[k], b = [0, .3, 1][n]; B.ult = k; B.d.eg[k] = n; escribe(); B.des = { k: k, a: 1 }; mover(300, function (e) { B.egA[k] = a + (b - a) * e; B.des.a = 1 - e; }, sale); }
function reglaDe(m) { return m > 12 ? 20 : m > 6 ? 12 : 6; }
function irB(c, m, ms) { var a = B.cA, b = B.mA, r = B.reg, q = Math.max(B.tomando ? r : 0, reglaDe(m)), yo = ++B.tokB; B.d.c = c; B.d.m = m; escribe(); mover(ms || 200, function (e) { if (yo !== B.tokB) return; B.cA = a + (c - a) * e; B.mA = b + (m - b) * e; B.reg = r + (q - r) * e; }, sale); }
function rieles(a) { var b = B.rieles; mover(200, function (e) { B.rieles = b + (a - b) * e; }); }
function persigue() { // el borde alcanza al dedo sin saltos
  if (B.seg) return; var b = B, p = function () { if (B !== b) return; var d = B.tMeta - B.t; B.t += Math.abs(d) < .01 ? d : d * .38; B.rieles += ((B.tomando ? 1 : 0) - B.rieles) * .18; B.tFin = B.t; escribe(); cuadro(); B.seg = B.tomando || Math.abs(B.tMeta - B.t) > .01 ? requestAnimationFrame(p) : 0; }; B.seg = requestAnimationFrame(p);
}
function fijaB(q, n, g) { g = g || B.d; n = lim(0, 20, n); return q === 'c' ? [n, Math.max(n, g.m)] : [Math.min(g.c, n), n]; } // g: C y M de cuando se tomó el borde (pasarse y volver no cambia el otro)
function pasoB(q, d) { B.q = q; if (!B.d.hm && B.d.hc && q === 'm') B.d.m = Math.max(B.d.m, B.d.c); /* M sin escribir: parte de C, nunca la baja */ var r = fijaB(q, (q === 'c' ? B.d.c : B.d.m) + d); B.gesto = false; ponB(r[0], r[1]); irB(r[0], r[1]); }
function modoA(m, seco) { // a Barrett se llega volando hasta el esófago
  B.modo = m; B.ult = ''; controles(); escribe(); var a = B.cam, b = m === 'barrett' ? 1 : 0; if (a === b) return cuadro(); B.pc.style.opacity = B.pm.style.opacity = 0; mover(seco ? 0 : 420, function (e) { B.cam = a + (b - a) * e; }, null, function () { if (B) B.pc.style.opacity = B.pm.style.opacity = 1; });
}
function controles() {
  var c = B.ctl; c.innerHTML = ''; c.className = 'bdctl ' + B.modo;
  if (B.modo === 'atrofia') CL.forEach(function (k, i) { var b = mk('button', 'chip', k); b.type = 'button'; b.title = KT[i]; b.onclick = function () { B.sPer = .5; ponK(i); irT(i, 300); }; c.appendChild(b); });
  else if (B.modo === 'metaplasia') [['0', 'sin MI'], ['1', '≤30%'], ['2', '>30%']].forEach(function (x) { var s = mk('span', 'bdley'); s.appendChild(mk('i', 'n' + x[0], x[0])); s.appendChild(document.createTextNode(x[1])); c.appendChild(s); });
  else ['c', 'm'].forEach(function (q) { var d = mk('div', 'bdpaso'), a = mk('button', null, '−'), n = mk('b'), z = mk('button', null, '+'); a.type = z.type = 'button'; a.setAttribute('aria-label', q.toUpperCase() + ' menos'); z.setAttribute('aria-label', q.toUpperCase() + ' más'); a.onclick = function () { pasoB(q, -1); }; z.onclick = function () { pasoB(q, 1); }; d.appendChild(a); d.appendChild(n); d.appendChild(z); B['n' + q] = n; c.appendChild(d); });
  B.pk.style.display = B.modo === 'atrofia' ? '' : 'none'; B.pc.style.display = B.pm.style.display = B.modo === 'barrett' ? '' : 'none'; B.terr.forEach(function (b) { b.style.display = B.modo === 'metaplasia' ? '' : 'none'; });
  B.zona.style.touchAction = B.modo === 'metaplasia' ? 'manipulation' : 'none'; [].forEach.call(B.tabs.children, function (b) { var on = b._m === B.modo; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
}
// ---------- el dedo ----------
function aqui(e) { var r = B.esc.getBoundingClientRect(), s = B.W / B.V[2]; return [(e.clientX - r.left) / s + B.V[0], (e.clientY - r.top) / s + B.V[1]]; }
function baja(e, q) {
  if (!B.listo) return; B.lp.style.opacity = 0; var p = aqui(e);
  if (B.modo === 'metaplasia') { var k = Object.keys(TE).filter(function (z) { return dentro(TE[z].g, p[0], p[1]); })[0]; if (k) { var n = (B.d.eg[k] + 1) % 3; ponE(k, n); irE(k, n); } return; }
  e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); B.tomando = true;
  if (B.modo === 'barrett') { var rg = reglaDe(B.d.m), cm = (UEG - p[1]) * rg / ALTO; B.q = q || (Math.abs(cm - B.d.c) < Math.abs(cm - B.d.m) || (B.d.c === B.d.m && p[0] < 75) ? 'c' : 'm'); (B.q === 'c' ? B.pc : B.pm).classList.add('act'); B.gesto = false; B.ar = { c: B.d.c, m0: B.d.m, hay: B.d.hayB, s: barr() && barr()._s && JSON.stringify(barr()._s), y: p[1], v: q ? (B.q === 'c' ? B.d.c : B.d.m) : cm, rg: rg, m: !q }; } else { B.pk.classList.add('act'); B.tok++; }
  sigue(e);
}
function sigue(e) {
  if (!B || !B.tomando) return; var p = aqui(e);
  if (B.modo === 'atrofia') { var r = masCerca(p[0], p[1]); B.tMeta = r[0]; B.sPer += (r[1] - B.sPer) * .5; persigue(); }
  else { var A = B.ar, dy = A.y - p[1]; if (!A.m) { if (Math.abs(dy) * B.W / B.V[2] < 4) return; A.m = true; } var cm = Math.round(A.v + dy * A.rg / ALTO); if (cm > A.rg && A.rg < 20) { cm = A.rg + 1; A.y = p[1]; A.v = cm; A.rg = A.rg < 12 ? 12 : 20; } /* pasó el tope: la regla crece un tramo y el dedo sigue desde ahí */ var z = fijaB(B.q, cm, { c: A.c, m: A.m0 }); if (z[0] !== B.d.c || z[1] !== B.d.m) { ponB(z[0], z[1]); irB(z[0], z[1], 140); } }
}
function suelta(e) {
  if (!B || !B.tomando) return; if (e && e.type === 'pointercancel') return corta(); B.tomando = false; [].forEach.call(B.esc.querySelectorAll('.act'), function (x) { x.classList.remove('act'); });
  if (B.modo === 'atrofia') { cancelAnimationFrame(B.seg); B.seg = 0; var k = Math.round(B.tMeta); irT(k, 200); rieles(0); ponK(k); } else { var A = B.ar, b = barr(), otro = B.q === 'c' ? 'm' : 'c'; if (A.s && b && b._s && B.d[otro] === (otro === 'm' ? A.m0 : A.c)) b._s[otro] = JSON.parse(A.s)[otro]; irB(B.d.c, B.d.m, 200); if (B.sucio) U.hoja.refresh(); } // el dato que volvió a su valor sigue como estaba, en lápiz o en tinta
}
function corta() { // el gesto se interrumpió (llamada, aviso del sistema): queda como estaba
  B.tomando = false; [].forEach.call(B.esc.querySelectorAll('.act'), function (x) { x.classList.remove('act'); });
  if (B.modo === 'atrofia') { cancelAnimationFrame(B.seg); B.seg = 0; rieles(0); irT(B.d.k, 200); } else if (B.modo === 'barrett') { if (B.gesto) { M.undo(); B.gesto = false; } vuelve(); irB(B.d.c, B.d.m, 200); }
}
function flecha(el, f) { el.addEventListener('keydown', function (e) { var d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); f(d); }); }

// ---------- abrir y cerrar ----------
var PER = '<i><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M5.500 4 2 8l3.500 4M10.500 4 14 8l-3.500 4"/></svg></i>';
function perilla(h, t, max) { var b = mk('button', 'bdper'); b.type = 'button'; b.innerHTML = h; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', t); b.setAttribute('aria-valuemin', 0); b.setAttribute('aria-valuemax', max); return b; }
function abre(modo) {
  if (B || C.plantilla() && modo === 'barrett' || !U.state().sections.estomago) return false; placas();
  var ov = mk('div', 'ov tbov bdov'), m = mk('div', 'modal tbm bdm'), h = mk('div', 'tbh'), x = mk('button', 'btn ghost sm', '✕'), tabs = mk('div', 'bdtabs'), esc = mk('div', 'bdesc'), cv = mk('canvas'), zona = mk('div', 'bdzona'), lec = mk('div', 'bdlec'); m.tabIndex = -1; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Informar en el mapa: atrofia, metaplasia y Barrett');
  tabs.setAttribute('role', 'tablist'); [['atrofia', 'Atrofia'], ['metaplasia', 'Metaplasia'], ['barrett', 'Barrett']].forEach(function (a) { var b = mk('button', null, a[1]); b.type = 'button'; b._m = a[0]; b.setAttribute('role', 'tab'); b.onclick = function () { if (B.modo !== a[0]) modoA(a[0]); }; tabs.appendChild(b); });
  x.setAttribute('aria-label', 'Cerrar'); x.onclick = cierra; h.appendChild(tabs); if (U.tuto) U.tuto(h, null, 'borde', 1); h.appendChild(x); m.appendChild(h); esc.appendChild(cv); esc.appendChild(zona);
  var lk = mk('span', 'k'), lg = mk('span', 'g'), ls = mk('span', 's'), lp = mk('span', 'p'); [lk, lg, ls, lp].forEach(function (e) { lec.appendChild(e); }); lg.setAttribute('aria-live', 'polite'); esc.appendChild(lec);
  var pk = perilla(PER, 'Borde de la atrofia', 6), pc = perilla('<i>C</i>', 'Extensión circunferencial', 20), pm = perilla('<i>M</i>', 'Extensión máxima', 20); [pk, pc, pm].forEach(function (e) { esc.appendChild(e); });
  var terr = Object.keys(TE).map(function (k) { var b = mk('button', 'bdterr'); b.type = 'button'; b._k = k; b.appendChild(mk('i', null, '0')); b.onclick = function () { var n = (B.d.eg[k] + 1) % 3; ponE(k, n); irE(k, n); }; esc.appendChild(b); return b; });
  var ctl = mk('div', 'bdctl'), pie = mk('div', 'tbpie'), nota = mk('small', 'bdnota', 'Esquema de referencia, no mide el área.'), ok = mk('button', 'btn primary', 'Listo'); ok.type = 'button'; ok.onclick = cierra; pie.appendChild(nota); pie.appendChild(ok); m.appendChild(esc); m.appendChild(ctl); m.appendChild(pie); ov.appendChild(m); document.body.appendChild(ov);
  ov.addEventListener('pointerdown', function (e) { if (e.target === ov) { e.preventDefault(); cierra(); } });
  var d = lee(); B = { ov: ov, m: m, esc: esc, cv: cv, cx: cv.getContext('2d'), zona: zona, tabs: tabs, lk: lk, lg: lg, ls: ls, lp: lp, pk: pk, pc: pc, pm: pm, terr: terr, ctl: ctl, d: d, modo: modo || 'atrofia', t: d.k, tFin: d.k, tMeta: d.k, sPer: .5, cA: d.c, mA: d.m, reg: reglaDe(d.m), cam: modo === 'barrett' ? 1 : 0, rieles: 0, des: { k: '', a: 0 }, egA: {}, ult: '', tok: 0, tokB: 0, seg: 0, W: 1, H: 1, D: 1, V: [0, 0, 1, 1], antes: document.activeElement };
  Object.keys(EG).forEach(function (k) { B.egA[k] = [0, .3, 1][d.eg[k]]; });
  [[zona, ''], [pk, ''], [pc, 'c'], [pm, 'm']].forEach(function (a) { a[0].addEventListener('pointerdown', function (e) { baja(e, a[1]); }); a[0].addEventListener('pointermove', sigue); a[0].addEventListener('pointerup', suelta); a[0].addEventListener('pointercancel', suelta); });
  flecha(pk, function (z) { var k = lim(0, 6, Math.round(B.tFin) + z); ponK(k); irT(k, 220); }); flecha(pc, function (z) { pasoB('c', z); }); flecha(pm, function (z) { pasoB('m', z); });
  var t = document.getElementById('toast'); if (t) t.classList.remove('show'); U.tablero.ubica(ov, m, 620, modo === 'barrett' ? 'esofago|' : 'estomago|'); controles(); escribe(); document.addEventListener('keydown', teclas, true); window.addEventListener('resize', mide); m.focus({ preventScroll: true });
  var b = B; carga().then(function () { if (B !== b) return; B.listo = true; mide(); }, function (e) { console.error('borde', e); }); return true;
}
function mide() { if (!B) return; B.W = B.esc.clientWidth; B.H = B.esc.clientHeight; B.D = Math.min(2.5, window.devicePixelRatio || 1); var w = Math.round(B.W * B.D), h = Math.round(B.H * B.D); if (B.cv.width !== w || B.cv.height !== h) { B.cv.width = w; B.cv.height = h; } cuadro(); }
function encima(o) { var L = document.querySelectorAll('.ov'); return L[L.length - 1] !== o; } // hay otra ventana sobre esta
function teclas(e) {
  if (!B || encima(B.ov)) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); M.undo(); B.sucio = true; vuelve(); return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cierra(); }
  else if (e.key === 'Tab') { var Q = [].filter.call(B.m.querySelectorAll('button'), function (x) { return x.offsetParent && !x.disabled; }), i = Q.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); Q[(i < 0 ? 0 : i + (e.shiftKey ? Q.length - 1 : 1)) % Q.length].focus(); }
}
function vuelve() { // el informe cambió por otro lado (deshacer): el dibujo lo sigue
  if (!B || B.tomando) return; var d = lee(); if (d.k !== Math.round(B.tFin)) irT(d.k, 260); Object.keys(EG).forEach(function (k) { if (d.eg[k] !== B.d.eg[k]) { var a = B.egA[k], z = [0, .3, 1][d.eg[k]]; mover(260, function (e) { B.egA[k] = a + (z - a) * e; }, sale); } });
  var cb = d.c !== B.d.c || d.m !== B.d.m; B.d = d; if (cb) irB(d.c, d.m, 260); escribe();
}
function cierra() {
  if (!B) return; var b = B; B = null; document.removeEventListener('keydown', teclas, true); window.removeEventListener('resize', mide); b.ov.remove(); if (b.sucio) U.rapido.renderAll(); U.tablero.vuelve(b.ov);
  try { if (b.antes && b.antes.isConnected) b.antes.focus({ preventScroll: true }); } catch (e) { }
}
document.addEventListener('endo:refresh', function () { if (B) vuelve(); });
// botón «En el mapa» junto a las opciones de Kimura, EGGIM y Praga
var PIN = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 14.500S3 10 3 6.500a5 5 0 0 1 10 0C13 10 8 14.500 8 14.500z"/><circle cx="8" cy="6.500" r="1.700"/></svg>';
function boton(lab, f, ids) {
  var mo = f.id === 'kimura' ? 'atrofia' : f.id === 'eg_ame' ? 'metaplasia' : f.id === 'c' && ids.indexOf('m') >= 0 && ids.indexOf('pliegues') >= 0 && ids.indexOf('islotes') >= 0 ? 'barrett' : ''; if (!mo || !lab || C.plantilla()) return;
  var b = mk('button', 'enmapa'); b.type = 'button'; b.innerHTML = PIN; b.appendChild(document.createTextNode('En el mapa')); b.title = mo === 'atrofia' ? 'Arrastra el borde de la atrofia sobre el estómago' : mo === 'metaplasia' ? 'Toca cada territorio sobre el estómago' : 'Arrastra C y M sobre el esófago'; b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var t = b.closest('.find'); QUE = t ? t.id.replace(/^f-/, '') : ''; abre(mo); }; lab.appendChild(b);
}
// el mismo dibujo del estómago para otros paneles (entredos.js): t = 0 (C-0) a 6 (O-3), con todo lo intermedio
function dibuja(x, w, h, D, t) { if (!im) return null; var V = encuadre(w, h, 0); pintar(x, w, h, V, { modo: 'atrofia', t: t, cam: 0, rieles: 0, D: D }); return V; }
U.borde = { carga: carga, dibuja: dibuja, abre: abre, cierra: cierra, boton: boton, abierto: function () { return !!B; }, ve: function () { return B && { modo: B.modo, d: B.d, reg: B.reg }; } };
