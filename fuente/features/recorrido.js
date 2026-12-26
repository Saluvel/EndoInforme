/* ===== recorrido.js — La luz recorre el órgano (v1.2.80) =====
   Al cerrar el examen una luz entra por donde entra el endoscopio, ilumina el órgano a su paso y los hallazgos nacen en su lugar,
   en el orden en que la luz los encuentra. Tocar uno abre su ficha. Aparece DESPUÉS de copiar o imprimir (no demora nada), una vez
   por informe, y también en «Terminar examen» del Modo sala. No quita el foco, no bloquea la app y se salta con un toque o Esc.
   Usa siempre el órgano «Transparente» sobre fondo oscuro, sea cual sea el estilo de mapa que use cada quien. */
var U = window.EndoUI; if (!U || !U.mapaFeature) return;
var MF = U.mapaFeature, CARD = null, VISTO = {}, TIT = { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA y colonoscopia' };
var ORD = { eda: ['eso_sup', 'eso_med', 'eso_inf', 'ueg', 'fondo', 'cuerpo', 'angulo', 'antro', 'piloro', 'bulbo', 'd2'], colono: ['recto', 'sigma', 'desc', 'espl', 'transv', 'hep', 'asc', 'ciego'] }, ANCHO = { eda: 40, colono: 31 }, MG = 24; // MG: aire alrededor del órgano para que el resplandor no se corte en el borde
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, f) { var b = mk('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
function T3() { return window.EndoMapa3D; }
function quieto() { return !!(U.mov && U.mov.quieto()); }
function kinds() { var e = U.state().exam; return e === 'ambos' ? ['eda', 'colono'] : [e]; }

// el camino, suavizado: [x, y, largo acumulado]
var CAM = {};
function camino(k) {
  if (CAM[k]) return CAM[k]; var A = []; ORD[k].forEach(function (id) { var a = T3().eje(id).slice(); if (k === 'colono') a.reverse(); A = A.concat(A.length ? a.slice(1) : a); });
  if (k === 'colono') { var u = A[A.length - 1], v = A[A.length - 2], h = Math.hypot(u[0] - v[0], u[1] - v[1]) || 1; A.push([u[0] + (u[0] - v[0]) / h * 6, u[1] + (u[1] - v[1]) / h * 6]); }
  var o = [], s = 0; for (var i = 0; i + 1 < A.length; i++) { var p0 = A[Math.max(0, i - 1)], p1 = A[i], p2 = A[i + 1], p3 = A[Math.min(A.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 1.4)); for (var j = 0; j < n; j++) { var t = j / n, q = [0, 1].map(function (d) { return .5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t); }); if (o.length) s += Math.hypot(q[0] - o[o.length - 1][0], q[1] - o[o.length - 1][1]); o.push([q[0], q[1], s]); } }
  o.L = s; return (CAM[k] = o);
}
function cerca(P, x, y) { var b = 0, m = 1e9; P.forEach(function (p) { var d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { m = d; b = p[2]; } }); return b; }
// mismos números y letras que el mapa de la hoja
function marcas() {
  var lab = {}, c = 0, F = MF.finds(), S = {}; F.forEach(function (x) { var n = /\d+/.exec(x.fi._tag || ''); lab[x.fi.uid] = n ? n[0] : String.fromCharCode(97 + c++ % 26); S[x.fi.uid] = MF.sum(x) || x.def.label; });
  var o = []; kinds().forEach(function (k) { MF.puntos3(k).forEach(function (m) { o.push({ k: k, uid: m.uid, r: m.r, x: m.x, y: m.y, n: lab[m.uid] || '', t: S[m.uid] || m.label }); }); }); return o;
}
// hasta dónde alumbra: el examen incompleto o el órgano operado no se iluminan completos (misma regla que la película del paciente)
function tope(k, P) {
  var a = null; try { a = window.EndoPelicula && EndoPelicula.alcance(k); } catch (e) { } if (!a || !a.r || a.r === ORD[k][ORD[k].length - 1]) return P.L;
  var e = T3().eje(a.r); if (!e || !e.length) return P.L; return Math.max.apply(null, e.map(function (q) { return cerca(P, q[0], q[1]); }));
}
// arma el órgano dentro de una caja y corre la luz · o: { ms, toca(uid), nace(marca), fin() } → { salta }
function monta(caja, o) {
  var ks = kinds(), M = marcas(), G = [], vivo = true; o = o || {};
  ks.forEach(function (k) {
    var c = T3().caja(k), P = camino(k), d = mk('div', 'rco'), im = new Image(), cv = mk('canvas'); d.dataset.k = k; d.style.aspectRatio = c[2] + '/' + c[3]; if (!('aspectRatio' in d.style)) { var al = mk('i'); al.style.cssText = 'display:block;width:100%;padding-top:' + c[3] / c[2] * 100 + '%'; d.appendChild(al); } im.alt = ''; im.draggable = false; im.className = 'rcd'; im.src = T3().foto(k, false); d.appendChild(im); d.appendChild(cv);
    var pins = M.filter(function (m) { return m.k === k; }).map(function (m) { var b = btn('rcp', '', function (e) { e.stopPropagation(); if (o.toca) o.toca(m.uid); }); b.appendChild(mk('span', null, m.n)); b.style.left = (m.x - c[0]) / c[2] * 100 + '%'; b.style.top = (m.y - c[1]) / c[3] * 100 + '%'; b.title = m.t; b.setAttribute('aria-label', m.t); b.dataset.uid = m.uid; d.appendChild(b); return { m: m, b: b, s: m.r === 'ileon' ? P.L : cerca(P, m.x, m.y) }; });
    caja.appendChild(d); G.push({ k: k, c: c, P: P, d: d, im: im, cv: cv, pins: pins, L: tope(k, P) });
  });
  var corto = function (g) { return g.L < g.P.L - 2; }, queda = function (g) { try { if (!g.g) lienzo(g); pinta(g, g.L, 1); } catch (e) { } };
  var hecho = function (g) { if (g.ok) return; g.ok = 1; if (corto(g)) { if (g.im.complete && g.im.naturalWidth) queda(g); else g.im.addEventListener('load', function () { queda(g); }); } else g.d.classList.add('luz'); g.pins.sort(function (a, b) { return a.s - b.s; }).forEach(function (p) { nace(p); }); if (!corto(g)) g.cv.remove(); }, nace = function (p) { if (p.v) return; p.v = 1; p.b.classList.add('ve'); if (o.nace) o.nace(p.m); };
  var fin = function () { if (!vivo) return; vivo = false; G.forEach(hecho); if (o.fin) o.fin(); };
  var ms = o.ms == null ? 1700 : o.ms; if (!ms || quieto() || !caja.clientWidth || !document.body.animate) { G.forEach(function (g) { g.d.classList.add('fija'); }); fin(); return { salta: fin }; }
  G.forEach(lienzo);
  function lienzo(g) { var r = Math.min(2, window.devicePixelRatio || 1), w = g.d.clientWidth, h = g.d.clientHeight; g.e = w * r / g.c[2]; g.cv.width = w * r + 2 * MG * g.e; g.cv.height = h * r + 2 * MG * g.e; var px = MG / g.c[2] * 100, py = MG / g.c[3] * 100; g.cv.style.cssText = 'left:' + -px + '%;top:' + -py + '%;width:' + (100 + 2 * px) + '%;height:' + (100 + 2 * py) + '%'; g.w = g.cv.width; g.h = g.cv.height; g.g = g.cv.getContext('2d'); }
  var i = 0, t0 = 0, paso = function (t) {
    if (!vivo) return; var g = G[i]; t0 = t0 || t; var x = Math.min(1, (t - t0) / ms), e = x < .5 ? 2 * x * x * (1.5 - x) : 1 - Math.pow(1 - x, 2) * 2 * (.5 + x) , s = g.L * Math.max(0, Math.min(1, e)); pinta(g, s, x);
    g.pins.forEach(function (p) { if (s >= p.s - 1) nace(p); }); if (x >= 1) { hecho(g); i++; t0 = 0; if (i >= G.length) { fin(); return; } } requestAnimationFrame(paso);
  };
  var va = function () { if (vivo) { requestAnimationFrame(paso); if (U.mov) U.mov.mira(Math.min(900, ms)); } }; if (G[0].im.decode) G[0].im.decode().then(va, va); else va(); setTimeout(fin, ms * G.length + 1500); return { salta: fin };
}
function traza(g, P, a, b) { var v = 0; g.beginPath(); for (var i = 0; i < P.length; i++) { if (P[i][2] < a) continue; if (P[i][2] > b) break; if (v++) g.lineTo(P[i][0], P[i][1]); else g.moveTo(P[i][0], P[i][1]); } return v; }
function pinta(G, s, x) {
  var g = G.g, c = G.c, P = G.P, q = P[0]; for (var i = 0; i < P.length && P[i][2] <= s; i++) q = P[i]; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowBlur = 0; g.clearRect(0, 0, G.w, G.h);
  g.setTransform(G.e, 0, 0, G.e, (MG - c[0]) * G.e, (MG - c[1]) * G.e); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; // 1. lo recorrido queda iluminado
  g.lineWidth = ANCHO[G.k]; if (traza(g, P, 0, s) > 1) g.stroke(); g.globalCompositeOperation = 'source-in'; try { g.drawImage(G.im, c[0], c[1], c[2], c[3]); } catch (e) { }
  g.globalCompositeOperation = 'lighter'; var al = x < .06 ? x / .06 : x > .93 ? (1 - x) / .07 : 1, gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], 24); gr.addColorStop(0, 'rgba(255,214,164,' + .62 * al + ')'); gr.addColorStop(.3, 'rgba(255,170,104,' + .3 * al + ')'); gr.addColorStop(1, 'rgba(255,140,80,0)'); g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], 24, 0, 7); g.fill(); // 2. la linterna
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = .95 * al; g.shadowColor = '#ffb878'; g.shadowBlur = 5 * G.e; g.strokeStyle = '#ffe3c0'; g.lineWidth = 1.25; if (traza(g, P, s - 15, s) > 1) g.stroke(); g.shadowBlur = 0; g.globalAlpha = 1; // 3. la luz
}

// ---------- la tarjeta al cerrar el examen ----------
function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function cierra() { if (!CARD) return; var c = CARD; CARD = null; if (c.r) c.r.salta(); clearTimeout(c.t); document.removeEventListener('keydown', c.key, true); document.removeEventListener('pointerdown', c.out, true); c.el.classList.remove('si'); setTimeout(function () { c.el.remove(); }, quieto() ? 0 : 190); }
function ficha(uid) { var r = document.querySelector('.rvov'); cierra(); if (r) { r.remove(); } setTimeout(function () { U.mapa.goFinding(uid); }, 30); }
function abre(o) {
  o = o || {}; if (!T3()) return; cierra(); var s = U.state(), F = MF.finds(), fr = (U.toText().match(/^Frasco \d+/gm) || []).length, el = mk('section', 'rec'), dos = s.exam === 'ambos'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Recorrido del examen');
  if (dos) el.classList.add('dos'); var x = btn('recx', '×', cierra); x.setAttribute('aria-label', 'Cerrar'); el.appendChild(x);
  var org = mk('div', 'recor'), lado = mk('div', 'recl'); lado.appendChild(mk('h2', null, TIT[s.exam])); lado.appendChild(mk('p', 'recs', F.length ? [plural(F.length, 'hallazgo', 'hallazgos'), fr ? plural(fr, 'frasco', 'frascos') : ''].filter(Boolean).join(' · ') : 'Sin hallazgos'));
  var ol = mk('ol', 'recn'), LI = {}, sitio = marcas(), M = {}; sitio.forEach(function (m) { M[m.uid] = 1; });
  var item = function (uid, n, t) { var li = mk('li'), b = btn('', '', function () { ficha(uid); }); b.appendChild(mk('i', null, n)); b.appendChild(mk('span', null, t)); b.title = 'Abrir su ficha'; li.appendChild(b); b.addEventListener('mouseenter', function () { sel(uid, 1); }); b.addEventListener('mouseleave', function () { sel(uid, 0); }); ol.appendChild(li); LI[uid] = li; };
  sitio.forEach(function (m) { item(m.uid, m.n, m.t); }); F.forEach(function (y) { if (!M[y.fi.uid]) { item(y.fi.uid, '·', MF.sum(y) || y.def.label); LI[y.fi.uid].classList.add('ve'); } }); if (F.length) lado.appendChild(ol);
  function sel(u, si) { var p = org.querySelector('.rcp[data-uid="' + u + '"]'); if (p) p.classList.toggle('on', !!si); }
  var ft = mk('div', 'recf'); ft.appendChild(btn('btn primary', 'Nuevo informe', function () { cierra(); U.showHome(); })); ft.appendChild(btn('recno', 'No mostrar al terminar', function () { cierra(); U.gustos.set('recorrido', false, '', 'Listo: tus informes se cierran sin el recorrido. Se vuelve a poner en Ajustes'); })); lado.appendChild(ft);
  el.appendChild(org); el.appendChild(lado); if (U.tuto) U.tuto(el, null, 'luz', 1); /* cuelga de la tarjeta, no del pie: en el teléfono quedaba encima de «No mostrar al terminar» */ document.body.appendChild(el); lugar(el);
  CARD = { el: el, key: function (e) { if (e.key === 'Escape' && !document.querySelector('.ov')) { e.preventDefault(); e.stopPropagation(); cierra(); } }, out: function (e) { if (!el.contains(e.target)) cierra(); } }; document.addEventListener('keydown', CARD.key, true); document.addEventListener('pointerdown', CARD.out, true);
  void el.offsetWidth; el.classList.add('si'); var yo = CARD, n = U.mov ? U.mov.paso('recorrido') : 2;
  yo.r = monta(org, { ms: quieto() ? 0 : (n === 2 ? 1900 : 1250) * (dos ? .72 : 1), toca: ficha, nace: function (m) { if (LI[m.uid]) LI[m.uid].classList.add('ve'); }, fin: function () { el.classList.add('listo'); } }); cabe(el); org.addEventListener('click', function () { if (yo.r) yo.r.salta(); });
  // si nadie la toca se va sola; con el mouse o el foco encima, se queda
  var reloj = function (ms) { clearTimeout(yo.t); yo.t = setTimeout(function () { if (CARD === yo) { if (el.matches(':hover') || el.contains(document.activeElement)) reloj(4000); else cierra(); } }, ms); }; reloj(o.fija ? 6e5 : 11000 + 500 * F.length);
}
// sobre la hoja en pantalla ancha; abajo en el teléfono
function lugar(el) { var c = document.querySelector('.pv .sheetcv'), r = c && c.offsetParent ? c.getBoundingClientRect() : null; if (window.innerWidth <= 820 || !r || r.width < 300) { el.classList.add('abajo'); return; } var w = Math.min(560, r.width - 24); el.style.width = w + 'px'; el.style.left = r.left + (r.width - w) / 2 + 'px'; if (w < 440) el.classList.add('angosta'); var A = window.innerHeight; el.style.maxHeight = A - 16 + 'px'; var y = Math.max(8, r.top + 14), h = el.offsetHeight; el.style.top = Math.max(8, Math.min(y, A - 8 - h)) + 'px'; } // si no cabe bajo el borde de la hoja, sube
// ya con el órgano dibujado: si la tarjeta no cabe en la ventana, se achica el dibujo; los botones quedan siempre a la vista
function cabe(el) {
  if (el.classList.contains('abajo')) return; var R = el.querySelectorAll('.rco'), A = window.innerHeight - 16, w = R[0] ? R[0].offsetWidth : 0;
  while (w > 96 && el.scrollHeight > A) { w -= 12; for (var i = 0; i < R.length; i++) R[i].style.maxWidth = w + 'px'; } if (el.scrollHeight > A) el.classList.add('justa'); lugar(el);
}
function auto() {
  var s = U.state(); if (!s || VISTO[s._rid] || s._rec || (U.campo.plantilla && U.campo.plantilla()) || !U.gustos.on('recorrido')) return; if (document.querySelector('.sala,.ov:not(.rvov),.acclock,.vivo')) return; VISTO[s._rid] = 1; s._rec = 1; try { abre(); } catch (e) { console.error('recorrido', e); }
}
document.addEventListener('endo:copied', function (e) { if (e.detail && e.detail.part) return; setTimeout(auto, quieto() ? 60 : 520); }); // deja llegar la hoja al botón (boton.js)
window.addEventListener('afterprint', function () { if (U.state() && document.documentElement.className.indexOf('calprint') < 0) setTimeout(auto, 200); });
['endo:newreport', 'endo:loadstate', 'endo:estaciona'].forEach(function (n) { document.addEventListener(n, cierra); }); window.addEventListener('resize', function () { if (CARD) cierra(); });
U.recorrido = { abre: function () { abre({ fija: 1 }); }, monta: monta, cierra: cierra, camino: camino };
