/* ===== boton.js — «El botón que sabe» (v1.2.80) =====
   «Copiar informe» dice en qué está el informe: cuántos datos faltan (el anillo se cierra con cada respuesta), listo para copiar,
   copiado y a qué hora, o cambiado después de copiar, con las frases distintas marcadas en la hoja. Si se vuelve al valor de
   antes, vuelve a verde. Compara con lo que se copió: no puede saber si de verdad se pegó en la ficha.
   Las preguntas se responden en el panel de core.js (openPre) con el gesto de trazo.js. */
var U = window.EndoUI; if (!U || !U.hoja) return;
var hoja = document.getElementById('paper'), MEM = {}, TOT = { r: '', n: 0 }, VUELO = '';
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function hash(t) { var a = 5381, b = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36); }
function trozos() {
  var o = {}, n = {}; [].forEach.call(hoja.querySelectorAll('p,.hdr'), function (p) {
    if (p.closest('.medrec')) return; var k = p.getAttribute('data-k') || p.getAttribute('data-s') || p.getAttribute('data-go') || 'x'; k = (p.closest('.cc') ? 'c:' : p.classList.contains('hdr') ? 'h:' : 'p:') + k; n[k] = (n[k] || 0) + 1; o[k + '#' + n[k]] = p;
  }); return o;
}
function huella() { var T = trozos(), o = {}; Object.keys(T).forEach(function (k) { o[k] = hash(T[k].textContent); }); return o; }
function copiado() { var s = U.state(), a = s && s._cp, b = s && MEM[s._rid]; return a && b ? (b.t > a.t ? b : a) : a || b || null; } // la copia más nueva manda, aunque se haya deshecho
function hora(t) { var d = new Date(t), z = function (n) { return (n < 10 ? '0' : '') + n; }; return z(d.getHours()) + ':' + z(d.getMinutes()); }
function lapiz() { try { return U.hoja.qualityItems().filter(function (x) { return !x.ok && !x.empty && !x.blank; }).length; } catch (e) { return 0; } }
var plan = U.campo && U.campo.plantilla;

var ICO = '<svg class="bqs" viewBox="0 0 26 26" aria-hidden="true"><circle class="bqt" cx="13" cy="13" r="10"/><circle class="bqa" cx="13" cy="13" r="10" pathLength="100"/>' +
  '<g class="bqc" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><rect x="9.500" y="9.500" width="10" height="11" rx="2.200"/><path d="M6.500 16.500V7.700A2.200 2.200 0 0 1 8.700 5.500h6.800"/></g>' +
  '<path class="bqv" d="M7 13.600l4.200 4.200L19.200 8.800" fill="none" stroke="currentColor" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg>';
function botones() { return [document.querySelector('#pvbar .btn.primary.big'), document.querySelector('.btn.primary.fab')].filter(Boolean); }
function arma(b) {
  if (b._sabe && b.contains(b._sabe.a)) return b._sabe; b.classList.add('bsab'); b.innerHTML = ''; var i = mk('span', 'bqi'); i.innerHTML = ICO; var n = mk('span', 'bqn'); i.appendChild(n); var t = mk('span', 'bqx'), a = mk('b'), c = mk('small'); t.appendChild(a); t.appendChild(c); b.appendChild(i); b.appendChild(t);
  return (b._sabe = { n: n, a: a, c: c, arco: i.querySelector('.bqa') });
}
function pinta() {
  var s = U.state(); if (!s || !hoja) return; var F = U.hoja.faltan(), n = F.L.length + F.dc.length, cp = copiado(), e = n ? 'falta' : 'listo', dif = [];
  if (plan && plan()) { n = 0; cp = null; e = 'listo'; }
  if (TOT.r !== s._rid) TOT = { r: s._rid, n: 0 }; TOT.n = Math.max(TOT.n, n);
  var T = trozos(); Object.keys(T).forEach(function (k) { T[k].classList.remove('camb'); });
  if (cp && cp.h) {
    var igual = true; Object.keys(T).forEach(function (k) { if (cp.h[k] !== hash(T[k].textContent)) { igual = false; dif.push(T[k]); } }); if (Object.keys(cp.h).some(function (k) { return !T[k]; })) igual = false;
    e = igual ? 'copiado' : 'cambio'; dif.forEach(function (p) { p.classList.add('camb'); });
  }
  var datos = n === 1 ? '1 dato' : n + ' datos', a, c;
  if (e === 'falta') { a = 'Copiar informe'; c = (n === 1 ? 'Falta ' : 'Faltan ') + datos; }
  else if (e === 'listo') { a = 'Copiar informe'; c = ''; }
  else if (e === 'copiado') { a = 'Copiado a las ' + hora(cp.t); c = cp.lz ? 'con ' + cp.lz + ' en lápiz' : ''; }
  else { a = 'Cambió desde que copiaste'; c = (n ? (n === 1 ? 'Falta ' : 'Faltan ') + datos + ' · ' : '') + 'copiar de nuevo'; }
  botones().forEach(function (b) {
    var P = arma(b); if (P.a.textContent !== a) P.a.textContent = a; if (P.c.textContent !== c) P.c.textContent = c; P.c.style.display = c ? '' : 'none'; var q = e === 'falta' ? String(n) : ''; if (P.n.textContent !== q) P.n.textContent = q;
    if (b.getAttribute('data-e') !== e) { b.setAttribute('data-e', e); if (e === 'listo' && b._antes === 'falta' && !quieto()) { b.classList.add('salta'); setTimeout(function () { b.classList.remove('salta'); }, 380); } } b._antes = e;
    P.arco.style.strokeDashoffset = e === 'falta' ? String(100 - 100 * (TOT.n - n) / Math.max(1, TOT.n)) : '0';
    b.title = e === 'falta' ? 'Responder lo que falta y copiar (Ctrl Enter): ' + F.L.map(function (x) { return x.label; }).concat(F.dc.map(function (k) { return k === 'bx' ? 'Biopsias' : 'Test de ureasa'; })).join(', ') : e === 'copiado' ? 'Es igual a lo que copiaste. Toca para copiarlo de nuevo' : e === 'cambio' ? 'El informe cambió después de copiarlo: lo marcado en la hoja es distinto. Toca para copiarlo de nuevo' : 'Copiar informe (Ctrl Enter)';
  });
}
// la hoja se encoge y entra al destino (botón o ficha de estacionados); se ve una vez y no bloquea nada
function vuela(de, a, o) {
  o = o || {}; if (quieto() || !de || !a || !document.body.animate || !de.width || !a.width) return; var nv = U.mov.paso('hoja'); if (!nv) return; if (nv === 1) o.ms = 220; var g = mk('div', 'vuelo'); g.setAttribute('aria-hidden', 'true'); var h = Math.min(de.height, window.innerHeight * 1.1);
  g.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>'; g.style.cssText = 'left:' + de.left + 'px;top:' + de.top + 'px;width:' + de.width + 'px;height:' + h + 'px'; document.body.appendChild(g);
  var k = Math.max(.03, Math.min(a.width / de.width, a.height / h)), x = a.left + a.width / 2 - de.left - de.width / 2, y = a.top + a.height / 2 - de.top - h / 2, alto = o.arco || 0, ini = { transform: 'none', opacity: .95, borderRadius: '4px' }, fin = { transform: 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')', opacity: .5, borderRadius: '40px' },
    m = { transform: 'translate(' + x * .45 + 'px,' + (y * .35 - alto) + 'px) scale(' + (1 + k) / 2.4 + ')', opacity: .95, offset: .5 }, L = o.vuelve ? [fin, m, ini] : [ini, m, fin];
  var q = g.animate(L, { duration: o.ms || 400, easing: 'cubic-bezier(.4,0,.2,1)' }), z = function () { g.remove(); if (o.fin) { var f = o.fin; o.fin = null; f(); } }; q.onfinish = q.oncancel = z; setTimeout(z, (o.ms || 400) + 200);
}
document.addEventListener('endo:copied', function (e) {
  var s = U.state(), cb = s && s._copb; if (!s || e.detail && e.detail.part && (e.detail.part === 'med' || !(cb && cb.body && cb.body === cb.concl && s._cop === cb.body))) return; /* cuerpo y conclusión copiados por separado también es haberlo copiado */ s._cp = MEM[s._rid] = { t: Date.now(), h: huella(), lz: lapiz() }; U.hoja.guarda();
  var b = U.hoja.boton && U.hoja.boton(), sh = document.querySelector('.sheet'), primera = VUELO !== s._rid; VUELO = s._rid;
  if (b && !document.querySelector('.rvov')) { b.classList.add('toma'); setTimeout(function () { b.classList.remove('toma'); }, 480); if (primera && sh && sh.offsetParent && b._sabe) { var i = b.querySelector('.bqi'); if (i) { var r = sh.getBoundingClientRect(), t = document.querySelector('.sheetcv'), c = t && t.getBoundingClientRect(); vuela(c ? { left: r.left, width: r.width, top: Math.max(r.top, c.top), height: Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) } : r, i.getBoundingClientRect()); } } }
  pinta();
});
document.addEventListener('endo:loadstate', function () { setTimeout(pinta, 0); });
U.boton = { pinta: pinta, vuela: vuela, estado: function () { var b = botones()[0]; return b ? b.getAttribute('data-e') : ''; } };
setTimeout(pinta, 0);
