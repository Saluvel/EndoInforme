/* ===== torre.js — Fotos directo desde la torre (v1.2.53) =====
   Con una tarjeta capturadora HDMI/SDI → USB (se ve como una «cámara» más del computador) la app muestra la imagen
   de la torre en vivo y toma la foto con un clic, con la tecla F8 o con un pedal USB (cualquier pedal que «escriba»
   una tecla: se aprende con «Usar mi pedal»). Cada captura entra a «Fotos del examen» igual que una importada.
   Recorte opcional (se recuerda): deja solo la imagen endoscópica y saca los textos de la pantalla de la torre
   (nombre, RUT, fecha) para que no queden en el informe.
   PRIVACIDAD: igual que fotos.js. El video no se graba ni sale del computador; las capturas viven solo en memoria y
   se borran con «Nuevo». Se guarda solo la preferencia (nombre del dispositivo, tecla del pedal y recorte).
   Requiere contexto seguro (https, app de escritorio o localhost) y permiso de cámara (Safari 15+ / Chrome). */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KPREF = 'endoinforme.v1.torre';
function lsG(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
var PREF = Object.assign({ dev: '', key: 'F8', keyLabel: 'F8', crop: null }, (function (x) { return x && typeof x === 'object' ? x : {}; })(lsG(KPREF, {})));
function save() { lsS(KPREF, PREF); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm ' + cls, txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function pad(n) { return ('00' + n).slice(-3); }

var T = null; // { ov, video, sel, stream, n, learn, cropping, thumbs }
var seq = 0;

function stopStream() { if (T && T.stream) { T.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } }); T.stream = null; } }
function listDevs() {
  return navigator.mediaDevices.enumerateDevices().then(function (L) { return L.filter(function (d) { return d.kind === 'videoinput'; }); }, function () { return []; });
}
// capturadoras típicas (Elgato, AVerMedia, Magewell, «USB Video», «HDMI»…) antes que la cámara del notebook
function guess(L) {
  var pref = L.filter(function (d) { return PREF.dev && d.label === PREF.dev; })[0]; if (pref) return pref;
  var cap = L.filter(function (d) { return /captur|hdmi|sdi|elgato|avermedia|magewell|usb video|uvc|cam link|video capture|ezcap|epiphan/i.test(d.label || ''); })[0];
  if (cap) return cap;
  var notFace = L.filter(function (d) { return !/facetime|integrated|built.?in|integrada|webcam/i.test(d.label || ''); })[0];
  return notFace || L[0] || null;
}
function startDev(id) {
  stopStream();
  var c = { video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: false };
  if (id) c.video.deviceId = { exact: id };
  T.msg.textContent = 'Conectando con la torre…'; T.msg.hidden = false;
  return navigator.mediaDevices.getUserMedia(c).then(function (s) {
    if (!T) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
    T.stream = s; T.video.srcObject = s;
    var p = T.video.play(); if (p && p.catch) p.catch(function () { });
    var tr = s.getVideoTracks()[0], lab = tr ? tr.label : '';
    if (lab) { PREF.dev = lab; save(); }
    T.msg.hidden = true;
    return fillSel(tr && tr.getSettings ? tr.getSettings().deviceId : '');
  }, function (e) {
    var n = e && e.name;
    T.msg.textContent = n === 'NotAllowedError' ? 'Sin permiso para la cámara: permítelo en el navegador (o en Ajustes del sistema → Privacidad → Cámara) y vuelve a abrir.'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No se encontró la capturadora. Conéctala por USB y elige el dispositivo arriba.'
      : n === 'NotReadableError' ? 'La capturadora está ocupada por otro programa (cierra el visor de la torre u OBS) y vuelve a intentar.'
      : 'No se pudo abrir el video (' + (n || 'error') + ').';
    T.msg.hidden = false;
    return fillSel('');
  });
}
function fillSel(cur) {
  return listDevs().then(function (L) {
    if (!T) return;
    var s = T.sel; s.innerHTML = '';
    if (!L.length) { var o0 = mk('option', null, 'Sin dispositivos de video'); o0.value = ''; s.appendChild(o0); s.disabled = true; return; }
    s.disabled = false;
    L.forEach(function (d, i) { var o = mk('option', null, d.label || ('Dispositivo de video ' + (i + 1))); o.value = d.deviceId; s.appendChild(o); });
    if (cur) s.value = cur;
  });
}

// ---------- captura ----------
function grab() {
  if (!T || !T.stream) { toast('Primero conecta la torre'); return; }
  var v = T.video, W = v.videoWidth, H = v.videoHeight; if (!W || !H) { toast('Aún no llega imagen de la torre'); return; }
  var cr = PREF.crop, sx = 0, sy = 0, sw = W, sh = H;
  if (cr) { sx = Math.round(cr.x * W); sy = Math.round(cr.y * H); sw = Math.max(16, Math.round(cr.w * W)); sh = Math.max(16, Math.round(cr.h * H)); }
  var c = document.createElement('canvas'); c.width = sw; c.height = sh;
  c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, sw, sh);
  flash();
  c.toBlob(function (b) {
    if (!b) { toast('No se pudo tomar la foto'); return; }
    var n = ++seq, name = 'Torre ' + pad(n) + '.jpg', f;
    try { f = new File([b], name, { type: 'image/jpeg', lastModified: Date.now() }); } catch (e) { f = b; f.name = name; }
    var F = U.fotos; if (!F) return;
    if (F.setOn) try { F.setOn(true); } catch (e) { }
    F.importFiles([f], { open: false });
    T && (T.n.textContent = String(n));
    addThumb(c);
  }, 'image/jpeg', 0.92);
}
function flash() {
  if (!T) return; var f = T.flash; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function addThumb(c) {
  if (!T) return;
  var t = document.createElement('canvas'), k = 96 / Math.max(c.width, c.height); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  T.thumbs.insertBefore(t, T.thumbs.firstChild);
  while (T.thumbs.children.length > 6) T.thumbs.removeChild(T.thumbs.lastChild);
}

// ---------- tecla / pedal ----------
function keyName(e) { return e.code || e.key; }
function onKey(e) {
  if (!T) return;
  if (T.learn) {
    if (e.key === 'Escape') { T.learn = false; drawKey(); e.preventDefault(); e.stopPropagation(); return; }
    if (/^(Shift|Control|Alt|Meta)/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    PREF.key = keyName(e); PREF.keyLabel = e.key && e.key.length === 1 ? e.key.toUpperCase() : (e.key || e.code); save();
    T.learn = false; drawKey(); toast('Listo: ' + PREF.keyLabel + ' toma la foto'); return;
  }
  if (e.key === 'Escape' && T.cropping) { endCrop(false); e.preventDefault(); return; }
  if (keyName(e) !== PREF.key && e.key !== PREF.key) return;
  var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  // al escribir solo se respetan las teclas que no escriben texto (F1-F24, pedal); una letra se deja pasar
  if (typing && !/^F\d+$|^Media|^Audio|^Launch|^Browser/.test(e.key)) return;
  if (e.repeat) { e.preventDefault(); return; }
  e.preventDefault(); e.stopPropagation(); grab();
}
function drawKey() { if (!T) return; T.kb.textContent = T.learn ? 'Pisa el pedal o la tecla…' : 'Tecla: ' + PREF.keyLabel; T.kb.classList.toggle('learn', !!T.learn); T.capb.title = 'Tomar foto (' + PREF.keyLabel + ')'; T.capk.textContent = PREF.keyLabel; }

// ---------- recorte ----------
function drawCrop() {
  if (!T) return; var r = T.cropBox, c = PREF.crop;
  T.cropTag.textContent = c ? 'Recorte activo' : 'Sin recorte';
  if (!c || T.cropping) { r.hidden = !T.cropping; return; }
  r.hidden = false; place(r, c);
}
function place(r, c) { var b = vidRect(); r.style.left = (b.x + c.x * b.w) + 'px'; r.style.top = (b.y + c.y * b.h) + 'px'; r.style.width = (c.w * b.w) + 'px'; r.style.height = (c.h * b.h) + 'px'; }
// rectángulo visible del video dentro de su caja (object-fit: contain)
function vidRect() {
  var v = T.video, bw = v.clientWidth, bh = v.clientHeight, W = v.videoWidth || 16, H = v.videoHeight || 9, k = Math.min(bw / W, bh / H);
  var w = W * k, h = H * k; return { x: v.offsetLeft + (bw - w) / 2, y: v.offsetTop + (bh - h) / 2, w: w, h: h };
}
function startCrop() {
  if (!T || !T.stream) { toast('Primero conecta la torre'); return; }
  T.cropping = true; T.stage.classList.add('cropping'); T.cropBox.hidden = true; T.cropHint.hidden = false; drawCrop();
}
function endCrop(keep) { if (!T) return; T.cropping = false; T.stage.classList.remove('cropping'); T.cropHint.hidden = true; if (!keep) drawCrop(); }
function bindCrop() {
  var st = T.stage, a = null;
  st.addEventListener('pointerdown', function (e) {
    if (!T.cropping) return; e.preventDefault();
    var b = vidRect(), r = st.getBoundingClientRect();
    a = { b: b, x0: Math.min(Math.max(e.clientX - r.left - b.x, 0), b.w), y0: Math.min(Math.max(e.clientY - r.top - b.y, 0), b.h), r: r };
    try { st.setPointerCapture(e.pointerId); } catch (x) { }
  });
  st.addEventListener('pointermove', function (e) {
    if (!a) return;
    var x = Math.min(Math.max(e.clientX - a.r.left - a.b.x, 0), a.b.w), y = Math.min(Math.max(e.clientY - a.r.top - a.b.y, 0), a.b.h);
    var c = { x: Math.min(x, a.x0) / a.b.w, y: Math.min(y, a.y0) / a.b.h, w: Math.abs(x - a.x0) / a.b.w, h: Math.abs(y - a.y0) / a.b.h };
    a.c = c; T.cropBox.hidden = false; place(T.cropBox, c);
  });
  st.addEventListener('pointerup', function () {
    if (!a) return; var c = a.c; a = null;
    if (!c || c.w < 0.08 || c.h < 0.08) { endCrop(false); toast('Recorte muy pequeño: no se cambió'); return; }
    PREF.crop = c; save(); endCrop(true); drawCrop(); toast('Recorte guardado: las próximas fotos salen solo con la imagen endoscópica');
  });
}

// ---------- panel ----------
function open() {
  try { if (U.fotos && document.querySelector('.fotov')) U.fotos.close(); } catch (e) { } // la torre flota sobre el informe
  if (T) { T.ov.classList.remove('min'); return; }
  if (!supported()) { toast('Este navegador no permite usar la capturadora. Usa la app de escritorio, Chrome o Safari actualizados.', 6000); return; }
  if (window.isSecureContext === false) { toast('Para ver la torre abre EndoInforme desde la app de escritorio o desde la web (https), no como archivo suelto.', 7000); return; }
  var ov = mk('div', 'trov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Torre en vivo');
  var hd = mk('div', 'trhd');
  hd.appendChild(mk('b', null, 'Torre en vivo'));
  var sel = mk('select', 'trsel'); sel.setAttribute('aria-label', 'Dispositivo de video'); sel.addEventListener('change', function () { startDev(sel.value).then(drawCrop); });
  hd.appendChild(sel);
  hd.appendChild(mk('span', 'sp'));
  var bMin = btn('ghost', '–', 'Achicar (sigue capturando con la tecla)', function () { ov.classList.toggle('min'); }); hd.appendChild(bMin);
  hd.appendChild(btn('ghost', '✕', 'Cerrar la torre (las fotos quedan en «Fotos del examen»)', close));
  var stage = mk('div', 'trstage'), video = mk('video'); video.muted = true; video.setAttribute('playsinline', ''); video.autoplay = true;
  var msg = mk('div', 'trmsg'); msg.hidden = true;
  var fl = mk('div', 'trflash'), cropBox = mk('div', 'trcrop'), cropHint = mk('div', 'trchint', 'Arrastra sobre la imagen endoscópica para recortar · Esc cancela'); cropBox.hidden = true; cropHint.hidden = true;
  stage.appendChild(video); stage.appendChild(cropBox); stage.appendChild(fl); stage.appendChild(msg); stage.appendChild(cropHint);
  video.addEventListener('loadedmetadata', function () { setTimeout(drawCrop, 30); });
  var bar = mk('div', 'trbar');
  var cap = btn('primary trcap', '', '', grab); cap.innerHTML = '<span>📸 Tomar foto</span> <kbd></kbd>';
  bar.appendChild(cap);
  var cnt = mk('span', 'trcnt'); var n = mk('b', null, '0'); cnt.appendChild(n); cnt.appendChild(document.createTextNode(' en esta sesión')); bar.appendChild(cnt);
  bar.appendChild(mk('span', 'sp'));
  var kb = btn('ghost trkey', '', 'Enseñar la tecla del pedal: pulsa y luego pisa el pedal (o la tecla que quieras)', function () { T.learn = true; drawKey(); });
  bar.appendChild(kb);
  var cropTag = mk('span', 'trctag');
  var bCrop = btn('ghost', '✂ Recortar', 'Dejar solo la imagen endoscópica (sin el nombre ni los datos que muestra la torre)', startCrop);
  var bNoCrop = btn('ghost', 'Sin recorte', 'Usar la imagen completa', function () { PREF.crop = null; save(); drawCrop(); });
  bar.appendChild(bCrop); bar.appendChild(bNoCrop); bar.appendChild(cropTag);
  var thumbs = mk('div', 'trthumbs');
  var ft = mk('div', 'trft');
  ft.appendChild(mk('span', 'trlock', '🔒 El video no se graba ni sale del computador. Las fotos viven solo en esta ventana.'));
  ft.appendChild(btn('', 'Ver fotos', 'Abrir «Fotos del examen» para elegir, ordenar y etiquetar', function () { ov.classList.add('min'); try { U.fotos.open(); } catch (e) { } }));
  ov.appendChild(hd); ov.appendChild(stage); ov.appendChild(bar); ov.appendChild(thumbs); ov.appendChild(ft);
  document.body.appendChild(ov);
  T = { ov: ov, video: video, sel: sel, msg: msg, flash: fl, n: n, kb: kb, capb: cap, capk: cap.querySelector('kbd'), stage: stage, cropBox: cropBox, cropHint: cropHint, cropTag: cropTag, thumbs: thumbs, learn: false, cropping: false };
  bindCrop(); drawKey(); drawCrop();
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', drawCrop);
  // primero se pide permiso con cualquier cámara (sin permiso no hay nombres de dispositivos), luego se elige la capturadora
  var first = PREF.dev ? listDevs().then(function (L) { var g = guess(L); return startDev(g && g.label ? g.deviceId : ''); }) : startDev('');
  first.then(function () {
    if (!T || PREF.dev) return;
    return listDevs().then(function (L) { var g = guess(L), cur = T.stream && T.stream.getVideoTracks()[0]; if (g && cur && g.label && g.label !== cur.label) return startDev(g.deviceId); });
  }).then(drawCrop);
}
function close() {
  if (!T) return; stopStream();
  window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', drawCrop);
  T.ov.remove(); T = null;
}
document.addEventListener('endo:newreport', function () { seq = 0; if (T) { T.n.textContent = '0'; T.thumbs.innerHTML = ''; } });

// ---------- puntos de entrada: «Fotos del examen» (cabecera y estado vacío) y buscador ----------
function inject() {
  var hd = document.querySelector('.fotov .fohd');
  if (hd && !hd.querySelector('.trbtn')) {
    var b = btn('trbtn', '🎥 Torre en vivo', 'Ver la torre por la capturadora (HDMI/SDI → USB) y tomar fotos con un clic, F8 o el pedal', open);
    var add = hd.querySelector('.btn.primary'); hd.insertBefore(b, add ? add.nextSibling : null);
  }
  var ea = document.querySelector('.fotov .foeact');
  if (ea && !ea.querySelector('.trbtn')) ea.appendChild(btn('trbtn', '🎥 Torre en vivo', 'Tomar las fotos directo desde la torre', open));
}
try { new MutationObserver(inject).observe(document.body, { childList: true, subtree: false }); } catch (e) { }
document.addEventListener('click', function () { setTimeout(inject, 0); }, true);
window.EndoUI.torre = { open: open, close: close, capture: grab, isOpen: function () { return !!T; } };
