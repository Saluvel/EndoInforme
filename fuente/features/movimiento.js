/* ===== movimiento.js — «El movimiento se gasta» (v1.2.80) =====
   Cada animación nueva se luce las primeras 5 veces, se acorta hasta la 20 y después queda en un tinte. Se cuenta por usuario y por
   gesto, solo en números (nunca datos del paciente). Tras 60 días sin usarla vuelve la versión corta, y si el computador se atrasa
   al dibujar, baja sola. En Ajustes: «Se adapta solo / Siempre completo / Mínimo». Con «reducir movimiento» del sistema, manda eso.
   U.mov.paso(gesto) → 2 completo, 1 corto, 0 tinte (y lo cuenta); U.mov.quieto() → sin movimiento. */
var U = window.EndoUI; if (!U || !U.hoja) return;
var K = 'endoinforme.v1.mov', DIA = 864e5, lento = false;
function todo() { try { var x = JSON.parse(localStorage.getItem(K) || '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } }
function S() { try { return U.hoja.settings() || {}; } catch (e) { return {}; } }
function yo() { return S()._de || '-'; }
function pref() { var p = S().mov; return p === 'todo' || p === 'min' ? p : ''; }
function sistema() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
function quieto() { return sistema() || pref() === 'min'; }
function dato(g) { var r = (todo()[yo()] || {})[g]; return Array.isArray(r) ? [+r[0] || 0, +r[1] || 0] : null; }
function nivel(g) {
  if (quieto()) return 0; if (pref() === 'todo') return 2; var r = dato(g), n = r ? r[0] : 0; if (r && n >= 15 && Date.now() / DIA - r[1] > 60) n = 15;
  var v = n < 5 ? 2 : n < 20 ? 1 : 0; return lento ? Math.min(v, 1) : v;
}
function paso(g) {
  var v = nivel(g), r = dato(g), hoy = Math.floor(Date.now() / DIA), n = r ? r[0] : 0; if (r && n >= 15 && hoy - r[1] > 60) n = 15;
  if (n < 20 || !r || r[1] !== hoy) { var T = todo(), u = yo(); T[u] = T[u] || {}; T[u][g] = [Math.min(20, n + 1), hoy]; try { localStorage.setItem(K, JSON.stringify(T)); } catch (e) { } } return v;
}
// mira cómo dibuja el computador mientras dura una animación completa: bajo 22 cuadros por segundo, el resto del día va la corta
function mira(ms) { var t0 = performance.now(), n = 0, f = function (t) { n++; if (t - t0 < ms) requestAnimationFrame(f); else if (!document.hidden && n / (t - t0) * 1000 < 22) lento = true; }; requestAnimationFrame(f); }
function pinta() { var h = document.documentElement; if (pref() === 'min') h.setAttribute('data-mov', 'min'); else h.removeAttribute('data-mov'); }
document.addEventListener('endo:settings', function (ev) {
  var box = ev.detail && ev.detail.box; if (!box || box.querySelector('.movset')) return; var w = document.createElement('div'), O = [['', 'Se adapta solo'], ['todo', 'Siempre completo'], ['min', 'Mínimo']]; w.className = 'movset'; w.setAttribute('role', 'radiogroup'); w.setAttribute('aria-label', 'Movimiento');
  w.innerHTML = '<b>Movimiento</b><small></small><div class="movsg">' + O.map(function (o) { return '<button type="button" role="radio" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  var B = [].slice.call(w.querySelectorAll('button')), sm = w.querySelector('small'), pone = function () { B.forEach(function (b) { var on = b.getAttribute('data-v') === pref(); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }); sm.textContent = sistema() ? 'Tu equipo pide «reducir movimiento»: la app lo respeta.' : pref() === 'todo' ? 'Las animaciones se ven siempre enteras.' : pref() === 'min' ? 'Casi nada se mueve: solo cambia el color.' : 'Se luce las primeras veces y se acorta a medida que la usas.'; };
  B.forEach(function (b, i) { b.addEventListener('click', function () { U.gustos.poner('mov', b.getAttribute('data-v') || undefined); pinta(); pone(); }); b.addEventListener('keydown', function (e) { var d = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0; if (!d) return; e.preventDefault(); var n = B[(i + d + 3) % 3]; n.focus(); n.click(); }); });
  pone(); box.insertBefore(w, box.querySelector('.gus') || box.lastChild);
});
document.addEventListener('endo:gustos', pinta); pinta();
U.mov = { nivel: nivel, paso: paso, quieto: quieto, mira: mira, modo: pref };
