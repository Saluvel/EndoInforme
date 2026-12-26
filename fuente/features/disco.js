// App de escritorio (Mac/Windows): copia en disco de todo lo que el usuario guarda (claves "endoinforme.*":
// ajustes, plantillas, perfiles/usuarios, firma, logo, clave). El programa la restaura al abrir.
// No incluye datos de pacientes (esos nunca se guardan). En navegador no hace nada.
var T = window.__TAURI_INTERNALS__;
if (!T || typeof T.invoke !== 'function') return;
var timer = 0, last = '';
function snapshot() {
  var o = {};
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^endoinforme\./.test(k) && k !== 'endoinforme.v1.desbloqueo' && !/^endoinforme\.v1\.(?:draft|aparte$)/.test(k)) o[k] = localStorage.getItem(k); } } catch (e) { }
  return JSON.stringify(o);
}
function save() {
  timer = 0;
  var s = snapshot(); if (s === last) return;
  last = s;
  try { Promise.resolve(T.invoke('guardar_datos', { datos: s })).catch(function () { last = ''; }); } catch (e) { last = ''; }
}
function later() { if (!timer) timer = setTimeout(save, 150); }
var P = Storage.prototype, oSet = P.setItem, oDel = P.removeItem, oClr = P.clear;
P.setItem = function (k, v) { var r = oSet.apply(this, arguments); if (this === window.localStorage && /^endoinforme\./.test(k)) later(); return r; };
P.removeItem = function (k) { var r = oDel.apply(this, arguments); if (this === window.localStorage && /^endoinforme\./.test(k)) later(); return r; };
P.clear = function () { var r = oClr.apply(this, arguments); if (this === window.localStorage) later(); return r; };
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save(); });
setTimeout(save, 800); // primera copia (también migra lo que ya estaba guardado en versiones anteriores)
window.EndoDisco = { save: save };
