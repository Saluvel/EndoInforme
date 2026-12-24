// App web / instalada desde el navegador (PWA, p. ej. en la pantalla de inicio del teléfono): avisa si tienes
// la última versión o si hay una nueva pendiente, con «Actualizar ahora» (v1.2.46, Lucho).
// Compara la versión de este archivo (ENDO_VERSION = fecha de compilación) con version.json del sitio, pedido sin caché.
// Sin internet no molesta: solo dice «sin conexión» en Ajustes. No guarda ni envía datos de pacientes.
// En la app de escritorio no hace nada (ahí está features/actualizar.js).
// Copia suelta (el archivo .html abierto desde el disco, un adjunto o dentro de Claude): un archivo no puede reemplazarse
// a sí mismo, así que se dice con claridad y se ofrece abrir la web, que siempre tiene la última versión (v1.2.64).
if (window.__TAURI_INTERNALS__ || window.ENDO_DESKTOP) return;
var copia = !!window.ENDO_ARTIFACT || location.protocol.indexOf('http') !== 0;
function web() { return window.ENDO_WEB_URL || 'https://saluvel.github.io/EndoInforme/'; }
function oficial() { return location.href.toLowerCase().indexOf(web().toLowerCase()) === 0; }
// ENDO_VERSION/ENDO_APPVER se definen al final del script (después de los features): leerlos siempre al momento
function mia() { return window.ENDO_VERSION || ''; }
var nueva = null; // { version, build } cuando el sitio tiene una versión más nueva que la abierta
var estado = ''; // '', 'ok', 'new', 'off', 'err'
var ultima = 0;
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
// «1.2.46» o, si el build no trae número, la fecha de compilación (202612101130 → 10-12-2026)
function nombre(v, b) { if (v) return v; b = String(b || ''); return b.length >= 8 ? 'del ' + b.slice(6, 8) + '-' + b.slice(4, 6) + '-' + b.slice(0, 4) : ''; }
function miNombre() { return nombre(window.ENDO_APPVER || '', mia()); }
function revisar() {
  ultima = Date.now();
  if (navigator.onLine === false) { estado = 'off'; pintar(); return Promise.resolve(); }
  var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
  return fetch((copia ? web() : '') + 'version.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
  }).then(function (j) {
    clearTimeout(to);
    if (j && j.build && mia() && String(j.build) > String(mia())) { nueva = { version: j.version || '', build: String(j.build) }; estado = 'new'; }
    else { nueva = null; estado = 'ok'; }
    pintar();
  }).catch(function () {
    clearTimeout(to);
    // Copia alojada en otra dirección (p. ej. un ícono del teléfono creado desde un enlace de prueba): ahí no hay
    // version.json y nunca se actualizaría. Se trata como copia suelta y se pregunta a la web oficial (PR 60).
    if (!copia && !oficial() && navigator.onLine !== false) { copia = true; return revisar(); }
    estado = navigator.onLine === false ? 'off' : 'err'; pintar();
  });
}
// Recarga con la versión nueva: pide el index fresco (el service worker lo guarda) y vuelve a abrir la app.
// Lo que estás escribiendo se guarda solo; los datos del paciente (nombre, RUT…) viven solo en memoria: se avisa antes.
function actualizar(btn, st) {
  if (document.querySelector('#memb.filled') && btn && !btn.dataset.sure) {
    btn.dataset.sure = '1'; btn.textContent = 'Toca de nuevo para actualizar';
    if (st) st.innerHTML = '<b>Hay un paciente abierto:</b> copia o imprime el informe antes. Al actualizar se borran sus datos (nombre, RUT…); el resto del informe se mantiene.';
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Actualizando…'; }
  var fin = function () { location.reload(); };
  var bajar = function () { return Promise.all(['./', 'index.html'].map(function (u) { return fetch(u, { cache: 'no-store' }).catch(function () { }); })); };
  var sw = navigator.serviceWorker && navigator.serviceWorker.getRegistration ? navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.update().catch(function () { }); }).catch(function () { }) : Promise.resolve();
  Promise.race([sw.then(bajar), new Promise(function (ok) { setTimeout(ok, 6000); })]).then(fin, fin);
}
function pintar() {
  document.querySelectorAll('.verweb').forEach(function (sec) {
    var st = sec.querySelector('.updst'), b = sec.querySelector('[data-verup]');
    if (b) b.remove();
    var mi = miNombre();
    if (copia) { pintarCopia(sec, st, mi); return; }
    if (estado === 'ok') { st.className = 'updst ok'; st.textContent = 'Tienes la última versión' + (mi ? ' (' + mi + ')' : '') + ' ✓'; }
    else if (estado === 'new') {
      st.className = 'updst new';
      var nv = nombre(nueva.version, nueva.build);
      st.innerHTML = '<b>Hay una versión nueva' + (nv ? ' (' + esc(nv) + ')' : '') + '</b>' + (mi ? ' · tienes ' + esc(mi) : '') + '. Se instala en segundos; tus plantillas y ajustes se mantienen.';
      var up = h('button', 'btn sm primary', 'Actualizar ahora'); up.type = 'button'; up.setAttribute('data-verup', '');
      up.onclick = function () { actualizar(up, st); };
      sec.querySelector('.accbtns').appendChild(up);
    }
    else if (estado === 'off') { st.className = 'updst'; st.textContent = 'Sin conexión: no se pudo revisar ahora. Funciona igual sin internet.'; }
    else if (estado === 'err') { st.className = 'updst'; st.textContent = 'No se pudo revisar ahora. Inténtalo más tarde.'; }
    else { st.className = 'updst'; st.textContent = 'Revisando…'; }
    var rb = sec.querySelector('[data-verchk]'); if (rb) rb.style.display = estado === 'new' ? 'none' : '';
  });
  pill();
}
function pintarCopia(sec, st, mi) {
  var nv = nueva ? nombre(nueva.version, nueva.build) : '';
  st.className = 'updst' + (estado === 'new' ? ' new' : '');
  st.innerHTML = (estado === 'new' ? '<b>Hay una versión nueva' + (nv ? ' (' + esc(nv) + ')' : '') + '</b>' + (mi ? ' · esta copia es la ' + esc(mi) : '') + '. '
    : estado === 'ok' ? 'Esta copia está al día' + (mi ? ' (' + esc(mi) + ')' : '') + '. '
    : estado === 'off' ? 'Sin conexión: no se pudo revisar ahora. ' : estado === 'err' ? 'No se pudo revisar ahora. ' : 'Revisando… ') +
    'Es una copia fuera de la web oficial y no se actualiza sola: usa la versión web (' + esc(web().replace(/^https?:\/\/|\/$/g, '')) + '), que siempre es la última. Tus plantillas de esta copia se pasan con «Respaldo y traspaso», aquí en Ajustes.';
  var a = sec.querySelector('[data-verweb]');
  if (!a) {
    a = h('a', 'btn sm primary', 'Abrir la última versión'); a.setAttribute('data-verweb', '');
    a.href = web(); a.target = '_blank'; a.rel = 'noopener'; a.style.textDecoration = 'none';
    sec.querySelector('.accbtns').appendChild(a);
  }
  sec.querySelector('.updver').textContent = 'EndoInforme' + (mi ? ' ' + mi : '') + ' · copia suelta';
  a.style.display = estado === 'ok' ? 'none' : '';
}
// Aviso pequeño en el inicio solo cuando hay una versión nueva (el mismo de la app de escritorio)
function pill() {
  var slot = document.querySelector('#home .hupd'); if (!slot) return;
  var b = slot.querySelector('.updpill.web');
  if (!nueva) { if (b) b.remove(); return; }
  var nv = nombre(nueva.version, nueva.build), txt = copia ? 'Abrir la ' + (nueva.version ? nv : 'versión nueva') : nueva.version ? 'Actualizar a ' + nv : 'Actualizar versión'; // corto: cabe en el teléfono junto a usuario, ajustes y Salir
  if (b) { if (b.dataset.t !== txt) { b.innerHTML = '<i></i>' + esc(txt); b.dataset.t = txt; } return; }
  b = h('button', 'updpill web', '<i></i>' + esc(txt)); b.type = 'button'; b.dataset.t = txt;
  b.title = copia ? 'Hay una versión nueva de EndoInforme: esta copia no se actualiza sola, ábrela en la web' : 'Hay una versión nueva de EndoInforme: tócala para actualizar (tus plantillas y ajustes se mantienen)';
  b.onclick = function (e) {
    e.stopPropagation();
    if (copia) { try { window.EndoUI.openSettings('eq'); } catch (er) { } return; }
    if (document.querySelector('#memb.filled')) { try { window.EndoUI.openSettings('eq'); } catch (er) { } return; } // con paciente abierto, que lo vea en Ajustes
    actualizar(null);
  };
  slot.appendChild(b);
}
function inject() {
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.verweb')) return;
    var sec = h('div', 'accset updset verweb', '<div><b>Versión</b><span class="updver"></span></div>');
    sec.querySelector('.updver').textContent = 'EndoInforme' + (miNombre() ? ' ' + miNombre() : '') + (copia ? ' · copia suelta' : ' · se actualiza sola al abrirla con internet');
    var row = h('div', 'accbtns'), b = h('button', 'btn sm', 'Buscar actualización'); b.type = 'button'; b.setAttribute('data-verchk', '');
    b.onclick = function () { estado = ''; pintar(); revisar(); };
    row.appendChild(b); sec.appendChild(row);
    var st = h('div', 'updst'); st.setAttribute('role', 'status'); sec.appendChild(st);
    var sub = m.querySelector(':scope > .sub') || t, anchor = sub.nextSibling; // arriba de todo en Ajustes, como en escritorio
    if (anchor) m.insertBefore(sec, anchor); else m.appendChild(sec);
    if (!estado || Date.now() - ultima > 60e3) { estado = ''; pintar(); revisar(); } else pintar();
  });
  pill();
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
// Al abrir, al volver a la app (en el teléfono queda abierta en segundo plano por días), al recuperar internet y cada 6 h
setTimeout(revisar, 4000);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - ultima > 10 * 60e3) revisar(); });
window.addEventListener('online', function () { if (estado === 'off' || estado === 'err') revisar(); });
setInterval(revisar, 6 * 3600e3);
window.EndoUI = window.EndoUI || {}; window.EndoUI.versionWeb = { revisar: revisar, estado: function () { return { copia: copia, estado: estado, nueva: nueva, mia: mia(), miaV: window.ENDO_APPVER || '' }; } };
