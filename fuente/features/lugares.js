/* ===== lugares.js — «Un toque, cuatro lugares» (v1.2.80) =====
   Un hallazgo vive en cuatro partes: el mapa, el texto, el frasco y la conclusión. Al agregarlo, su número viaja del mapa a las otras
   tres; el dato ya está escrito antes de que algo se mueva. Mientras se edita, la conclusión y los frascos quedan a la vista al pie de
   la hoja (se esconden cuando la conclusión de verdad está en pantalla; no se copian ni se imprimen). Pasar por un (#1) enciende el
   mismo número en los cuatro lugares. Cuánto se mueve lo decide movimiento.js. */
var U = window.EndoUI, M = U && U.mapa; if (!M || !U.hoja) return;
var HL = window.CSS && CSS.highlights && typeof window.Highlight === 'function', W = null, sig = '', PEND = [], tP = 0;
function $(s, r) { return (r || document).querySelector(s); }
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function st() { return U.state(); }
function busca(uid) { var S = st().sections, r = null; Object.keys(S).forEach(function (k) { (S[k].findings || []).forEach(function (f) { if (f.uid === uid) r = { sec: k, fi: f }; }); }); return r; }
function num(fi) { var m = /\d+/.exec((fi && fi._tag) || ''); return m ? m[0] : ''; }
function porNum(n) { var S = st().sections, r = ''; Object.keys(S).forEach(function (k) { (S[k].findings || []).forEach(function (f) { if (num(f) === String(n)) r = f.uid; }); }); return r; }
function frascosDe(uid) { // índices de los frascos de un hallazgo (también si van varios juntos)
  var s = st(), J = s._frJoin || {}, llenos = s.frascos.filter(function (f) { return String(f.sitio || '').trim(); }), n = num((busca(uid) || {}).fi), o = [];
  llenos.forEach(function (f, i) { var k = String(f.src || ''); if (k.split('#')[0] === uid || Object.keys(J).some(function (q) { return q.split('#')[0] === uid && J[q] === f.src; }) || (n && new RegExp('#' + n + '\\b').test(f.sitio))) o.push(i); }); return o;
}

// ---------- la conclusión, siempre a la vista al pie de la hoja ----------
var N = 0;
function frasco(i, pieza) {
  var u = ++N; return '<svg viewBox="0 0 44 56" aria-hidden="true"><defs><clipPath id="lgq' + u + '"><path d="M12 14c-3 2-5 5-5 9v23c0 4 2 6 6 6h18c4 0 6-2 6-6V23c0-4-2-7-5-9z"/></clipPath></defs><g clip-path="url(#lgq' + u + ')"><rect x="6" y="14" width="32" height="40" fill="#fff" opacity=".55"/><rect x="4" y="25" width="36" height="30" fill="#8fd0d6" opacity=".6"/></g>' +
    (pieza ? '<ellipse class="pz" cx="22" cy="46" rx="5" ry="3.400" fill="#e07f74" stroke="#b9554c" stroke-width=".9"/>' : '') + '<path d="M12 13c-3 2-5 5-5 9v24c0 4 2 6 6 6h18c4 0 6-2 6-6V22c0-4-2-7-5-9" fill="none" stroke="#5f8d97" stroke-width="2"/><rect class="tp" x="9" y="3" width="26" height="10" rx="3" fill="#0d7480"/><rect x="11" y="24" width="22" height="16" rx="2" fill="#fff" stroke="#d5dde4" stroke-width=".8"/><text x="22" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="#13202c">' + (i + 1) + '</text></svg>';
}
function arma() {
  if (W && W.isConnected) return W; var cv = $('.pv .sheetcv'); if (!cv) return null;
  W = mk('div', 'lgw'); W.innerHTML = '<div class="lgb" role="group" aria-label="Conclusión del informe"><button type="button" class="lgt" title="Ir a la conclusión en la hoja">Conclusión</button><div class="lgc"></div><div class="lgf"></div></div>'; cv.parentNode.insertBefore(W, cv.nextSibling);
  $('.lgt', W).onclick = function () { var c = $('#paper .endblk'); if (c) cv.scrollTo({ top: cv.scrollTop + c.getBoundingClientRect().top - cv.getBoundingClientRect().top - 30, behavior: U.mov && U.mov.quieto() ? 'auto' : 'smooth' }); };
  $('.lgc', W).addEventListener('click', function (e) { var p = e.target.closest('p'); if (p && p._de && p._de.isConnected) p._de.click(); });
  $('.lgf', W).addEventListener('click', function (e) { var b = e.target.closest('button'), q = $('#paper [data-go="frascos"]'); if (b && q) q.click(); });
  cv.addEventListener('scroll', asoma, { passive: true }); window.addEventListener('resize', asoma); return W;
}
var AS = 0;
function asoma() { if (!AS) AS = requestAnimationFrame(asoma1); } // una vez por cuadro: medir la hoja en cada refresco costaba el doble
function asoma1() { // se esconde cuando la conclusión de la hoja se está viendo
  AS = 0; if (!W) return; var cv = $('.pv .sheetcv'), c = $('#paper .endblk .cc'); if (!cv || !c || !cv.offsetParent) return; var a = cv.getBoundingClientRect(), b = c.getBoundingClientRect(), v = b.top + Math.min(b.height, 34) < a.bottom - 4 && b.bottom > a.top + 20;
  if (cv.scrollHeight <= cv.clientHeight + 4 || cv.clientHeight < 230) v = true; /* con la hoja baja, la franja taparía lo que queda */ W.classList.toggle('no', v);
}
function sync() {
  if (!arma()) return; var P = [].slice.call(document.querySelectorAll('#paper .endblk .cc > p')), F = st().frascos.filter(function (f) { return String(f.sitio || '').trim(); }), s = P.map(function (p) { return p.innerHTML; }).join('|') + '||' + F.map(function (f) { return f.sitio; }).join('|');
  if (s !== sig) {
    sig = s; var c = $('.lgc', W), f = $('.lgf', W); c.innerHTML = ''; f.innerHTML = '';
    P.forEach(function (p) { var q = p.cloneNode(true); q.removeAttribute('style'); q.removeAttribute('title'); [].forEach.call(q.querySelectorAll('[title]'), function (x) { x.removeAttribute('title'); }); q.className = ''; [].forEach.call(q.querySelectorAll('[class*="dz"]'), function (x) { x.className = x.className.replace(/\bdz\w*\b/g, '').trim(); }); q._de = p; c.appendChild(q); });
    F.slice(0, 6).forEach(function (x, i) { var b = mk('button', 'lgv'); b.type = 'button'; b.title = 'Frasco ' + (i + 1) + ': ' + x.sitio; b.setAttribute('aria-label', b.title); b.innerHTML = frasco(i, true); b._n = (String(x.sitio).match(/#(\d+)/g) || []).map(function (z) { return z.slice(1); }); f.appendChild(b); });
    if (F.length > 6) { var m = mk('button', 'lgv mas', '+' + (F.length - 6)); m.type = 'button'; m._n = []; m.title = F.length + ' frascos'; f.appendChild(m); }
  } else [].forEach.call($('.lgc', W).children, function (q, i) { q._de = P[i]; });
  asoma();
}

// ---------- el número viaja ----------
function rect(e) { var r = e && e.getBoundingClientRect(); return r && r.width ? r : null; }
function dentro(r, c) { return r && r.top >= c.top - 2 && r.bottom <= c.bottom + 2 && r.width; }
function centro(r) { return [r.left + r.width / 2, r.top + r.height / 2]; }
function vuela(n, a, b, ms, espera, fin) { // dos ejes con curvas distintas: hace un arco
  var o = mk('div', 'lgn'), i = mk('div'), c = mk('b', n ? '' : 'pt', n); i.appendChild(c); o.appendChild(i); document.body.appendChild(o); var ya = false, z = function () { if (ya) return; ya = true; o.remove(); fin(); };
  o.animate([{ transform: 'translateX(' + a[0] + 'px)' }, { transform: 'translateX(' + b[0] + 'px)' }], { duration: ms, delay: espera, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' });
  i.animate([{ transform: 'translateY(' + a[1] + 'px)' }, { transform: 'translateY(' + b[1] + 'px)' }], { duration: ms, delay: espera, easing: 'cubic-bezier(.55,.05,.3,1)', fill: 'both' });
  c.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.12)', opacity: 1, offset: .4 }, { transform: 'scale(.82)', opacity: 1, offset: .92 }, { transform: 'scale(.7)', opacity: 0 }], { duration: ms, delay: espera, fill: 'both' }).onfinish = z; setTimeout(z, ms + espera + 250);
}
function frase(x) { // el tramo de la hoja que escribe este hallazgo
  var p = $('#paper p[data-s="' + x.sec + '"]'), F = U.mapaFeature; if (!p) return null; var s = F.segments(p).filter(function (q) { return q[2] === x.fi.uid; })[0]; return s ? F.rango(p, s[0], s[1]) : null;
}
function destello(q) { q.classList.remove('lgll'); void q.offsetWidth; q.classList.add('lgll'); setTimeout(function () { q.classList.remove('lgll'); }, 1000); }
function esconde(r) { if (!HL || !r) return function () { }; var g = new Highlight(r); CSS.highlights.set('endonace', g); return function () { if (CSS.highlights.get('endonace') === g) CSS.highlights.delete('endonace'); }; }
function marcaDe(uid) { // centro del punto en pantalla; al nacer mide 0, así que se calcula con la matriz del dibujo
  var q = ' .mmk[data-uid="' + uid + '"] .mdot', L = document.querySelectorAll('.mapov' + q); if (!L.length) L = document.querySelectorAll('.amapbox' + q);
  for (var i = 0; i < L.length; i++) { var g = L[i].ownerSVGElement, m = L[i].getScreenCTM && L[i].parentNode.getScreenCTM(), b = g && g.getBoundingClientRect(); if (m && b.width) { var x = +L[i].getAttribute('cx'), y = +L[i].getAttribute('cy'), p = [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; if (p[0] > 0 && p[1] > 0 && p[0] < window.innerWidth && p[1] < window.innerHeight) return p; } } return null;
}
function corre() {
  tP = 0; var L = PEND; PEND = []; if (L.length !== 1 || !document.body.animate || document.hidden) return; var x = busca(L[0]); if (!x) return; var uid = x.fi.uid, n = num(x.fi), nv = U.mov ? U.mov.paso('lugares') : 0;
  var mo = $('.mapov'), cv = $('.pv .sheetcv'), cr = cv && cv.offsetParent ? cv.getBoundingClientRect() : null, hoja = cr && cr.width && cr.bottom > 0 && cr.top < window.innerHeight && (!mo || mo.classList.contains('lado')) && !document.querySelector('.ov:not(.mapov)') && window.innerWidth > 820;
  var de = marcaDe(uid), T = []; // T: [rect destino, elemento que recibe, duración, espera, al llegar]
  if (hoja) {
    sync(); var r = frase(x), q = r && r.getBoundingClientRect(); if (q && q.width) { var pie = W && !W.classList.contains('no') ? W.firstChild.getBoundingClientRect().height + 10 : 0; if (q.top < cr.top + 8 || q.bottom > cr.bottom - pie - 8) { cv.scrollTop += q.top - cr.top - Math.max(24, Math.min(90, (cr.height - pie - q.height) / 2)); asoma(); r = frase(x); } }
    var tag = null; if (r && n) { var P = $('#paper p[data-s="' + x.sec + '"]'); tag = [].filter.call(P.querySelectorAll('.tagref[data-n="' + n + '"]'), function (t) { return r.intersectsNode(t); })[0]; }
    if (r) T.push({ r: rect(tag) || (r.getClientRects()[0] ? { left: r.getClientRects()[0].left, top: r.getClientRects()[0].top, bottom: r.getClientRects()[0].bottom, width: 20, height: r.getClientRects()[0].height } : null), ms: 400, d: 130, hl: r, lim: cr });
    var fijo = W && !W.classList.contains('no'), fx = frascosDe(uid)[0], cc = [].filter.call(fijo ? $('.lgc', W).children : document.querySelectorAll('#paper .endblk .cc > p'), function (p) { return p.getAttribute('data-k') === uid || (n && p.querySelector('.tagref[data-n="' + n + '"]')); })[0];
    if (fx !== undefined && fijo) { var v = $('.lgf', W).children[Math.min(fx, 6)]; if (v) T.push({ r: rect(v), e: v, ms: 380, d: 200, vial: true }); }
    if (fx !== undefined && !fijo && n) { var fp = [].filter.call(document.querySelectorAll('#paper p'), function (p) { return /^\s*Frasco \d/.test(p.textContent) && p.querySelector('.tagref[data-n="' + n + '"]'); })[0]; if (fp) T.push({ r: rect(fp.querySelector('.tagref[data-n="' + n + '"]')), e: fp, ms: 380, d: 200, lim: cr }); }
    if (cc) { if (fijo) $('.lgc', W).scrollTop = cc.offsetTop - 4; T.push({ r: rect(cc.querySelector('.tagref[data-n="' + n + '"]') || cc), e: cc, ms: 460, d: 270 }); }
    var to = document.getElementById('toast'); if (nv && to && /^\s*\+ /.test(to.textContent)) to.classList.remove('show'); // los cuatro lugares ya lo dicen
  } else if (mo && $('.mwlive', mo)) { // teléfono o ventana angosta: el texto y la conclusión del panel del mapa
    var li = $('.mwlive', mo), A = li.querySelectorAll('p'); if (A[0]) T.push({ r: rect(A[0]), e: A[0], ms: 400, d: 130, izq: true }); var vf = $('.lgv', li); if (vf) T.push({ r: rect(vf), e: vf, ms: 380, d: 200, vial: true }); if (A[1]) T.push({ r: rect(A[1]), e: A[1], ms: 460, d: 270, izq: true });
  } else return;
  T = T.filter(function (t) { return t.r && (!t.lim || dentro(t.r, t.lim)); }); if (!T.length) return;
  if (nv === 0) return T.forEach(function (t) { if (t.e) destello(t.e); });
  if (nv === 1 || !de) return T.forEach(function (t) { if (!t.e) return; destello(t.e); t.e.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  U.mov.mira(850); var a = de;
  T.forEach(function (t) {
    var ver = t.hl ? esconde(t.hl) : function () { }, tapa = t.vial && $('.tp', t.e), an = t.e ? (t.vial ? [t.e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, fill: 'both' }), $('.pz', t.e) && $('.pz', t.e).animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' }), tapa && tapa.animate([{ transform: 'translate(7px,-9px) rotate(24deg)' }, { transform: 'translate(7px,-9px) rotate(24deg)' }], { duration: 1, fill: 'both' })] : [t.e.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: 'both' })]) : [];
    var b = t.izq ? [t.r.left + 14, t.r.top + 10] : centro(t.r);
    vuela(n, a, b, t.ms, t.d, function () {
      ver(); an.forEach(function (z) { if (z) z.cancel(); }); if (!t.e || !t.e.isConnected) return;
      if (t.vial) { var pz = $('.pz', t.e); if (pz) pz.animate([{ transform: 'translateY(-34px)', opacity: 0 }, { transform: 'translateY(-26px)', opacity: 1, offset: .2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.45,.05,.6,1)' }); if (tapa) tapa.animate([{ transform: 'translate(7px,-9px) rotate(24deg)' }, { transform: 'translate(7px,-9px) rotate(24deg)', offset: .55 }, { transform: 'none' }], { duration: 440, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      else { destello(t.e); t.e.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    });
  });
}
// lo llaman core.js y mapa.js al agregar un hallazgo; varios de una vez (dictado, plantillas) no viajan
function nace(uid) { if (PEND.indexOf(uid) < 0) PEND.push(uid); clearTimeout(tP); tP = setTimeout(function () { try { corre(); } catch (e) { console.error('lugares', e); } }, 40); }

// ---------- el mismo número, encendido en los cuatro lugares ----------
var ON = '';
function une(n) {
  if (n === ON) return; ON = n; [].forEach.call(document.querySelectorAll('.lg4'), function (e) { e.classList.remove('lg4'); }); if (!n) return; var u = porNum(n);
  [].forEach.call(document.querySelectorAll('#paper .tagref[data-n="' + n + '"],.lgc .tagref[data-n="' + n + '"]' + (u ? ',.mmk[data-uid="' + u + '"]' : '')), function (e) { e.classList.add('lg4'); });
  [].forEach.call(document.querySelectorAll('.lgv'), function (e) { if ((e._n || []).indexOf(n) >= 0) e.classList.add('lg4'); });
}
document.addEventListener('mouseover', function (e) {
  var t = e.target; if (!t.closest) return; var r = t.closest('.tagref'), v = !r && t.closest('.lgv'), m = !r && !v && t.closest('.mmk[data-uid]'), f; if (r) return une(r.getAttribute('data-n')); if (v) return une((v._n || [])[0] || ''); if (m) { f = busca(m.getAttribute('data-uid')); return une(f ? num(f.fi) : ''); } if (ON) une('');
}, { passive: true });
document.addEventListener('endo:refresh', function () { try { sync(); if (ON) { var n = ON; ON = ''; une(n); } } catch (e) { console.error('lugares', e); } });
U.lugares = { nace: nace, vuela: vuela, sync: sync, une: une, frascosDe: frascosDe, vial: frasco, fijo: function () { return !!W && !W.classList.contains('no') && !!W.getClientRects().length; } };
