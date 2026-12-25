/* ===== ajustes-grupos.js — Ajustes en cuatro pestañas =====
   No mueve nada: cada bloque de la ventana (los de core.js y los que agregan otras funciones) recibe su grupo en
   data-g y el CSS muestra solo los del grupo elegido. Lo que no se reconoce cae en «Equipo», nunca se pierde. */
(function () {
'use strict';
var U = window.EndoUI; if (!U) return;
var G = [['usr', 'Mi usuario'], ['inf', 'Informe'], ['num', 'Mis números'], ['eq', 'Equipo']], ult = 'usr';
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function grupo(e) {
  var c = e.classList; if (e.tagName === 'H2' || c.contains('ajtabs') || c.contains('sub') || (c.contains('row') && e.querySelector('.btn.primary') && /^Listo$/.test(e.textContent.trim()))) return '';
  if (c.contains('perf') || c.contains('gus') || (c.contains('accset') && !c.contains('updset'))) return 'usr';
  if (c.contains('fld')) { var l = e.querySelector('label'); return l && /^Firma al final/.test(l.textContent) ? 'usr' : 'eq'; }
  if (c.contains('calset') || c.contains('xpset')) return 'num';
  if (c.contains('tgl') || c.contains('mest') || c.contains('fotset') || c.contains('vnset') || c.contains('mvset') || /(^| )dk-/.test(e.className)) return 'inf';
  return 'eq';
}
function clasifica(m) { Array.prototype.forEach.call(m.children, function (e) { var g = grupo(e); if ((e.getAttribute('data-g') || '') !== g) { if (g) e.setAttribute('data-g', g); else e.removeAttribute('data-g'); } }); }
function voz(m) {
  if (m.querySelector('.mvset') || !U.vozLocal || !U.dictexamen) return;
  var s = mk('div', 'mvset'), t = mk('div'); t.appendChild(mk('b', null, 'Motor de voz del dictado')); t.appendChild(mk('small', null, 'Ahora: ' + U.dictexamen.motorNombre())); s.appendChild(t);
  var b = mk('button', 'btn sm', 'Cambiar'); b.type = 'button'; b.title = 'Abre «Dictar examen» con los motores a la vista'; b.onclick = function () { var o = m.closest('.ov'); if (o) o.remove(); if (document.getElementById('home')) U.hideHome(); U.dictexamen.open('', { motor: true }); }; s.appendChild(b);
  var ref = m.querySelector(':scope > .dk-set'); m.insertBefore(s, ref ? ref.nextSibling : m.lastElementChild);
}
function ver(m, g) {
  if (!G.some(function (x) { return x[0] === g; })) g = 'usr'; ult = g; m.setAttribute('data-ver', g);
  Array.prototype.forEach.call(m.querySelectorAll('.ajtabs button'), function (b) { var on = b.dataset.t === g; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
function monta(m) {
  if (m.querySelector(':scope > .ajtabs')) return;
  m.classList.add('ajg'); var h = m.querySelector('h2'), w = mk('div', 'ajtabs'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Grupos de ajustes');
  G.forEach(function (g) { var b = mk('button', '', g[1]); b.type = 'button'; b.dataset.t = g[0]; b.onclick = function () { ver(m, g[0]); m.scrollTop = 0; }; w.appendChild(b); });
  m.insertBefore(w, h.nextSibling); voz(m); clasifica(m); ver(m, m.dataset.abrir || ult);
  new MutationObserver(function () { clasifica(m); }).observe(m, { childList: true });
}
function busca() { Array.prototype.forEach.call(document.querySelectorAll('.ov > .modal'), function (m) { var t = m.querySelector('h2'); if (t && t.textContent === 'Ajustes') monta(m); }); }
new MutationObserver(busca).observe(document.body, { childList: true }); busca();
U.ajustes = { ver: function (g) { var m = document.querySelector('.modal.ajg'); if (m) ver(m, g); } };
})();
