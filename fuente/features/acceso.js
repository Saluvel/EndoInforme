// Clave de acceso por usuario (PIN numérico) al abrir la app, con código de recuperación, y "Mi clave" en Ajustes.
// Solo se guardan hashes con sal (SHA-256), nunca la clave ni el código. Protege contra el acceso casual, no es seguridad fuerte.
var KEY = 'endoinforme.v1.acceso', SKEY = 'endoinforme.v1.desbloqueo';
var DEF = { salt: 'ff609f26586140ff', hash: 'fdc5591dded8f2578b925a45ee2577a6463a00143d656da42b305ee9ee6c2939' };
var MIN = 4, MAX = 8;

// SHA-256 en JS puro (funciona en file://, en la app de escritorio y sin crypto.subtle)
function sha256(str) {
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var b = unescape(encodeURIComponent(str)), bytes = [], i;
  for (i = 0; i < b.length; i++) bytes.push(b.charCodeAt(i));
  var l = bytes.length * 8; bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (l >>> (i * 8)) & 255);
  var r = function (x, n) { return (x >>> n) | (x << (32 - n)); }, W = new Array(64);
  for (var o = 0; o < bytes.length; o += 64) {
    for (i = 0; i < 16; i++) W[i] = (bytes[o + i * 4] << 24) | (bytes[o + i * 4 + 1] << 16) | (bytes[o + i * 4 + 2] << 8) | bytes[o + i * 4 + 3];
    for (i = 16; i < 64; i++) { var s0 = r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3), s1 = r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10); W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0; }
    var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (i = 0; i < 64; i++) {
      var t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      var t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
}
function cfg() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && typeof c.salt === 'string' && c.salt && /^[0-9a-f]{64}$/.test(c.hash)) return c; } catch (e) { } return DEF; }
function hashOf(pin, salt) { return sha256('endoinforme|' + salt + '|' + pin); }
function check(pin) { var c = cfg(); return hashOf(pin, c.salt) === c.hash; }
function setPin(pin) {
  var a = new Uint8Array(8); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 8; i++) a[i] = Math.random() * 256 | 0; }
  var salt = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  try { localStorage.setItem(KEY, JSON.stringify({ salt: salt, hash: hashOf(pin, salt) })); return true; } catch (e) { return false; }
}
function unlocked() { try { return sessionStorage.getItem(SKEY) === '1'; } catch (e) { return false; } }
function markUnlocked(on) { try { if (on) sessionStorage.setItem(SKEY, '1'); else sessionStorage.removeItem(SKEY); } catch (e) { } }
function h(tag, cls, html) { var x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; return x; }
var LOCK = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4" fill="currentColor"/></svg>';

// ---------- claves por usuario + código de recuperación ----------
// endoinforme.v1.claves = { <idUsuario>: { s, h (clave), rs, rh (código de recuperación) } }  — solo hashes con sal.
// Modos: 'users' (alguien ya tiene clave propia), 'legacy' (instalación anterior: clave única), 'none' (instalación nueva).
var CK = 'endoinforme.v1.claves', MK = 'endoinforme.v1.medicos';
var ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function claves() { try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; } catch (e) { return {}; } }
function saveClaves(c) { try { localStorage.setItem(CK, JSON.stringify(c)); return true; } catch (e) { return false; } }
function validK(e) { return !!(e && typeof e.s === 'string' && e.s && /^[0-9a-f]{64}$/.test(e.h)); }
function usuarios() { try { var x = JSON.parse(localStorage.getItem(MK) || 'null'); var L = x && Array.isArray(x.list) ? x.list.filter(function (p) { return p && typeof p === 'object' && p.id; }) : []; return { list: L, active: x && x.active }; } catch (e) { return { list: [], active: '' }; } }
function pinUsers() { var c = claves(); return usuarios().list.filter(function (u) { return validK(c[u.id]); }); }
function hasPin(id) { return validK(claves()[id]); }
function legacyCustom() { try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return !!(c && typeof c.salt === 'string' && /^[0-9a-f]{64}$/.test(c.hash)); } catch (e) { return false; } }
function mode() { if (pinUsers().length) return 'users'; if (legacyCustom() || usuarios().list.length) return 'legacy'; return 'none'; }
function rndHex(n) { var a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < n; i++) a[i] = Math.random() * 256 | 0; } return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function newCode() { var a = new Uint8Array(12); try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < 12; i++) a[i] = Math.random() * 256 | 0; } var s = ''; for (var j = 0; j < 12; j++) s += ABC[a[j] % ABC.length]; return s; }
function fmtCode(c) { return c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8, 12); }
function normCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); }
function codeHash(code, salt) { return sha256('endoinforme-rec|' + salt + '|' + normCode(code)); }
// Historial cifrado de exámenes previos (previo.js, v1.2.53): la clave se le entrega en memoria al validarla, para
// abrir la llave del historial de ese usuario. Nunca se guarda la clave.
function pv(id, pin) { try { if (window.EndoPrevio && id) window.EndoPrevio._pin(id, pin); } catch (e) { } }
function pvNew(id, pin) { try { if (window.EndoPrevio && id) window.EndoPrevio._rekey(id, pin); } catch (e) { } }
function checkUser(id, pin) { var e = claves()[id]; return validK(e) && hashOf(pin, e.s) === e.h; }
function checkCode(id, code) { var e = claves()[id]; return !!(e && e.rs && e.rh && codeHash(code, e.rs) === e.rh); }
function setUserPin(id, pin, keepCode) {
  var c = claves(), old = c[id] || {}, s = rndHex(8), e = { s: s, h: hashOf(pin, s) }, code = null;
  if (keepCode && old.rs && old.rh) { e.rs = old.rs; e.rh = old.rh; }
  else { code = newCode(); e.rs = rndHex(8); e.rh = codeHash(code, e.rs); }
  c[id] = e; return saveClaves(c) ? (code || true) : false;
}
function newRecovery(id) { var c = claves(), e = c[id]; if (!validK(e)) return null; var code = newCode(); e.rs = rndHex(8); e.rh = codeHash(code, e.rs); return saveClaves(c) ? code : null; }
function setActiveUser(id) {
  try { if (window.EndoPerfil && window.EndoPerfil.setActive) { window.EndoPerfil.setActive(id); return; } } catch (e) { }
  try { var x = JSON.parse(localStorage.getItem(MK) || 'null'); if (x && Array.isArray(x.list)) { x.active = id; localStorage.setItem(MK, JSON.stringify(x)); } } catch (e) { }
}
function nameOf(id) { var u = usuarios().list.filter(function (x) { return x.id === id; })[0]; return u ? (u.nombre || 'Sin nombre') : ''; }
function initials(n) { var w = String(n || '').replace(/^(dra?\.?|dr\.)\s+/i, '').trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }
function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function toast(m) { try { window.EndoUI.rapido.toast(m); } catch (e) { } }

// ---------- pantalla completa reutilizable (bloqueo, crear clave, verificar) ----------
var curKey = null;
window.addEventListener('keydown', function (e) { if (curKey && document.querySelector('.acclock') && !document.querySelector('.nubov,.prim,.vivo')) { curKey(e); e.stopPropagation(); } }, true);
// mientras está bloqueado, nada de la app detrás puede recibir foco ni copiarse (Tab, Ctrl+A/C): se marca inert
function syncInert() {
  if (!document.body) return;
  var on = document.documentElement.classList.contains('acc-locked');
  Array.prototype.forEach.call(document.body.children, function (c) {
    // la animación de entrada (#intro) no lleva datos y debe poder saltarse con un toque aunque esté la pantalla de clave
    if (c.classList.contains('acclock') || c.id === 'intro' || c.hasAttribute('data-libre')) { if (c.dataset.accInert) { c.inert = false; delete c.dataset.accInert; } return; }
    if (on) { if (!c.inert) { c.inert = true; c.setAttribute('aria-hidden', 'true'); c.dataset.accInert = '1'; } }
    else if (c.dataset.accInert) { c.inert = false; c.removeAttribute('aria-hidden'); delete c.dataset.accInert; }
  });
  if (on) { var ae = document.activeElement; if (ae && ae !== document.body && !(ae.closest && ae.closest('.acclock,[data-libre]')) && ae.blur) ae.blur(); try { var sel = window.getSelection(); if (sel && sel.rangeCount && !(sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('.acclock,[data-libre]'))) sel.removeAllRanges(); } catch (e) { } }
}
try {
  new MutationObserver(syncInert).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  var bodyObs = function () { if (document.body) new MutationObserver(function () { if (document.documentElement.classList.contains('acc-locked')) syncInert(); }).observe(document.body, { childList: true }); };
  if (document.body) bodyObs(); else document.addEventListener('DOMContentLoaded', bodyObs);
} catch (e) { }
// Ctrl+C con la app bloqueada no copia nada de lo que está detrás
document.addEventListener('copy', function (e) { if (document.documentElement.classList.contains('acc-locked')) { var ae = document.activeElement; if (!(ae && ae.closest && ae.closest('.acclock,[data-libre]'))) { e.preventDefault(); } } }, true);
function screen(opts) {
  // opts: { cls, lockApp } → { ov, box, close(ok) }
  var ov = h('div', 'acclock' + (opts.cls ? ' ' + opts.cls : '')), box = h('div', 'accbox');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.appendChild(box); document.body.appendChild(ov);
  var prevLocked = document.documentElement.classList.contains('acc-locked');
  document.documentElement.classList.add('acc-locked');
  try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { }
  return {
    ov: ov, box: box, close: function () {
      curKey = null; ov.classList.add('out');
      if (!prevLocked || opts.lockApp) document.documentElement.classList.remove('acc-locked');
      setTimeout(function () { ov.remove(); }, 300);
    }
  };
}
// vista de teclado numérico dentro de una caja: {title, sub, top(el), foot(el), min, onEnter(val, ui), auto(val)}
function padView(box, o) {
  box.innerHTML = '';
  box.appendChild(h('div', 'acclogo', LOCK));
  if (o.top) box.appendChild(o.top);
  box.appendChild(h('h2', null, esc(o.title)));
  if (o.sub) box.appendChild(h('p', 'accsub', o.sub));
  var dots = h('div', 'accdots'), msg = h('div', 'accmsg'), pad = h('div', 'accpad'), val = '';
  dots.setAttribute('aria-live', 'polite'); dots.setAttribute('aria-label', 'Clave numérica'); msg.setAttribute('role', 'alert');
  box.appendChild(dots); box.appendChild(msg); box.appendChild(pad);
  if (o.foot) box.appendChild(o.foot);
  var draw = function () { var n = Math.max(MIN, val.length), s = ''; for (var i = 0; i < n; i++) s += '<i class="' + (i < val.length ? 'on' : '') + '"></i>'; dots.innerHTML = s; };
  var ui = {
    msg: function (t, ok) { msg.textContent = t || ''; msg.classList.toggle('ok', !!ok); },
    clear: function () { val = ''; draw(); },
    shake: function () { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
  };
  var press = function (k) {
    if (k === 'del') val = val.slice(0, -1);
    else if (k === 'ok') { if (val.length < MIN) { ui.msg('La clave tiene de ' + MIN + ' a ' + MAX + ' números.'); return; } return o.onEnter(val, ui); }
    else if (val.length < MAX) val += k;
    ui.msg(''); draw();
    if (o.auto && val.length >= MIN && o.auto(val)) o.onEnter(val, ui);
  };
  '1 2 3 4 5 6 7 8 9 del 0 ok'.split(' ').forEach(function (k) {
    var b = h('button', 'acck' + (k === 'del' || k === 'ok' ? ' fn' : ''), k === 'del' ? '⌫' : k === 'ok' ? '✓' : k);
    b.type = 'button'; b.setAttribute('aria-label', k === 'del' ? 'Borrar' : k === 'ok' ? 'Aceptar' : k);
    b.onclick = function () { press(k); };
    pad.appendChild(b);
  });
  curKey = function (e) {
    var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && t.closest && t.closest('.acclock')) return;
    var k = e.key;
    if (/^[0-9]$/.test(k)) press(k); else if (k === 'Backspace') press('del'); else if (k === 'Enter') press('ok');
    else if (k === 'Escape' && o.onEsc) o.onEsc(); else if (k === 'Tab') return;
    e.preventDefault(); e.stopPropagation();
  };
  draw();
  return ui;
}
function linkBtn(txt, fn) { var b = h('button', 'acclink', esc(txt)); b.type = 'button'; b.onclick = fn; return b; }

// Crear clave (2 pasos) y mostrar el código de recuperación. o: {title, sub, skip(bool), keepCode, done(ok)}
function createFlow(sc, id, o) {
  var first = '';
  var foot = function () { var f = h('div', 'accfoot'); if (o.skip) f.appendChild(linkBtn('Más tarde', function () { sc.close(); o.done && o.done(false); })); return f; };
  var step1 = function () {
    padView(sc.box, {
      title: o.title || 'Crea tu clave', sub: o.sub || ('Para <b>' + esc(nameOf(id)) + '</b>: de ' + MIN + ' a ' + MAX + ' números. La pedirá EndoInforme al abrir.'),
      foot: foot(), onEsc: o.skip ? function () { sc.close(); o.done && o.done(false); } : null,
      onEnter: function (v, ui) { if (/^(\d)\1+$/.test(v) || '0123456789'.indexOf(v) >= 0 || '9876543210'.indexOf(v) >= 0) { ui.clear(); ui.shake(); ui.msg('Muy fácil de adivinar: evita repetidos y secuencias.'); return; } first = v; step2(); }
    });
  };
  var step2 = function () {
    padView(sc.box, {
      title: 'Repite tu clave', sub: 'Para confirmar.', foot: (function () { var f = h('div', 'accfoot'); f.appendChild(linkBtn('Volver', step1)); return f; })(),
      onEnter: function (v, ui) {
        if (v !== first) { ui.clear(); ui.shake(); ui.msg('No coincide. Inténtalo de nuevo.'); return; }
        var r = setUserPin(id, v, o.keepCode);
        if (!r) { ui.msg('No se pudo guardar en este equipo.'); return; }
        pvNew(id, v);
        if (r === true) { sc.close(); toast('Clave actualizada ✓'); o.done && o.done(true); return; }
        showCode(sc, r, function () { sc.close(); toast('Clave creada ✓'); o.done && o.done(true); });
      }
    });
  };
  step1();
}
function showCode(sc, code, done) {
  curKey = function (e) { var t = e.target; if (t && t.tagName === 'INPUT') return; if (e.key !== 'Tab') { e.stopPropagation(); } };
  var b = sc.box; b.innerHTML = '';
  b.appendChild(h('div', 'acclogo acckey', '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M10.8 12.2 20 3M16 7l3 3M14 9l2 2"/></svg>'));
  b.appendChild(h('h2', null, 'Tu código de recuperación'));
  b.appendChild(h('p', 'accsub', 'Si olvidas tu clave, con este código creas una nueva. <b>Guárdalo fuera de este computador</b> (foto con tu celular o en papel). No se vuelve a mostrar.'));
  var cd = h('div', 'acccode', fmtCode(code)); cd.setAttribute('aria-label', 'Código ' + code.split('').join(' ')); b.appendChild(cd);
  var row = h('div', 'accrow');
  var cp = h('button', 'btn sm', 'Copiar'); cp.type = 'button';
  cp.onclick = function () { try { navigator.clipboard.writeText(fmtCode(code)).then(function () { cp.textContent = 'Copiado ✓'; }, function () { cp.textContent = 'Anótalo a mano'; }); } catch (e) { cp.textContent = 'Anótalo a mano'; } };
  row.appendChild(cp); b.appendChild(row);
  var lab = h('label', 'accchk', '<input type="checkbox"> Ya lo guardé en un lugar seguro'), chk = lab.querySelector('input');
  b.appendChild(lab);
  var ok = h('button', 'btn primary accok', 'Listo'); ok.type = 'button'; ok.disabled = true;
  chk.onchange = function () { ok.disabled = !chk.checked; };
  ok.onclick = function () { if (!chk.checked) return; done(); };
  b.appendChild(ok);
}
// Recuperar con código → nueva clave
function recoverFlow(sc, id, back, done) {
  curKey = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } };
  var b = sc.box; b.innerHTML = '';
  b.appendChild(h('div', 'acclogo', LOCK));
  b.appendChild(h('h2', null, '¿Olvidaste tu clave?'));
  b.appendChild(h('p', 'accsub', 'Escribe el código de recuperación de <b>' + esc(nameOf(id)) + '</b> (12 letras y números, el que guardaste al crear tu clave).'));
  var inp = h('input', 'acccodein'); inp.type = 'text'; inp.placeholder = 'XXXX-XXXX-XXXX'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocapitalize', 'characters'); inp.maxLength = 16;
  var msg = h('div', 'accmsg'); msg.setAttribute('role', 'alert');
  b.appendChild(inp); b.appendChild(msg);
  var go = h('button', 'btn primary accok', 'Crear clave nueva'); go.type = 'button';
  var tries = 0;
  var run = function () {
    if (Date.now() < waitUntil) { msg.textContent = 'Espera ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' s para reintentar.'; return; }
    if (normCode(inp.value).length !== 12) { msg.textContent = 'El código tiene 12 caracteres.'; return; }
    if (!checkCode(id, inp.value)) { if (++tries >= 5) { waitUntil = Date.now() + 60000; tries = 0; } msg.textContent = 'Código incorrecto.'; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    createFlow(sc, id, { title: 'Crea tu clave nueva', done: function (ok) { if (ok) done(); } });
  };
  inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } else if (e.key === 'Escape') { e.preventDefault(); back(); } e.stopPropagation(); };
  inp.oninput = function () { msg.textContent = ''; };
  go.onclick = run; b.appendChild(go);
  var f = h('div', 'accfoot'); f.appendChild(linkBtn('Volver', back)); b.appendChild(f);
  b.appendChild(h('p', 'accnote', 'Si tampoco tienes el código, otro usuario con clave puede entrar y crearte una cuenta nueva.'));
  setTimeout(function () { try { inp.focus(); } catch (e) { } }, 60);
}

// ---------- pantalla de bloqueo ----------
// intentos fallidos y espera sobreviven a recargar la página (la espera crece en cada bloqueo: 30 s, 60 s, 2 min… máx. 15 min)
var WKEY = 'endoinforme.v1.accesoEspera';
function wLoad() { try { var x = JSON.parse(localStorage.getItem(WKEY) || '{}'); return { f: +x.f || 0, w: +x.w || 0, n: +x.n || 0 }; } catch (e) { return { f: 0, w: 0, n: 0 }; } }
function wSave() { try { localStorage.setItem(WKEY, JSON.stringify({ f: fails, w: waitUntil, n: lockN })); } catch (e) { } }
var W0 = wLoad(), fails = W0.f, waitUntil = Math.min(W0.w, Date.now() + 900e3), lockN = W0.n; // máx. 15 min aunque el reloj haya estado adelantado
function finishUnlock(sc, id) {
  markUnlocked(true); fails = 0; lockN = 0; waitUntil = 0; wSave();
  if (id) setActiveUser(id);
  curKey = null; sc.ov.classList.add('out');
  document.documentElement.classList.remove('acc-locked');
  setTimeout(function () { sc.ov.remove(); try { document.dispatchEvent(new CustomEvent('endo:desbloqueo', { detail: { user: id || '' } })); } catch (e) { } afterUnlock(); }, 320);
}
function tryGate(ui, ok) {
  if (Date.now() < waitUntil) { ui.clear(); ui.msg('Espera ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' s para reintentar.'); return false; }
  if (ok) return true;
  fails++; ui.clear(); ui.shake();
  if (fails >= 5) { var secs = Math.min(900, 30 * Math.pow(2, lockN)); lockN++; waitUntil = Date.now() + secs * 1000; fails = 0; ui.msg('Demasiados intentos. Espera ' + (secs < 60 ? secs + ' s' : Math.round(secs / 60) + ' min') + '.'); } else ui.msg('Clave incorrecta');
  wSave();
  return false;
}
// cuenta en la nube (nube.js): «Entrar con mi cuenta» bajo el teclado
function nubePie(f) { try { window.EndoNube.pie(f); } catch (e) { } return f; }
function lock() { bloquea(); try { window.EndoNube.pregunta(); } catch (e) { } } // nube.js: «¿Ya tienes tu cuenta?»
function bloquea() {
  try { if (window.EndoPrevio) window.EndoPrevio.lock(); } catch (e) { } // la llave del historial no queda en memoria al salir
  if (document.querySelector('.acclock.acclk')) return;
  var m = mode();
  markUnlocked(false);
  var sc = screen({ cls: 'acclk', lockApp: true });
  sc.ov.setAttribute('aria-label', 'Ingresar clave');
  // Sin claves personales (instalación nueva o usuarios sin clave): se pide la clave maestra de instalación
  if (m !== 'users') {
    var nuevo = !usuarios().list.length;
    padView(sc.box, { title: nuevo ? 'Bienvenido a EndoInforme' : 'EndoInforme', sub: nuevo ? 'Primera vez en este equipo: ingresa la <b>clave maestra</b> de instalación.' : 'Ingresa la clave maestra de acceso', auto: function (v) { return check(v); }, onEnter: function (v, ui) { if (tryGate(ui, check(v))) finishUnlock(sc, ''); }, foot: nuevo ? pruebaPie(nubePie(h('div', 'accfoot'))) : nubePie(h('div', 'accfoot')) });
    return;
  }
  var U = pinUsers(), act = usuarios().active, sel = U.filter(function (u) { return u.id === act; })[0] || U[0];
  var view = function () {
    var top = null;
    if (U.length > 1) {
      top = h('div', 'accusers');
      U.forEach(function (u) {
        var b = h('button', 'accu' + (u.id === sel.id ? ' on' : ''), '<span>' + esc(initials(u.nombre)) + '</span><small>' + esc(u.nombre || 'Sin nombre') + '</small>');
        b.type = 'button'; b.title = u.nombre || ''; b.onclick = function () { sel = u; view(); };
        top.appendChild(b);
      });
    }
    var foot = h('div', 'accfoot'); foot.appendChild(linkBtn('¿Olvidaste tu clave?', function () { recoverFlow(sc, sel.id, view, function () { finishUnlock(sc, sel.id); }); })); nubePie(foot);
    padView(sc.box, {
      title: U.length > 1 ? 'EndoInforme' : 'Hola, ' + (sel.nombre || 'EndoInforme'), sub: U.length > 1 ? 'Elige tu usuario e ingresa tu clave' : 'Ingresa tu clave de acceso', top: top, foot: foot,
      auto: function (v) { return checkUser(sel.id, v); },
      onEnter: function (v, ui) { if (tryGate(ui, checkUser(sel.id, v))) { pv(sel.id, v); finishUnlock(sc, sel.id); } }
    });
  };
  view();
}
// Tras entrar: si el usuario activo aún no tiene clave propia, se le pide crearla (una vez por sesión si la deja para más tarde)
function afterUnlock() {
  var a = usuarios(); if (!a.list.length) return;
  var id = (a.list.filter(function (u) { return u.id === a.active; })[0] || a.list[0]).id;
  if (hasPin(id)) return;
  try { if (sessionStorage.getItem('endoinforme.v1.clavePend') === id) return; } catch (e) { }
  setTimeout(function () {
    if (document.querySelector('.acclock, .usrov')) return;
    var sc = screen({});
    createFlow(sc, id, {
      skip: true, title: 'Crea tu clave personal',
      sub: 'Ahora cada usuario tiene su propia clave. Para <b>' + esc(nameOf(id)) + '</b>: de ' + MIN + ' a ' + MAX + ' números.',
      done: function (ok) { if (!ok) try { sessionStorage.setItem('endoinforme.v1.clavePend', id); } catch (e) { } }
    });
  }, 500);
}
// Crear la clave de un usuario recién creado (lo llama perfil.js)
function crearPara(id, done) {
  var sc = screen({});
  createFlow(sc, id, { skip: true, title: 'Crea tu clave', sub: 'Para <b>' + esc(nameOf(id)) + '</b>: de ' + MIN + ' a ' + MAX + ' números. Se pedirá al abrir EndoInforme.', done: function (ok) { if (!ok) try { sessionStorage.setItem('endoinforme.v1.clavePend', id); } catch (e) { } done && done(ok); } });
}
// Cambiar de usuario: pide la clave del usuario elegido (si la tiene)
function cambiarA(id, done) {
  if (!hasPin(id)) { done(); setTimeout(afterUnlock, 50); return; }
  var sc = screen({});
  var view = function () {
    var foot = h('div', 'accfoot');
    foot.appendChild(linkBtn('Cancelar', function () { sc.close(); }));
    foot.appendChild(linkBtn('¿Olvidaste tu clave?', function () { recoverFlow(sc, id, view, function () { sc.close(); done(); }); }));
    padView(sc.box, {
      title: nameOf(id), sub: 'Ingresa la clave de este usuario', foot: foot, onEsc: function () { sc.close(); },
      auto: function (v) { return checkUser(id, v); },
      onEnter: function (v, ui) { if (tryGate(ui, checkUser(id, v))) { pv(id, v); sc.close(); done(); } }
    });
  };
  view();
}

// ---------- Ajustes: mi clave ----------
function activeId() { var a = usuarios(); var u = a.list.filter(function (x) { return x.id === a.active; })[0] || a.list[0]; return u ? u.id : ''; }
function verifyThen(id, title, next) {
  var sc = screen({});
  padView(sc.box, {
    title: title, sub: 'Primero ingresa tu clave actual.', onEsc: function () { sc.close(); },
    foot: (function () { var f = h('div', 'accfoot'); f.appendChild(linkBtn('Cancelar', function () { sc.close(); })); return f; })(),
    onEnter: function (v, ui) { if (tryGate(ui, checkUser(id, v))) { pv(id, v); next(sc); } }
  });
}
function openChange() {
  var id = activeId();
  if (!id) { try { window.EndoPerfil.addUser(); } catch (e) { } return; }
  if (!hasPin(id)) { crearPara(id); return; }
  verifyThen(id, 'Cambiar mi clave', function (sc) { createFlow(sc, id, { title: 'Nueva clave', keepCode: true, done: function () { } }); });
}
function openNewCode() {
  var id = activeId(); if (!id || !hasPin(id)) return;
  verifyThen(id, 'Nuevo código de recuperación', function (sc) { var c = newRecovery(id); if (!c) { sc.close(); toast('No se pudo guardar'); return; } showCode(sc, c, function () { sc.close(); toast('Código de recuperación nuevo ✓ (el anterior ya no sirve)'); }); });
}
// Cambiar la clave maestra de instalación (pide la actual primero)
function openMaster() {
  var sc = screen({}), first = '';
  var cancel = function () { var f = h('div', 'accfoot'); f.appendChild(linkBtn('Cancelar', function () { sc.close(); })); return f; };
  var step2 = function () {
    padView(sc.box, { title: 'Nueva clave maestra', sub: 'De ' + MIN + ' a ' + MAX + ' números. Se pide al instalar o cuando no hay claves personales.', foot: cancel(), onEsc: function () { sc.close(); },
      onEnter: function (v, ui) { if (/^(\d)\1+$/.test(v) || '0123456789'.indexOf(v) >= 0 || '9876543210'.indexOf(v) >= 0) { ui.clear(); ui.shake(); ui.msg('Muy fácil de adivinar: evita repetidos y secuencias.'); return; } first = v; step3(); } });
  };
  var step3 = function () {
    padView(sc.box, { title: 'Repite la clave maestra', sub: 'Para confirmar.', foot: cancel(), onEsc: function () { sc.close(); },
      onEnter: function (v, ui) { if (v !== first) { ui.clear(); ui.shake(); ui.msg('No coincide. Inténtalo de nuevo.'); return; } if (!setPin(v)) { ui.msg('No se pudo guardar en este equipo.'); return; } sc.close(); toast('Clave maestra actualizada ✓'); } });
  };
  padView(sc.box, { title: 'Cambiar clave maestra', sub: 'Primero ingresa la clave maestra actual.', foot: cancel(), onEsc: function () { sc.close(); },
    onEnter: function (v, ui) { if (tryGate(ui, check(v))) step2(); } });
}
function inject() {
  document.querySelectorAll('.modal').forEach(function (m) {
    var t = m.querySelector('h2'); if (!t || t.textContent !== 'Ajustes') return;
    var old = m.querySelector('.accset:not(.updset):not(.nubset)'), id = activeId(), sig = id + '|' + hasPin(id) + '|' + nameOf(id);
    if (old && old.dataset.sig === sig) return;
    var sec = h('div', 'accset');
    sec.dataset.sig = sig;
    var nm = nameOf(id);
    sec.appendChild(h('div', null, '<b>Mi clave de acceso</b><span>' + (id ? (hasPin(id) ? 'Clave personal de ' + esc(nm) + '. Se pide al abrir EndoInforme.' : esc(nm) + ' aún no tiene clave personal.') : 'Crea tu usuario arriba, en «Mi usuario», para tener clave propia.') + '</span>'));
    var row = h('div', 'accbtns');
    var mkb = function (txt, cls, fn) { var b = h('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; b.onclick = fn; row.appendChild(b); };
    if (id && hasPin(id)) { mkb('Cambiar clave', '', openChange); mkb('Nuevo código de recuperación', 'ghost', openNewCode); }
    else if (id) mkb('Crear mi clave', 'primary', openChange);
    mkb('Bloquear ahora', 'ghost', function () { var ov = m.closest('.ov'); if (ov) ov.remove(); lock(); });
    sec.appendChild(row);
    var ms = h('div', 'accmaster'); ms.appendChild(h('div', null, '<b>Clave maestra de instalación</b><span>Se pide al instalar EndoInforme en un equipo nuevo y cuando aún no hay claves personales.</span>'));
    var mb = h('button', 'btn sm ghost', 'Cambiar clave maestra'); mb.type = 'button'; mb.onclick = openMaster; ms.appendChild(mb); sec.appendChild(ms);
    if (old) { old.replaceWith(sec); return; }
    var anchor = m.querySelector('.creds');
    if (anchor) m.insertBefore(sec, anchor); else { var rows = m.querySelectorAll(':scope > .row'), last = rows[rows.length - 1]; if (last) m.insertBefore(sec, last); else m.appendChild(sec); }
  });
}
new MutationObserver(inject).observe(document.body, { childList: true, subtree: true });
inject();
if (!unlocked()) lock();
window.EndoUI = window.EndoUI || {}; window.EndoUI.acceso = { lock: lock, change: openChange, master: openMaster };
// «El primer minuto» (primer.js, v1.2.80): en un equipo recién instalado se puede probar con un informe propio ANTES de la clave.
// La clave sigue haciendo falta para copiar, imprimir o entrar a la app. Con PRUEBA = false, vuelve a pedirse primero, como antes.
var PRUEBA = true, PK = 'endoinforme.v1.primer';
function primera() { try { return PRUEBA && mode() === 'none' && !localStorage.getItem(PK) && localStorage.getItem('endoinforme.v1.bienvenida') !== '1' && !localStorage.getItem('endoinforme.v1.nube') && !unlocked(); } catch (e) { return false; } }
function pruebaPie(f) { if (PRUEBA && window.EndoPrimer) f.appendChild(linkBtn('Probar con un informe', function () { window.EndoPrimer.abre(); })); return f; }
window.EndoAcceso = { primera: primera, PRUEBA: PRUEBA, hasPin: hasPin, crearPara: crearPara, cambiarA: cambiarA, mode: mode, lock: lock, activeId: activeId, checkUser: checkUser, nameOf: nameOf };
