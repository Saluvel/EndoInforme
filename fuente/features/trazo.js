/* ===== trazo.js — «Un solo trazo» (v1.2.80) =====
   Lo que falta aparece en filas: se apoya el dedo (o el mouse) en la primera y se baja sin levantar; en cada fila queda la
   opción que se cruza a la altura de su centro, o donde uno se detiene. Un toque suelto sigue sirviendo igual que siempre.
   Las filas las arma core.js (openPre); aquí están el gesto, la cinta que lo dibuja, el criterio de lo que se toca y dónde se
   abre el panel. El mismo gesto sirve para EGGIM, Boston y los puntajes de EII, cuando sus filas están una debajo de otra.
   Nada viene marcado: pasar por el nombre de una fila la deja sin responder. */
var U = window.EndoUI, C = U && U.campo; if (!C) return;
var KG = 'endoinforme.v1.trazo'; // cuántas veces se usó el gesto: la guía se muestra solo las primeras
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function movil() { return !!(window.matchMedia && window.matchMedia('(max-width: 820px)').matches); }
function usos() { try { return +localStorage.getItem(KG) || 0; } catch (e) { return 0; } }
var NS = 'http://www.w3.org/2000/svg';

// ---------- el gesto ----------
var G = null; // trazo en curso
function visible(e) { return e.offsetParent !== null && !e.disabled; }
function filasDe(host, o) { return [].filter.call(host.querySelectorAll(o.fila), visible).map(function (r) { return { r: r, k: r.getBoundingClientRect(), ops: [].filter.call(r.querySelectorAll(o.op), visible) }; }).filter(function (f) { return f.ops.length; }); }
// el gesto solo tiene sentido si las filas van una debajo de otra
function apiladas(F) { for (var i = 1; i < F.length; i++) if (F[i].k.top < F[i - 1].k.bottom - 4) return false; return F.length > 1; }
function caja(e) { return e.getBoundingClientRect(); }
// opción bajo el punto: de las que están en ese renglón, la más cercana hacia los lados; a la izquierda de todas = el nombre de la fila
var paso = 0;
function bajo(f, x, y) {
  var L = f.ops.map(function (e) { return { e: e, k: caja(e) }; }).filter(function (o) { return y >= o.k.top - 5 && y <= o.k.bottom + 5; }); if (!L.length) return null;
  var izq = Math.min.apply(null, L.map(function (o) { return o.k.left; })); if (x < izq - 6) return null;
  L.sort(function (a, b) { var d = function (o) { return x < o.k.left ? o.k.left - x : x > o.k.right ? x - o.k.right : 0; }; return d(a) - d(b); });
  var g = L[0]; return x > g.k.right + 40 ? null : { e: g.e, cy: (g.k.top + g.k.bottom) / 2 };
}
function sobre(host, o) {
  if (!host || host._trazo) return; host._trazo = o; host.classList.add('trz');
  var P = null, espera = 0;
  var fuera = function () { clearTimeout(espera); P = null; window.removeEventListener('pointermove', mueve, true); window.removeEventListener('pointerup', sube, true); window.removeEventListener('pointercancel', corta, true); window.removeEventListener('touchmove', noBaja, { capture: true }); };
  var noBaja = function (e) { if (G) e.preventDefault(); };
  var corta = function () { fuera(); if (G) termina(true); };
  var mueve = function (e) {
    if (!P || e.pointerId !== P.id) return;
    if (!G) {
      var d = Math.hypot(e.clientX - P.x, e.clientY - P.y);
      if (P.lento && !P.listo) { if (d > 9) fuera(); return; } // la lista no cabe entera: sin la pausa, el dedo la desplaza como siempre
      if (d < 9 && !(P.listo && d > 3)) return; empieza(host, o, P.x, P.y);
    }
    e.preventDefault(); sigue(e.clientX, e.clientY);
  };
  var sube = function (e) { if (P && e.pointerId === P.id) { fuera(); if (G) termina(false); } };
  host.addEventListener('pointerdown', function (e) {
    if (e.button || P || !e.isPrimary || (e.target.closest && e.target.closest('input,select,textarea,a'))) return;
    var F = filasDe(host, o); if (!apiladas(F) || !F.some(function (f) { return e.clientY >= f.k.top && e.clientY <= f.k.bottom; })) return;
    var sc = o.rollo && o.rollo(), tactil = e.pointerType === 'touch'; P = { id: e.pointerId, x: e.clientX, y: e.clientY, lento: tactil && (!sc || sc.scrollHeight > sc.clientHeight + 6), listo: false };
    if (P.lento) espera = setTimeout(function () { if (P) { P.listo = true; try { if (navigator.vibrate) navigator.vibrate(8); } catch (x) { } empieza(host, o, P.x, P.y); } }, 170);
    window.addEventListener('pointermove', mueve, true); window.addEventListener('pointerup', sube, true); window.addEventListener('pointercancel', corta, true);
    if (tactil) window.addEventListener('touchmove', noBaja, { capture: true, passive: false });
  });
}
function empieza(host, o, x, y) {
  var R = caja(host), s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), c = document.createElementNS(NS, 'circle'); s.setAttribute('class', 'trzc'); s.setAttribute('aria-hidden', 'true'); c.setAttribute('r', '15'); s.appendChild(p); s.appendChild(c); host.appendChild(s);
  G = { host: host, o: o, s: s, p: p, c: c, x: x, y: y, pts: [], fila: null, filas: 0, sel: [], fin: [], t: performance.now(), um: U.rapido.undoMarca() }; host.classList.add('trzon'); void R; if (o.empieza) o.empieza();
  var F = filasDe(host, o), f = F.filter(function (q) { return y >= q.k.top && y <= q.k.bottom; })[0], b = f && bajo(f, x, y); punto(x, y);
  if (f) { G.fila = f.r; G.filas = 1; if (b) { G.fija = b.e; if (renglones(f)) G.w = [{ r: f.r, e: b.e, t: 40 }], mejorW(); else pon(f.r, b.e); } }
}
function pon(r, e) {
  var u = G.sel.filter(function (z) { return z.r === r; })[0]; if (u && u.e === e) return;
  if (G.o.lee) G.o.lee(e, r);
  if (e.hasAttribute('data-fin')) { G.fin = G.fin.filter(function (z) { return z.r !== r; }); G.fin.push({ r: r, e: e }); [].forEach.call(r.querySelectorAll(G.o.op), function (z) { z.classList.toggle('pre', z === e); }); }
  else {
    var on = e.classList.contains('on');
    if (u && u.puso && r.classList.contains('dcm2') && u.e.classList.contains('on')) u.e.click(); // de varias opciones a la vez: el trazo deja una sola
    if (!on) e.click(); u = u || (G.sel.push({ r: r }), G.sel[G.sel.length - 1]); u.puso = !on;
  }
  if (!u) { u = { r: r }; G.sel.push(u); } u.e = e;
}
function pasa(x, y) {
  var f = filasDe(G.host, G.o).filter(function (q) { return y >= q.k.top && y <= q.k.bottom; })[0]; if (!f) return;
  if (f.r !== G.fila) { cierraFila(); G.fila = f.r; G.filas++; G.ult = null; }
  var b = bajo(f, x, y); if (!b) return; if (G.filas === 1 && G.fija) return; // la fila donde se apoyó el dedo: vale lo apretado, salvo que uno se detenga en otra o suelte ahí mismo
  if (renglones(f)) { G.w = G.w || []; var w = G.w.filter(function (z) { return z.e === b.e; })[0]; if (!w) G.w.push(w = { r: f.r, e: b.e, t: 0 }); w.t += paso; mejorW(); return; }
  if (Math.abs(y - b.cy) <= 3.5) { G.ult = null; pon(f.r, b.e); } else if (!G.sel.some(function (z) { return z.r === f.r; })) G.ult = { r: f.r, e: b.e };
}
// fila con opciones en más de un renglón: al bajar se cruzan varias, así que vale aquella donde el dedo pasó más rato
function renglones(f) { var a = caja(f.ops[0]).top; return f.ops.some(function (e) { return Math.abs(caja(e).top - a) > 8; }); }
function mejorW() { var m = null; (G.w || []).forEach(function (z) { if (!m || z.t > m.t * 1.35) m = z; }); if (!m || G.m1 === m.e) return m; if (G.m1) G.m1.classList.remove('pre'); G.m1 = m.e; m.e.classList.add('pre'); if (G.o.lee) G.o.lee(m.e, m.r); return m; }
function cierraFila() {
  if (G.w) { var m = mejorW(); G.w = null; if (G.m1) { G.m1.classList.remove('pre'); G.m1 = null; } if (m) pon(m.r, m.e); G.ult = null; return; } if (G.ult && G.filas > 1 && !G.sel.some(function (z) { return z.r === G.ult.r; })) pon(G.ult.r, G.ult.e); G.ult = null; } // un trazo muy rápido puede no tocar el centro: vale la opción por la que pasó
function sigue(x, y) {
  var yo = G; clearTimeout(G.pausa); G.pausa = setTimeout(function () { if (G !== yo) return; var f = filasDe(G.host, G.o).filter(function (q) { return y >= q.k.top && y <= q.k.bottom; })[0], b = f && bajo(f, x, y); if (!b) return; if (f.r !== G.fila) { cierraFila(); G.fila = f.r; G.filas++; } G.ult = null; if (G.filas === 1 && G.fija) { if (G.fija === b.e) return; G.fija = b.e; if (G.w) G.w = [{ r: f.r, e: b.e, t: 40 }]; }
    if (renglones(f)) { G.w = G.w || []; var w = G.w.filter(function (z) { return z.e === b.e; })[0], mx = G.w.reduce(function (a, z) { return Math.max(a, z.t); }, 0); if (!w) G.w.push(w = { r: f.r, e: b.e, t: 0 }); w.t = mx + 60; mejorW(); } else pon(f.r, b.e); }, 120);
  var ah = performance.now(), n = Math.max(1, Math.ceil(Math.hypot(x - G.x, y - G.y) / 4)); paso = Math.min(120, ah - (G.tu || ah)) / n; G.tu = ah; var ax = G.x, ay = G.y; for (var k = 1; k <= n && G; k++) pasa(ax + (x - ax) * k / n, ay + (y - ay) * k / n); if (!G) return;
  G.x = x; G.y = y; punto(x, y);
  var sc = G.o.rollo && G.o.rollo(); if (sc) { var q = caja(sc); if (y > q.bottom - 34) sc.scrollTop += 9; else if (y < q.top + 34) sc.scrollTop -= 9; }
}
function punto(x, y) { var R = caja(G.host); G.pts.push([x - R.left, y - R.top]); G.p.setAttribute('d', suave(G.pts)); G.c.setAttribute('cx', (x - R.left).toFixed(1)); G.c.setAttribute('cy', (y - R.top).toFixed(1)); }
function suave(p) { if (p.length < 3) return 'M' + p.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1); for (var i = 1; i < p.length - 1; i++) d += 'Q' + p[i][0].toFixed(1) + ' ' + p[i][1].toFixed(1) + ' ' + ((p[i][0] + p[i + 1][0]) / 2).toFixed(1) + ' ' + ((p[i][1] + p[i + 1][1]) / 2).toFixed(1); var u = p[p.length - 1]; return d + 'L' + u[0].toFixed(1) + ' ' + u[1].toFixed(1); }
function termina(corto) {
  var g = G; if (!g) return; clearTimeout(g.pausa); if (!corto) { if (g.filas === 1 && g.fija) { var f1 = filasDe(g.host, g.o).filter(function (q) { return g.y >= q.k.top && g.y <= q.k.bottom; })[0], b1 = f1 && f1.r === g.fila && bajo(f1, g.x, g.y); if (b1 && b1.e !== g.fija) { if (g.w) g.w = [{ r: f1.r, e: b1.e, t: 40 }]; else pon(f1.r, b1.e); } } cierraFila(); } G = null; g.host.classList.remove('trzon');
  // el clic que sigue al levantar el dedo no debe responder otra vez
  var traga = function (e) { if (e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }; window.addEventListener('click', traga, true); setTimeout(function () { window.removeEventListener('click', traga, true); }, 60);
  g.c.remove(); var S = g.sel.filter(function (z) { return z.e && z.e.isConnected; });
  if (S.length > 1 && !quieto()) { // la cinta se acomoda y une las respuestas
    var R = caja(g.host), P = S.map(function (z) { var k = caja(z.e); return [(k.left + k.right) / 2 - R.left, (k.top + k.bottom) / 2 - R.top]; }).sort(function (a, b) { return a[1] - b[1]; }), d = 'M' + P[0].join(' ');
    for (var i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i], m = (a[1] + b[1]) / 2; d += 'C' + a[0] + ' ' + m + ' ' + b[0] + ' ' + m + ' ' + b[0] + ' ' + b[1]; }
    g.p.setAttribute('d', d); g.s.classList.add('fija'); setTimeout(function () { g.s.classList.add('sale'); }, 700); setTimeout(function () { g.s.remove(); }, 1100);
  } else g.s.remove();
  if (g.filas > 1) try { localStorage.setItem(KG, String(usos() + 1)); } catch (e) { }
  g.fin.forEach(function (z) { [].forEach.call(z.r.querySelectorAll('.pre'), function (q) { q.classList.remove('pre'); }); if (z.e.isConnected && !corto) z.e.click(); });
  U.rapido.undoJunta(g.um); // todo el trazo se deshace de una vez
  if (g.o.termina) g.o.termina(S.length, performance.now() - g.t);
}

// ---------- el panel de lo que falta ----------
var PN = null, paseT = 0;
function guia() { return usos() < 6 ? (movil() ? 'Apoya el dedo en la primera fila y baja sin levantar.' : 'Baja con el mouse apretado por las respuestas, o usa los números.') : 'Responde aquí mismo; la hoja se completa al lado.'; }
// listas largas (indicación, ubicación): quedan las más usadas en dos renglones y el resto detrás de «Más»
function corta2(m) {
  [].forEach.call(m.querySelectorAll('.dcf .chips'), function (w) {
    if (w._corto) return; w._corto = 1; var L = [].filter.call(w.children, visible), t = [], k = 0; if (L.length < 8) return;
    L.forEach(function (e) { var y = Math.round(caja(e).top); if (!t.length || y - t[t.length - 1] > 8) t.push(y); if (t.length <= 2) k++; }); if (t.length <= 2) return;
    var us = w._usos ? w._usos() : null, ver = us ? L.slice().sort(function (a, b) { return (us[b._v] || 0) - (us[a._v] || 0) || L.indexOf(a) - L.indexOf(b); }).slice(0, k) : L.slice(0, k), hid = L.filter(function (e) { return ver.indexOf(e) < 0 && !e.classList.contains('on'); });
    var b = mk('button', 'chip chipmore', ''), pt = function () { b.textContent = 'Más (' + hid.length + ')'; }; b.type = 'button'; b.onclick = function () { hid.forEach(function (e) { e.style.display = ''; }); b.remove(); }; hid.forEach(function (e) { e.style.display = 'none'; }); w.appendChild(b); pt();
    for (var g = 0; g < 6; g++) { var y0 = caja(ver[0]).top, y1 = caja(b).top, ys = {}; [].filter.call(w.children, visible).forEach(function (e) { ys[Math.round(caja(e).top / 4)] = 1; }); if (Object.keys(ys).length <= 2 || ver.length < 4 || y1 < y0) break; var z = ver.pop(); if (z.classList.contains('on')) { ver.unshift(z); break; } z.style.display = 'none'; hid.push(z); pt(); }
  });
}
function panel(ov, m) {
  PN = { ov: ov, m: m }; var to = document.getElementById('toast'); if (to) to.classList.remove('show'); var L = m.querySelector('.dclee'), hoja = document.querySelector('.sheet'), rv = document.querySelector('.rvov');
  if (!m.querySelector('.dcrow')) return; var tu = U.tuto && U.tuto(m, m.firstChild, 'trazo', 1); if (tu) tu.classList.add('trztu');
  // sin las biopsias a la mitad del trazo: «Sí» sin frascos lleva a otra parte
  [].forEach.call(m.querySelectorAll('.dcrow:not(.dcf)'), function (r) { if (r._k === 'bx') [].forEach.call(r.querySelectorAll('.chip'), function (c) { c.setAttribute('data-fin', ''); }); });
  sobre(m, { fila: '.dcrow', op: '.chip:not(.chipmore)', rollo: function () { return m; }, lee: function (e, r) { lee(L, e, r); } });
  m.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('.dcrow .chip'); if (c && !G) lee(L, c, c.closest('.dcrow')); }, true);
  var mide = function () { corta2(m); m.classList.toggle('larga', m.scrollHeight > m.clientHeight + 6); }; setTimeout(mide, 0); setTimeout(mide, 300); new MutationObserver(mide).observe(m, { childList: true, subtree: true });
  if (rv || !hoja) return;
  // se abre al lado de la hoja, desde el botón; en el teléfono sube desde abajo y la hoja queda a la vista arriba
  setTimeout(function () { corta2(m); }, 0);
  if (movil()) { if (!document.body.classList.contains('m-pv') && U.mapa.mview) U.mapa.mview('pv'); ov.classList.add('trzp', 'abajo'); }
  else {
    var b = U.hoja.boton && U.hoja.boton(), P = document.querySelector('.pv'), ed = document.getElementById('ed'), r = P && caja(P), q = ed && caja(ed); if (!r || !q || q.width < 380 || !b) return;
    var k = caja(b), W = Math.min(560, q.width - 16), tp = Math.max(8, Math.min(k.top, window.innerHeight - Math.min(m.offsetHeight, window.innerHeight - 24) - 12));
    ov.classList.add('trzp'); ov.style.setProperty('--corte', Math.round(r.left - 7) + 'px'); m.style.width = W + 'px'; m.style.left = Math.round(r.left - 16 - W) + 'px'; m.style.top = tp + 'px'; m.style.setProperty('--py', Math.max(18, Math.min(k.top + k.height / 2 - tp, 200)) + 'px');
    requestAnimationFrame(function () { var h = m.offsetHeight, z = parseFloat(m.style.top); if (z + h > window.innerHeight - 12) { var n = Math.max(8, window.innerHeight - 12 - h); m.style.top = n + 'px'; m.style.setProperty('--py', Math.max(18, Math.min(k.top + k.height / 2 - n, h - 18)) + 'px'); } });
  }
}
function lee(L, e, r) {
  if (!L || !L.isConnected) return; var n = r.querySelector('b,.dcl'), t = e.textContent.trim(), d = e.title && !/clic para confirmarlo/.test(e.title) ? e.title : ''; L.textContent = ''; L.classList.add('dice');
  L.appendChild(mk('b', '', (n ? n.textContent.replace(/:$/, '').replace(/^.*: /, '') + ' ' : '') + t)); if (d && d !== t) L.appendChild(document.createTextNode(' · ' + d));
}
// la hoja acompaña: se acerca a la palabra que se acaba de escribir
function ve(x, fi, m0) {
  clearTimeout(paseT); paseT = setTimeout(function () {
    var pm = PN ? PN.m : m0; if (!pm || !pm.isConnected) return; var k = x.sec + '|' + (x.uid || '') + '|' + x.fid, H = document.getElementById('paper'), L = H ? [].filter.call(H.querySelectorAll('.dz'), function (e) { return e.getAttribute('data-h') === k; }) : [];
    var e = L[0] || (H && H.querySelector('p[data-s="' + x.sec + '"]')) || (H && H.querySelector('.hdr')); if (!e) return;
    L.forEach(function (z) { z.classList.add('llega'); setTimeout(function () { z.classList.remove('llega'); }, 1100); });
    var a = quieto() ? 'auto' : 'smooth', r = caja(e);
    if (movil()) { var alto = window.innerHeight - pm.offsetHeight; window.scrollBy({ top: r.top - Math.max(70, alto * .55), behavior: a }); }
    else { var sc = document.querySelector('.sheetcv') || H, q = caja(sc); if (r.top < q.top + 40 || r.bottom > q.bottom - 40) sc.scrollBy({ top: r.top - q.top - q.height * .4, behavior: a }); }
  }, G ? 90 : 30);
}
function cierraPanel() { PN = null; clearTimeout(paseT); if (G) termina(true); }

// ---------- hoja suelta de filas: EGGIM, Boston, UCEIS y SES-CD por segmento ----------
// o: { titulo, filas: [{ n: nombre, ops: [{ v, t, d }], v: valor de ahora, pon: fn(v) }], total: fn → texto, sigue: { t, fn } }
function hoja(o) {
  var ov = mk('div', 'ov trzh'), m = mk('div', 'modal guardm dcm'); m.tabIndex = -1; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', o.titulo);
  var L = mk('div', 'sub dclee', guia()), tot = mk('span', 'trzt'), h = mk('h2', '', o.titulo); h.appendChild(tot); m.appendChild(h); m.appendChild(L);
  var cj = mk('div', 'gq falt filas'), pt = function () { tot.textContent = o.total ? o.total() : ''; var q = null; [].forEach.call(cj.children, function (r) { var s = !!r.querySelector('.chip.on'); r.classList.toggle('ok', s); r.classList.toggle('turno', !s && !q); if (!s && !q) q = r; }); };
  o.filas.forEach(function (f) {
    var r = mk('div', 'dcrow dcf'); r.appendChild(mk('b', 'dcl', f.n)); var w = mk('div', 'chips'); r.appendChild(w);
    f.ops.forEach(function (p, i) { var b = mk('button', 'chip' + (String(f.v) === String(p.v) ? ' on' : ''), p.t); b.type = 'button'; b.title = p.d || ''; b.setAttribute('data-k', i + 1); b.onclick = function () { [].forEach.call(w.children, function (z) { z.classList.toggle('on', z === b); }); f.v = p.v; f.pon(p.v); pt(); }; w.appendChild(b); });
    cj.appendChild(r);
  });
  m.appendChild(cj); var pie = mk('div', 'row'); pie.style.cssText = 'justify-content:flex-end;margin-top:12px'; var antes = document.activeElement;
  var cierra = function () { document.removeEventListener('keydown', tecla, true); ov.remove(); if (o.cierra) o.cierra(); try { if (antes && antes.isConnected) antes.focus({ preventScroll: true }); } catch (e) { } };
  if (o.sigue) { var s = mk('button', 'btn', o.sigue.t); s.type = 'button'; s.onclick = function () { cierra(); o.sigue.fn(); }; pie.appendChild(s); }
  var b = mk('button', 'btn primary', 'Listo'); b.type = 'button'; b.onclick = cierra; pie.appendChild(b); m.appendChild(pie); ov.appendChild(m); ov.onclick = function (e) { if (e.target === ov) cierra(); };
  var tecla = function (e) {
    if (e.key === 'Escape' || e.key === 'Enter') { if (e.key === 'Enter' && document.activeElement && ov.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' && !document.activeElement.classList.contains('chip')) return; e.preventDefault(); e.stopPropagation(); cierra(); }
    else if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { var r = cj.querySelector('.turno'), c = r && r.querySelectorAll('.chip')[+e.key - 1]; if (c) { e.preventDefault(); e.stopPropagation(); c.click(); lee(L, c, r); } }
  };
  document.addEventListener('keydown', tecla, true); document.body.appendChild(ov); pt(); m.focus({ preventScroll: true });
  sobre(m, { fila: '.dcrow', op: '.chip', rollo: function () { return m; }, lee: function (e, r) { lee(L, e, r); } });
  m.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('.dcrow .chip'); if (c && !G) lee(L, c, c.closest('.dcrow')); }, true); return ov;
}
// los recuadros de EGGIM y Boston de la tarjeta aceptan el mismo trazo cuando sus filas están apiladas (teléfono)
document.addEventListener('pointerover', function (e) { var b = e.target && e.target.closest && e.target.closest('.egbox,.bostbox'); if (b && !b._trazo) sobre(b, { fila: '.bsb', op: '.bv' }); }, { passive: true });
document.addEventListener('pointerdown', function (e) { var b = e.target && e.target.closest && e.target.closest('.egbox,.bostbox'); if (b && !b._trazo) sobre(b, { fila: '.bsb', op: '.bv' }); }, { capture: true, passive: true });
U.trazo = { sobre: sobre, panel: panel, guia: guia, ve: ve, ocupado: function () { return !!G; }, cierra: cierraPanel, hoja: hoja };
