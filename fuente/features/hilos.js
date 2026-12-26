/* ===== hilos.js — «Fotos con hilo» =====
   Dentro de «Fotos del examen»: el órgano en gris y las fotos en una bandeja. Cada foto se arrastra (o se toca la foto y luego el lugar) al sitio
   donde se tomó: ese territorio toma color, la foto se acomoda al margen y un hilo la une al punto. Sobre una lesión informada, el hilo es ámbar y la
   foto queda vinculada a ese hallazgo. El informe puede llevar una lámina: el órgano al centro y las fotos alrededor (hasta 12; el resto, en cuadrícula).
   El órgano es el dibujo del mapa «Transparente» (mapa-3d.js). El recuento de reparos informa: nunca detiene la impresión.
   Lo que se guarda en la foto (solo memoria): p.site, p.hp = [x, y] en el dibujo, p.hs = sitio de ese punto, p.fuid = hallazgo. */
var U = window.EndoUI; if (!U || !U.fotos) return;
function T3() { return window.EndoMapa3D; }
function A() { return U.fotos.ed; }
var CAJA = { eda: [20, 4, 90, 142], colono: [2.6, 3.8, 124.6, 142] }, W = 200, TOPE = 12;
var ZS = { esofago: ['eso_sup', 'eso_med', 'eso_inf'], ueg: ['ueg'], fondo: ['fondo'], cuerpo: ['cuerpo'], angulo: ['angulo'], antro: ['antro'], piloro: ['piloro'], bulbo: ['bulbo'], d2: ['d2'],
  ileon: ['ileon'], ciego: ['ciego'], asc: ['asc', 'hep'], transv: ['transv'], desc: ['espl', 'desc'], sigma: ['sigma'], recto: ['recto'], retro: ['recto'] };
var SZ = {}; Object.keys(ZS).forEach(function (s) { if (s !== 'retro') ZS[s].forEach(function (z) { SZ[z] = s; }); });
var BONO = { piloro: 2.6, ueg: 1.6, angulo: 1.2, bulbo: 1 }, YRETRO = 128; // territorios chicos: más fáciles de acertar con el dedo
var FALTA = { esofago: 'esófago', ueg: 'UEG', fondo: 'fondo', cuerpo: 'cuerpo', angulo: 'ángulo', antro: 'antro', piloro: 'píloro', bulbo: 'bulbo', d2: 'D2', ileon: 'íleon', ciego: 'ciego', asc: 'ascendente', transv: 'transverso', desc: 'descendente', sigma: 'sigmoides', recto: 'recto', retro: 'retroflexión rectal' };
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function f2(n) { return Math.round(n * 100) / 100; }
function rmo() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function kinds() { var e = (U.state() || {}).exam || 'eda'; return e === 'ambos' ? ['eda', 'colono'] : [CAJA[e] ? e : 'eda']; }
function lista(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }

// ---------- lugares ----------
function puntos(k) { try { return U.mapaFeature.puntos3(k); } catch (e) { return []; } }
function kDe(site) { var S = A().sitios; return S.eda.some(function (s) { return s[0] === site; }) ? 'eda' : S.colono.some(function (s) { return s[0] === site; }) ? 'colono' : ''; }
function ancla(site) { if (site === 'retro') { var a = T3().eje('recto'); a = a[a.length - 2]; return [a[0], Math.max(a[1], YRETRO + 4)]; } var z = ZS[site], m = T3().marca(z[z.length >> 1]); return [m[0], m[1]]; }
// dónde va la foto: hallazgo vinculado > punto que se tocó > centro del territorio
function lugarDe(p, PT) {
  if (p.big) return null;
  var h = p.fuid && PT.filter(function (q) { return q.uid === p.fuid; })[0], k = kDe(p.site);
  if (h) return { k: h.k, x: h.x, y: h.y, am: h };
  if (!k || kinds().indexOf(k) < 0) return null;
  if (p.hp && p.hs === p.site) return { k: k, x: p.hp[0], y: p.hp[1] };
  var a = ancla(p.site); return { k: k, x: a[0], y: a[1], def: 1 };
}
function todosPuntos() { var o = []; kinds().forEach(function (k) { puntos(k).forEach(function (q) { q.k = k; o.push(q); }); }); return o; }
// la foto unida a un hallazgo toma el lugar que ese hallazgo tenga ahora (si no tiene, ninguno); si uno le elige otro sitio a mano, se respeta
function sitioDe(uid) {
  var x = null; try { x = U.mapaFeature.finds().filter(function (f) { return f.fi.uid === uid; })[0]; } catch (e) { } if (!x) return null;
  if (!/^(recto|piloro|ileon)$/.test(x.sec) && (x.def.fields || []).some(function (f) { return f.type === 'loc' || f.type === 'locs'; }) && !(x.def.fields || []).some(function (f) { var v = x.fi.v[f.id]; return (f.type === 'loc' || f.type === 'locs') && v && v.length; })) return '';
  var r = U.mapaFeature.regionOf(x.sec, x.fi); return r && SZ[r.id] || '';
}
function sigue(L) { (L || []).forEach(function (p) { if (!p.fuid || p.sl == null || (p.site || '-') !== p.sl) return; var s = sitioDe(p.fuid); if (s === null || (s || '-') === p.sl) return; p.site = s; p.sl = s || '-'; p.hp = null; p.hs = ''; }); }
// reparte las fotos: {eda: [{p, a}], colono: […], resto: [p]}
function reparte(L) {
  var PT = todosPuntos(), R = { resto: [] }, rep = {}; kinds().forEach(function (k) { R[k] = []; });
  L.forEach(function (p) {
    var a = lugarDe(p, PT); if (!a) return R.resto.push(p);
    if (a.def) { var n = rep[p.site] = (rep[p.site] || 0) + 1; if (n > 1) { var m = n >> 1; a.x += (n % 2 ? -1 : 1) * m * 4.2; a.y += (n % 2 ? -1 : 1) * m * 3; } } // varias del mismo lugar: puntos separados
    R[a.k].push({ p: p, a: a });
  });
  kinds().forEach(function (k) {
    if (R[k].length <= TOPE) return; var vis = {}, pri = function (c) { var s = c.a.am ? 0 : vis[c.p.site] ? 2 : 1; vis[c.p.site] = 1; return s; };
    var o = R[k].map(function (c, i) { return { c: c, i: i, q: pri(c) }; }).sort(function (a, b) { return a.q - b.q || a.i - b.i; }), va = o.slice(0, TOPE).sort(function (a, b) { return a.i - b.i; });
    o.slice(TOPE).sort(function (a, b) { return a.i - b.i; }).forEach(function (x) { R.resto.push(x.c.p); }); R[k] = va.map(function (x) { return x.c; });
  });
  return R;
}

// ---------- composición: dos columnas de fotos y el órgano al centro, en unidades de 200 de ancho ----------
function traza(k, C) {
  var c = CAJA[k], s = Math.min(96 / c[2], 146 / c[3]), n = C.length, cx = c[0] + c[2] / 2, max = Math.min(6, Math.max(3, Math.ceil(n / 2) + 1));
  var o = C.slice().sort(function (a, b) { return a.a.x - b.a.x; }), nl = o.filter(function (q) { return q.a.x < cx; }).length; nl = Math.max(n - max, Math.min(max, nl));
  var lados = [o.slice(0, nl), o.slice(nl)], w, h, H, alto = function (q) { return h + 2.4 + q.ln * 4.7; }, suma = function (L) { return L.reduce(function (a, q) { return a + alto(q) + 1.6; }, 2); };
  C.forEach(function (q) { q.t = pie(q.p); q.ln = renglones(q.t[0], 21) + renglones(q.t[1], 23); });
  [46, 42, 38, 34, 30].some(function (x) { w = x; h = w * .75; H = Math.max(suma(lados[0]), suma(lados[1])); return H <= 226; }); // que quepa en una página
  H = Math.max(c[3] * s + 10, H); var oy = (H - c[3] * s) / 2, T = { k: k, s: s, H: H, ox: 100 - cx * s, oy: oy - c[1] * s, w: w, h: h, c: {} };
  lados.forEach(function (L, d) {
    L.sort(function (a, b) { return a.a.y - b.a.y || a.a.x - b.a.x; });
    var filas = function (L) {
      var y = L.map(function (q) { return T.oy + q.a.y * s - h / 2; }), i;
      for (i = 0; i < y.length; i++) y[i] = Math.max(y[i], i ? y[i - 1] + alto(L[i - 1]) + 1.6 : 2);
      for (i = y.length - 1; i >= 0; i--) y[i] = Math.min(y[i], (i === y.length - 1 ? H : y[i + 1]) - alto(L[i]) - 1.6);
      return L.map(function (q, j) { return { x: d ? W - w - 1 : 1, y: y[j], ax: T.ox + q.a.x * s, ay: T.oy + q.a.y * s, d: d, am: q.a.am || null, q: q }; });
    };
    // el orden de la columna que menos cruza los hilos ni los pasa por encima del punto de otra foto
    var F = filas(L), c0 = costo(F, w, h), sigue = L.length > 1, i, j;
    while (sigue) { sigue = false; for (i = 0; i < L.length && !sigue; i++) for (j = i + 1; j < L.length && !sigue; j++) { var L2 = L.slice(); L2[i] = L[j]; L2[j] = L[i]; var F2 = filas(L2), c2 = costo(F2, w, h); if (c2 < c0 - .5) { L = L2; F = F2; c0 = c2; sigue = true; } } }
    F.forEach(function (z) { T.c[z.q.p.id] = z; });
  });
  return T;
}
function costo(F, w, h) {
  var c = 0, S = F.map(function (z) { return [z.ax, z.ay].concat(hilo(z, w, h)); }), lado = function (a, b, x, y) { return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); };
  S.forEach(function (a, i) {
    c += Math.hypot(a[2] - a[0], a[3] - a[1]);
    S.forEach(function (b, j) {
      if (i === j || Math.hypot(a[0] - b[0], a[1] - b[1]) < 1) return; var dx = a[2] - a[0], dy = a[3] - a[1], t = Math.max(0, Math.min(1, ((b[0] - a[0]) * dx + (b[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(b[0] - a[0] - dx * t, b[1] - a[1] - dy * t) < 3) c += 60;
      var p = [a[0], a[1]], q = [a[2], a[3]], u = [b[0], b[1]], v = [b[2], b[3]]; if (j > i && lado(p, q, u[0], u[1]) * lado(p, q, v[0], v[1]) < 0 && lado(u, v, p[0], p[1]) * lado(u, v, q[0], q[1]) < 0) c += 90;
    });
  });
  return c;
}
function hilo(z, w, h) { return [z.d ? z.x : z.x + w, Math.max(z.y + 4, Math.min(z.y + h - 4, z.ay))]; } // punta en la foto: a la altura más directa
function zonas(site) { return ZS[site].map(function (z) { return T3().zona(z); }).join(''); }
var NID = 0;
// lo mismo que dice la leyenda del mapa: «Úlcera gástrica de 10mm»
function resumen(uid) { var x = null; try { x = U.mapaFeature.finds().filter(function (f) { return f.fi.uid === uid; })[0]; } catch (e) { } return x ? U.mapaFeature.sum(x) : A().hallazgo(uid); }
function pie(p) { var s = A().site(p, true), h = p.fuid ? resumen(p.fuid) : ''; return [s || h, s && h ? h : p.cap || '']; }
function renglones(s, n) { return s ? Math.min(2, Math.ceil(s.length / n)) : 0; }

// ---------- lámina del informe ----------
function figura(p, z, T) {
  var f = mk('figure', 'hlf' + (z.am ? ' am' : '')), b = mk('div', 'ff'), a = mk('img', 'fscr'), i = mk('img', 'fprn'), t = pie(p), c = mk('figcaption');
  f.setAttribute('data-id', p.id); f.style.cssText = 'left:' + f2(z.x / W * 100) + '%;top:' + f2(z.y / T.H * 100) + '%;width:' + f2(T.w / W * 100) + '%';
  a.src = p.turl; i.src = p.url; a.alt = i.alt = 'Imagen de ' + t.filter(Boolean).join(': '); a.draggable = i.draggable = false; b.appendChild(a); b.appendChild(i); f.appendChild(b);
  c.appendChild(mk('b', null, t[0])); if (t[1]) c.appendChild(mk('span', null, t[1])); f.appendChild(c); return f;
}
function lamina(L, abre) {
  if (!T3()) return null; var R = reparte(L), out = [];
  kinds().forEach(function (k) {
    if (!R[k].length) return; var T = traza(k, R[k]), i = T3().caja(k), d = mk('div', 'hlm'), h = '';
    d.style.cssText = 'max-width:' + (T.H > 235 ? f2(235 / T.H * 100) : 100) + '%';
    h = '<svg viewBox="0 0 200 ' + f2(T.H) + '" aria-hidden="true"><g transform="translate(' + f2(T.ox) + ' ' + f2(T.oy) + ') scale(' + f2(T.s * 1000) / 1000 + ')"><image href="' + T3().foto(k, true) + '" x="' + i[0] + '" y="' + i[1] + '" width="' + i[2] + '" height="' + i[3] + '" preserveAspectRatio="none"/></g>';
    Object.keys(T.c).forEach(function (id) { h += trazo(T.c[id], T); }); Object.keys(T.c).forEach(function (id) { h += punto(T.c[id]); }); d.innerHTML = '<i class="hlal" style="padding-top:' + f2(T.H / 2) + '%"></i>' + h + '</svg>';
    R[k].forEach(function (q) { var f = figura(q.p, T.c[q.p.id], T); f.onclick = function (e) { e.stopPropagation(); abre(q.p); }; d.appendChild(f); }); out.push(d);
  });
  return { nodos: out, resto: R.resto };
}
function trazo(z, T) { var e = hilo(z, T.w, T.h); return '<path class="hlt' + (z.am ? ' am' : '') + '" d="M' + f2(z.ax) + ' ' + f2(z.ay) + 'L' + f2(e[0]) + ' ' + f2(e[1]) + '"/>'; }
function punto(z) { return '<circle class="hlo' + (z.am ? ' am' : '') + '" cx="' + f2(z.ax) + '" cy="' + f2(z.ay) + '" r="' + (z.am ? 2.6 : 1.7) + '"/>' + (z.am && z.am.n ? '<text class="hln" x="' + f2(z.ax) + '" y="' + f2(z.ay + 1.15) + '">' + esc(z.am.n) + '</text>' : ''); }
function firma(L) { sigue(L); return JSON.stringify([kinds(), todosPuntos().map(function (q) { return [q.uid, f2(q.x), f2(q.y), q.n]; }), L.map(function (p) { return [p.site, p.hp || 0, p.hs || '', p.fuid && resumen(p.fuid)]; })]); }

// ---------- la misma lámina en un lienzo (para pegar en Word o en el programa del hospital) ----------
function carga(src) { return new Promise(function (r, j) { var i = new Image(); i.onload = function () { r(i); }; i.onerror = j; i.src = src; }); }
function parte(x, s, w, max) { // en renglones de ese ancho; el último, con puntos suspensivos si no cabe
  var o = [], a = ''; s.split(' ').forEach(function (p) { var b = a ? a + ' ' + p : p; if (a && x.measureText(b).width > w) { o.push(a); a = p; } else a = b; }); if (a) o.push(a);
  if (o.length > max) { o = o.slice(0, max); var u = o[max - 1]; while (u.length > 2 && x.measureText(u + '…').width > w) u = u.slice(0, -1); o[max - 1] = u + '…'; } return o;
}
function lienzo(L, ancho) { // promesa: {c: canvas o null, resto: [p]}
  var R = reparte(L), ks = kinds().filter(function (k) { return R[k].length; }), u = ancho / W; if (!ks.length) return Promise.resolve({ c: null, resto: R.resto });
  var TT = ks.map(function (k) { return traza(k, R[k]); }), alto = TT.reduce(function (s, T) { return s + T.H + 4; }, 0), c = mk('canvas'), x; c.width = ancho; c.height = Math.ceil(alto * u); x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
  var y0 = 0, jobs = TT.map(function (T) { var Y = y0; y0 += T.H + 4; var ps = R[T.k].map(function (q) { return q.p; });
    return Promise.all([carga(T3().foto(T.k, true))].concat(ps.map(function (p) { return carga(p.url); }))).then(function (I) {
      x.save(); x.scale(u, u); x.translate(0, Y); var b = T3().caja(T.k); x.drawImage(I[0], T.ox + b[0] * T.s, T.oy + b[1] * T.s, b[2] * T.s, b[3] * T.s);
      ps.forEach(function (p) { var z = T.c[p.id], e = hilo(z, T.w, T.h); x.strokeStyle = '#fff'; x.lineWidth = 1.7; x.beginPath(); x.moveTo(z.ax, z.ay); x.lineTo(e[0], e[1]); x.stroke(); x.strokeStyle = z.am ? '#c2610c' : '#0f7681'; x.lineWidth = .7; x.stroke(); });
      ps.forEach(function (p, i) {
        var z = T.c[p.id], im = I[i + 1], col = z.am ? '#c2610c' : '#0f7681', s = Math.min(T.w / im.width, T.h / im.height), w = im.width * s, h = im.height * s, t = pie(p);
        x.beginPath(); x.arc(z.ax, z.ay, z.am ? 2.6 : 1.7, 0, 7); x.fillStyle = col; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = .7; x.stroke();
        if (z.am && z.am.n) { x.fillStyle = '#fff'; x.font = '800 3.4px "Segoe UI",system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(z.am.n, z.ax, z.ay + .1); }
        x.fillStyle = '#0a0e12'; x.fillRect(z.x, z.y, T.w, T.h); x.drawImage(im, z.x + (T.w - w) / 2, z.y + (T.h - h) / 2, w, h); x.strokeStyle = col; x.lineWidth = .6; x.strokeRect(z.x, z.y, T.w, T.h);
        x.textAlign = 'left'; x.textBaseline = 'top'; var ry = z.y + T.h + 1.3; t.forEach(function (l, j) { if (!l) return; x.fillStyle = j ? '#3d4b59' : '#1a2632'; x.font = (j ? '400 ' : '700 ') + '3.2px "Segoe UI",system-ui,sans-serif'; parte(x, l, T.w, 2).forEach(function (r) { x.fillText(r, z.x, ry); ry += 4.1; }); });
      }); x.restore();
    }); });
  return Promise.all(jobs).then(function () { return { c: c, resto: R.resto }; });
}

// ---------- vista de trabajo ----------
var V = null; // {host, k:{eda: escena}, arm, vuelo}
function alto(e, H) { if (!e.al) e.el.insertBefore(e.al = mk('i', 'hlal'), e.el.firstChild); e.al.style.paddingTop = f2(H / 2) + '%'; } // en vez de aspect-ratio, que Safari 14 no conoce
function escena(k) {
  var e = { k: k, el: mk('div', 'hle'), f: {}, on: {} }, i = T3().caja(k), u = 'hl' + (++NID); e.u = u;
  e.g = mk('img', 'hlg'); e.g.alt = ''; e.g.draggable = false; e.el.appendChild(e.g);
  var S = A().sitios[k].map(function (s) { return s[0]; });
  var svg = '<svg role="group" aria-label="' + (k === 'eda' ? 'Esófago, estómago y duodeno' : 'Colon y recto') + ': toca dónde se tomó la foto"><defs>' + S.map(function (s) { return '<clipPath id="' + u + s + '"' + (s === 'retro' || s === 'recto' ? ' clip-path="url(#' + u + (s === 'retro' ? 'ab' : 'ar') + ')"' : '') + '><path d="' + zonas(s) + '"/></clipPath>'; }).join('') +
    '<clipPath id="' + u + 'ab"><rect x="0" y="' + YRETRO + '" width="200" height="60"/></clipPath><clipPath id="' + u + 'ar"><rect x="0" y="0" width="200" height="' + YRETRO + '"/></clipPath></defs><g class="org">';
  S.forEach(function (s) { svg += '<g class="hlc" data-c="' + s + '" clip-path="url(#' + u + s + ')"><image x="' + i[0] + '" y="' + i[1] + '" width="' + i[2] + '" height="' + i[3] + '" preserveAspectRatio="none"/></g>'; });
  S.forEach(function (s) { svg += '<g class="hlz" data-s="' + s + '" tabindex="0" role="button"' + (s === 'retro' || s === 'recto' ? ' clip-path="url(#' + u + (s === 'retro' ? 'ab' : 'ar') + ')"' : '') + '><path d="' + zonas(s) + '"/></g>'; });
  e.el.insertAdjacentHTML('beforeend', svg + '<g class="hlmk"></g></g><g class="hlhs"></g></svg>'); e.svg = e.el.lastChild; e.org = e.svg.querySelector('.org'); e.mk = e.svg.querySelector('.hlmk'); e.hs = e.svg.querySelector('.hlhs');
  e.svg.addEventListener('click', function (ev) { var h = donde(ev.clientX, ev.clientY); if (h) toca(h, ev.clientX, ev.clientY); });
  e.svg.addEventListener('pointermove', function (ev) { if (!V || ev.pointerType === 'touch' || V.dr) return; marca(V.arm ? donde(ev.clientX, ev.clientY) : null); });
  e.svg.addEventListener('pointerleave', function () { if (V && !V.dr) marca(null); });
  e.svg.addEventListener('keydown', function (ev) { if (ev.key !== 'Enter' && ev.key !== ' ') return; var z = ev.target.closest('.hlz'); if (!z) return; ev.preventDefault(); ev.stopPropagation(); toca({ k: k, site: z.getAttribute('data-s'), pt: null }); });
  return e;
}
// qué lugar hay bajo el puntero: una lesión informada a menos de 7 unidades, o el territorio más cercano
function donde(cx, cy) {
  var best = null; if (!V) return null;
  Object.keys(V.k).forEach(function (k) {
    var e = V.k[k], r = e.el.getBoundingClientRect(), T = e.T; if (!T || cx < r.left || cx > r.right || cy < r.top - 4 || cy > r.bottom + 4) return;
    var q = W / r.width, x = ((cx - r.left) * q - T.ox) / T.s, y = ((cy - r.top) * q - T.oy) / T.s;
    var m = puntos(k).map(function (p) { return { p: p, d: Math.hypot(p.x - x, p.y - y) }; }).sort(function (a, b) { return a.d - b.d; })[0];
    var z = null, zd = 9; A().sitios[k].forEach(function (s) { if (s[0] === 'retro') return; ZS[s[0]].forEach(function (id) { var E = T3().eje(id); for (var i = 0; i + 1 < E.length; i++) { var a = E[i], b = E[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) - (a[2] + (b[2] - a[2]) * t) - (BONO[id] || 0); if (d < zd) { zd = d; z = s[0]; } } }); });
    if (m && m.d < 5.5) best = { k: k, site: SZ[m.p.r] || z, pt: [m.p.x, m.p.y], uid: m.p.uid, label: m.p.label }; else if (z) best = { k: k, site: z === 'recto' && y > YRETRO ? 'retro' : z, pt: [f2(x), f2(y)] };
  });
  return best;
}
function nombre(site) { var r = ''; kinds().forEach(function (k) { A().sitios[k].forEach(function (s) { if (s[0] === site) r = s[2]; }); }); return r; }
function marca(h) {
  Object.keys(V.k).forEach(function (k) { var e = V.k[k]; [].forEach.call(e.svg.querySelectorAll('.hlz'), function (z) { z.classList.toggle('hov', !!h && !h.uid && h.k === k && z.getAttribute('data-s') === h.site); }); [].forEach.call(e.mk.children, function (m) { m.classList.toggle('hov', !!h && m.getAttribute('data-u') === (h.uid || '-')); }); });
  var t = h ? (h.uid ? h.label : nombre(h.site)) : ''; V.pista.classList.toggle('am', !!(h && h.uid)); if (V.pt !== t) { V.pt = t; pista(); }
}
function pista() {
  if (!V) return; var L = sueltas(), p = V.arm && A().get(V.arm), i = p ? A().list().indexOf(p) + 1 : 0;
  V.pista.textContent = V.pt || (p ? 'Foto ' + i + ': toca dónde la tomaste, o arrástrala hasta ahí' : L.length ? 'Elige una foto de la bandeja' : A().list().length ? 'Todas las fotos tienen su lugar' : '');
}
function sueltas() { var PT = todosPuntos(); return A().list().filter(function (p) { return !p.big && !lugarDe(p, PT); }); }
function toca(h, cx, cy) {
  var p = V.arm && A().get(V.arm); if (!p) { if (sueltas().length) U.rapido.toast('Elige primero una foto de la bandeja'); return; }
  var t = V.tray.querySelector('[data-id="' + p.id + '"] img'); pone(p, h, t && t.getBoundingClientRect());
}
function pone(p, h, desde) {
  var L = sueltas(), i = L.indexOf(p), nx = L[i + 1] || L[i - 1] || null; if (i < 0) nx = V.arm && A().get(V.arm);
  var st = h.uid ? sitioDe(h.uid) : null; p.site = st === null ? h.site : st; p.sl = h.uid ? p.site || '-' : null; p.txt = ''; p.hp = h.pt; p.hs = h.pt ? p.site : ''; p.fuid = h.uid || ''; p.inf = true; if (desde) V.vuelo[p.id] = desde; V.arm = nx ? nx.id : null; V.pt = ''; marca(null); A().estrena(); A().changed();
}
function saca(p) { p.site = ''; p.sl = null; p.hp = null; p.hs = ''; p.fuid = ''; V.arm = p.id; A().changed(); }

// arrastrar (ratón: bandeja y fotos ya puestas; dedo: desde la bandeja hacia arriba, porque de lado la bandeja se desliza)
function arrastra(ev, p, el) {
  if (ev.button !== 0 || (ev.target.closest && ev.target.closest('.hlx'))) return; var sx = ev.clientX, sy = ev.clientY, gh = null, lb = null, h = null, im = el.querySelector('img');
  var mv = function (e) {
    if (e.pointerId !== ev.pointerId) return;
    if (!gh) { if (Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 7) return; gh = mk('div', 'hlgh'); var g = mk('img'); g.src = p.turl; g.alt = ''; gh.appendChild(g); lb = mk('b'); gh.appendChild(lb); document.body.appendChild(gh); el.classList.add('ida'); V.dr = p.id; document.body.classList.add('fot-dragging'); }
    e.preventDefault(); var al = ev.pointerType === 'touch' ? 64 : 0; gh.style.transform = 'translate(' + (e.clientX - 48) + 'px,' + (e.clientY - 36 - al) + 'px)';
    h = donde(e.clientX, e.clientY); marca(h); lb.textContent = h ? (h.uid ? h.label : nombre(h.site)) : ''; gh.classList.toggle('am', !!(h && h.uid)); gh.classList.toggle('va', !!h);
  }, fin = function (e) {
    if (e.pointerId !== ev.pointerId) return; window.removeEventListener('pointermove', mv, true); window.removeEventListener('pointerup', fin, true); window.removeEventListener('pointercancel', fin, true);
    if (!gh) return; var r = gh.firstChild.getBoundingClientRect(); gh.remove(); el.classList.remove('ida'); document.body.classList.remove('fot-dragging'); if (!V) return; V.dr = null; V.noc = Date.now(); marca(null); if (h && e.type === 'pointerup') pone(p, h, r);
  };
  window.addEventListener('pointermove', mv, true); window.addEventListener('pointerup', fin, true); window.addEventListener('pointercancel', fin, true);
}
function tarjeta(p) { // foto ya puesta
  var d = mk('div', 'hlp'), b = mk('button', 'hlb'), im = mk('img'), x = mk('button', 'hlx', '×'), c = mk('div', 'hlk'); b.type = x.type = 'button'; im.alt = ''; im.draggable = false; b.appendChild(im); x.title = 'Devolver a la bandeja'; x.setAttribute('aria-label', 'Devolver a la bandeja');
  d.setAttribute('data-id', p.id); b.onclick = function () { if (V.noc && Date.now() - V.noc < 350) return; A().grande(p); }; x.onclick = function (e) { e.stopPropagation(); saca(p); };
  d.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') arrastra(e, p, d); }); c.appendChild(mk('b')); c.appendChild(mk('span')); d.appendChild(b); d.appendChild(x); d.appendChild(c); return d;
}
function suave(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function mezcla(a, b, t) { return a + (b - a) * t; }
function dibuja(e, D, t, th) { // t: 0-1 entre la composición anterior y la nueva; th: 0-1 del hilo de una foto recién puesta
  var H = mezcla(D.H0, e.T.H, t), ox = mezcla(D.o0[0], e.T.ox, t), oy = mezcla(D.o0[1], e.T.oy, t), hs = '', ps = '';
  alto(e, H); e.svg.setAttribute('viewBox', '0 0 200 ' + f2(H)); e.org.setAttribute('transform', 'translate(' + f2(ox) + ' ' + f2(oy) + ') scale(' + e.T.s + ')');
  var i = T3().caja(e.k); e.g.style.cssText = 'left:' + f2((ox + i[0] * e.T.s) / 2) + '%;top:' + f2((oy + i[1] * e.T.s) / H * 100) + '%;width:' + f2(i[2] * e.T.s / 2) + '%;height:' + f2(i[3] * e.T.s / H * 100) + '%';
  Object.keys(e.T.c).forEach(function (id) {
    var z = e.T.c[id], a = D.c[id], n = { x: mezcla(a.x, z.x, t), y: mezcla(a.y, z.y, t), ax: mezcla(a.ax, z.ax, t), ay: mezcla(a.ay, z.ay, t), d: z.d, am: z.am }, w = mezcla(a.w, e.T.w, t), f = e.f[id];
    f.style.left = f2(n.x / 2) + '%'; f.style.top = f2(n.y / H * 100) + '%'; f.style.width = f2(w / 2) + '%'; e.cur[id] = { x: n.x, y: n.y, ax: n.ax, ay: n.ay, w: w };
    var q = a.nue ? th : 1, p = hilo(n, w, w * .75); if (q > 0) hs += '<path class="hlt' + (z.am ? ' am' : '') + '" d="M' + f2(n.ax) + ' ' + f2(n.ay) + 'L' + f2(mezcla(n.ax, p[0], q)) + ' ' + f2(mezcla(n.ay, p[1], q)) + '"/>';
    ps += punto(n);
  });
  e.hs.innerHTML = hs + ps; e.H0 = H; e.o0 = [ox, oy];
}
function pinta() {
  if (!V) return; var L = A().list(), R = reparte(L), osc = document.documentElement.getAttribute('data-theme') === 'dark', ks = kinds(), sug = A().sug(), PT = todosPuntos();
  Object.keys(V.k).forEach(function (k) { if (ks.indexOf(k) < 0) { V.k[k].el.remove(); delete V.k[k]; } });
  V.host.classList.toggle('dos', ks.length > 1);
  var S = sueltas(); if (V.arm && !S.some(function (p) { return p.id === V.arm; })) V.arm = null; if (!V.arm && S.length) V.arm = S[0].id;
  // bandeja
  var vis = {}; S.forEach(function (p, i) {
    vis[p.id] = 1; var b = V.t[p.id]; if (!b) {
      b = V.t[p.id] = mk('button', 'hlti'); b.type = 'button'; b.setAttribute('data-id', p.id); var im = mk('img'); im.alt = ''; im.draggable = false; b.appendChild(im); b.appendChild(mk('span'));
      b.onclick = function () { if (V.noc && Date.now() - V.noc < 350) return; if (V.arm === p.id && V.toc) return A().grande(p); V.arm = p.id; V.toc = 1; pinta(); }; b.addEventListener('pointerdown', function (e) { arrastra(e, p, b); });
    }
    var g = b.firstChild; if (p.turl && g.getAttribute('src') !== p.turl) g.src = p.turl; b.lastChild.textContent = p.txt || ''; b.title = 'Arrástrala al lugar donde la tomaste, o tócala y luego toca el lugar. Otro toque la agranda';
    b.setAttribute('aria-label', 'Foto ' + (L.indexOf(p) + 1) + (p.txt ? ': ' + p.txt : '') + ', sin ubicar'); b.classList.toggle('on', p.id === V.arm); b.setAttribute('aria-pressed', p.id === V.arm ? 'true' : 'false'); if (V.tray.children[i] !== b) V.tray.insertBefore(b, V.tray.children[i] || null);
  });
  Object.keys(V.t).forEach(function (id) { if (!vis[id]) { V.t[id].remove(); delete V.t[id]; } });
  V.tray.hidden = !S.length; if (V.arm && V.arm !== V.arm0 && V.t[V.arm]) { var ti = V.t[V.arm]; V.tray.scrollLeft = Math.max(0, ti.offsetLeft - V.tray.clientWidth / 2 + ti.offsetWidth / 2); } V.arm0 = V.arm;
  // recuento: informa, no exige
  V.cnt.innerHTML = ks.map(function (k) { var s = A().sitios[k].map(function (x) { return x[0]; }), hay = {}; L.forEach(function (p) { var a = lugarDe(p, PT); if (a && a.k === k) { if (p.site) hay[p.site] = 1; else if (a.am) hay[SZ[a.am.r]] = 1; } }); var f = s.filter(function (x) { return !hay[x]; }), n = s.length - f.length; return '<p' + (f.length ? '' : ' class="ok"') + '><b>' + n + ' de ' + s.length + '</b> reparos' + (ks.length > 1 ? (k === 'eda' ? ' de la EDA' : ' del colon') : '') + ' con foto.' + (f.length && n ? ' Falta' + (f.length > 1 ? 'n ' : ' ') + lista(f.length > 4 ? f.slice(0, 3).map(function (x) { return FALTA[x]; }).concat((f.length - 3) + ' más') : f.map(function (x) { return FALTA[x]; })) + '.' : '') + '</p>'; }).join('') +
    (R.resto.filter(function (p) { return S.indexOf(p) < 0; }).length ? '<p class="mas">La lámina lleva hasta ' + TOPE + ' fotos; las demás van en cuadrícula.</p>' : '');
  ks.forEach(function (k) {
    var e = V.k[k], nue0 = !e; if (nue0) { e = V.k[k] = escena(k); e.cur = {}; } if (V.esc.children[ks.indexOf(k)] !== e.el) V.esc.insertBefore(e.el, V.esc.children[ks.indexOf(k)] || null);
    var src = T3().foto(k, !osc); if (e.src !== src) { e.src = src; e.g.src = src; [].forEach.call(e.svg.querySelectorAll('.hlc image'), function (i) { i.setAttribute('href', src); }); }
    var T = traza(k, R[k]), hay = {}, D = { H0: e.H0 || T.H, o0: e.o0 || [T.ox, T.oy], c: {} }, r = null; e.T = T;
    R[k].forEach(function (q) { hay[q.p.site || (q.a.am && SZ[q.a.am.r])] = 1; });
    [].forEach.call(e.svg.querySelectorAll('.hlc'), function (g) { g.classList.toggle('on', !!hay[g.getAttribute('data-c')]); });
    var sg = V.arm && sug[V.arm]; [].forEach.call(e.svg.querySelectorAll('.hlz'), function (g) { var s = g.getAttribute('data-s'); g.classList.toggle('sug', s === sg); g.setAttribute('aria-label', nombre(s) + (hay[s] ? ', con foto' : ', sin foto')); });
    e.mk.innerHTML = puntos(k).map(function (m) { return '<g data-u="' + esc(m.uid) + '"><circle cx="' + f2(m.x) + '" cy="' + f2(m.y) + '" r="' + f2(3.6 / T.s) + '"/><text x="' + f2(m.x) + '" y="' + f2(m.y + 1.3 / T.s) + '" font-size="' + f2(3.6 / T.s) + '">' + esc(m.n || '•') + '</text><title>' + esc(m.label) + '</title></g>'; }).join('');
    Object.keys(e.f).forEach(function (id) { if (!T.c[id]) { e.f[id].remove(); delete e.f[id]; delete e.cur[id]; } });
    alto(e, D.H0); medida(e, ks.length);
    R[k].forEach(function (q) {
      var p = q.p, z = T.c[p.id], f = e.f[p.id], t = pie(p); if (!f) { f = e.f[p.id] = tarjeta(p); e.el.appendChild(f); }
      var im = f.querySelector('img'); if (p.turl && im.getAttribute('src') !== p.turl) im.src = p.turl; f.classList.toggle('am', !!z.am); f.classList.toggle('no', !p.inf); f.querySelector('.hlk b').textContent = A().site(p) || t[0]; f.querySelector('.hlk span').textContent = t[1]; f.firstChild.setAttribute('aria-label', 'Foto de ' + t.filter(Boolean).join(': ') + ', ver grande');
      var c = e.cur[p.id], v = V.vuelo[p.id]; if (v) { r = r || e.el.getBoundingClientRect(); var u = W / r.width; D.c[p.id] = { x: (v.left - r.left) * u, y: (v.top - r.top) * u, ax: z.ax, ay: z.ay, w: v.width * u, nue: 1 }; } else D.c[p.id] = c ? { x: c.x, y: c.y, ax: c.ax, ay: c.ay, w: c.w } : { x: z.x, y: z.y, ax: z.ax, ay: z.ay, w: T.w, nue: nue0 ? 0 : 1 };
    });
    var mueve = D.H0 !== T.H || Object.keys(D.c).some(function (id) { var a = D.c[id], z = T.c[id]; return a.nue || Math.abs(a.x - z.x) + Math.abs(a.y - z.y) + Math.abs(a.ax - z.ax) + Math.abs(a.ay - z.ay) > .1; });
    cancelAnimationFrame(e.raf); if (!mueve || rmo() || document.hidden) { dibuja(e, D, 1, 1); return; }
    var t0 = 0, dur = 560, paso = function (n) { if (!V || V.k[k] !== e) return; t0 = t0 || n; var t = Math.min(1, (n - t0) / dur); dibujaT(e, D, t); if (t < 1) e.raf = requestAnimationFrame(paso); }; dibujaT(e, D, 0); e.raf = requestAnimationFrame(paso);
  });
  V.vuelo = {}; pista();
}
function dibujaT(e, D, t) { dibuja(e, D, suave(Math.min(1, t / .55)), Math.max(0, (t - .55) / .45)); } // la foto vuela 300ms y el hilo se dibuja en 250ms
function medida(e, n) { var h = V.host.parentNode ? V.host.parentNode.clientHeight : 0; if (!h) return; var alto = Math.max(330, h - V.pista.offsetHeight - V.cnt.offsetHeight - V.tray.offsetHeight - 30), w = alto * W / e.T.H; e.el.style.maxWidth = Math.round(Math.max(360, Math.min(n > 1 ? 620 : 900, w))) + 'px'; }

function vista(host) {
  if (!T3()) return; if (!V || V.host !== host) {
    host.innerHTML = ''; V = { host: host, k: {}, t: {}, vuelo: {}, arm: null, pt: '', pista: mk('div', 'hlpi'), esc: mk('div', 'hles'), cnt: mk('div', 'hlcn'), tray: mk('div', 'hltr') };
    V.pista.setAttribute('aria-live', 'polite'); V.tray.setAttribute('role', 'group'); V.tray.setAttribute('aria-label', 'Fotos sin ubicar'); [V.pista, V.esc, V.cnt, V.tray].forEach(function (x) { host.appendChild(x); }); var tu = U.tuto && U.tuto(host, null, 'hilos', 1); if (tu) tu.classList.add('hltu');
  }
  pinta();
}
function sugiere() { // «Aceptar sugerencias»: vuelan todas a la vez
  if (!V) return; Object.keys(V.t).forEach(function (id) { V.vuelo[id] = V.t[id].firstChild.getBoundingClientRect(); });
}
window.addEventListener('resize', function () { if (V && document.contains(V.host)) kinds().forEach(function (k, i, a) { if (V.k[k] && V.k[k].T) medida(V.k[k], a.length); }); });
U.hilos = { vista: vista, cierra: function () { V = null; }, lamina: lamina, lienzo: lienzo, firma: firma, sugiere: sugiere, donde: donde, pone: pone, reparte: reparte, traza: traza, lugar: lugarDe };
