/* ===== fotoacceso.js — Accesos a la vista del editor de fotos =====
   Una franja al comienzo del informe y un botón por examen en el Inicio. Los dos llaman a EndoUI.fotos.edit():
   con fotos abre el editor; sin fotos pide agregar una y lo abre apenas entra. */
(function () {
'use strict';
var U = window.EndoUI;
var ICO = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
var CAM = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/></svg>';
function on() { return !!(U.fotos && U.fotos.isOn && U.fotos.isOn() && U.fotoed); }
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function bt(c, h, title, fn) { var b = mk('button', c); b.type = 'button'; b.innerHTML = h; b.title = title; b.addEventListener('click', fn); return b; }
function paint() {
  var ed = document.getElementById('ed'), b = document.querySelector('.fotbar'); if (!ed) return;
  if (!on()) { if (b) b.remove(); return; }
  var n = U.fotos.count(); if (!b) {
    b = mk('div', 'fotbar'); b.innerHTML = '<span class="fbi">' + CAM + '</span>'; var t = mk('div', 'fbt1'); t.appendChild(mk('b', '', 'Fotos del examen')); t.appendChild(mk('small')); b.appendChild(t);
    b.appendChild(bt('btn sm fbver', '<span>Ver todas</span>', 'Ordenar, agregar o quitar fotos', function () { U.fotos.open(); }));
    b.appendChild(bt('btn sm primary fbed', ICO + '<span>Editar fotos</span>', 'Editor de fotos: luz, recorte, flechas, medidas y ocultar datos', function () { U.fotos.edit(); }));
  }
  var s = n ? n + (n === 1 ? ' foto' : ' fotos') + ' en este examen' : 'Luz, recorte, flechas, medidas'; var sm = b.querySelector('small'); if (sm.textContent !== s) sm.textContent = s; b.querySelector('.fbver').hidden = !n;
  if (b.parentNode !== ed) { var r = ed.querySelector(':scope > .btbar'); ed.insertBefore(b, r ? r.nextSibling : ed.firstChild); }
}
function home() {
  Array.prototype.forEach.call(document.querySelectorAll('#home .hcard[data-home]'), function (c) {
    var b = c.querySelector('.fohm'); if (!on()) { if (b) b.remove(); return; } if (b) return;
    var at = c.querySelector('.sahm') || c.querySelector('.dx-hb2') || c.querySelector('.hgo'); if (!at) return;
    b = bt('fohm', ICO + '<span>Editar fotos</span>', 'Empieza el informe por las fotos: agrégalas, edítalas y quedan en el informe', function (e) { e.stopPropagation(); e.preventDefault(); c.click(); espera(0); });
    b.addEventListener('keydown', function (e) { e.stopPropagation(); }); at.parentNode.insertBefore(b, at.nextSibling);
  });
}
function espera(i) { if (!document.getElementById('home') || document.querySelector('#home.out')) return U.fotos.edit(); if (i < 40) setTimeout(function () { espera(i + 1); }, 50); }
document.addEventListener('endo:refresh', paint);
(function boot() { if (!document.querySelector('.top') || !U.fotos) return setTimeout(boot, 50); paint(); home(); try { new MutationObserver(function () { home(); }).observe(document.body, { childList: true }); } catch (e) { } })();
U.fotoacceso = { paint: paint };
})();
