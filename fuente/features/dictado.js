// Dictado por voz en los campos de texto libre (notas de sección, "Otra indicación", "Observación",
// "Describir", líneas editadas de la conclusión…). Mismo patrón que el dictado del buscador (rapido.js):
// SpeechRecognition es-CL con resultados interinos. Puntuación por voz: "punto", "coma", "punto y coma",
// "dos puntos", "punto aparte" / "nueva línea". El texto dictado dispara input/change como si se escribiera.
// APAGADO por defecto (se activa en Ajustes; se recuerda en endoinforme.v1.dictado). OJO: el reconocimiento de voz
// del navegador/sistema puede enviar el audio a servidores de Google, Apple o Microsoft; por eso se avisa al activarlo.
// La app no guarda el audio: el texto queda solo en el informe en memoria.
'use strict';
var UI = window.EndoUI;
if (!UI) return;
var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
var IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
// app de escritorio en Mac: desde v1.2.48 trae en Info.plist los permisos de micrófono y de reconocimiento de voz
// (desktop/src-tauri/Info.plist), así que el dictado ya no se bloquea ahí. Si el WebView de macOS no trae
// SpeechRecognition, igual se muestra «no disponible» (SR vacío) y el error service-not-allowed lo apaga.
var TAURI_MAC = !!window.__TAURI_INTERNALS__ && IS_MAC;
var KEY = 'endoinforme.v1.dictado';
var ON = false; try { ON = localStorage.getItem(KEY) === '1'; } catch (e) { }
var avail = !!SR;
var off = !avail || !ON; // sin soporte (Firefox, o un WebView sin SpeechRecognition) o apagado: sin botones
var NA_TXT = TAURI_MAC ? 'Dictado no disponible en la app de escritorio para Mac' : 'Dictado no disponible en este navegador';
var WARN = 'El dictado usa el reconocimiento de voz del navegador/sistema, que puede enviar el audio a servidores de Google, Apple o Microsoft. No dictes nombres ni RUT.';
var KEYTXT = IS_MAC ? '⌃M' : 'Ctrl+M'; // en Mac, Cmd+M es "Minimizar"
function isDictKey(e) { return (IS_MAC ? e.ctrlKey && !e.metaKey : e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'm'; }
function bodyCls() { try { document.body.classList.toggle('dk-on', !off); } catch (e) { } }
var MIC_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>';
// campos de texto que NO son texto libre (horas, equipo)
var SKIP_F = { h_ini: 1, h_fin: 1, equipo: 1 };
var SEL = '#ed textarea, #ed .fld[data-f] input[type=text], #ed #sec-concl input[type=text]';

function toast(m, ms) { try { UI.rapido.toast(m, ms); } catch (e) { } }
// motor premium (features/dictado-motor.js): vocabulario médico, voz en el equipo, tonos, medidor y ortografía clínica
var DM = UI.dxMotor, devSt = null;
// solo se consulta si el usuario ya eligió «Chrome en el equipo» en «Dictar examen»
try { if (DM && SR && localStorage.getItem('endoinforme.v1.dxmotor') === 'dev') DM.deviceStatus().then(function (s) { devSt = s; }); } catch (e) { }
function wantDev() { try { return localStorage.getItem('endoinforme.v1.dxmotor') === 'dev' && devSt && devSt.status === 'available'; } catch (e) { return false; } }

// ---------- puntuación por voz ----------
function punct(raw, multiline) {
  var t = ' ' + String(raw || '').replace(/\s+/g, ' ') + ' ';
  t = t.replace(/\s(punto y aparte|punto aparte|nueva l[ií]nea|nuevo p[aá]rrafo)(?=\s)/gi, multiline ? '.\n' : '. ');
  t = t.replace(/\spunto y coma(?=\s)/gi, ';');
  t = t.replace(/\sabre(?:r)? par[eé]ntesis(?=\s)/gi, ' (').replace(/\scierra(?:r)? par[eé]ntesis(?=\s)/gi, ')');
  var NOP = '(?!\\s+(?:rojos?|hemorr[aá]gicos?|blancos?|hem[aá]ticos?)\\b)'; // "puntos rojos", "punto hemorrágico": término clínico, no puntuación
  t = t.replace(new RegExp('\\sdos puntos(?=\\s)' + NOP, 'gi'), ':');
  t = t.replace(/\spunto final(?=\s)/gi, '.');
  t = t.replace(new RegExp('\\spunto(?=\\s)' + NOP, 'gi'), '.');
  t = t.replace(/\scoma(?=\s)/gi, ',');
  t = t.replace(/[ \t]+/g, ' ').replace(/ +([.,;:])/g, '$1').replace(/([.,;:])(?=[A-Za-zÁÉÍÓÚÑáéíóúñü])/g, '$1 ')
    .replace(/\( +/g, '(').replace(/ +\)/g, ')').replace(/([,;:])\s*\./g, '.').replace(/\.{2,}/g, '.').replace(/ *\n */g, '\n').replace(/^ +| +$/g, '');
  // mayúscula tras punto o salto de línea
  t = t.replace(/([.!?]\s+|\n)([a-záéíóúñü])/g, function (m, a, b) { return a + b.toUpperCase(); });
  return t;
}
function join(base, dict) {
  if (!dict) return base;
  var capital = !base.replace(/\s+$/, '') || /[.!?\n]\s*$/.test(base);
  if (capital) dict = dict.charAt(0).toUpperCase() + dict.slice(1);
  var sep = !base || /[\s\n]$/.test(base) || /^[.,;:]/.test(dict) ? '' : ' ';
  return base + sep + dict;
}
UI.dictado = { punct: punct, join: join };

// ---------- grabación (una a la vez) ----------
var cur = null; // { rec, target, btn }
function fire(t, type) { try { t.dispatchEvent(new Event(type, { bubbles: true })); } catch (e) { } }
function stop() { if (cur && cur.rec) { try { cur.rec.stop(); } catch (e) { } } }
function setBtn(b, on) { if (!b) return; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
function disableAll(keepAvail) {
  off = true; if (!keepAvail) avail = false; stop(); bodyCls();
  Array.prototype.forEach.call(document.querySelectorAll('.dk-mic'), function (b) { var t = b._dkT; if (t) { t._dk = 0; t._dkMic = null; } b.remove(); });
  Array.prototype.forEach.call(document.querySelectorAll('.dk-w'), function (w) { w.classList.add('dk-off'); });
}
// el micrófono se toma ANTES de arrancar el reconocedor y se suelta al terminar: así Chrome pide el permiso una sola vez
// (si lo pide SpeechRecognition, al dar «Permitir» el reconocedor se cerraba solo, y en archivos abiertos desde el
// disco el permiso es de una sola vez)
var held = null, holding = false;
var stopMeter = null;
function release() { if (stopMeter) { stopMeter(); stopMeter = null; } if (held) { try { held.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } } held = null; }
function start(target, btn, lang) {
  if (holding) return;
  if (cur) { var same = cur.target === target; stop(); if (same) return; }
  if (!held && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    holding = true; setBtn(btn, true);
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      holding = false; held = s;
      if (!document.body.contains(target)) { release(); setBtn(btn, false); return; }
      start(target, btn, lang);
    }, function (er) {
      holding = false; setBtn(btn, false);
      var n = String(er && er.name || er);
      toast(/NotAllowed|Permission|Security/i.test(n) ? (TAURI_MAC ? 'Micrófono bloqueado: permítelo en Ajustes del Sistema → Privacidad y seguridad → Micrófono' : 'Micrófono bloqueado: toca el candado junto a la dirección y permite el micrófono') : /NotFound|Overconstrained/i.test(n) ? 'No se encontró un micrófono conectado' : 'No se pudo abrir el micrófono', 6000);
    });
    return;
  }
  var rec;
  try { rec = new SR(); } catch (e) { toast(NA_TXT); disableAll(); return; }
  var multi = target.tagName === 'TEXTAREA', dev = wantDev();
  rec.lang = lang || (dev ? devSt.lang : 'es-CL'); rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
  if (DM) DM.configure(rec, { local: dev });
  var base = target.value || '', retried = false, me = { rec: rec, target: target, btn: btn }, done = {};
  cur = me;
  rec.onresult = function (e) {
    if (!document.body.contains(target)) { stop(); return; }
    // cada resultado del reconocedor se agrega por turno; los comandos de edición dichos solos («borra eso»,
    // «cambia 6 por 8») actúan sobre lo ya escrito y no quedan en el texto
    var full = base, stack = [];
    for (var i = 0; i < e.results.length; i++) {
      var r = e.results[i], tr = (r[0] && r[0].transcript || '').trim(); if (!tr) continue;
      if (r.isFinal && DM && DM.isDelete(tr)) { if (stack.length) full = stack.pop(); if (!done[i]) { done[i] = 1; DM.cue('cmd'); } continue; }
      var rp = r.isFinal && DM && DM.parseReplace(tr);
      if (rp) { var nx = DM.replaceLast(full, rp.from, rp.to, rp.raw); if (!done[i]) { done[i] = 1; if (nx == null) { DM.cue('err'); toast('No encontré «' + (rp.raw ? rp.raw.from : rp.from) + '» para cambiarlo'); } else DM.cue('cmd'); } if (nx != null) { stack.push(full); full = nx; } continue; }
      stack.push(full);
      var piece = punct(tr, multi); if (DM) piece = DM.clinicalText(piece);
      full = join(full, piece);
    }
    target.value = full;
    fire(target, 'input');
    if (multi && target.scrollHeight > target.clientHeight) { target.style.height = (target.scrollHeight + 2) + 'px'; }
  };
  rec.onerror = function (e) {
    var er = e && e.error;
    if (DM && DM.phraseError(er) && !retried) { retried = true; rec.onend = null; cur = null; setBtn(btn, false); start(target, btn, rec.lang); return; }
    if (er === 'language-not-supported' && rec.lang !== 'es-ES' && !retried) { retried = true; rec.onend = null; cur = null; setBtn(btn, false); start(target, btn, 'es-ES'); return; }
    if (er === 'service-not-allowed') { toast(NA_TXT, 4000); disableAll(); }
    else if (er === 'network') toast('Dictado no disponible sin internet en este navegador', 5000);
    else if (er === 'not-allowed') toast(TAURI_MAC ? 'Micrófono bloqueado: permítelo en Ajustes del Sistema → Privacidad y seguridad → Micrófono (y Reconocimiento de voz)' : 'Micrófono bloqueado: permite el acceso en el navegador', TAURI_MAC ? 5000 : undefined);
    else if (er === 'no-speech') toast('No se escuchó nada');
    else if (er && er !== 'aborted') toast('Dictado interrumpido');
  };
  rec.onend = function () {
    if (cur === me) { cur = null; release(); if (DM) DM.cue('off'); }
    setBtn(btn, false);
    if (document.body.contains(target)) { var v = target.value.replace(/[ \t]+$/, ''); if (v !== target.value) { target.value = v; fire(target, 'input'); } fire(target, 'change'); }
  };
  try {
    rec.start(); setBtn(btn, true); try { target.focus({ preventScroll: true }); } catch (x) { }
    if (DM) { DM.cue('on'); if (held && !stopMeter) { var lv = btn.querySelector('.dxm') || btn.appendChild(document.createElement('span')); lv.className = 'dxm sm'; stopMeter = DM.meter(held, lv); } }
  }
  catch (e) { cur = null; release(); setBtn(btn, false); toast('No se pudo iniciar el dictado'); }
}

// ---------- botones 🎤 ----------
function eligible(t) {
  if (t._dk || t.disabled || t.readOnly) return false;
  if (t.closest('.pal, .ov, .memb')) return false;
  var f = t.closest('.fld[data-f]'); if (f && SKIP_F[f.getAttribute('data-f')]) return false;
  return true;
}
function addMic(t) {
  t._dk = 1;
  var inline = t.classList.contains('cxe') || !!t.closest('#sec-concl');
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'dk-mic'; b.innerHTML = MIC_SVG;
  b.title = 'Dictar por voz (' + KEYTXT + '). Di "punto", "coma", "punto aparte", "abre/cierra paréntesis"; "borra eso" quita lo último y "cambia 6 por 8" corrige. El audio puede ir a Google, Apple o Microsoft: no dictes nombres ni RUT';
  b.setAttribute('aria-label', 'Dictar por voz'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('tabindex', '-1');
  // no quitar el foco al campo (la conclusión editada se guarda al perder el foco)
  b.addEventListener('mousedown', function (e) { e.preventDefault(); });
  b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); start(t, b); });
  t._dkMic = b; b._dkT = t;
  if (inline) { t.parentNode.insertBefore(b, t.nextSibling); b.classList.add('dk-in'); return; }
  var w0 = t.parentNode; if (w0 && w0.classList && w0.classList.contains('dk-w')) { w0.classList.remove('dk-off'); w0.appendChild(b); return; } // reactivado
  var w = document.createElement('span');
  w.className = 'dk-w' + (t.tagName === 'TEXTAREA' ? ' dk-ta' : '');
  t.parentNode.insertBefore(w, t); w.appendChild(t); w.appendChild(b);
}
var pend = false;
function scan() {
  pend = false;
  if (off) return;
  Array.prototype.forEach.call(document.querySelectorAll(SEL), function (t) { if (eligible(t)) addMic(t); });
}
function later() { if (!pend) { pend = true; (window.requestAnimationFrame || setTimeout)(scan); } }
if (avail) {
  var ed = document.getElementById('ed');
  if (ed && 'MutationObserver' in window) new MutationObserver(later).observe(ed, { childList: true, subtree: true });
  later();
  window.addEventListener('keydown', function (e) {
    if (off || !isDictKey(e)) return;
    var a = document.activeElement; if (!a || !a._dkMic || document.querySelector('.ov')) return;
    e.preventDefault(); e.stopPropagation(); start(a, a._dkMic);
  }, true); // captura: algunos campos (p. ej. notas) detienen la propagación del teclado
  document.addEventListener('endo:newreport', stop);
}
bodyCls(); if (!document.body) document.addEventListener('DOMContentLoaded', bodyCls);
// micrófono del buscador (rapido.js): con el dictado apagado no se ve (CSS body:not(.dk-on)) y su atajo no graba;
// en Mac, Cmd+M es "Minimizar": no dicta
window.addEventListener('keydown', function (e) {
  if (String(e.key).toLowerCase() !== 'm' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
  var a = document.activeElement; if (!a || !a.closest || !a.closest('.pal')) return;
  if (off || (IS_MAC && e.metaKey)) e.stopImmediatePropagation();
}, true);
function setOn(v) {
  ON = !!v; try { if (ON) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { }
  if (!avail) return;
  if (ON) { off = false; bodyCls(); later(); toast(WARN, 9000); }
  else { disableAll(true); toast('Dictado por voz apagado'); }
}
UI.dictado.setOn = setOn; UI.dictado.isOn = function () { return !off; };
// ---------- aviso en Ajustes ----------
document.addEventListener('endo:settings', function (ev) {
  var box = ev.detail && ev.detail.box; if (!box || box.querySelector('.dk-na, .dk-set')) return;
  var n = document.createElement('div'); n.setAttribute('role', 'note');
  if (!avail) { n.className = 'dk-na'; n.innerHTML = MIC_SVG + '<span>' + NA_TXT + '</span>'; }
  else {
    n.className = 'dk-set';
    var l = document.createElement('label'), i = document.createElement('input'), tx = document.createElement('span');
    i.type = 'checkbox'; i.checked = ON; i.onchange = function () { setOn(i.checked); };
    tx.innerHTML = '<b>Dictado por voz</b><small>Botón 🎤 en los campos de texto libre (' + KEYTXT + '). ' + WARN + '</small>';
    l.appendChild(i); l.appendChild(tx); n.appendChild(l);
  }
  var sub = box.querySelector('.sub'); if (sub && sub.nextSibling) box.insertBefore(n, sub.nextSibling); else box.appendChild(n);
});
