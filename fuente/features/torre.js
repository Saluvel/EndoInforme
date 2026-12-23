/* ===== torre.js — Fotos directo desde la torre (v1.2.53) =====
   Con una tarjeta capturadora HDMI/SDI → USB (se ve como una «cámara» más del computador) la app muestra la imagen
   de la torre en vivo y toma la foto con un clic, con la tecla F8 o con un pedal USB (cualquier pedal que «escriba»
   una tecla: se aprende con «Usar mi pedal»). Cada captura entra a «Fotos del examen» igual que una importada.
   Recorte opcional (se recuerda): deja solo la imagen endoscópica y saca los textos de la pantalla de la torre
   (nombre, RUT, fecha) para que no queden en el informe.
   PRIVACIDAD: igual que fotos.js. El video no se graba ni sale del computador; las capturas viven solo en memoria y
   se borran con «Nuevo». Se guarda solo la preferencia (nombre del dispositivo, tecla del pedal y recorte).
   Sin capturadora: «Ventana del computador» toma la imagen de un programa que ya muestre la torre (getDisplayMedia).
   «Foto al congelar»: si la imagen estaba en movimiento y queda quieta (el médico congela), se toma la foto sola.
   Si la capturadora se desconecta, vuelve sola al enchufarla. Modo sala (sala.js) aloja este mismo panel: open(host).
   Requiere contexto seguro (https, app de escritorio o localhost) y permiso de cámara (Safari 15+ / Chrome). */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KPREF = 'endoinforme.v1.torre';
function lsG(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
var PREF = Object.assign({ dev: '', key: 'F8', keyLabel: 'F8', crop: null, cropWin: null, freeze: false }, (function (x) { return x && typeof x === 'object' ? x : {}; })(lsG(KPREF, {})));
function save() { lsS(KPREF, PREF); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm ' + cls, txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
function canWin() { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !/iPhone|iPad|Android/i.test(navigator.userAgent); }
// el recorte de la capturadora y el de una ventana se recuerdan por separado
function getCrop() { return T && T.win ? PREF.cropWin : PREF.crop; }
function setCrop(c) { if (T && T.win) PREF.cropWin = c; else PREF.crop = c; save(); }
function pad(n) { return ('00' + n).slice(-3); }

var T = null; // { ov, video, sel, stream, n, learn, cropping, thumbs }
var seq = 0;

function stopStream() { if (T && T.stream) { T.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } }); T.stream = null; } }
function listDevs() {
  return navigator.mediaDevices.enumerateDevices().then(function (L) { return L.filter(function (d) { return d.kind === 'videoinput'; }); }, function () { return []; });
}
// capturadoras típicas (Elgato, AVerMedia, Magewell, «USB Video», «HDMI»…) antes que la cámara del notebook
var CAPRE = /captur|hdmi|sdi|elgato|avermedia|magewell|usb video|uvc|cam link|ezcap|epiphan/i;
function guess(L) {
  var pref = L.filter(function (d) { return PREF.dev && d.label === PREF.dev; })[0]; if (pref) return pref;
  var cap = L.filter(function (d) { return CAPRE.test(d.label || ''); })[0];
  if (cap) return cap;
  var notFace = L.filter(function (d) { return !/facetime|integrated|built.?in|integrada|webcam/i.test(d.label || ''); })[0];
  return notFace || L[0] || null;
}
function say(txt, acts) {
  if (!T) return; T.msg.innerHTML = ''; T.msg.hidden = !txt; if (!txt) return;
  T.msg.appendChild(mk('span', null, txt));
  if (acts) { var w = mk('div', 'tracts'); if (acts.retry) w.appendChild(btn('', 'Reintentar', 'Buscar la capturadora de nuevo', function () { startDev('').then(drawCrop); })); if (canWin()) w.appendChild(btn('', 'Usar una ventana del computador', 'Si ya ves la torre en otro programa de este computador', startWin)); T.msg.appendChild(w); }
}
function attach(s, win) {
  if (!T) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
  stopStream(); T.stream = s; T.win = !!win; T.sig = null; T.video.srcObject = s;
  var p = T.video.play(); if (p && p.catch) p.catch(function () { });
  var tr = s.getVideoTracks()[0];
  if (tr) tr.addEventListener('ended', function () { // cable suelto o ventana cerrada
    if (!T || T.stream !== s) return; T.stream = null;
    say(T.win ? 'Se cerró la ventana que mostraba la torre.' : 'Se desconectó la capturadora. Vuelve sola al enchufarla.', { retry: 1 });
  });
  say(''); return tr;
}
function startDev(id) {
  stopStream(); if (T.win) T.win = false;
  var c = { video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: false };
  if (id) c.video.deviceId = { exact: id };
  say('Conectando con la torre…');
  return navigator.mediaDevices.getUserMedia(c).then(function (s) {
    var tr = attach(s, false); if (!T) return;
    if (tr && tr.label) { PREF.dev = tr.label; PREF.win = false; save(); }
    return fillSel(tr && tr.getSettings ? tr.getSettings().deviceId : '');
  }, function (e) {
    if (!T) return; var n = e && e.name;
    say(n === 'NotAllowedError' ? 'Sin permiso para la cámara: permítelo en el navegador (o en Ajustes del sistema → Privacidad → Cámara) y vuelve a abrir.'
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No se encontró una capturadora. Enchúfala por USB y se conecta sola.'
      : n === 'NotReadableError' ? 'La capturadora está ocupada por otro programa (cierra el visor de la torre u OBS) y vuelve a intentar.'
      : 'No se pudo abrir el video (' + (n || 'error') + ').', { retry: 1 });
    return fillSel('');
  });
}
// imagen de otra ventana de este computador (visor de la torre, programa del hospital): el navegador pide elegirla cada vez
function startWin() {
  if (!canWin()) { toast('Este navegador no permite tomar la imagen de otra ventana'); return Promise.resolve(); }
  // al elegirla, el navegador trae esa ventana al frente y tapa el informe: se pide que EndoInforme siga adelante
  var o = { video: { frameRate: { ideal: 15 } }, audio: false }, cc = null; try { if (window.CaptureController) { cc = new CaptureController(); if (cc.setFocusBehavior) o.controller = cc; } } catch (e) { }
  return navigator.mediaDevices.getDisplayMedia(o).then(function (s) {
    if (o.controller) try { cc.setFocusBehavior('focus-capturing-application'); } catch (e) { try { cc.setFocusBehavior('no-focus-change'); } catch (e2) { } }
    attach(s, true); if (!T) return; PREF.win = true; save(); drawCrop();
    if (!PREF.cropWin) toast('Conectado. Recorta la imagen endoscópica para que no salga el nombre del paciente en las fotos', 6000);
    return fillSel(WIN);
  }, function (e) {
    if (!T) return; if (T.stream) return fillSel(T.win ? WIN : ''); say(e && e.name === 'NotAllowedError' ? 'No elegiste una ventana, o falta el permiso de grabación de pantalla.' : 'No se pudo tomar la imagen de la ventana.', { retry: 1 }); return fillSel('');
  });
}
var WIN = '__ventana';
// se enchufó una capturadora mientras el panel espera imagen: conectar sola
function onDevs() {
  if (!T || T.stream || T.busy) return;
  listDevs().then(function (L) { if (!T || T.stream || T.busy) return; var g = L.filter(function (d) { return PREF.dev && d.label === PREF.dev; })[0]; if (!g) { g = guess(L); if (!g || !CAPRE.test(g.label || '')) return fillSel(''); } T.busy = true; return startDev(g.deviceId).then(function () { if (T) { T.busy = false; drawCrop(); } }); });
}
// ---------- señal: imagen negra y foto al congelar ----------
// 5 veces por segundo se compara una miniatura en grises (dentro del recorte) con la anterior. No se guarda nada.
function watchSig() {
  if (!T || !T.stream) return; var v = T.video; if (!v.videoWidth) return;
  var W = 48, H = 27, c = T.sc || (T.sc = document.createElement('canvas')), k = getCrop() || { x: 0, y: 0, w: 1, h: 1 }; c.width = W; c.height = H;
  var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(v, k.x * v.videoWidth, k.y * v.videoHeight, k.w * v.videoWidth, k.h * v.videoHeight, 0, 0, W, H);
  var d = x.getImageData(0, 0, W, H).data, n = W * H, g = new Float32Array(n), sum = 0, dif = 0, S = T.sig || (T.sig = { g: null, dark: 0, live: 0, still: 0 });
  for (var i = 0; i < n; i++) { g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; sum += g[i]; if (S.g) dif += Math.abs(g[i] - S.g[i]); }
  var had = !!S.g; S.g = g; sum /= n; dif /= n; if (!had) return;
  S.dark = sum < 5 ? S.dark + 1 : 0;
  if (S.dark === 15) { S.msg = 1; T.warn.textContent = 'Llega señal, pero la imagen está negra: revisa el cable o la salida de video de la torre'; T.warn.hidden = false; } else if (!S.dark && S.msg) { S.msg = 0; T.warn.hidden = true; }
  if (dif > 1.6) { S.live = Math.min(S.live + 1, 9); S.still = 0; if (S.live >= 4) S.shot = false; }
  else if (dif < .6) { S.still++; if (S.still === 4) { if (PREF.freeze && S.live >= 4 && !S.shot && sum >= 12 && !T.cropping) { S.shot = true; grab(); } S.live = 0; } }
  else S.still = 0;
}
function fillSel(cur) {
  return listDevs().then(function (L) {
    if (!T) return;
    var s = T.sel; s.innerHTML = '';
    if (!L.length || !T.stream) { var o0 = mk('option', null, L.length ? 'Elegir…' : 'Sin capturadora'); o0.value = ''; s.appendChild(o0); }
    L.forEach(function (d, i) { var o = mk('option', null, d.label || ('Dispositivo de video ' + (i + 1))); o.value = d.deviceId; s.appendChild(o); });
    if (canWin()) { var ow = mk('option', null, 'Ventana del computador…'); ow.value = WIN; s.appendChild(ow); }
    s.value = T.win && T.stream ? WIN : cur || '';
    if (T.stream && !s.value) Array.prototype.forEach.call(s.options, function (o) { if (o.textContent === PREF.dev) o.selected = true; });
  });
}

// ---------- captura ----------
function grab() {
  if (!T || !T.stream) { toast('Primero conecta la torre'); return; }
  var v = T.video, W = v.videoWidth, H = v.videoHeight; if (!W || !H) { toast('Aún no llega imagen de la torre'); return; }
  var cr = getCrop(), sx = 0, sy = 0, sw = W, sh = H;
  if (cr) { sx = Math.round(cr.x * W); sy = Math.round(cr.y * H); sw = Math.max(16, Math.round(cr.w * W)); sh = Math.max(16, Math.round(cr.h * H)); }
  var c = document.createElement('canvas'); c.width = sw; c.height = sh;
  c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, sw, sh);
  var lab = API.label ? API.label() : null; // Modo sala: segmento en que está el médico
  flash();
  c.toBlob(function (b) {
    if (!b) { toast('No se pudo tomar la foto'); return; }
    var n = ++seq, name = 'Torre ' + pad(n) + '.jpg', f;
    try { f = new File([b], name, { type: 'image/jpeg', lastModified: Date.now() }); } catch (e) { f = b; f.name = name; }
    var F = U.fotos; if (!F) return;
    if (F.setOn) try { F.setOn(true); } catch (e) { }
    var th = addThumb(c, lab && lab.short);
    F.importFiles([f], { open: false, quiet: !!lab, site: lab && lab.site, txt: lab && lab.txt }).then(function (L) { if (th && L && L[0]) linkThumb(th, L[0].id); });
    if (T) T.n.textContent = String(n);
    try { document.dispatchEvent(new CustomEvent('endo:torrefoto')); } catch (e) { }
  }, 'image/jpeg', 0.92);
}
function flash() {
  if (!T) return; var f = T.flash; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}
function addThumb(c, cap) {
  if (!T) return;
  var t = document.createElement('canvas'), k = 200 / Math.max(c.width, c.height); t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
  t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  var fg = mk('figure'); fg.appendChild(t); if (cap) fg.appendChild(mk('figcaption', null, cap));
  T.thumbs.insertBefore(fg, T.thumbs.firstChild);
  while (T.thumbs.children.length > 6) T.thumbs.removeChild(T.thumbs.lastChild);
  return fg;
}
// cada miniatura abre la foto en el editor (sin cortar el video) y se actualiza con lo editado
function linkThumb(fg, id) {
  if (!U.fotoed) return; fg.setAttribute('data-id', id); fg.tabIndex = 0; fg.setAttribute('role', 'button'); fg.title = 'Editar esta foto'; fg.setAttribute('aria-label', 'Editar esta foto');
  var go = function () { U.fotoed.open(id); }; fg.addEventListener('click', go); fg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } });
}
document.addEventListener('endo:fotolista', function (e) {
  var p = e.detail, fg = T && p && T.thumbs.querySelector('figure[data-id="' + p.id + '"]'); if (!fg || !p.turl) return;
  var im = new Image(); im.onload = function () { var c = fg.querySelector('canvas'), k = 200 / Math.max(im.width, im.height); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); }; im.src = p.turl;
});

// ---------- tecla / pedal ----------
function keyName(e) { return e.code || e.key; }
function onKey(e) {
  if (!T) return;
  if (T.learn && !(U.fotoed && U.fotoed.isOpen())) {
    if (e.key === 'Escape') { T.learn = false; drawKey(); e.preventDefault(); e.stopPropagation(); return; }
    if (/^(Shift|Control|Alt|Meta)/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    PREF.key = keyName(e); PREF.keyLabel = e.key && e.key.length === 1 ? e.key.toUpperCase() : (e.key || e.code); save();
    T.learn = false; drawKey(); toast('Listo: ' + PREF.keyLabel + ' toma la foto'); return;
  }
  if (e.key === 'Escape' && T.cropping) { endCrop(false); e.preventDefault(); e.stopPropagation(); return; }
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
  if (!T) return; var r = T.cropBox, c = getCrop();
  T.cropTag.textContent = c ? 'Recorte activo' : 'Sin recorte: revisa que no salga el nombre';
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
    setCrop(c); endCrop(true); drawCrop(); toast('Recorte guardado: las próximas fotos salen solo con la imagen endoscópica');
  });
}

// ---------- panel ----------
function open(host, win) {
  win = win === true;
  host = host && host.nodeType === 1 ? host : null;
  try { if (U.fotos && document.querySelector('.fotov')) U.fotos.close(); } catch (e) { } // la torre flota sobre el informe
  if (T) { T.ov.classList.remove('min'); if (host && T.ov.parentNode !== host) { host.appendChild(T.ov); T.video.play().catch(function () { }); setTimeout(drawCrop, 30); } if (win) startWin(); return true; }
  if (!supported()) { toast('Este navegador no permite usar la capturadora. Usa la app de escritorio, Chrome o Safari actualizados.', 6000); return false; }
  if (window.isSecureContext === false) { toast('Para ver la torre abre EndoInforme desde la app de escritorio o desde la web (https), no como archivo suelto.', 7000); return false; }
  var ov = mk('div', 'trov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Torre en vivo');
  var hd = mk('div', 'trhd');
  hd.appendChild(mk('b', null, 'Torre en vivo'));
  var sel = mk('select', 'trsel'); sel.setAttribute('aria-label', 'Dispositivo de video'); sel.addEventListener('change', function () { var go = sel.value === WIN ? startWin() : sel.value ? startDev(sel.value) : null; if (go) go.then(drawCrop); });
  hd.appendChild(sel);
  hd.appendChild(mk('span', 'sp'));
  var bMin = btn('ghost', '–', 'Achicar (sigue capturando con la tecla)', function () { ov.classList.toggle('min'); }); hd.appendChild(bMin);
  hd.appendChild(btn('ghost', '✕', 'Cerrar la torre (las fotos quedan en «Fotos del examen»)', close));
  var stage = mk('div', 'trstage'), video = mk('video'); video.muted = true; video.setAttribute('playsinline', ''); video.autoplay = true;
  var msg = mk('div', 'trmsg'); msg.hidden = true;
  var fl = mk('div', 'trflash'), cropBox = mk('div', 'trcrop'), cropHint = mk('div', 'trchint', 'Arrastra sobre la imagen endoscópica para recortar · Esc cancela'); cropBox.hidden = true; cropHint.hidden = true;
  stage.appendChild(video); stage.appendChild(cropBox); stage.appendChild(fl); stage.appendChild(msg); stage.appendChild(cropHint);
  var warn = mk('div', 'trwarn'); warn.hidden = true; stage.appendChild(warn);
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
  var bNoCrop = btn('ghost', 'Imagen completa', 'Quitar el recorte', function () { setCrop(null); drawCrop(); });
  bar.appendChild(bCrop); bar.appendChild(bNoCrop); bar.appendChild(cropTag);
  var fz = mk('label', 'trfz'); fz.title = 'Cuando congelas la imagen en la torre, la foto se toma sola'; var fzc = mk('input'); fzc.type = 'checkbox'; fzc.checked = !!PREF.freeze; fzc.addEventListener('change', function () { PREF.freeze = fzc.checked; save(); }); fz.appendChild(fzc); fz.appendChild(mk('span', null, 'Foto al congelar')); bar.insertBefore(fz, kb);
  var thumbs = mk('div', 'trthumbs');
  var ft = mk('div', 'trft');
  ft.appendChild(mk('span', 'trlock', '🔒 El video no se graba ni sale del computador. Las fotos viven solo en esta ventana.'));
  ft.appendChild(btn('', 'Ver fotos', 'Abrir «Fotos del examen» para elegir, ordenar y etiquetar', function () { ov.classList.add('min'); try { U.fotos.open(); } catch (e) { } }));
  ov.appendChild(hd); ov.appendChild(stage); ov.appendChild(bar); ov.appendChild(thumbs); ov.appendChild(ft);
  (host || document.body).appendChild(ov);
  T = { warn: warn, ov: ov, video: video, sel: sel, msg: msg, flash: fl, n: n, kb: kb, capb: cap, capk: cap.querySelector('kbd'), stage: stage, cropBox: cropBox, cropHint: cropHint, cropTag: cropTag, thumbs: thumbs, learn: false, cropping: false };
  bindCrop(); drawKey(); drawCrop();
  T.sigT = setInterval(function () { try { watchSig(); } catch (e) { } }, 200); T.busy = true;
  try { navigator.mediaDevices.addEventListener('devicechange', onDevs); } catch (e) { }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', drawCrop);
  // primero se pide permiso con cualquier cámara (sin permiso no hay nombres de dispositivos), luego se elige la capturadora
  // si la última vez la torre se vio en una ventana, se vuelve a pedir la ventana (no la cámara del computador)
  if (win || (PREF.win && canWin())) { startWin().then(function () { if (T) { T.busy = false; drawCrop(); } }); return true; }
  var first = PREF.dev ? listDevs().then(function (L) { var g = guess(L); return startDev(g && g.label ? g.deviceId : ''); }) : startDev('');
  first.then(function () {
    if (!T || PREF.dev) return;
    return listDevs().then(function (L) { var g = guess(L), cur = T.stream && T.stream.getVideoTracks()[0]; if (g && cur && g.label && g.label !== cur.label) return startDev(g.deviceId); });
  }).then(function () { if (T) { T.busy = false; drawCrop(); } });
  return true;
}
function close() {
  if (!T) return; stopStream(); clearInterval(T.sigT);
  try { navigator.mediaDevices.removeEventListener('devicechange', onDevs); } catch (e) { }
  window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', drawCrop);
  T.ov.remove(); T = null;
  try { document.dispatchEvent(new CustomEvent('endo:torrecerrada')); } catch (e) { }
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
var API = window.EndoUI.torre = { label: null, known: function () { return !!(PREF.dev || (PREF.win && canWin())); }, openWindow: function () { if (T) return startWin(); }, open: open, close: close, capture: grab, isOpen: function () { return !!T; }, isKey: function (e) { return !!T && !T.learn && (keyName(e) === PREF.key || e.key === PREF.key); } };
