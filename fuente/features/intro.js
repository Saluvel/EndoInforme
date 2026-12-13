// Ajustes: interruptor de la animación de entrada (features/intro.html). Clave propia para no chocar con el objeto settings de core.js.
var K = 'endoinforme.v1.intro';
function on() { try { return localStorage.getItem(K) !== 'off'; } catch (e) { return true; } }
function inject() {
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.introset')) return;
    var w = document.createElement('label'); w.className = 'introset';
    w.innerHTML = '<input type="checkbox"> <span>Animación de entrada al abrir EndoInforme</span>';
    var cb = w.querySelector('input'); cb.checked = on();
    cb.onchange = function () { try { if (cb.checked) localStorage.removeItem(K); else localStorage.setItem(K, 'off'); } catch (e) { } };
    var ref = m.querySelector('.creds') || m.querySelector(':scope > .row:last-of-type'); if (ref) m.insertBefore(w, ref); else m.appendChild(w);
  });
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
