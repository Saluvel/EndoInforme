/* ===== comun-ventana.js — Ventana grande común de Espejo, Línea de vida y Película =====
   Mismo aspecto que el Panel de calidad (.calov/.calbox). Atrapa el foco, cierra con Esc y pide la clave del
   historial cifrado cuando hace falta. EndoUI.ventana(o) → { box, close, draw } */
var U = window.EndoUI; if (!U || !U.rapido) return;
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; if (fn) b.addEventListener('click', fn); return b; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
var pila = [];
function cerrar(ov) { if (pila.indexOf(ov) >= 0) ov._close(); }
// o: { cls, titulo, sub, ico, cuerpo(box, win), alCerrar, historial: texto que explica para qué se activa (si necesita el historial cifrado) }
function ventana(o) {
  var antes = document.activeElement, ov = mk('div', 'calov vtov ' + (o.cls || '')), bx = mk('div', 'calbox'), win = { box: bx, ov: ov };
  bx.setAttribute('role', 'dialog'); bx.setAttribute('aria-modal', 'true'); bx.setAttribute('aria-label', o.titulo); ov.appendChild(bx);
  win.close = ov._close = function () {
    if (!ov.isConnected) return; pila = pila.filter(function (x) { return x !== ov; }); window.removeEventListener('keydown', key, true); ov.remove();
    if (o.alCerrar) o.alCerrar(); try { if (antes && antes.isConnected) antes.focus({ preventScroll: true }); } catch (e) { }
  };
  function key(e) {
    if (pila[pila.length - 1] !== ov) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); win.close(); return; }
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(bx.querySelectorAll('button,select,input,textarea,a[href],[tabindex="0"]'), function (x) { return !x.disabled && x.getClientRects().length; }), i = f.indexOf(document.activeElement);
      if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
    }
    if (!bx.contains(e.target) || e.ctrlKey || e.metaKey) e.stopPropagation(); // los atajos del editor no actúan detrás
  }
  bx.addEventListener('keydown', function (e) { e.stopPropagation(); });
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) win.close(); });
  win.draw = function () {
    if (!ov.isConnected) return; bx.innerHTML = '';
    var hd = mk('div', 'calhd'), ic = mk('div', 'calic'); ic.innerHTML = o.ico.replace(/"16"/g, '"22"'); hd.appendChild(ic);
    var t = mk('div', 'calht'); t.appendChild(mk('h2', null, o.titulo)); t.appendChild(mk('p', null, typeof o.sub === 'function' ? o.sub() : o.sub)); hd.appendChild(t);
    var x = btn('ghost calx', '✕', 'Cerrar (Esc)', win.close); x.className = 'btn ghost calx'; x.setAttribute('aria-label', 'Cerrar'); hd.appendChild(x); bx.appendChild(hd);
    if (o.historial && !(o.libre && o.libre()) && !puerta(bx, o, win)) return;
    o.cuerpo(bx, win);
  };
  window.addEventListener('keydown', key, true); pila.push(ov); document.body.appendChild(ov); win.draw();
  setTimeout(function () { var f = bx.querySelector('.vtfoco') || bx.querySelector('.xppin') || bx.querySelector('button'); if (f && ov.isConnected) try { f.focus({ preventScroll: true }); } catch (e) { } }, 40);
  return win;
}
// historial cifrado: true si está abierto; si no, dibuja lo que falta (crear clave, activar o abrir)
function puerta(bx, o, win) {
  var A = window.EndoAcceso, P = window.EndoPrevio, id = ''; try { id = (A && A.activeId()) || ''; } catch (e) { }
  var g = mk('div', 'bpgate vtgate'), ej = o.ejemplo ? btn('ghost', 'Ver un ejemplo', 'Con datos inventados', function () { o.ejemplo(); win.draw(); }) : null;
  var pin = function (txt, lab, fn) {
    var f = mk('form', 'bpgate vtgate'), i = mk('input', 'xppin'), b = btn('primary', lab); f.appendChild(mk('p', null, txt)); i.type = 'password'; i.inputMode = 'numeric'; i.autocomplete = 'off'; i.maxLength = 8; i.placeholder = 'tu clave'; i.setAttribute('aria-label', 'Tu clave');
    b.type = 'submit'; f.appendChild(i); f.appendChild(b); if (ej) f.appendChild(ej); f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value; i.value = ''; fn(v); }); bx.appendChild(f);
  };
  if (!P || !window.crypto || !window.crypto.subtle) { g.appendChild(mk('p', null, 'Requiere abrir EndoInforme desde la app de escritorio o la web (https).')); if (ej) g.appendChild(ej); bx.appendChild(g); return false; }
  if (!id || !A.hasPin(id)) { g.appendChild(mk('p', null, o.historial + ' Se cifra con tu clave personal: créala primero en Ajustes › Mi clave de acceso.')); g.appendChild(btn('primary', 'Abrir Ajustes', '', function () { win.close(); U.openSettings('usr'); })); if (ej) g.appendChild(ej); bx.appendChild(g); return false; }
  if (!P.isOn(id)) {
    pin(o.historial + ' Usa el historial cifrado con tu clave, solo en este equipo. Si olvidas la clave, no se puede recuperar.', 'Activar', function (v) { if (!A.checkUser(id, v)) { toast('Clave incorrecta'); return; } P.enable(id, v).then(function () { win.draw(); }, function () { toast('No se pudo activar en este navegador'); }); });
    return false;
  }
  if (!P.data()) { pin('🔒 Historial cifrado: ingresa tu clave para abrirlo.', 'Abrir', function (v) { P.unlock(id, v).then(function (ok) { if (ok) win.draw(); }); }); return false; }
  return true;
}
// las ventanas de siempre (Ajustes, Ctrl+K, fotos, Modo sala): el tabulador no se sale a la hoja de atrás
window.addEventListener('keydown', function (e) {
  if (e.key !== 'Tab' || e.ctrlKey || e.altKey || pila.length || document.querySelector('.vivo,.prim,.rec,.acclock,.nubov')) return;
  var L = document.querySelectorAll('.ov,.fotov,.fotlb,.rspov,.repov,.usrov'), o = L[L.length - 1], ae = document.activeElement, d = ae && ae.closest && ae.closest('[role=dialog]'); if (!o || !o.getClientRects().length || o.matches('.bdov,.edov,.guardov')) return; // Praga, Kimura, «Entre dos» y «Antes de copiar» dan la vuelta por su cuenta
  if (d && d.id !== 'home' && !o.contains(d) && !d.contains(o)) return; // hay otra ventana encima (editor de fotos, licencias): el tabulador es suyo
  var F = Array.prototype.filter.call(o.querySelectorAll('button,select,input,textarea,summary,a[href],[tabindex="0"]'), function (x) { return !x.disabled && x.tabIndex >= 0 && x.getClientRects().length; }), i = F.indexOf(document.activeElement);
  if (F.length && (!o.contains(document.activeElement) || (e.shiftKey ? i === 0 : i === F.length - 1))) { e.preventDefault(); F[e.shiftKey ? F.length - 1 : 0].focus(); }
}, true);
// botón «Ver cómo funciona» de cada función (tutoriales.js), puesto antes de `antes` o al final de `p`
U.tuto = function (p, antes, id, corto) { var b = p && U.tutor && U.tutor.boton(id, corto); if (b) p.insertBefore(b, antes || null); return b; };
U.ventana = ventana; U.ventana.mk = mk; U.ventana.btn = btn; U.ventana.cerrarTodo = function () { pila.slice().forEach(cerrar); };
