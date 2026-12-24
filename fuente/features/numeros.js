/* ===== numeros.js — «Mis números»: Calidad, Bitácora y Registro juntos =====
   Una sola entrada en el Inicio y otra en Ajustes. Las tres vistas comparten pestañas; cada una sigue siendo el módulo
   que era (calidad.js, bitacora.js y el registro de core.js). */
(function () {
'use strict';
var U = window.EndoUI; if (!U) return;
var KV = 'endoinforme.v1.numvista';
var ICO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
var V = [['cal', 'Calidad'], ['bit', 'Bitácora'], ['reg', 'Registro']];
function ver(k) {
  try { localStorage.setItem(KV, k); } catch (e) { }
  if (k === 'bit' && window.EndoBitacora) EndoBitacora.open();
  else if (k === 'reg' && U.ventana) U.ventana({ cls: 'nmreg', titulo: 'Registro', sub: 'Los datos anónimos con que se calculan tu calidad y tu bitácora', ico: ICO, cuerpo: function (bx, win) { bx.appendChild(tabs('reg', win.close)); bx.appendChild(U.regPanel()); } });
  else if (window.EndoCalidad) EndoCalidad.open();
}
function open() { var k = 'cal'; try { k = localStorage.getItem(KV) || k; } catch (e) { } ver(k); }
function tabs(act, close) {
  var w = mk('div', 'nmtabs'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Mis números');
  V.forEach(function (v) { var b = mk('button', act === v[0] ? 'on' : '', v[1]); b.type = 'button'; b.setAttribute('aria-pressed', act === v[0] ? 'true' : 'false'); b.onclick = function () { if (act === v[0]) return; close(); ver(v[0]); }; w.appendChild(b); });
  return w;
}
function resumen() { var n = U.regCount(); return n ? n + ' procedimiento' + (n === 1 ? '' : 's') : ''; }
function ajustes() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.calset')) return;
    var s = mk('div', 'calset'), i = mk('span', 'calsi'), x = mk('span', 'calst'), r = resumen(); i.innerHTML = ICO.replace(/"16"/g, '"20"');
    x.appendChild(mk('b', null, 'Mis números')); x.appendChild(mk('small', null, (r ? r + ' · ' : '') + 'Calidad con sus metas, bitácora de procedimientos y registro para exportar')); s.appendChild(i); s.appendChild(x);
    var b = mk('button', 'btn sm primary', 'Abrir'); b.type = 'button'; b.onclick = function () { var o = m.closest('.ov'); if (o) o.remove(); open(); }; s.appendChild(b);
    var rows = m.querySelectorAll(':scope > .row'), row = rows[rows.length - 1]; if (row) m.insertBefore(s, row); else m.appendChild(s);
  });
}
function inicio(force) {
  var hin = document.querySelector('#home .hin'); if (!hin || (hin.getAttribute('data-nm') && !force)) return; hin.setAttribute('data-nm', '1');
  var old = hin.querySelector('.nmhome'); if (old) old.remove(); var r = resumen(); if (!r && !(window.EndoBitacora && EndoBitacora.on())) return;
  var b = mk('button', 'calhome nmhome'); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Mis números')); b.appendChild(mk('small', null, r || 'Calidad, bitácora y registro')); b.onclick = open;
  hin.insertBefore(b, hin.querySelector('.hfoot') || null);
}
var tm = 0; function inject() { tm = 0; ajustes(); inicio(); }
new MutationObserver(function () { if (!tm) tm = setTimeout(inject, 20); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener('endo:desbloqueo', function () { setTimeout(function () { inicio(true); }, 50); }); inject();
window.EndoNumeros = { open: open, ver: ver, tabs: tabs };
})();
