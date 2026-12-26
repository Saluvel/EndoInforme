// Respaldo y traspaso: exporta/importa TODO lo que EndoInforme guarda en este equipo (claves "endoinforme.v1.*":
// usuarios, plantillas, combos, preferencias, registro anónimo de indicadores, ajustes, firma, logo…) a un .json.
// Nunca incluye datos de pacientes ni el borrador del informe en curso, ni el estado de desbloqueo.
// Las claves de acceso (hash con sal) solo se incluyen si el usuario lo pide.
// API: window.EndoRespaldo = { exportar(opts), importar(datos, opts), deshacer(), resumen(obj) }
var PFX = 'endoinforme.v1.', FMT = 1, APP = 'EndoInforme';
var KEYRE = /^endoinforme\.v1\.[A-Za-z0-9_-]+$/;
// nunca se exportan ni se importan: borrador/paciente, desbloqueo, estados de sesión y de este equipo
var EXCL = { draft: 1, aparte: 1, desbloqueo: 1, clavePend: 1, updcheck: 1, respaldoPrevio: 1, respaldoAviso: 1, accesoEspera: 1 };
var EXCLRE = /^nube|draft|borrador|paciente|patient|desbloq/i;
var SECRET = { claves: 1, acceso: 1 };
var KPREV = PFX + 'respaldoPrevio', KAVISO = PFX + 'respaldoAviso';
var prev = null; // respaldo automático en memoria (además en sessionStorage para sobrevivir la recarga)

function h(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function toast(m, ms, act) { try { window.EndoUI.rapido.toast(m, ms, act); } catch (e) { } }
function short(k) { return k.slice(PFX.length); }
function allowed(k) { if (!KEYRE.test(k)) return false; var s = short(k); return !EXCL[s] && !EXCLRE.test(s); }
function pad(n) { return ('0' + n).slice(-2); }
function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function safeKeys(k, v) { return k === '__proto__' || k === 'constructor' || k === 'prototype' ? undefined : v; }
function parse(v, d) { try { var x = JSON.parse(v, safeKeys); return x == null ? d : x; } catch (e) { return d; } }
function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
// suma de control simple (FNV-1a 32 bits) para detectar archivos dañados o editados a mano
function suma(str) { var x = 0x811c9dc5; for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = (x + ((x << 1) + (x << 4) + (x << 7) + (x << 8) + (x << 24))) >>> 0; } return ('0000000' + x.toString(16)).slice(-8); }
function canon(datos) { return JSON.stringify(Object.keys(datos).sort().map(function (k) { return [k, datos[k]]; })); }

function current(conClaves) {
  var o = {};
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (!k || k.indexOf(PFX) !== 0 || !allowed(k)) continue; if (!conClaves && SECRET[short(k)]) continue; o[k] = localStorage.getItem(k); } } catch (e) { }
  return o;
}
function resumen(datos) {
  datos = datos || {};
  var med = parse(datos[PFX + 'medicos'], {}), tpl = parse(datos[PFX + 'templates'], []), reg = parse(datos[PFX + 'registro'], []), cmb = parse(datos[PFX + 'combos'], {});
  var set = parse(datos[PFX + 'settings'], {});
  return {
    usuarios: isObj(med) && Array.isArray(med.list) ? med.list.length : 0,
    plantillas: Array.isArray(tpl) ? tpl.length : 0,
    registros: Array.isArray(reg) ? reg.length : 0,
    combos: isObj(cmb) ? Object.keys(cmb).length : 0,
    logo: !!(isObj(set) && set.logo), claves: !!(datos[PFX + 'claves'] || datos[PFX + 'acceso']),
    total: Object.keys(datos).length
  };
}
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function resTxt(r) { return [pl(r.usuarios, 'usuario', 'usuarios'), pl(r.plantillas, 'plantilla', 'plantillas'), pl(r.registros, 'registro', 'registros'), r.combos ? pl(r.combos, 'combo', 'combos') : ''].filter(Boolean).join(' · '); }

// ---------- exportar ----------
function paquete(conClaves) {
  var datos = current(!!conClaves);
  return { app: APP, tipo: 'respaldo', formato: FMT, creado: new Date().toISOString(), version: window.ENDO_VERSION || '', incluyeClaves: !!conClaves, resumen: resumen(datos), suma: suma(canon(datos)), datos: datos };
}
function descargar(name, text, mime) {
  if (window.ENDO_ARTIFACT) {
    try { navigator.clipboard.writeText(text).then(function () { toast('Respaldo copiado al portapapeles: pégalo en un archivo .json', 4000); }, function () { toast('No se pudo copiar'); }); } catch (e) { toast('No se pudo copiar'); }
    return 'clipboard';
  }
  // web/PWA y app de escritorio (en Mac, Tauri necesita on_download en main.rs: sin él la descarga se cancela en silencio)
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  return 'download';
}
function exportar(opts) {
  opts = opts || {};
  var p = paquete(opts.claves), txt = JSON.stringify(p, null, 1);
  if (opts.descargar === false) return txt;
  var name = 'EndoInforme-respaldo-' + today() + '.json';
  if (descargar(name, txt, 'application/json') === 'download') toast('Respaldo exportado: ' + name + (p.incluyeClaves ? ' (con claves)' : ''), 3200);
  return txt;
}

// ---------- validar ----------
function validar(x) {
  if (typeof x === 'string') { try { x = JSON.parse(x.replace(/^﻿/, ''), safeKeys); } catch (e) { return { error: 'El archivo no es un respaldo válido (no es JSON).' }; } }
  if (!isObj(x) || x.app !== APP || x.tipo !== 'respaldo') return { error: 'Este archivo no es un respaldo de EndoInforme.' };
  if (typeof x.formato !== 'number' || x.formato < 1) return { error: 'Formato de respaldo desconocido.' };
  if (x.formato > FMT) return { error: 'El respaldo es de una versión más nueva de EndoInforme. Actualiza la app e inténtalo de nuevo.' };
  if (!isObj(x.datos)) return { error: 'El respaldo no contiene datos.' };
  var ks = Object.keys(x.datos), malas = ks.filter(function (k) { return k.indexOf(PFX) !== 0 || !KEYRE.test(k) || typeof x.datos[k] !== 'string'; });
  if (malas.length) return { error: 'El respaldo tiene ' + pl(malas.length, 'dato', 'datos') + ' ajenos a EndoInforme y fue rechazado.' };
  if (x.suma && x.suma !== suma(canon(x.datos))) return { error: 'El respaldo está dañado o fue modificado (no coincide la suma de control).' };
  var datos = {}; ks.forEach(function (k) { if (allowed(k)) datos[k] = x.datos[k]; });
  return { ok: true, pkg: x, datos: datos, res: resumen(datos) };
}

// ---------- combinar ----------
function idOf(o) { return isObj(o) ? (o.id != null ? 'id:' + o.id : (o.name != null && o.state ? 'n:' + o.name + '|' + JSON.stringify(o.state) : 'j:' + JSON.stringify(o))) : 'j:' + JSON.stringify(o); }
function union(a, b) { var seen = {}, out = a.slice(); a.forEach(function (x) { seen[idOf(x)] = 1; }); b.forEach(function (x) { var k = idOf(x); if (!seen[k]) { seen[k] = 1; out.push(x); } }); return out; }
function mergeVal(cur, inc) {
  // lo actual manda; del respaldo se agrega lo que falta
  if (cur == null) return inc;
  var A = parse(cur, undefined), B = parse(inc, undefined);
  if (Array.isArray(A) && Array.isArray(B)) return JSON.stringify(union(A, B));
  if (isObj(A) && isObj(B)) {
    var o = {}; Object.keys(B).forEach(function (k) { o[k] = B[k]; }); Object.keys(A).forEach(function (k) { o[k] = A[k]; });
    if (Array.isArray(A.list) && Array.isArray(B.list)) o.list = union(A.list, B.list);
    return JSON.stringify(o);
  }
  return cur;
}

// ---------- aplicar ----------
function snapshotAll() { var o = {}; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PFX) === 0 && allowed(k)) o[k] = localStorage.getItem(k); } } catch (e) { } return o; }
function guardarPrevio() {
  prev = { fecha: new Date().toISOString(), datos: snapshotAll() };
  try { sessionStorage.setItem(KPREV, JSON.stringify(prev)); } catch (e) { }
}
function restaurar(datos) {
  var k, i, borrar = [];
  for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf(PFX) === 0 && allowed(k)) borrar.push(k); }
  borrar.forEach(function (x) { if (!(x in datos)) localStorage.removeItem(x); });
  Object.keys(datos).forEach(function (x) { if (allowed(x)) localStorage.setItem(x, datos[x]); });
}
function aplicar(v, modo) {
  guardarPrevio();
  var d = v.datos, conClaves = !!v.pkg.incluyeClaves;
  try {
    if (modo === 'reemplazar') {
      var borrar = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(PFX) === 0 && allowed(k) && !(SECRET[short(k)] && !conClaves)) borrar.push(k); }
      borrar.forEach(function (x) { localStorage.removeItem(x); });
      Object.keys(d).forEach(function (x) { localStorage.setItem(x, d[x]); });
    } else {
      Object.keys(d).forEach(function (x) { localStorage.setItem(x, mergeVal(localStorage.getItem(x), d[x])); });
    }
    try { if (window.EndoCalidad && window.EndoCalidad.purge) window.EndoCalidad.purge(); } catch (x) { } // registros de otro equipo con indicación en texto libre
  } catch (e) {
    restaurar(prev.datos);
    return { error: 'No se pudo guardar el respaldo (¿espacio insuficiente?). No se cambió nada.' };
  }
  return { ok: true };
}
function deshacer() {
  var p = prev; if (!p) try { p = JSON.parse(sessionStorage.getItem(KPREV) || 'null'); } catch (e) { }
  if (!p || !isObj(p.datos)) { toast('No hay importación para deshacer'); return false; }
  restaurar(p.datos); prev = null;
  try { sessionStorage.removeItem(KPREV); sessionStorage.setItem(KAVISO, 'deshecho'); } catch (e) { }
  recargar(); return true;
}
function recargar() { if (window.ENDO_RESPALDO_NORELOAD) return; setTimeout(function () { try { location.reload(); } catch (e) { } }, 700); }

// ---------- diálogo de importación ----------
var ICO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>';
var ICOUP = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/></svg>';
var ICODN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>';
function dialog(build) {
  var ov = h('div', 'rspov'), box = h('div', 'rspbox'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  var close = function () { ov.remove(); document.removeEventListener('keydown', key, true); };
  var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  ov.onclick = function (e) { if (e.target === ov) close(); };
  document.addEventListener('keydown', key, true);
  build(box, close); ov.appendChild(box); document.body.appendChild(ov);
  var f = box.querySelector('.btn.primary'); if (f) try { f.focus(); } catch (e) { }
  return close;
}
function mostrarError(msg) {
  dialog(function (box, close) {
    box.appendChild(h('h3', '', 'No se pudo importar'));
    box.appendChild(h('p', 'rsperr', esc(msg)));
    var r = h('div', 'rsprow'), b = h('button', 'btn primary', 'Entendido'); b.type = 'button'; b.onclick = close; r.appendChild(b); box.appendChild(r);
  });
}
function confirmar(v) {
  var cur = resumen(snapshotAll()), r = v.res, modo = 'combinar';
  dialog(function (box, close) {
    var f = v.pkg.creado ? new Date(v.pkg.creado) : null;
    box.appendChild(h('h3', '', ICO + '<span>Importar respaldo</span>'));
    box.appendChild(h('p', 'rspsub', 'Creado ' + (f && !isNaN(f) ? f.toLocaleDateString('es-CL') + ' ' + f.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : 'en fecha desconocida') + (v.pkg.version ? ' · versión ' + esc(v.pkg.version) : '')));
    var g = h('div', 'rspgrid');
    [['Usuarios', r.usuarios, cur.usuarios], ['Plantillas', r.plantillas, cur.plantillas], ['Registros', r.registros, cur.registros], ['Combos', r.combos, cur.combos]].forEach(function (x) {
      g.appendChild(h('div', 'rspst', '<b>' + x[1] + '</b><span>' + x[0] + '</span><small>hoy aquí: ' + x[2] + '</small>'));
    });
    box.appendChild(g);
    box.appendChild(h('p', 'rspnote' + (r.claves ? ' warn' : ''), r.claves ? 'Incluye <b>claves de acceso</b> (guardadas como hash, no cifradas): en este equipo se usarán las mismas claves del respaldo.' : 'No incluye claves de acceso: se mantienen las de este equipo.'));
    var opts = h('div', 'rspopts');
    var opt = function (val, tit, txt) {
      var o = h('button', 'rspopt' + (val === modo ? ' on' : ''), '<i></i><span><b>' + tit + '</b><small>' + txt + '</small></span>'); o.type = 'button'; o.setAttribute('role', 'radio'); o.setAttribute('aria-checked', val === modo ? 'true' : 'false');
      o.onclick = function () { modo = val; Array.prototype.forEach.call(opts.children, function (c) { c.classList.toggle('on', c === o); c.setAttribute('aria-checked', c === o ? 'true' : 'false'); }); go.textContent = val === 'reemplazar' ? 'Reemplazar todo' : 'Combinar'; go.classList.toggle('danger', val === 'reemplazar'); delete go.dataset.sure; };
      return o;
    };
    opts.setAttribute('role', 'radiogroup');
    opts.appendChild(opt('combinar', 'Combinar (recomendado)', 'Agrega usuarios, plantillas y registros que falten. Lo de este equipo no se toca.'));
    opts.appendChild(opt('reemplazar', 'Reemplazar', 'Deja este equipo exactamente como el respaldo. Lo que no esté en el archivo se borra.'));
    box.appendChild(opts);
    box.appendChild(h('p', 'rspfine', 'Antes de importar se guarda una copia automática de lo actual: podrás deshacer. Nunca se importan datos de pacientes.' + (document.querySelector('#memb.filled') ? ' <b>EndoInforme se recargará: copia antes el informe en curso (los datos del paciente se borran).</b>' : '')));
    var row = h('div', 'rsprow'), cancel = h('button', 'btn ghost', 'Cancelar'), go = h('button', 'btn primary', 'Combinar');
    cancel.type = go.type = 'button'; cancel.onclick = close;
    go.onclick = function () {
      if (modo === 'reemplazar' && !go.dataset.sure) { go.dataset.sure = '1'; go.textContent = '¿Seguro? Toca de nuevo'; return; }
      var res = aplicar(v, modo); close();
      if (res.error) return mostrarError(res.error);
      try { sessionStorage.setItem(KAVISO, modo); } catch (e) { }
      toast((modo === 'reemplazar' ? 'Respaldo restaurado' : 'Respaldo combinado') + ': ' + resTxt(r) + ' · recargando…', 2500);
      recargar();
    };
    row.appendChild(cancel); row.appendChild(go); box.appendChild(row);
  });
}
function leerArchivo(file) {
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) return mostrarError('El archivo es demasiado grande para ser un respaldo.');
  var rd = new FileReader();
  rd.onload = function () { importar(String(rd.result || '')); };
  rd.onerror = function () { mostrarError('No se pudo leer el archivo.'); };
  rd.readAsText(file);
}
function elegirArchivo() {
  if (window.ENDO_ARTIFACT) return pegar();
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
  inp.onchange = function () { leerArchivo(inp.files && inp.files[0]); inp.remove(); };
  document.body.appendChild(inp); inp.click();
}
function pegar() {
  dialog(function (box, close) {
    box.appendChild(h('h3', '', ICO + '<span>Importar respaldo</span>'));
    box.appendChild(h('p', 'rspsub', 'Pega aquí el contenido del respaldo (.json).'));
    var ta = h('textarea', 'rspta'); ta.rows = 6; ta.setAttribute('aria-label', 'Contenido del respaldo'); box.appendChild(ta);
    var row = h('div', 'rsprow'), c = h('button', 'btn ghost', 'Cancelar'), ok = h('button', 'btn primary', 'Continuar'); c.type = ok.type = 'button';
    c.onclick = close; ok.onclick = function () { var t = ta.value; close(); importar(t); };
    row.appendChild(c); row.appendChild(ok); box.appendChild(row);
  });
}
// importar(): abre el selector · importar(texto|objeto): valida y pide confirmación
// importar(datos, { modo: 'combinar'|'reemplazar', confirmar: false }): aplica directo (pruebas/automatización)
function importar(data, opts) {
  if (data == null) return elegirArchivo();
  var v = validar(data);
  if (v.error) { if (!opts || opts.confirmar !== false) mostrarError(v.error); return { error: v.error }; }
  if (opts && opts.confirmar === false) { var r = aplicar(v, opts.modo === 'reemplazar' ? 'reemplazar' : 'combinar'); r.resumen = v.res; return r; }
  confirmar(v); return { pendiente: true, resumen: v.res };
}

// ---------- sección en Ajustes ----------
var withKeys = false;
function section(m) {
  if (!m || m.querySelector('.rspset')) return;
  var r = resumen(snapshotAll());
  var s = h('div', 'rspset');
  s.appendChild(h('div', 'rsphd', '<span class="rspic">' + ICO + '</span><span class="rspht"><b>Respaldo y traspaso</b><small>Lleva tus usuarios, plantillas, combos, preferencias e indicadores a otro equipo. Nunca incluye datos de pacientes. El archivo no va cifrado: guárdalo como un documento clínico.</small></span>'));
  s.appendChild(h('div', 'rspnow', 'En este equipo: ' + resTxt(r)));
  var tg = h('span', 'tgl rsptg' + (withKeys ? ' on' : ''), '<i></i><span>Incluir claves de acceso (como hash, no cifradas)</span>');
  tg.setAttribute('role', 'switch'); tg.setAttribute('tabindex', '0'); tg.setAttribute('aria-checked', withKeys ? 'true' : 'false');
  var warn = h('p', 'rspnote warn', 'En el equipo nuevo se usarán <b>las mismas claves</b> (clave maestra y claves personales). Se guardan solo como hash con sal: no es cifrado; no compartas este archivo.');
  var sync = function () { tg.classList.toggle('on', withKeys); tg.setAttribute('aria-checked', withKeys ? 'true' : 'false'); warn.style.display = withKeys ? '' : 'none'; };
  tg.onclick = function () { withKeys = !withKeys; sync(); };
  tg.onkeydown = function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tg.onclick(); } };
  s.appendChild(tg); s.appendChild(warn); sync();
  var row = h('div', 'rspbtns');
  var ex = h('button', 'btn sm primary', ICODN + (window.ENDO_ARTIFACT ? 'Copiar respaldo' : 'Exportar respaldo')); ex.type = 'button'; ex.className += ' rspexp';
  ex.onclick = function () { exportar({ claves: withKeys }); };
  var im = h('button', 'btn sm', ICOUP + 'Importar respaldo'); im.type = 'button'; im.className += ' rspimp';
  im.onclick = function () { importar(); };
  row.appendChild(ex); row.appendChild(im);
  var hasPrev = false; try { hasPrev = !!sessionStorage.getItem(KPREV); } catch (e) { }
  if (hasPrev || prev) { var un = h('button', 'btn sm ghost rspundo', 'Deshacer última importación'); un.type = 'button'; un.onclick = function () { deshacer(); }; row.appendChild(un); }
  s.appendChild(row);
  var rep = m.querySelector('.repset'), rows = m.querySelectorAll(':scope > .row'), last = rows[rows.length - 1];
  if (rep) m.insertBefore(s, rep); else if (last) m.insertBefore(s, last); else m.appendChild(s);
}
document.addEventListener('endo:settings', function (e) { try { section(e.detail && e.detail.box); } catch (x) { console.error('respaldo', x); } });

// aviso tras recargar por una importación: ofrecer deshacer
(function () {
  var a = null; try { a = sessionStorage.getItem(KAVISO); sessionStorage.removeItem(KAVISO); } catch (e) { }
  if (!a) return;
  setTimeout(function () {
    if (a === 'deshecho') toast('Importación deshecha: volviste al estado anterior', 3500);
    else toast(a === 'reemplazar' ? 'Respaldo restaurado en este equipo' : 'Respaldo combinado en este equipo', 9000, { label: 'Deshacer', fn: deshacer });
  }, 900);
})();

window.EndoRespaldo = { exportar: exportar, importar: importar, deshacer: deshacer, resumen: function () { return resumen(snapshotAll()); }, validar: function (x) { var v = validar(x); return v.error ? { error: v.error } : { ok: true, resumen: v.res }; } };
