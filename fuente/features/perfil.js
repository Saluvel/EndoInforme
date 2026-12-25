/* ===== perfil.js — "Perfil del médico" con firma guardada =====
   Datos del propio médico (nombre, especialidad, RUT / N° registro, imagen de la firma): se guardan solo en este
   computador (localStorage 'endoinforme.v1.medicos'). Varios perfiles + "Médico que informa" (preparado para un
   futuro inicio de sesión; hoy sin clave). Los datos del PACIENTE siguen sin guardarse nunca.
   - Ajustes: sección "Mi usuario" (subir imagen o dibujar la firma con mouse / dedo).
   - Informe impreso: bloque de firma = imagen de la firma, línea, nombre, especialidad y RUT / registro.
   - Texto copiado: si hay perfil activo, la línea de firma pasa a ser "Nombre · Especialidad" (mismo lugar que
     la antigua "Firma al final del informe"); sin perfil, todo queda como antes. */
var U = window.EndoUI, H = U && U.hoja; if (!U || !H) return;
var KEY = 'endoinforme.v1.medicos', KSET = 'endoinforme.v1.settings';
function $(s, r) { return (r || document).querySelector(s); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function load() { try { var x = JSON.parse(localStorage.getItem(KEY) || 'null'); if (x && Array.isArray(x.list)) { x.list = x.list.filter(function (p) { return p && typeof p === 'object' && p.id; }); return x; } } catch (e) { } return { active: '', list: [] }; }
var store = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { toast('No se pudo guardar el perfil (¿almacenamiento lleno?)'); } }
function toast(m) { try { U.rapido.toast(m); } catch (e) { } }
function active() { for (var i = 0; i < store.list.length; i++) if (store.list[i].id === store.active) return store.list[i]; return store.list[0] || null; }
function has(s) { return String(s || '').trim() !== ''; }
function sigLine(p) { return [p.nombre, p.esp].filter(has).map(function (s) { return String(s).trim(); }).join(' · '); }
function regTxt(r) { r = String(r || '').trim(); if (!r) return ''; return /^(rut|reg|n°|nº|rnpi|sis)/i.test(r) ? r : 'RUT / Reg. ' + r; }

// la firma de texto del informe (settings.firma) sigue al perfil activo; sin perfiles vuelve la anterior
function syncFirma() {
  var s = H.settings(), p = active(), want;
  if (p) { if (store.legacy == null) store.legacy = s.firma || ''; want = sigLine(p); }
  else if (store.legacy != null) { want = store.legacy; delete store.legacy; }
  else want = s.firma;
  if (p && store.active !== p.id) store.active = p.id;
  persist(); try { U.gustos.usuario(); } catch (e) { } // cada usuario con sus gustos (core.js)
  if (want !== s.firma) { s.firma = want; try { localStorage.setItem(KSET, JSON.stringify(s)); } catch (e) { } }
  try { H.refresh(); } catch (e) { } // en el inicio aún no hay informe
  decorate(true); syncSettingsField(); try { chip(); } catch (e) { }
}

// ---------- bloque de firma del informe (hoja en pantalla + impresión) ----------
function sigKey(p) { return p ? [p.id, p.nombre, p.esp, p.reg, (p.firma || '').length].join('|') : 'none|' + store.list.length; }
function decorate(force) {
  var p = active(), k = sigKey(p);
  Array.prototype.forEach.call(document.querySelectorAll('.paper .sig'), function (sg) {
    var inSheet = !!sg.closest('.sheet') && !sg.closest('.rvsheet'), kk = k + (inSheet ? '|s' : '');
    if (!force && sg.getAttribute('data-pf') === kk) return;
    sg.setAttribute('data-pf', kk);
    var old = sg.querySelector('.sigsw'); if (old) old.remove();
    if (p) {
      sg.className = 'sig pf';
      sg.innerHTML = '';
      var im = mk('div', 'sgimg'); if (p.firma) { var i = mk('img'); i.src = p.firma; i.alt = 'Firma'; im.appendChild(i); } else im.classList.add('empty');
      if (inSheet) tapFirma(im, p);
      sg.appendChild(im); sg.appendChild(mk('span'));
      sg.appendChild(mk('b', 'sgn', has(p.nombre) ? p.nombre : 'Firma y timbre del endoscopista'));
      if (has(p.esp)) sg.appendChild(mk('small', 'sge', p.esp));
      if (has(p.reg)) sg.appendChild(mk('small', 'sgr', regTxt(p.reg)));
    } else sg.className = 'sig';
    if (inSheet && !p) sg.appendChild(addLink());
  });
}
// sin perfil: acceso para crearlo (solo pantalla). Con perfil no se repite el nombre: la firma se toca para cambiarla
// y quién informa se elige en la barra superior o en Ajustes.
function addLink() {
  var w = mk('div', 'sigsw'), a = mk('button', 'sigadd', '+ Mi usuario y firma'); a.type = 'button'; a.title = 'Guarda tu nombre, especialidad, registro y firma (Ajustes)';
  a.onclick = function (e) { e.stopPropagation(); openPerfil(); }; w.appendChild(a); return w;
}
function tapFirma(im, p) {
  var t = p.firma ? 'Cambiar la firma' : 'Agregar tu firma digital';
  im.classList.add('sgtap'); im.setAttribute('role', 'button'); im.tabIndex = 0; im.title = t; im.setAttribute('aria-label', t);
  im.onclick = function (e) { e.stopPropagation(); openPerfil(true); };
  im.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openPerfil(true); } };
}
function openPerfil(aFirma) {
  window.EndoUI.openSettings('usr');
  setTimeout(function () {
    var s = $('.modal .perf'); if (!s) return;
    var f = aFirma === true && s.querySelector('.perffirma');
    if (f) { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); var u = f.querySelector('.perfact button'); if (u) try { u.focus({ preventScroll: true }); } catch (e) { } return; }
    s.scrollIntoView({ block: 'start', behavior: 'smooth' }); var i = s.querySelector('input'); if (i && !s.classList.contains('none')) try { i.focus({ preventScroll: true }); } catch (e) { }
  }, 60);
}
try { new MutationObserver(function () { decorate(false); }).observe(document.body, { childList: true, subtree: true }); } catch (e) { }

// ---------- imágenes: achicar, fondo blanco → transparente, recortar ----------
function trimCanvas(c, pad) {
  var g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  pad = pad || 0; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
  var w = x1 - x0 + 1, h = y1 - y0 + 1, sc = Math.min(1, 640 / w, 220 / h), o = document.createElement('canvas');
  o.width = Math.max(1, Math.round(w * sc)); o.height = Math.max(1, Math.round(h * sc));
  var og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height);
  return o.toDataURL('image/png');
}
function fromFile(f, done) {
  if (!f || !/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(f.type)) { toast('Elige una imagen PNG o JPG de tu firma'); return; }
  var rd = new FileReader();
  rd.onload = function () {
    var im = new Image();
    im.onload = function () {
      var sc = Math.min(1, 1400 / (im.naturalWidth || 600), 700 / (im.naturalHeight || 240));
      var c = document.createElement('canvas'); c.width = Math.max(1, Math.round((im.naturalWidth || 600) * sc)); c.height = Math.max(1, Math.round((im.naturalHeight || 240) * sc));
      var g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
      try { // papel blanco / escáner → transparente (suave en los bordes del trazo)
        var id = g.getImageData(0, 0, c.width, c.height), d = id.data;
        for (var i = 0; i < d.length; i += 4) { var l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; if (l > 225) d[i + 3] = 0; else if (l > 170) d[i + 3] = Math.round(d[i + 3] * (225 - l) / 55); }
        g.putImageData(id, 0, 0);
      } catch (e) { }
      var u = trimCanvas(c, 4); if (!u) { toast('No se encontró un trazo en la imagen'); return; }
      done(u);
    };
    im.onerror = function () { toast('No se pudo leer la imagen'); };
    im.src = rd.result;
  };
  rd.readAsDataURL(f);
}

// ---------- pad para dibujar la firma ----------
function makePad(onSave, onCancel) {
  var w = mk('div', 'sigpad'), cv = mk('canvas'), bar = mk('div', 'sigpadbar'), hint = mk('small', 'sigpadh', 'Firma con el mouse, el lápiz o el dedo');
  cv.setAttribute('aria-label', 'Área para dibujar la firma'); w.appendChild(cv); w.appendChild(hint);
  var g = cv.getContext('2d'), dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), strokes = 0, pts = [], down = false, lastW = 2.4;
  function size() { var r = cv.getBoundingClientRect(), W = Math.max(200, Math.round(r.width || 460)), Hh = Math.max(100, Math.round(r.height || 170)); if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = Hh * dpr; } g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#14233a'; g.fillStyle = '#14233a'; }
  function pos(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp || Date.now() }; }
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); size(); down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
    var p = pos(e); pts = [p]; lastW = 2.6; g.beginPath(); g.arc(p.x, p.y, 1.2, 0, Math.PI * 2); g.fill(); strokes++; hint.style.opacity = '0';
  });
  cv.addEventListener('pointermove', function (e) {
    if (!down) return; e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; if (!evs.length) evs = [e];
    evs.forEach(function (ev) {
      var p = pos(ev), a = pts[pts.length - 1]; if (Math.abs(p.x - a.x) + Math.abs(p.y - a.y) < 0.8) return;
      pts.push(p);
      var n = pts.length; if (n < 3) { g.beginPath(); g.lineWidth = lastW; g.moveTo(a.x, a.y); g.lineTo(p.x, p.y); g.stroke(); return; }
      // curva suave por puntos medios; grosor según velocidad (más rápido → más fino)
      var p0 = pts[n - 3], p1 = pts[n - 2], p2 = pts[n - 1];
      var v = Math.hypot(p2.x - p1.x, p2.y - p1.y) / Math.max(1, p2.t - p1.t), wdt = Math.max(1.3, Math.min(3.2, 3.3 - v * 0.9));
      lastW = lastW * 0.6 + wdt * 0.4;
      g.beginPath(); g.lineWidth = lastW;
      g.moveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2); g.quadraticCurveTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2); g.stroke();
    });
  });
  function up(e) { if (!down) return; down = false; var a = pts[pts.length - 1], b = pts[pts.length - 2]; if (a && b) { g.beginPath(); g.lineWidth = lastW; g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); g.lineTo(a.x, a.y); g.stroke(); } pts = []; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  var bL = mk('button', 'btn sm ghost', 'Limpiar'), bC = mk('button', 'btn sm ghost', 'Cancelar'), bS = mk('button', 'btn sm primary', 'Guardar firma');
  [bL, bC, bS].forEach(function (b) { b.type = 'button'; });
  bL.onclick = function () { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); size(); strokes = 0; hint.style.opacity = ''; };
  bC.onclick = function () { onCancel(); };
  bS.onclick = function () { var u = strokes ? trimCanvas(cv, Math.round(6 * dpr)) : null; if (!u) { toast('Dibuja tu firma antes de guardar'); return; } onSave(u); };
  bar.appendChild(bL); bar.appendChild(mk('span', 'sp')); bar.appendChild(bC); bar.appendChild(bS); w.appendChild(bar);
  requestAnimationFrame(size);
  return w;
}

// ---------- sección en Ajustes ----------
function uid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function firmaFld(m) { var r = null; Array.prototype.forEach.call(m.querySelectorAll(':scope > .fld'), function (f) { var l = f.querySelector('label'); if (l && /^Firma al final/.test(l.textContent)) r = f; }); return r; }
function syncSettingsField() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var f = firmaFld(m); if (!f) return; var on = !!store.list.length; f.style.display = on ? 'none' : '';
    if (!on) { var i = f.querySelector('input'); if (i && i.value !== (H.settings().firma || '')) i.value = H.settings().firma || ''; }
  });
}
function section(m) {
  var s = mk('div', 'perf');
  function draw() {
    s.innerHTML = ''; var p = active();
    s.classList.toggle('none', !p);
    var hd = mk('div', 'perfh'); hd.appendChild(mk('b', null, 'Mi usuario'));
    hd.appendChild(mk('small', null, 'Tu nombre, especialidad, registro y firma para el informe impreso. ' + (window.EndoNube && window.EndoNube.activa && window.EndoNube.activa() ? 'Se guardan en tu cuenta, cifrados.' : 'Se guardan solo en este computador.')));
    s.appendChild(hd);
    if (!p) {
      var c = mk('button', 'btn sm primary', '+ Crear mi usuario'); c.type = 'button';
      c.onclick = function () { var n = { id: uid(), nombre: '', esp: 'Gastroenterología', reg: '', firma: '' }; var old = (H.settings().firma || '').split(/\s[·—–-]\s/); if (has(old[0])) n.nombre = old[0].trim(); if (has(old[1])) n.esp = old[1].trim(); store.list.push(n); store.active = n.id; syncFirma(); draw(); var i = s.querySelector('input'); if (i) i.focus(); };
      s.appendChild(c); return;
    }
    // selector de perfil
    var row = mk('div', 'perfrow'), lab = mk('label', 'perfsel'); lab.appendChild(mk('span', null, 'Médico que informa'));
    var sel = mk('select'); store.list.forEach(function (x) { var o = mk('option', null, x.nombre || 'Sin nombre'); o.value = x.id; o.selected = x.id === p.id; sel.appendChild(o); });
    sel.onchange = function () { var tg = sel.value; draw(); var go = function () { store.active = tg; syncFirma(); draw(); }; if (window.EndoAcceso && tg !== store.active) window.EndoAcceso.cambiarA(tg, go); else go(); };
    lab.appendChild(sel); row.appendChild(lab);
    var bN = mk('button', 'btn sm ghost', '+ Nuevo usuario'); bN.type = 'button';
    bN.onclick = function () { var n = { id: uid(), nombre: '', esp: p.esp || '', reg: '', firma: '' }; store.list.push(n); store.active = n.id; syncFirma(); draw(); var i = s.querySelector('.perfgrid input'); if (i) i.focus(); };
    var bD = mk('button', 'btn sm ghost perfdel', 'Eliminar'); bD.type = 'button'; bD.title = 'Eliminar este usuario';
    bD.onclick = function () {
      if (bD.dataset.sure !== '1') { bD.dataset.sure = '1'; bD.textContent = '¿Eliminar ' + (p.nombre || 'este usuario') + '?'; setTimeout(function () { if (bD.isConnected) { bD.dataset.sure = ''; bD.textContent = 'Eliminar'; } }, 3500); return; }
      store.list = store.list.filter(function (x) { return x.id !== p.id; }); store.active = store.list[0] ? store.list[0].id : ''; syncFirma(); draw(); toast('Usuario eliminado');
      // con claves personales, pasar a otro usuario siempre pide su clave (no se hereda su firma sin ella)
      if (window.EndoAcceso && window.EndoAcceso.mode() === 'users') window.EndoAcceso.lock();
    };
    row.appendChild(bN); row.appendChild(bD); s.appendChild(row);
    // datos
    var grid = mk('div', 'perfgrid');
    [['nombre', 'Nombre', 'Ej: Dr. Nombre Apellido'], ['esp', 'Especialidad', 'Ej: Gastroenterología'], ['reg', 'RUT / N° registro (Superintendencia)', 'Ej: 12.345.678-9 · Reg. 123456']].forEach(function (f) {
      var l = mk('label', 'fld'), i = mk('input'); i.type = 'text'; i.value = p[f[0]] || ''; i.placeholder = f[2]; i.autocomplete = 'off'; i.spellcheck = false;
      i.oninput = function () { p[f[0]] = i.value; if (f[0] === 'nombre') { var o = sel.options[sel.selectedIndex]; if (o) o.textContent = i.value || 'Sin nombre'; } syncFirma(); };
      l.appendChild(mk('span', null, f[1])); l.appendChild(i); grid.appendChild(l);
    });
    s.appendChild(grid);
    // firma
    var fz = mk('div', 'perffirma'), prev = mk('div', 'sgprev'), act = mk('div', 'perfact');
    fz.appendChild(mk('span', 'perflab', 'Firma'));
    if (p.firma) { var im = mk('img'); im.src = p.firma; im.alt = 'Firma guardada'; prev.appendChild(im); } else { prev.classList.add('empty'); prev.textContent = 'Sin firma: se imprime solo la línea para firmar a mano'; }
    var file = mk('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp'; file.hidden = true;
    file.onchange = function () { fromFile(file.files[0], function (u) { p.firma = u; syncFirma(); draw(); toast('Firma guardada'); }); };
    var bU = mk('button', 'btn sm ghost', 'Subir imagen'), bDr = mk('button', 'btn sm ghost', 'Dibujar firma'), bQ = mk('button', 'btn sm ghost', 'Quitar');
    [bU, bDr, bQ].forEach(function (b) { b.type = 'button'; });
    bU.title = 'PNG o JPG (idealmente fondo transparente o blanco)'; bU.onclick = function () { file.click(); };
    bDr.onclick = function () {
      var pad = makePad(function (u) { p.firma = u; syncFirma(); draw(); toast('Firma guardada'); }, function () { pad.remove(); fz.classList.remove('drawing'); });
      fz.classList.add('drawing'); fz.appendChild(pad);
    };
    bQ.onclick = function () { p.firma = ''; syncFirma(); draw(); };
    prev.ondragover = function (e) { e.preventDefault(); prev.classList.add('drag'); };
    prev.ondragleave = function () { prev.classList.remove('drag'); };
    prev.ondrop = function (e) { e.preventDefault(); prev.classList.remove('drag'); fromFile(e.dataTransfer.files[0], function (u) { p.firma = u; syncFirma(); draw(); toast('Firma guardada'); }); };
    act.appendChild(bU); act.appendChild(bDr); if (p.firma) act.appendChild(bQ); act.appendChild(file);
    fz.appendChild(prev); fz.appendChild(act); s.appendChild(fz);
  }
  draw();
  return s;
}
function inject() {
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes' || m.querySelector('.perf')) return;
    var s = section(m), f = firmaFld(m);
    if (f) m.insertBefore(s, f.nextSibling);
    else { var rows = m.querySelectorAll(':scope > .row'), row = rows[rows.length - 1]; if (row) m.insertBefore(s, row); else m.appendChild(s); }
    syncSettingsField();
  });
}
new MutationObserver(inject).observe(document.body, { childList: true });
inject();
// al cargar: si hay perfil, la firma del texto queda alineada con él
if (store.list.length) syncFirma(); else decorate(true);

// ---------- usuarios: creación al primer ingreso + selector en la barra superior ----------
var KBV = 'endoinforme.v1.bienvenida';
function esc2(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function initials(n) { var w = String(n || '').replace(/^(dra?\.?|dr\.)\s+/i, '').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }
function userForm(opts) {
  // opts: {title, sub, first} → crea un usuario nuevo
  var ov = mk('div', 'usrov'), box = mk('div', 'usrbox');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', opts.title);
  box.innerHTML = '<div class="usrav">🩺</div><h2>' + esc2(opts.title) + '</h2><p class="usrsub">' + esc2(opts.sub) + '</p>' +
    '<label class="fld"><span>Nombre</span><input data-k="nombre" type="text" placeholder="Ej: Dr. Nombre Apellido" autocomplete="off" spellcheck="false"></label>' +
    '<label class="fld"><span>Especialidad</span><input data-k="esp" type="text" value="Gastroenterología" autocomplete="off" spellcheck="false"></label>' +
    '<label class="fld"><span>RUT / N° registro (opcional)</span><input data-k="reg" type="text" placeholder="Ej: Reg. 123456" autocomplete="off" spellcheck="false"></label>' +
    '<p class="usrnote">La firma la puedes agregar después en Ajustes. Todo queda guardado en este dispositivo.</p>' +
    '<div class="usrmsg" role="alert"></div><div class="row"><button type="button" class="btn" data-x>' + (opts.first ? 'Más tarde' : 'Cancelar') + '</button><button type="button" class="btn primary" data-ok>Crear usuario</button></div>';
  ov.appendChild(box); document.body.appendChild(ov);
  var q = function (k) { return box.querySelector('[data-k="' + k + '"]'); };
  var close = function () { ov.remove(); document.removeEventListener('keydown', key, true); };
  var ok = function () {
    var n = q('nombre').value.trim();
    if (!n) { box.querySelector('.usrmsg').textContent = 'Escribe el nombre del usuario.'; q('nombre').focus(); return; }
    var u = { id: uid(), nombre: n, esp: q('esp').value.trim(), reg: q('reg').value.trim(), firma: '' };
    store.list.push(u); store.active = u.id; syncFirma(); chip();
    try { localStorage.setItem(KBV, '1'); } catch (e) { }
    close(); toast('Usuario creado: ' + n + ' ✓');
    try { if (window.EndoAcceso) setTimeout(function () { window.EndoAcceso.crearPara(u.id); }, 250); } catch (e) { }
  };
  var key = function (e) {
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (opts.first) try { localStorage.setItem(KBV, '1'); } catch (x) { } close(); }
    else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); ok(); }
    else e.stopPropagation();
  };
  box.querySelector('[data-x]').onclick = function () { if (opts.first) try { localStorage.setItem(KBV, '1'); } catch (x) { } close(); };
  box.querySelector('[data-ok]').onclick = ok;
  document.addEventListener('keydown', key, true);
  setTimeout(function () { try { q('nombre').focus(); } catch (e) { } }, 60);
}
function addUser() { userForm({ title: 'Añadir usuario', sub: 'Cada usuario tiene su nombre, especialidad, registro y firma para el informe.' }); }
function firstRun() {
  if (store.list.length) return;
  try { if (localStorage.getItem(KBV) === '1') return; } catch (e) { }
  userForm({ first: true, title: 'Bienvenido a EndoInforme', sub: 'Crea tu usuario para que tu nombre y tu firma aparezcan en los informes.' });
}
// selector de usuario en la barra superior
function chip() {
  var spots = [[document.querySelector('.top .tb'), 'usrchip'], [document.querySelector('#home .hcorner') || document.querySelector('#home .hin'), 'usrchip usrhome']];
  var p = active();
  spots.forEach(function (sp) {
    var host = sp[0]; if (!host) return;
    var c = host.querySelector(':scope > .usrchip');
    // barra superior: solo con usuario creado ("Crear mi usuario" queda en el inicio y en Ajustes)
    if (!p && sp[1] === 'usrchip') { if (c) c.remove(); return; }
    if (!c) { c = mk('button', sp[1]); c.type = 'button'; c.onclick = function (e) { e.stopPropagation(); menu(c); }; host.insertBefore(c, host.firstChild); }
    c.title = p ? 'Usuario: ' + (p.nombre || 'Sin nombre') + ' · cambiar o añadir usuario' : 'Crear mi usuario';
    var html = p ? '<i>' + esc2(initials(p.nombre)) + '</i><span>' + esc2(p.nombre || 'Sin nombre') + '</span><b>▾</b>' : '<i>+</i><span>Mi usuario</span>';
    if (c._html !== html) { c.innerHTML = html; c._html = html; }
  });
}
function menu(anchor) {
  var old = document.querySelector('.usrmenu'); if (old) { old.remove(); return; }
  if (!store.list.length) return addUser();
  var m = mk('div', 'usrmenu'); m.setAttribute('role', 'menu');
  store.list.forEach(function (x) {
    var b = mk('button', 'usrit' + (active() && x.id === active().id ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'menuitem');
    b.innerHTML = '<i>' + esc2(initials(x.nombre)) + '</i><span><b>' + esc2(x.nombre || 'Sin nombre') + '</b><small>' + esc2(x.esp || '') + '</small></span>';
    b.onclick = function () { m.remove(); var go = function () { store.active = x.id; syncFirma(); chip(); toast('Usuario: ' + (x.nombre || 'Sin nombre')); }; if (x.id !== store.active && window.EndoAcceso) window.EndoAcceso.cambiarA(x.id, go); else go(); };
    m.appendChild(b);
  });
  var sep = mk('div', 'usrsep'); m.appendChild(sep);
  var Nb = window.EndoNube, vis = Nb && Nb.visita && Nb.visita();
  if (Nb && Nb.activa && (vis || !Nb.activa())) { var nb = mk('button', 'usrit act', vis ? 'Cerrar mi sesión en este box' : 'Entrar con mi cuenta'); nb.type = 'button'; nb.onclick = function () { m.remove(); if (vis) Nb.salir(); else Nb.entrar(); }; m.appendChild(nb); }
  var a = mk('button', 'usrit act', '+ Añadir usuario'); a.hidden = !!vis; a.type = 'button'; a.onclick = function () { m.remove(); addUser(); }; m.appendChild(a);
  var e = mk('button', 'usrit act', 'Editar mi usuario y firma'); e.type = 'button'; e.onclick = function () { m.remove(); openPerfil(); }; m.appendChild(e);
  document.body.appendChild(m);
  var r = anchor.getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 268)) + 'px';
  setTimeout(function () { document.addEventListener('mousedown', function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('mousedown', off); } }); }, 0);
}
new MutationObserver(function () { var t = document.querySelector('.top .tb'), h = document.querySelector('#home .hcorner') || document.querySelector('#home .hin'); if ((t && active() && !t.querySelector(':scope > .usrchip')) || (h && !h.querySelector(':scope > .usrchip'))) chip(); }).observe(document.body, { childList: true, subtree: true });
chip();
// primer ingreso: después de la clave (si está bloqueada) o de inmediato
if (document.querySelector('.acclock')) document.addEventListener('endo:desbloqueo', function () { setTimeout(firstRun, 350); }, { once: true });
else setTimeout(firstRun, 400);
window.EndoPerfil = { setActive: function (id) { if (store.list.some(function (x) { return x.id === id; })) { store.active = id; syncFirma(); chip(); } }, addUser: addUser, firstRun: firstRun, active: function () { var p = active(); return p ? { nombre: p.nombre, esp: p.esp, reg: p.reg, firma: !!p.firma } : null; }, list: function () { return store.list.map(function (x) { return x.nombre; }); } };
