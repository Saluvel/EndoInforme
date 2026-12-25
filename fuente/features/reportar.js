// Reportar problema (piloto con colegas): formulario breve + datos técnicos automáticos SIN datos de pacientes.
// Salidas: copiar, descargar .txt, correo (mailto a CORREO; en el escritorio, abrir_url de main.rs solo acepta esa misma dirección) y, opcional, issue en GitHub.
// Nunca incluye nombre, RUT, edad, N° de examen, texto del informe ni de los frascos: solo conteos e identificadores
// técnicos. Además, todo el texto final pasa por limpiar(), que borra los datos del paciente en pantalla y RUTs.
// API: window.EndoReporte = { open(), texto(campos) }
var REPO = 'https://github.com/Saluvel/EndoInforme/issues/new';
var CORREO = 'endoinforme.soporte@gmail.com';
var ASUNTO = 'EndoInforme – reporte de problema';
var MAIL_MAX = 1800, GH_MAX = 6000;

// ---------- captura de errores desde que carga esta función ----------
var errs = [];
function pushErr(s) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 300); if (!s) return; errs.push(new Date().toTimeString().slice(0, 8) + ' ' + s); if (errs.length > 10) errs.shift(); }
function fmtArg(a) { if (a && a.message) return (a.name ? a.name + ': ' : '') + a.message; if (typeof a === 'object') { try { return JSON.stringify(a).slice(0, 200); } catch (e) { return String(a); } } return String(a); }
try {
  var oErr = console.error;
  console.error = function () { try { pushErr(Array.prototype.map.call(arguments, fmtArg).join(' ')); } catch (e) { } return oErr.apply(console, arguments); };
} catch (e) { }
window.addEventListener('error', function (e) { pushErr((e.message || 'Error') + (e.filename ? ' @' + String(e.filename).split('/').pop() + ':' + e.lineno : '')); });
window.addEventListener('unhandledrejection', function (e) { pushErr('Promesa rechazada: ' + fmtArg(e.reason)); });

function h(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
function toast(m, ms) { try { window.EndoUI.rapido.toast(m, ms); } catch (e) { } }
function pad(n) { return ('0' + n).slice(-2); }
function stamp(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

// ---------- privacidad ----------
function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function sensibles() {
  var out = [];
  try { Array.prototype.forEach.call(document.querySelectorAll('#memb input, #memb textarea, .memb input'), function (i) { var v = String(i.value || '').trim(); if (v.length >= 3 && !/^\d{1,2}-\d{1,2}-\d{4}$/.test(v)) out.push({ v: v, w: 1 }); }); } catch (e) { }
  // texto de los frascos: solo coincidencia completa (no palabra a palabra, para no borrar "esófago" de la descripción)
  try { var st = window.EndoUI.state(); (st.frascos || []).forEach(function (f) { var v = String(f.sitio || '').trim(); if (v.length >= 12) out.push({ v: v, w: 0 }); }); } catch (e) { }
  return out;
}
function limpiar(txt) {
  var t = String(txt || '');
  sensibles().sort(function (a, b) { return b.v.length - a.v.length; }).forEach(function (o) {
    var v = o.v;
    t = t.replace(new RegExp(reEsc(v), 'gi'), '[dato de paciente omitido]');
    // también cada palabra larga de un nombre (p. ej. solo el apellido)
    if (o.w && !/\d/.test(v)) v.split(/\s+/).forEach(function (w) { if (w.length >= 4 && /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'-]+$/.test(w)) t = t.replace(new RegExp('(^|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ])' + reEsc(w) + '(?=$|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ])', 'gi'), '$1[omitido]'); });
  });
  t = t.replace(/(^|[\s,.;(])((?:[Pp]aciente|[Ss]r\.?|[Ss]ra\.?|[Ss]rta\.?|[Ss]eñor|[Ss]eñora|[Dd]on|[Dd]oña)\s+)[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){0,3}/g, '$1$2[nombre omitido]')
    .replace(/\b((?:ficha|HC|historia cl[ií]nica|N°|Nº|n[uú]mero|nro\.?)\s*:?\s*)\d{4,10}\b/gi, '$1[número omitido]')
    .replace(/\b\d{1,2}[-\/.]\d{1,2}[-\/.](?:19|20)\d{2}\b/g, '[fecha omitida]')
    .replace(/\b\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|sept?iembre|octubre|noviembre|diciembre)(?:\s+de)?\s+\d{4}\b/gi, '[fecha omitida]')
    .replace(/\+?\b56[\s-]?\(?\d\)?(?:[\s-]?\d){7,8}\b/g, '[teléfono omitido]')
    .replace(/\b9[\s-]?\d{4}[\s-]?\d{4}\b/g, '[teléfono omitido]')
    .replace(/\b\d{1,2}[\s-]\d{3,4}[\s-]\d{4}\b/g, '[teléfono omitido]')
    .replace(/\b\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s*-\s*[\dkK]\b/g, '[RUT omitido]')
    .replace(/\b\d{7,8}[\dkK]\b/g, '[número omitido]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo omitido]');
  return t;
}

// ---------- datos técnicos ----------
var appInfo = null;
function loadInfo() {
  var T = window.__TAURI_INTERNALS__;
  if (!T || typeof T.invoke !== 'function') return Promise.resolve(null);
  if (appInfo) return Promise.resolve(appInfo);
  return new Promise(function (res) {
    var done = false, fin = function (x) { if (!done) { done = true; res(x); } };
    try { Promise.resolve(T.invoke('info_app')).then(function (x) { appInfo = x; fin(x); }, function () { fin(null); }); } catch (e) { fin(null); }
    setTimeout(function () { fin(null); }, 900);
  });
}
function modo() {
  if (window.__TAURI_INTERNALS__) return 'App de escritorio';
  if (window.ENDO_ARTIFACT) return 'Artifact (claude.ai)';
  try { if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'PWA instalada'; } catch (e) { }
  return location.protocol === 'file:' ? 'Archivo local' : 'Navegador web';
}
function nav() {
  var ua = navigator.userAgent || '', b = 'Otro', os = 'Otro', m;
  if ((m = ua.match(/Edg\/([\d.]+)/))) b = 'Edge ' + m[1]; else if ((m = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/))) b = 'Chrome ' + m[1]; else if ((m = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/))) b = 'Firefox ' + m[1]; else if ((m = ua.match(/Version\/([\d.]+).*Safari/))) b = 'Safari ' + m[1];
  if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS ' + ((ua.match(/OS (\d+[_\d]*)/) || [])[1] || '').replace(/_/g, '.'); else if (/Android/.test(ua)) os = 'Android ' + ((ua.match(/Android ([\d.]+)/) || [])[1] || ''); else if (/Windows/.test(ua)) os = 'Windows'; else if (/Mac OS X/.test(ua)) os = 'macOS ' + ((ua.match(/Mac OS X (\d+[_\d]*)/) || [])[1] || '').replace(/_/g, '.'); else if (/Linux/.test(ua)) os = 'Linux';
  return { b: b, os: os, ua: ua };
}
function tecnico(info) {
  var L = [], st = null; try { st = window.EndoUI.state(); } catch (e) { }
  var n = nav(), now = new Date();
  L.push('Fecha: ' + stamp(now) + ' (' + (Intl.DateTimeFormat().resolvedOptions().timeZone || '') + ')');
  L.push('Versión: ' + (info && info.version ? 'app ' + info.version + ' · ' : '') + 'build ' + (window.ENDO_VERSION || '¿?'));
  L.push('Modo: ' + modo() + (info && info.os ? ' (' + info.os + (info.arch ? ' ' + info.arch : '') + ')' : ''));
  L.push('Navegador / SO: ' + n.b + ' · ' + n.os);
  L.push('Pantalla: ventana ' + innerWidth + '×' + innerHeight + ' · pantalla ' + screen.width + '×' + screen.height + ' @' + (window.devicePixelRatio || 1) + 'x' + (('ontouchstart' in window) ? ' · táctil' : ''));
  L.push('Tema: ' + (document.documentElement.getAttribute('data-theme') === 'dark' ? 'oscuro' : 'claro') + ' · idioma ' + (navigator.language || ''));
  var home = document.getElementById('home'), enInicio = !!(home && home.offsetParent !== null && getComputedStyle(home).display !== 'none');
  if (st) {
    var secs = st.sections || {}, nF = 0, act = [];
    Object.keys(secs).forEach(function (k) { var s = secs[k] || {}, f = Array.isArray(s.findings) ? s.findings.length : 0; nF += f; if (f) act.push(k + '(' + f + ')'); else if (s.on === true) act.push(k); });
    L.push('Pantalla actual: ' + (enInicio ? 'inicio' : 'informe'));
    L.push('Examen activo: ' + ({ eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + Colonoscopia' }[st.exam] || String(st.exam || '')));
    L.push('Secciones activas (hallazgos): ' + (act.length ? act.join(', ') : 'ninguna (todo normal)'));
    L.push('N° de hallazgos: ' + nF + ' · N° de frascos: ' + (Array.isArray(st.frascos) ? st.frascos.length : 0) + ' · biopsias ' + (st.bxOn === false ? 'apagadas' : st.bxOn ? 'encendidas' : 'automáticas'));
  }
  try {
    var ft = ['EndoCalidad', 'EndoPerfil', 'EndoRespaldo', 'EndoDisco', 'EndoAtlas'].filter(function (k) { return !!window[k]; });
    L.push('Módulos: ' + ft.join(', '));
  } catch (e) { }
  L.push('');
  L.push('Últimos errores de consola (' + errs.length + '):');
  if (errs.length) errs.forEach(function (e) { L.push('  ' + e); }); else L.push('  ninguno');
  return L.join('\n');
}
function texto(c, info) {
  c = c || {};
  var b = function (t, v) { return t + ':\n' + (String(v || '').trim() || '(sin completar)') + '\n'; };
  var t = ASUNTO.toUpperCase() + '\n\n' + b('QUÉ PASÓ', c.que) + '\n' + b('QUÉ ESPERABAS', c.esperaba) + '\n' + b('PASOS PARA REPRODUCIRLO', c.pasos) +
    '\nDATOS TÉCNICOS (automáticos, sin datos de pacientes):\n' + tecnico(info) + '\n';
  return limpiar(t);
}

// ---------- salidas ----------
function copiar(t, msg) {
  var ok = function () { toast(msg || 'Reporte copiado: pégalo en un correo a ' + CORREO, 3600); };
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(ok, function () { legacy(t) ? ok() : toast('No se pudo copiar'); }); } catch (e) { }
  legacy(t) ? ok() : toast('No se pudo copiar');
}
function legacy(t) { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.appendChild(ta); ta.select(); var r = false; try { r = document.execCommand('copy'); } catch (e) { } ta.remove(); return r; }
function nombreTxt() { var d = new Date(); return 'EndoInforme-reporte-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.txt'; }
function descargar(t) {
  if (window.ENDO_ARTIFACT) return copiar(t);
  var name = nombreTxt(), a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  toast('Descargado: ' + name, 2600);
}
function recortar(t, max, nota) {
  if (encodeURIComponent(t).length <= max) return t;
  var lo = 0, hi = t.length, tail = '\n\n[…] ' + nota;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (encodeURIComponent(t.slice(0, mid) + tail).length <= max) lo = mid; else hi = mid - 1; }
  return t.slice(0, lo) + tail;
}
function mailtoUrl(t) { return 'mailto:' + CORREO + '?subject=' + encodeURIComponent(ASUNTO) + '&body=' + encodeURIComponent(recortar(t, MAIL_MAX, 'Texto recortado: adjunta el .txt descargado con "Descargar .txt".')); }
function issueUrl(t, c) {
  var tit = 'Reporte: ' + (String(c.que || '').trim().split('\n')[0].slice(0, 70) || 'problema en EndoInforme');
  return REPO + '?title=' + encodeURIComponent(limpiar(tit)) + '&body=' + encodeURIComponent(recortar(t, GH_MAX, 'Texto recortado: adjunta el .txt.'));
}
function abrir(url, nueva) {
  url = url.replace(/'/g, '%27');
  var T = window.__TAURI_INTERNALS__;
  if (T && T.invoke) { T.invoke('abrir_url', { url: url }).catch(function () { toast('No se pudo abrir; usa "Copiar reporte"'); }); return; }
  var a = document.createElement('a'); a.href = url; if (nueva) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  document.body.appendChild(a); a.click(); a.remove();
}

// ---------- formulario ----------
var ICO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 1-1h11l-2 4 2 4H5"/></svg>';
var cur = null, borrador = { que: '', esperaba: '', pasos: '' };
function open() {
  if (cur) return;
  var info = null;
  var ov = h('div', 'repov'), box = h('div', 'repbox'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'repttl');
  var close = function () { ov.remove(); document.removeEventListener('keydown', key, true); cur = null; };
  var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  ov.onclick = function (e) { if (e.target === ov) close(); };
  document.addEventListener('keydown', key, true);
  cur = { close: close };
  box.appendChild(h('div', 'rephd', '<span class="repic">' + ICO + '</span><span class="repht"><h3 id="repttl">Reportar un problema</h3><small>Gracias por probar EndoInforme. Cuéntanos qué pasó: lo revisamos para la próxima versión.</small></span>'));
  var x = h('button', 'btn ghost repx', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = close; box.firstChild.appendChild(x);
  box.appendChild(h('p', 'repwarn', '<b>No escribas datos de pacientes</b> (nombre, RUT, ficha). El reporte solo lleva conteos y datos técnicos; igual se borran si aparecen. Ojo: si lo envías como issue de GitHub, queda <b>público</b>.'));
  var fld = function (id, lab, ph, rows) {
    var w = h('label', 'repfld'), ta = h('textarea'); ta.rows = rows; ta.placeholder = ph; ta.value = borrador[id]; ta.setAttribute('data-k', id); ta.spellcheck = true;
    ta.oninput = function () { borrador[id] = ta.value; upd(); };
    w.appendChild(h('span', '', lab)); w.appendChild(ta); box.appendChild(w); return ta;
  };
  var t1 = fld('que', 'Qué pasó', 'Ej: al poner biopsias de esófago por esofagitis eosinofílica aparecieron frascos de Sydney y no pude quitarlos.', 3);
  fld('esperaba', 'Qué esperabas', 'Ej: que solo quedaran los frascos de esófago.', 2);
  fld('pasos', 'Pasos para reproducirlo', '1. Abrí EDA\n2. …', 3);
  var det = h('details', 'repdet'), pre = h('pre', 'reppre');
  det.appendChild(h('summary', '', 'Datos técnicos que se adjuntan')); det.appendChild(pre); box.appendChild(det);
  var row = h('div', 'repbtns');
  var mkb = function (cls, html, fn, title) { var b = h('button', 'btn sm ' + cls, html); b.type = 'button'; if (title) b.title = title; b.onclick = function () { fn(texto(borrador, info)); }; row.appendChild(b); return b; };
  mkb('primary repcopy', 'Copiar reporte', function (t) { copiar(t); });
  mkb('reptxt', window.ENDO_ARTIFACT ? 'Copiar como .txt' : 'Descargar .txt', descargar);
  mkb('repmail', 'Enviar por correo', function (t) { abrir(mailtoUrl(t), false); if (encodeURIComponent(t).length > MAIL_MAX) toast('El texto es largo: se recortó en el correo. Adjunta el .txt', 4000); }, 'Abre tu correo con el reporte dirigido a ' + CORREO + '');
  mkb('ghost repgh', 'Abrir issue en GitHub (público)', function (t) { abrir(issueUrl(t, borrador), true); }, 'El issue queda PÚBLICO: cualquiera puede leerlo. Requiere cuenta de GitHub');
  box.appendChild(row);
  var dir = h('div', 'repdir', '<span>¿No se abre tu correo? Copia el reporte y envíalo a <b class="repcorreo">' + CORREO + '</b></span>');
  var bd = h('button', 'btn sm repcd', 'Copiar dirección'); bd.type = 'button'; bd.onclick = function () { copiar(CORREO, 'Dirección copiada: ' + CORREO); };
  dir.appendChild(bd); box.appendChild(dir);
  var upd = function () { pre.textContent = texto(borrador, info).split('DATOS TÉCNICOS (automáticos, sin datos de pacientes):\n')[1] || ''; };
  upd();
  loadInfo().then(function (i) { info = i; if (cur) upd(); });
  ov.appendChild(box); document.body.appendChild(ov);
  setTimeout(function () { try { t1.focus(); } catch (e) { } }, 30);
}

// ---------- puntos de entrada ----------
function settingsSec(m) {
  if (!m || m.querySelector('.repset')) return;
  var s = h('div', 'repset', '<span class="repsi">' + ICO + '</span><span class="repst"><b>Reportar un problema</b><small>¿Algo no funcionó como esperabas? Envíanos un reporte con datos técnicos (sin datos de pacientes).</small></span>');
  var b = h('button', 'btn sm', 'Reportar'); b.type = 'button';
  b.onclick = function () { var o = m.closest('.ov'); if (o) o.remove(); open(); };
  s.appendChild(b);
  var rows = m.querySelectorAll(':scope > .row'), last = rows[rows.length - 1];
  if (last) m.insertBefore(s, last); else m.appendChild(s);
}
document.addEventListener('endo:settings', function (e) { try { settingsSec(e.detail && e.detail.box); } catch (x) { } });
function link(cls) { var a = h('button', 'replink ' + cls, '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 1-1h11l-2 4 2 4H5"/></svg>Reportar un problema'); a.type = 'button'; a.onclick = open; return a; }
function inject() {
  var home = document.getElementById('home');
  if (home && !home.querySelector('.replink')) {
    var cr = home.querySelector('.credh'), foot = home.querySelector('.hfoot'), ref = cr || foot;
    if (ref) ref.parentNode.insertBefore(link('rephome'), ref.nextSibling);
  }
}
var pend = 0;
try { new MutationObserver(function () { if (pend) return; pend = 1; setTimeout(function () { pend = 0; inject(); }, 60); }).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
inject(); setTimeout(inject, 600);

window.EndoReporte = { open: open, close: function () { if (cur) cur.close(); }, texto: function (c) { return texto(c || borrador, appInfo); }, limpiar: limpiar };
