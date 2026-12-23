// Botón "Instalar app": detecta sistema operativo y navegador, usa la instalación nativa (PWA)
// cuando existe y, si no, muestra instrucciones claras. Sin red, sin datos del paciente.
function web() { return window.ENDO_WEB_URL || ''; }
var deferred = null, installed = false;
var ua = navigator.userAgent || '', plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Mac/.test(plat) && navigator.maxTouchPoints > 1);
var OS = isIOS ? 'ios' : /Android/i.test(ua) ? 'android' : /Win/i.test(plat + ua) ? 'windows' : /Mac/i.test(plat + ua) ? 'mac' : /Linux/i.test(plat + ua) ? 'linux' : 'otro';
var BR = /Edg\//.test(ua) ? 'edge' : /OPR\//.test(ua) ? 'opera' : /Firefox\//.test(ua) ? 'firefox' : /Chrome\//.test(ua) ? 'chrome' : /Safari\//.test(ua) ? 'safari' : 'otro';
var OSN = { windows: 'Windows', mac: 'Mac', linux: 'Linux', ios: 'iPhone/iPad', android: 'Android', otro: 'tu computador' }[OS];
var BRN = { edge: 'Edge', chrome: 'Chrome', safari: 'Safari', firefox: 'Firefox', opera: 'Opera', otro: 'tu navegador' }[BR];
function standalone() { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } }
// solo se instala desde la web oficial: un ícono creado desde otra dirección queda pegado en su versión (v1.2.65)
function isWeb() { return /^https?:/.test(location.protocol) && !window.ENDO_ARTIFACT && (!web() || location.href.toLowerCase().indexOf(web().toLowerCase()) === 0); } // ENDO_WEB_URL se define al final del script: leerla siempre al momento

window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; refresh(); });
window.addEventListener('appinstalled', function () { installed = true; deferred = null; refresh(); toast('EndoInforme quedó instalada en tu ' + OSN + ' ✓'); });

function toast(m) { try { window.EndoUI.rapido.toast(m); } catch (e) { } }
function h(tag, attrs, html) { var x = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'onclick') x.onclick = attrs[k]; else x.setAttribute(k, attrs[k]); }); if (html != null) x.innerHTML = html; return x; }
var ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><rect x="3" y="17" width="18" height="4" rx="1.5"/></svg>';
var OSICON = { windows: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M3 5.5 10.5 4.5v7H3zM11.5 4.4 21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.4z"/></svg>', mac: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.2 5.6c.6-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"/></svg>' };

function label() { return 'Instalar en ' + OSN; }
function refresh() {
  document.querySelectorAll('.instbtn').forEach(function (b) {
    var hide = standalone() || installed || !!window.ENDO_DESKTOP;
    b.hidden = hide;
    var l = b.querySelector('.instl'); if (l) l.textContent = label();
  });
}

function steps() {
  var WEB = web();
  // Devuelve {title, html} con las instrucciones que corresponden
  if (!isWeb()) {
    var where = WEB ? '<a href="' + WEB + '" target="_blank" rel="noopener">' + WEB.replace(/^https?:\/\//, '') + '</a>' : 'la dirección web de EndoInforme (GitHub Pages)';
    return { title: 'Para instalar, abre la versión web',
      html: '<p>Ahora la estás usando ' + (window.ENDO_ARTIFACT ? 'dentro de Claude' : (/^https?:/.test(location.protocol) ? 'desde otra dirección' : 'como archivo en tu equipo')) + '. Así funciona, pero los navegadores solo instalan apps que vienen de una dirección web.</p>' +
        '<ol><li>Abre ' + where + ' en <b>' + (OS === 'ios' ? 'Safari' : OS === 'mac' ? 'Chrome, Edge o Safari' : 'Chrome o Edge') + '</b>.</li><li>Aprieta otra vez <b>' + label() + '</b> (abajo en la pantalla de inicio).</li><li>Listo: queda con su ícono, se abre en su propia ventana y funciona sin internet.</li></ol>' +
        (WEB ? '<p class="instcopy"><button type="button" class="btn sm" data-copy>Copiar dirección</button></p>' : '') };
  }
  if (OS === 'ios') return { title: 'Instalar en iPhone o iPad', html: '<ol><li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (cuadrado con flecha).</li><li>Elige <b>Agregar a pantalla de inicio</b>.</li></ol>' };
  if (OS === 'mac' && BR === 'safari') return { title: 'Instalar en Mac con Safari', html: '<ol><li>En la barra de menú elige <b>Archivo → Agregar al Dock…</b></li><li>Confirma con <b>Agregar</b>.</li><li>EndoInforme queda en el Dock y en Aplicaciones, y funciona sin internet.</li></ol><p class="instnote">Necesita macOS Sonoma (14) o más nuevo. Si no ves la opción, usa Chrome o Edge.</p>' };
  if (BR === 'firefox') return { title: 'Firefox no instala apps', html: '<p>Firefox no permite instalar apps web en ' + OSN + '. Abre esta misma dirección en <b>Chrome</b> o <b>Edge</b> y aprieta <b>' + label() + '</b>.</p>' };
  if (BR === 'chrome' || BR === 'edge' || BR === 'opera') return { title: 'Instalar con ' + BRN, html: '<ol><li>En la barra de direcciones, a la derecha, haz clic en el ícono <b>Instalar</b> (una pantalla con flecha).</li><li>O abre el menú <b>⋮</b> (o <b>…</b> en Edge) → <b>' + (BR === 'edge' ? 'Aplicaciones → Instalar este sitio como aplicación' : 'Transmitir, guardar y compartir → Instalar página como app') + '</b>.</li><li>Confirma con <b>Instalar</b>.</li></ol><p class="instnote">Si ya la instalaste, búscala como «EndoInforme» en ' + (OS === 'windows' ? 'el menú Inicio' : OS === 'mac' ? 'Launchpad o Aplicaciones' : 'tus aplicaciones') + '.</p>' };
  return { title: 'Instalar EndoInforme', html: '<p>Abre esta dirección en <b>Chrome</b> o <b>Edge</b> y aprieta <b>' + label() + '</b>.</p>' };
}

function openHelp() {
  var s = steps();
  var ov = h('div', { class: 'ov' }), box = h('div', { class: 'modal instm', role: 'dialog', 'aria-modal': 'true', 'aria-label': s.title });
  var close = function () { ov.remove(); document.removeEventListener('keydown', esc, true); };
  var esc = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ov.onclick = function (e) { if (e.target === ov) close(); };
  box.appendChild(h('div', { class: 'insthd' }, '<span class="instos">' + (OSICON[OS] || '') + '</span><div><h2>' + s.title + '</h2><div class="sub">Detecté: ' + OSN + ' · ' + BRN + '</div></div>'));
  box.appendChild(h('div', { class: 'instbody' }, s.html));
  var row = h('div', { class: 'row' }); row.appendChild(h('button', { class: 'btn primary', type: 'button', onclick: close }, 'Entendido')); box.appendChild(row);
  ov.appendChild(box); document.body.appendChild(ov); document.addEventListener('keydown', esc, true);
  var cp = box.querySelector('[data-copy]'); if (cp) cp.onclick = function () { try { navigator.clipboard.writeText(web()); cp.textContent = '✓ Copiada'; } catch (e) { } };
  var b = box.querySelector('.btn.primary'); if (b) b.focus();
}

function install() {
  if (deferred) {
    var d = deferred; deferred = null;
    d.prompt(); (d.userChoice || Promise.resolve({})).then(function (r) { if (r && r.outcome === 'accepted') { installed = true; refresh(); } });
    return;
  }
  openHelp();
}

function makeBtn(cls) {
  var b = h('button', { class: 'instbtn ' + (cls || ''), type: 'button', title: 'Instalar EndoInforme como aplicación (funciona sin internet)' }, ICON + '<span class="instl">' + label() + '</span>');
  b.onclick = install; return b;
}

function inject() {
  var home = document.getElementById('home');
  if (home && !home.querySelector('.instbtn')) {
    var foot = home.querySelector('.hfoot');
    var wrap = h('div', { class: 'instwrap' }); wrap.appendChild(makeBtn('insth'));
    if (foot) foot.parentNode.insertBefore(wrap, foot.nextSibling); else (home.querySelector('.hin') || home).appendChild(wrap);
  }
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (window.ENDO_DESKTOP || !t || t.textContent !== 'Ajustes' || m.querySelector('.instbtn') || standalone()) return; // en la app de escritorio ya está instalada
    var sec = h('div', { class: 'instset' }, '<b>Aplicación</b><span>Instálala en ' + OSN + ' para abrirla con su ícono y sin internet.</span>');
    sec.appendChild(makeBtn('insts')); var sub = m.querySelector('.sub'); if (sub) sub.parentNode.insertBefore(sec, sub.nextSibling); else m.appendChild(sec);
  });
  refresh();
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
window.EndoUI = window.EndoUI || {}; window.EndoUI.instalar = { install: install, openHelp: openHelp, os: OS, browser: BR, web: isWeb };
