/* ===== corrigen.js — «Lo que me corrigen» (v1.2.80) =====
   Solo con la bitácora en rol Supervisado. «Que lo revise mi tutor» congela lo que eligió el becado; lo que el tutor cambie en la
   misma pantalla queda a la vista (lo anterior tachado, solo en pantalla) y al aprobar, copiar o imprimir se guarda para el becado.
   Otro día, DESPUÉS de elegir lo mismo, un número chico recuerda cuántas veces su tutor lo cambió y por qué opción.
   Qué se guarda: fecha, hallazgo, variable, valor anterior y valor nuevo. Nunca texto libre, nombre, RUT ni a qué examen pertenece.
   Dónde: EndoPrevio.data().cor (historial cifrado con la clave del becado). Sin historial activo queda en memoria hasta activarlo.
   No va en el informe, ni en la exportación o impresión de la bitácora. */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M || !U.rapido) return;
var FIND = M.FIND, SEC = M.SEC, TIPOS = /^(chips|select|loc|multi|locs|bool|num|size)$/, MAX = 400;
var REV = {}, HECHO = {}, PEND = {}, FIN = null, OCULTO = {}; // revisiones abiertas por examen, exámenes ya contados, sin guardar por usuario, último guardado, notas cerradas
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(cls, txt, title, fn) { var b = mk('button', 'btn sm' + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function st() { return U.state(); }
function has(v) { return !(v == null || v === '' || (Array.isArray(v) && !v.length)); }
function rid() { var s = st(); return s ? s._rid : ''; }
document.addEventListener('endo:otroid', function (e) { var d = e.detail || {}; [REV, HECHO].forEach(function (M) { if (M[d.de]) { M[d.a] = M[d.de]; delete M[d.de]; } }); if (FIN && FIN.rid === d.de) FIN.rid = d.a; }); // la revisión abierta sigue a su informe
function uid() { try { return (window.EndoAcceso && window.EndoAcceso.activeId()) || ''; } catch (e) { return ''; } }
function sup() { var B = window.EndoBitacora; return !!(B && B.on() && B.rol() === 'sup'); }
function clon(x) { return JSON.parse(JSON.stringify(x == null ? null : x)); }
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function hoy() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function sinPar(x) { return String(x || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/[:*]\s*$/, '').trim(); }

// ---------- qué cambió desde que el becado lo entregó ----------
function secs() { var L = [], v = {}; C.examList().forEach(function (ex) { C.secs(ex).forEach(function (s) { if (!v[s.id]) { v[s.id] = 1; L.push({ s: s, ex: ex }); } }); }); return L; }
function vivos(fields, v, cx) { return (fields || []).filter(function (f) { return f.id && TIPOS.test(f.type) && C.ver(f, v, cx); }); }
function foto() {
  var o = { S: {}, F: {} };
  secs().forEach(function (x) {
    var S = st().sections[x.s.id]; if (!S) return; var ver = {}; vivos(x.s.fields, S.v || {}, C.ctx(x.s, x.ex)).forEach(function (f) { ver[f.id] = 1; }); o.S[x.s.id] = { v: clon(S.v || {}), ver: ver };
    (S.findings || []).forEach(function (fi) { var d = FIND[fi.fid], z = {}; if (!d) return; vivos(d.fields, fi.v, C.ctx(x.s, x.ex, fi)).forEach(function (f) { z[f.id] = 1; }); o.F[fi.uid] = { sec: x.s.id, fid: fi.fid, v: clon(fi.v), ver: z }; });
  });
  return o;
}
function lista(f, a, b, base, L, k) {
  if (f.type === 'multi' || f.type === 'locs') {
    a = [].concat(a || []); b = [].concat(b || []);
    b.forEach(function (x) { if (a.indexOf(x) < 0) L.push(Object.assign({ k: f.id, a: '', b: x, m: 1 }, base, { h: k, f: f })); }); a.forEach(function (x) { if (b.indexOf(x) < 0) L.push(Object.assign({ k: f.id, a: x, b: '', m: 1 }, base, { h: k, f: f })); }); return;
  }
  if (f.type === 'bool') { if (!!a !== !!b) L.push(Object.assign({ k: f.id, a: a ? 1 : 0, b: b ? 1 : 0 }, base, { h: k, f: f })); return; }
  if (!has(b) || String(a == null ? '' : a) === String(b)) return; // dejar un dato en blanco no enseña nada
  L.push(Object.assign({ k: f.id, a: has(a) ? a : '', b: b }, base, { h: k, f: f }));
}
function cambios() {
  var R = REV[rid()], L = [], esta = {}; if (!R) return L;
  secs().forEach(function (x) {
    var S = st().sections[x.s.id], A = R.b.S[x.s.id]; if (!S) return;
    if (A) vivos(x.s.fields, S.v || {}, C.ctx(x.s, x.ex)).forEach(function (f) { if (A.ver[f.id]) lista(f, A.v[f.id], S.v[f.id], { c: 'S:' + x.s.id, sec: x.s.id, uid: '' }, L, x.s.id + '||' + f.id); });
    (S.findings || []).forEach(function (fi) {
      var d = FIND[fi.fid], B = R.b.F[fi.uid]; if (!d) return; esta[fi.uid] = 1; if (!B) { L.push({ c: fi.fid, sec: x.s.id, uid: fi.uid, k: '+', a: '', b: '', h: '' }); return; }
      vivos(d.fields, fi.v, C.ctx(x.s, x.ex, fi)).forEach(function (f) { if (B.ver[f.id] && !C.enLapiz(fi, f.id)) lista(f, B.v[f.id], fi.v[f.id], { c: fi.fid, sec: x.s.id, uid: fi.uid }, L, x.s.id + '|' + fi.uid + '|' + f.id); });
    });
  });
  Object.keys(R.b.F).forEach(function (u) { if (!esta[u] && st().sections[R.b.F[u].sec]) L.push({ c: R.b.F[u].fid, sec: R.b.F[u].sec, uid: u, k: '-', a: '', b: '', h: '' }); });
  return L;
}

// ---------- cómo se escribe ----------
function campo(c, k) { var F = c.slice(0, 2) === 'S:' ? (SEC[c.slice(2)] || {}).fields : (FIND[c] || {}).fields; return (F || []).filter(function (f) { return f.id === k; })[0] || null; }
function donde(c) { return c.slice(0, 2) === 'S:' ? '' : sinPar((FIND[c] || {}).label || ''); }
function rotulo(f, x, c) { if (x === '' || x == null) return ''; if (f.type === 'num' || f.type === 'size') return String(x).replace('.', ',') + (f.unit || (f.type === 'size' ? 'mm' : '')); if (f.type === 'bool') return x ? 'sí' : 'no'; var s = c && c.slice(0, 2) === 'S:' ? SEC[c.slice(2)] : null, o = null; try { o = C.opts(f, s && s.locations).filter(function (y) { return String(y.v) === String(x); })[0]; } catch (e) { } return sinPar(o && o.label || x) || String(x); }
function nom(f) { return sinPar(f && (f.label || f.short) || ''); }
function numero(f) { return f && (f.type === 'num' || f.type === 'size'); }
// clave para juntar correcciones iguales: los números se juntan por dirección (lo sube, lo baja), lo vacío por variable
function clave(e) { var f = campo(e.c, e.k); if (e.k === '+' || e.k === '-') return e.c + '|' + e.k; if (!f) return ''; if (numero(f) && e.a !== '') return e.c + '|' + e.k + '|' + (+e.b < +e.a ? '<' : '>'); if (e.a === '' && !e.m) return e.c + '|' + e.k + '|0'; return e.c + '|' + e.k + '|' + e.a + '|' + e.b; }
function dice(e) { // [de qué se trata, qué hizo el tutor]
  var f = campo(e.c, e.k), d = donde(e.c); if (e.k === '+') return ['Hallazgo que faltaba', d]; if (e.k === '-') return ['Hallazgo de más', d]; if (!f) return ['', ''];
  var t = [d, nom(f)].filter(Boolean).join(' · '), r = function (x) { return rotulo(f, x, e.c); };
  return [t, numero(f) && e.a !== '' ? (+e.b < +e.a ? 'lo baja' : 'lo sube') : e.m ? (e.a === '' ? 'agrega ' + r(e.b) : 'quita ' + r(e.a)) : e.a === '' ? 'estaba sin llenar' : f.type === 'bool' ? (e.b ? 'lo marca' : 'lo desmarca') : r(e.a) + ' → ' + r(e.b)];
}

// ---------- guardar: cifrado con la clave del becado ----------
function PV() { return window.EndoPrevio || null; }
function abierto() { try { return PV() && PV().data(); } catch (e) { return null; } }
function sello(d) { if (!d.cor || typeof d.cor !== 'object' || !Array.isArray(d.cor.e)) d.cor = { e: [], n: 0 }; return d.cor; }
function pend(u) { u = u || uid(); return PEND[u] || (PEND[u] = { e: [], n: 0 }); }
function vacia() { var d = abierto(), P = pend(); if (!d || (!P.e.length && !P.n)) return false; var c = sello(d); c.e = c.e.concat(P.e).slice(-MAX); c.n = (c.n || 0) + P.n; delete PEND[uid()]; PV().persist(); return true; }
function todas() { var d = abierto(), P = pend(); return (d && d.cor && Array.isArray(d.cor.e) ? d.cor.e : []).concat(P.e); }
function cuantos() { var d = abierto(); return ((d && d.cor && d.cor.n) || 0) + pend().n; }
function junta() { var o = {}; todas().forEach(function (e) { var k = clave(e); if (!k) return; if (!o[k]) o[k] = { n: 0, e: e, f: '' }; o[k].n++; if (String(e.f) >= o[k].f) { o[k].f = String(e.f); o[k].e = e; } }); return o; }
function borra() { var d = abierto(); if (d && d.cor) { delete d.cor; PV().persist(); } delete PEND[uid()]; }
function aprueba(callado) {
  var id = rid(), R = REV[id]; if (!R) return; var L = cambios(), P = pend(R.u), f = hoy(), // la revisión es de quien la pidió, aunque entretanto entre otro usuario
    de = L.map(function (e) { return punto(e); });
  L.forEach(function (e) { var x = { f: f, c: e.c, k: e.k, a: e.a, b: e.b }; if (e.m) x.m = 1; P.e.push(x); }); if (!HECHO[id]) { P.n++; HECHO[id] = 1; }
  delete REV[id]; vacia(); FIN = { rid: id, n: L.length, t: Date.now() }; barra(); marca(); setTimeout(barra, 9000);
  if (!callado) try { U.rapido.toast(L.length ? abierto() ? pl(L.length, 'corrección guardada', 'correcciones guardadas') + ' para ti' : pl(L.length, 'corrección', 'correcciones') + ' por guardar' + (conClave() ? ': escribe tu clave arriba' : '') : 'Aprobado sin correcciones'); } catch (e) { }
  vuelo(de);
}
function punto(e) { // desde dónde sale el punto: la opción que eligió el tutor o su palabra en la hoja
  var r = null; [].some.call(document.querySelectorAll('.fld'), function (b) { if (!b._v || !b._fd || b._fd.id !== e.k) return false; var i = quien(b._v); if (!i || i.uid !== e.uid || i.sec !== e.sec) return false; var c = b.querySelector('.chip.on') || b, q = c.getBoundingClientRect(); if (q.width && q.top > 0 && q.bottom < window.innerHeight) r = [q.left + q.width / 2, q.top + q.height / 2]; return !!r; }); return r;
}
function vuelo(de) {
  de = de.filter(Boolean).slice(0, 5); if (!de.length || !U.mov || !U.lugares || U.mov.paso('corrigen') < 2) return;
  setTimeout(function () { var D = document.querySelectorAll('.btbar .corp i'); de.forEach(function (a, i) { var d = D[Math.min(i, D.length - 1)], r = d && d.getBoundingClientRect(); if (!r || !r.width) return; d.style.opacity = 0; U.lugares.vuela('', a, [r.left + r.width / 2, r.top + r.height / 2], 620, i * 120, function () { d.style.opacity = ''; }); }); }, 30);
}

// ---------- la barra de «Mi rol» ----------
function firma() { var R = REV[rid()]; return R ? 'r' + cambios().map(function (e) { return clave(e) + e.uid + e.b; }).join() : FIN && FIN.rid === rid() ? 'f' + FIN.n + (Date.now() - FIN.t < 8900 ? 'a' : 'b') + (pend().e.length ? 'p' : '') : sup() && !C.plantilla() ? 's' : ''; }
function barra() { if (window.EndoBitacora) EndoBitacora.bar(); }
function pone(b) { // la llama bitacora.js cada vez que dibuja su barra; devuelve true si la barra pasa a ser la de la revisión
  if (C.plantilla() || !sup()) return false; var id = rid(), R = REV[id];
  if (R) {
    var L = cambios(), l = mk('div', 'corl'); b.classList.add('corfi', 'cortu'); b.setAttribute('aria-live', 'polite'); b.appendChild(mk('b', 'corq', 'Turno de tu tutor')); if (U.tuto) U.tuto(b, null, 'corrigen', 1);
    if (!L.length) l.appendChild(mk('span', 'corn0', 'Lo que cambie queda guardado para ti.'));
    L.slice(0, 4).forEach(function (e) { var f = e.f, s = mk('span', 'corc'), d = dice(e); if (e.k === '+' || e.k === '-') s.appendChild(mk(e.k === '+' ? 'ins' : 'del', '', d[1])); else { s.appendChild(document.createTextNode(nom(f) + ' ')); if (e.a !== '') s.appendChild(mk('del', '', rotulo(f, e.a, e.c))); if (e.b !== '') { s.appendChild(document.createTextNode(' ')); s.appendChild(mk('ins', '', rotulo(f, e.b, e.c))); } } l.appendChild(s); });
    if (L.length > 4) l.appendChild(mk('span', 'corn0', 'y ' + (L.length - 4) + ' más')); b.appendChild(l);
    b.appendChild(btn('ghost', 'Seguir yo', 'Vuelve a tu turno sin guardar nada', function () { delete REV[id]; barra(); marca(); }));
    b.appendChild(btn('primary', L.length ? 'Aprobar con ' + pl(L.length, 'corrección', 'correcciones') : 'Aprobar sin cambios', 'Se guarda para el becado. También se guarda sola al copiar o imprimir', function () { aprueba(); })); return true;
  }
  if (FIN && FIN.rid === id && (Date.now() - FIN.t < 8900 || pend().e.length)) {
    b.classList.add('corfi'); var g = mk('span', 'corp'); for (var i = 0; i < Math.min(FIN.n, 5); i++) g.appendChild(mk('i')); g.appendChild(document.createTextNode(FIN.n ? pl(FIN.n, 'corrección', 'correcciones') + (pend().e.length ? ' sin guardar' : ' para ti') : 'Sin correcciones')); b.appendChild(g); if (pend().e.length) guarda(b); return false;
  }
  b.appendChild(btn('ghost corb', 'Que lo revise mi tutor', 'Congela lo que elegiste: lo que tu tutor cambie queda guardado para ti, sin datos del paciente', function () { REV[id] = { b: foto(), t: Date.now(), u: uid() }; FIN = null; barra(); marca(); }));
  return false;
}
function conClave() { var A = window.EndoAcceso, id = uid(); return !!(PV() && window.crypto && crypto.subtle && id && A && A.hasPin && A.hasPin(id)); }
function guarda(b) { // historial sin activar o cerrado: se activa ahí mismo, con la clave de siempre
  var A = window.EndoAcceso, P = PV(), id = uid(); if (!conClave()) { b.appendChild(mk('small', 'corn0', 'Se pierden al cerrar: crea tu clave personal en Ajustes para guardarlas cifradas.')); return; }
  var on = P.isOn(id), f = mk('form', 'corf'), i = mk('input', 'xppin'), s = mk('button', 'btn sm primary', 'Guardar cifradas'); i.type = 'password'; i.inputMode = 'numeric'; i.maxLength = 8; i.placeholder = 'tu clave'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Tu clave'); s.type = 'submit'; f.title = on ? 'Abre tu historial cifrado' : 'Activa tu historial cifrado (solo en este equipo)';
  f.appendChild(i); f.appendChild(s); f.addEventListener('keydown', function (e) { e.stopPropagation(); }); f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value; i.value = ''; if (!A.checkUser(id, v)) return U.rapido.toast('Clave incorrecta'); (on ? P.unlock(id, v) : P.enable(id, v)).then(function (ok) { if (ok === false) return; i.blur(); vacia(); U.rapido.toast('Guardadas, cifradas con tu clave'); FIN = null; barra(); }, function () { U.rapido.toast('No se pudo activar en este navegador'); }); }); b.appendChild(f);
}

// ---------- marcas en las tarjetas y en la hoja (solo en pantalla) ----------
var MV = null;
function quien(v) { if (!MV) { MV = new Map(); var S = st().sections; Object.keys(S).forEach(function (k) { MV.set(S[k].v, { sec: k, uid: '', c: 'S:' + k }); (S[k].findings || []).forEach(function (fi) { MV.set(fi.v, { sec: k, uid: fi.uid, c: fi.fid, fi: fi }); }); }); } return MV.get(v); }
function limpia() { [].forEach.call(document.querySelectorAll('.chip.cormio'), function (c) { c.classList.remove('cormio'); }); [].forEach.call(document.querySelectorAll('.corn,.corv'), function (e) { e.remove(); }); [].forEach.call(document.querySelectorAll('#paper .dz[data-antes]'), function (e) { e.removeAttribute('data-antes'); }); }
var hubo = false;
function marca() {
  var R = REV[rid()], s = sup() && !C.plantilla(); if (!s) { if (hubo) limpia(); hubo = false; return; } MV = null; limpia(); hubo = true;
  if (R) {
    [].forEach.call(document.querySelectorAll('.fld'), function (b) {
      var i = b._v && b._fd && quien(b._v), A = i && (i.uid ? R.b.F[i.uid] : R.b.S[i.sec]); if (!A) return; var x = A.v[b._fd.id], y = b._v[b._fd.id]; if (JSON.stringify(x) === JSON.stringify(y)) return;
      [].forEach.call(b.querySelectorAll('.chips>.chip'), function (c) { if (c._v === undefined || c.classList.contains('on')) return; if (Array.isArray(x) ? x.indexOf(c._v) >= 0 : has(x) && String(x) === String(c._v)) { c.classList.add('cormio'); } });
    });
    var H = {}, N = {}; cambios().forEach(function (e) { if (e.h && !e.m && e.a !== '' && e.f.type !== 'bool') { H[e.h] = rotulo(e.f, e.a, e.c); N[e.h] = rotulo(e.f, e.b, e.c); } });
    var Z = {}; [].forEach.call(document.querySelectorAll('#paper .dz'), function (e) { var k = e.getAttribute('data-h'); if (H[k]) (Z[k] = Z[k] || []).push(e); });
    Object.keys(Z).forEach(function (k) { var e = Z[k].filter(function (x) { return x.textContent.trim() === N[k]; })[0] || Z[k][0]; e.setAttribute('data-antes', H[k]); }); return;
  }
  var J = junta(), G = {}; Object.keys(J).forEach(function (k) { var x = J[k]; if (x.n < 2 || x.e.m || x.e.k === '+' || x.e.k === '-') return; var q = x.e.c + '|' + x.e.k; (G[q] = G[q] || []).push(x); }); if (!Object.keys(G).length) return;
  [].forEach.call(document.querySelectorAll('.fld'), function (b) {
    var f = b._fd, i = b._v && f && quien(b._v), L = i && G[i.c + '|' + f.id]; if (!L) return; var y = b._v[f.id]; if (!has(y) || f.type === 'bool' || (i.fi && C.enLapiz(i.fi, f.id))) return; // solo después de que el becado elige
    var id = rid() + i.uid + f.id + y; if (OCULTO[id]) return; var T = L.filter(function (x) { return numero(f) ? x.e.a !== '' : String(x.e.a) === String(y); }).sort(function (p, q) { return q.n - p.n; })[0]; if (!T) return;
    if (!numero(f)) [].forEach.call(b.querySelectorAll('.chips>.chip'), function (c) { if (String(c._v) !== String(T.e.b)) return; var u = mk('u', 'corn', T.n); u.setAttribute('aria-hidden', 'true'); c.appendChild(u); });
    var n = mk('div', 'corv'), ed = b.querySelector('.scl'), cr = U.entredos && U.entredos.criterio ? U.entredos.criterio(f, y, T.e.b, i.c) : ''; n.setAttribute('role', 'note');
    n.appendChild(mk('b', '', T.n + ' veces tu tutor ' + (numero(f) ? (+T.e.b < +T.e.a ? 'lo bajó' : 'lo subió') + '.' : 'cambió ' + rotulo(f, T.e.a, i.c) + ' por ' + rotulo(f, T.e.b, i.c) + '.')));
    if (cr) n.appendChild(document.createTextNode(' ' + cr)); else if (f.type === 'size') n.appendChild(document.createTextNode(' Compáralo con la pinza antes de copiar.'));
    if (cr && ed) { var a = mk('button', 'corx', 'Comparar'); a.type = 'button'; a.onclick = function () { ed.click(); }; n.appendChild(a); }
    var z = mk('button', 'corx', '✕'); z.type = 'button'; z.title = 'No mostrar en este examen'; z.setAttribute('aria-label', 'Ocultar este aviso'); z.onclick = function () { OCULTO[id] = 1; marca(); }; n.appendChild(z); b.appendChild(n);
  });
}
var tm = 0; function luego() { clearTimeout(tm); tm = setTimeout(function () { try { barra(); marca(); } catch (e) { console.error('corrigen', e); } }, 70); }
document.addEventListener('endo:refresh', luego); document.addEventListener('endo:historial', function () { vacia(); luego(); }); document.addEventListener('endo:desbloqueo', luego);
document.addEventListener('endo:registrado', function (e) { try { if (REV[e.detail && e.detail.id]) aprueba(true); } catch (x) { console.error('corrigen', x); } });

// ---------- resumen dentro de la bitácora ----------
function resumen(bx, vuelve) {
  var A = window.EndoAcceso, P = PV(), id = uid(), J = junta(), L = Object.keys(J).map(function (k) { return J[k]; }).sort(function (a, b) { return b.n - a.n || String(b.f).localeCompare(String(a.f)); }).slice(0, 3), c = mk('div', 'corr'), h = mk('div', 'corh'); h.appendChild(mk('h3', null, 'Lo que más te corrigen')); if (cuantos()) h.appendChild(mk('small', null, pl(cuantos(), 'examen', 'exámenes') + ' con tutor')); c.appendChild(h);
  if (id && P && P.isOn(id) && !P.isOpen() && A && A.hasPin(id)) { var f = mk('form', 'corf'), i = mk('input', 'xppin'), s = mk('button', 'btn sm', 'Abrir'); i.type = 'password'; i.inputMode = 'numeric'; i.maxLength = 8; i.placeholder = 'tu clave'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Tu clave'); s.type = 'submit'; f.appendChild(mk('span', null, 'Cifrado con tu clave.')); f.appendChild(i); f.appendChild(s); f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value; i.value = ''; P.unlock(id, v).then(function (ok) { if (ok) vuelve(); }); }); c.appendChild(f); }
  else if (!L.length) c.appendChild(mk('p', 'bpnote', 'Toca «Que lo revise mi tutor» en la barra sobre el informe antes de mostrárselo: aquí verás lo que más se repite.'));
  L.forEach(function (x) { var l = mk('div', 'corln'), t = dice(x.e), a = mk('span', null, t[0] + ' '), p = mk('span', 'corp'); a.appendChild(mk('b', null, t[1])); for (var i = 0; i < Math.min(x.n, 7); i++) p.appendChild(mk('i')); p.appendChild(mk('em', null, x.n)); p.setAttribute('aria-label', pl(x.n, 'vez', 'veces')); l.appendChild(a); l.appendChild(p); c.appendChild(l); });
  if (L.length) { var q = mk('div', 'corpie'); q.appendChild(mk('span', null, 'Sin datos del paciente. Solo tú lo ves: no sale en el informe ni al exportar.')); var b = btn('ghost', 'Borrar', 'Borra tus correcciones guardadas', function () { if (b.dataset.sure) { borra(); vuelve(); marca(); return; } b.dataset.sure = 1; b.textContent = '¿Borrar todas?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Borrar'; } }, 3500); }); q.appendChild(b); c.appendChild(q); }
  bx.appendChild(c);
}
U.corrigen = { firma: firma, barra: pone, resumen: resumen, cambios: function () { return cambios().map(function (e) { return { c: e.c, k: e.k, a: e.a, b: e.b }; }); }, revisa: function () { REV[rid()] = { b: foto(), t: Date.now(), u: uid() }; FIN = null; luego(); }, aprueba: aprueba, activa: function () { return !!REV[rid()]; }, _todas: todas, _marca: marca };
