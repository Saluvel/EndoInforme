// Créditos y copyright: pie discreto en el inicio + "Acerca de" en Ajustes. Nunca en el informe copiado ni impreso.
var AUTOR = 'Luis Vélez Vizcaíno', CARGO = 'Internista · Residente de Gastroenterología, Universidad de los Andes', EMP = 'SALUVEL SpA';
var YEAR = Math.max(2026, new Date().getFullYear());
function h(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
function inject() {
  var home = document.getElementById('home');
  if (home && !home.querySelector('.credh')) {
    var c = h('div', 'credh', 'Herramienta creada por <b>' + AUTOR + '</b> — ' + CARGO + '<br>© ' + YEAR + ' ' + EMP + '. Todos los derechos reservados.' + (window.ENDO_VERSION ? ' · v' + window.ENDO_VERSION : ''));
    var foot = home.querySelector('.hfoot'); if (foot) foot.parentNode.insertBefore(c, foot.nextSibling); else (home.querySelector('.hin') || home).appendChild(c);
  }
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.creds')) return;
    var s = h('div', 'creds', '<b>Acerca de EndoInforme</b><span>Herramienta creada por <b>' + AUTOR + '</b><br>' + CARGO + '</span><span>© ' + YEAR + ' ' + EMP + '. Todos los derechos reservados.</span>');
    var rows = m.querySelectorAll(':scope > .row'), row = rows[rows.length - 1]; if (row) m.insertBefore(s, row); else m.appendChild(s);
  });
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
