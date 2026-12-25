// Cronómetro de retiro (v1.2.53, «la app se adelanta»): junto al campo «Tiempo de retiro» de la colonoscopia.
// Se inicia al llegar al ciego, se pausa durante la terapéutica (polipectomía) y al terminar escribe los minutos
// en el campo, que alimenta el panel de calidad (meta ACG/ASGE 2024: promedio ≥ 8 min sin biopsias ni resección). No mide nada solo: el médico lo inicia y lo termina.
// Estado en state._ret = { acc: ms acumulados, t0: inicio del tramo en curso (ms) o 0 }, así sobrevive a redibujos y al borrador.
var U = window.EndoUI; if (!U || !U.rapido) return;
function st() { return U.state(); }
function R() { var s = st(); if (!s._ret || typeof s._ret !== 'object') s._ret = { acc: 0, t0: 0 }; if (s._ret.t0 && Date.now() - s._ret.t0 > 2 * 3600e3) s._ret.t0 = 0; return s._ret; } // tramo de más de 2 h: quedó corriendo en un borrador viejo
function ms() { var r = R(); return (r.acc || 0) + (r.t0 ? Date.now() - r.t0 : 0); }
function fmt(t) { var s = Math.floor(t / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function mins(t) { return Math.floor(t / 30000) / 2; } // medio minuto hacia abajo: 5 min 50 s queda en 5,5 (no se «redondea» a la meta)
function toast(m, d) { try { U.rapido.toast(m, d); } catch (e) { } }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function b(cls, txt, title, fn) { var x = mk('button', 'btn sm ' + cls, txt); x.type = 'button'; x.title = title; x.addEventListener('click', fn); return x; }
var tick = null;
function loop() { clearInterval(tick); tick = null; if (R().t0) tick = setInterval(paint, 500); }
function start() { var r = R(); if (r.t0) return; if (!r.acc) U.rapido.snapshot(); r.t0 = Date.now(); loop(); draw(); toast(r.acc ? 'Retiro: sigue el cronómetro' : 'Retiro: cronómetro en marcha desde el ciego'); }
function pause() { var r = R(); if (!r.t0) return; r.acc += Date.now() - r.t0; r.t0 = 0; loop(); draw(); toast('Retiro en pausa (terapéutica): ' + fmt(r.acc)); }
function stop() {
  var t = ms(), r = R(), m = mins(t), zero = function () { r = R(); r.acc = 0; r.t0 = 0; delete r.fin; loop(); };
  if (m < 1) { zero(); draw(); toast('Menos de un minuto: no se anotó el retiro'); return; }
  r.acc = t; r.t0 = 0; r.fin = 1; U.rapido.snapshot(); zero(); // Ctrl+Z devuelve el cronómetro en pausa con su tiempo
  var s = st(); if (s.sections.col_datos) { s.sections.col_datos.v.retiro = m; }
  U.rapido.renderAll();
  toast('Tiempo de retiro: ' + String(m).replace('.', ',') + ' min' + (m < 6 ? ' · bajo el mínimo de 6 min' : m < 8 ? ' · la meta es un promedio ≥ 8 min' : '') + ' · Ctrl+Z para deshacer', 4500);
}
function reset() { var r = R(); r.acc = 0; r.t0 = 0; loop(); draw(); }
function paint() { var e = document.querySelector('.retw .retclk'); if (e) { var t = ms(); e.textContent = fmt(t); var w = e.closest('.retw'); if (w) w.classList.toggle('low', t < 480000); } }
function draw() {
  var f = document.querySelector('#sec-col_datos .fld[data-f="retiro"]');
  var old = document.querySelector('.retw');
  if (!f) { if (old) old.remove(); return; }
  var r = R(), run = !!r.t0, has = run || r.acc > 0, sig = (run ? 'r' : has ? 'p' : 'i');
  if (old && old.parentNode === f && old.getAttribute('data-s') === sig) { paint(); return; }
  if (old) old.remove();
  var w = mk('div', 'retw' + (run ? ' run' : '')); w.setAttribute('data-s', sig);
  if (!has) {
    w.appendChild(b('', '⏱ Cronometrar retiro', 'Inícialo al llegar al ciego; páusalo durante la polipectomía y termínalo al salir: escribe los minutos solo', start));
  } else {
    var c = mk('span', 'retclk', fmt(ms())); c.setAttribute('role', 'timer'); c.setAttribute('aria-live', 'off'); w.appendChild(c);
    w.appendChild(mk('span', 'retst', run ? 'en curso' : 'en pausa'));
    w.appendChild(run ? b('', 'Pausa', 'Pausar durante la terapéutica (polipectomía, hemostasia)', pause) : b('', 'Seguir', 'Seguir midiendo el retiro', start));
    w.appendChild(b('primary', 'Terminar', 'Escribe el tiempo de retiro en el informe', stop));
    w.appendChild(b('ghost', '✕', 'Descartar el cronómetro', reset));
  }
  f.appendChild(w); paint();
}
document.addEventListener('endo:refresh', function () { try { draw(); if (R().t0 && !tick) loop(); } catch (e) { console.error('retiro', e); } });
document.addEventListener('endo:newreport', function () { clearInterval(tick); tick = null; });
window.EndoUI.retiro = { start: start, pause: pause, stop: stop, reset: reset, ms: ms };
