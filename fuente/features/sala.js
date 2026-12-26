/* ===== sala.js — Modo sala =====
   Una sola pantalla para usar DURANTE el examen: la torre en vivo (torre.js), el mapa para informar tocando (mapa.js),
   el cronómetro de retiro (retiro.js), las fotos rotuladas con el segmento actual y la conclusión escribiéndose.
   No crea datos propios: todo queda en el mismo informe, así que salir a mitad de camino no pierde nada.
   Retiro: parte al marcar «Ciego»; se pausa solo cuando el hallazgo que se informa lleva terapéutica y sigue al volver. */
var U = window.EndoUI; if (!U || !U.rapido || !U.mapaFeature || !U.mapaFeature.workspace) return;
var F = U.mapaFeature, M = U.mapa, S = null;
function HAS(x) { return x != null && String(x).trim() !== ''; }
var SEGS = { eda: ['eso_sup', 'eso_med', 'eso_inf', 'ueg', 'fondo', 'cuerpo', 'angulo', 'antro', 'piloro', 'bulbo', 'd2'], colono: ['ileon', 'ciego', 'asc', 'hep', 'transv', 'espl', 'desc', 'sigma', 'recto'] };
var SHORT = { eso_sup: 'E. sup.', eso_med: 'E. medio', eso_inf: 'E. inf.', d2: 'D2' };
// sitio de la foto en «Fotos del examen»; los que no existen ahí (ángulos del colon, tercios) van con su nombre
var SITE = { ileon: 1, ciego: 1, asc: 1, transv: 1, desc: 1, sigma: 1, recto: 1, ueg: 1, fondo: 1, cuerpo: 1, angulo: 1, antro: 1, piloro: 1, bulbo: 1, d2: 1 };
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, t, fn) { var b = mk('button', c, x); b.type = 'button'; if (t) b.title = t; b.addEventListener('click', fn); return b; }
function reg(id) { return F.regions.filter(function (r) { return r.id === id; })[0]; }
function clk(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
function colon() { return S.part === 'colono'; }
function ret() { var r = U.state()._ret || {}; return { on: !!r.t0, any: !!(r.t0 || r.acc) }; }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }

function open(ex) {
  if (S) return;
  if (typeof ex === 'string') { U.loadNormal(ex); try { U.hideHome(); } catch (e) { } }
  var both = U.state().exam === 'ambos', ov = mk('div', 'ov mapov sala'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Modo sala');
  S = { ov: ov, both: both, part: both ? 'eda' : U.state().exam, seg: '', seen: {}, shots: 0, auto: false, t0: Date.now(), known: {}, theme: document.documentElement.getAttribute('data-theme'), prev: document.activeElement };
  F.finds().forEach(function (x) { S.known[x.fi.uid] = 1; });
  document.documentElement.setAttribute('data-theme', 'dark'); // sala en penumbra; al salir vuelve el tema de siempre
  var hd = mk('div', 'sahd'); S.ttl = mk('b'); hd.appendChild(S.ttl); S.track = mk('div', 'satrk'); hd.appendChild(S.track);
  if (both) { S.swap = btn('btn', '', '', function () { S.part = colon() ? 'eda' : 'colono'; S.seg = ''; track(); paint(); }); hd.appendChild(S.swap); }
  hd.appendChild(btn('btn ghost', 'Salir', 'Volver al informe (Esc). No se pierde nada', close)); hd.appendChild(btn('btn primary', 'Terminar examen', 'Cierra el retiro y muestra el resumen', finish));
  // izquierda: torre + conclusión
  var L = mk('div', 'saleft'); S.host = mk('div', 'savid'); S.none = mk('div', 'sanone');
  S.none.appendChild(mk('b', null, 'Sin video')); S.none.appendChild(mk('p', null, 'Conecta la torre para verla aquí y tomar las fotos ya rotuladas. También puedes informar sin video.'));
  var na = mk('div', 'saft'); na.appendChild(btn('btn primary', 'Conectar la torre', 'Por la capturadora USB (HDMI o SDI)', function () { video(); }));
  if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.isSecureContext) na.appendChild(btn('btn', 'Usar una ventana del computador', 'Si ya ves la torre en otro programa de este computador', function () { video(true); }));
  S.none.appendChild(na); S.host.appendChild(S.none); S.tag = mk('div', 'satag'); S.tag.hidden = true; S.host.appendChild(S.tag); L.appendChild(S.host);
  if (U.carpeta && U.carpeta.ok) { var cv = mk('div', 'sacv'); cv.appendChild(mk('span', null, 'Fotos que guarda la torre:')); cv.appendChild(U.carpeta.button()); L.appendChild(cv); }
  S.lv = mk('div', 'salive'); S.lv.appendChild(mk('b', null, 'Conclusión hasta ahora')); S.lvT = mk('div'); S.lv.appendChild(S.lvT); L.appendChild(S.lv);
  // derecha: reloj + mapa + hallazgo
  var R = mk('div', 'mwork saright'), tm = mk('div', 'satime'), tx = mk('div', 'satx'); S.tm = tm;
  S.clk = mk('div', 'saclk', '0:00'); S.clk.setAttribute('role', 'timer'); S.clkS = mk('div', 'saclks'); S.bar = mk('div', 'sabar'); S.bar.appendChild(mk('i')); S.bar.title = 'Meta de calidad: promedio de 8 minutos';
  tx.appendChild(S.clkS); tx.appendChild(S.bar); S.rb = btn('btn sarb', '', '', function () { var r = ret(); S.auto = false; if (r.on) U.retiro.pause(); else if (r.any) U.retiro.start(); else go('ciego'); paint(); });
  tm.appendChild(S.clk); tm.appendChild(tx); tm.appendChild(S.rb); R.appendChild(tm);
  var wb = mk('div', 'mwb'); R.appendChild(wb);
  var g = mk('div', 'sag'); g.appendChild(L); g.appendChild(R); ov.appendChild(hd); ov.appendChild(g); document.body.appendChild(ov);
  ov.remove = close; // cualquier cierre (incluido el Esc general) apaga el video y devuelve el tema
  U.torre.label = photoLabel; if (U.carpeta) U.carpeta.label = photoLabel;
  S.W = F.workspace(wb, { onView: onView }); track();
  S.tick = setInterval(paint, 250); document.addEventListener('keydown', key, true); document.addEventListener('endo:refresh', live); document.addEventListener('endo:torrefoto', onShot); document.addEventListener('endo:torrecerrada', noVideo);
  if (U.torre.isOpen() || U.torre.known()) video(); if (U.carpeta) U.carpeta.ready.then(function () { if (S && U.carpeta.state().name) U.carpeta.start(false); });
  awake(); live(); paint(); ov.tabIndex = -1; ov.focus({ preventScroll: true });
}
// la pantalla no se apaga durante el examen (donde el navegador lo permite)
function awake() { try { if (navigator.wakeLock && S) navigator.wakeLock.request('screen').then(function (w) { if (S) S.wake = w; else w.release(); }, function () { }); } catch (e) { } }
document.addEventListener('visibilitychange', function () { if (S && !document.hidden) awake(); });
function video(win) { if (U.torre.open(S.host, win) === false) return; S.none.hidden = true; S.ov.classList.add('hasv'); }
function noVideo() { if (!S) return; S.none.hidden = false; S.ov.classList.remove('hasv'); }
function onShot() { if (S) S.shots++; }
function photoLabel() { if (!S || !S.seg) return null; var r = reg(S.seg); return SITE[S.seg] ? { site: S.seg, short: r.s } : { txt: r.name, short: r.s }; }
function track() {
  S.ov.classList.toggle('p-eda', !colon()); S.ov.classList.toggle('p-colono', colon());
  S.ttl.textContent = colon() ? 'Colonoscopia' : 'Endoscopia alta'; if (S.swap) { S.swap.textContent = colon() ? 'Volver a la EDA' : 'Pasar a colonoscopia'; }
  S.track.innerHTML = ''; SEGS[S.part].forEach(function (id) { var b = btn('sasg', SHORT[id] || reg(id).s, 'Estoy en ' + reg(id).name.toLowerCase(), function () { go(id); }); b.setAttribute('data-s', id); S.track.appendChild(b); });
}
function setSeg(id) {
  if (SEGS[S.part].indexOf(id) < 0) { S.part = SEGS.eda.indexOf(id) >= 0 ? 'eda' : 'colono'; track(); }
  S.seg = id; S.seen[id] = 1; if (id === 'ciego' && !ret().any && !S.retMs) U.retiro.start();
}
function go(id) { if (S.W.uid || S.W.reg) S.W.home(); setSeg(id); paint(); }
// ¿el hallazgo lleva terapéutica? Decide la pausa del retiro (biopsias no)
function therapy(uid) {
  var x = F.finds().filter(function (y) { return y.fi.uid === uid; })[0]; if (!x) return false; var v = x.fi.v;
  return ['reseccion', 'manejo', 'tx'].some(function (k) { var a = v[k]; if (a == null || a === '' || !(x.def.fields || []).some(function (f) { return f.id === k; })) return false; return Array.isArray(a) ? a.length > 0 : !/^(no|bx|bxm|bob)$/.test(a) && !/biops/i.test(a); });
}
function autoPause() {
  if (!S || !S.W || !S.W.uid) return; var u = S.W.uid, t = therapy(u);
  if (t && ret().on && !S.known[u]) { S.auto = true; U.retiro.pause(); } // solo la primera vez: reabrir un hallazgo para corregirlo no detiene el reloj
  else if (!t && S.auto) resume();
  if (t) S.known[u] = 1;
}
function resume() { if (S.auto) { S.auto = false; if (!ret().on && ret().any) U.retiro.start(); } }
function onView(name, W) {
  if (!S || !S.W) return;
  if (name !== 'edit') resume();
  if (name === 'pick' && W.reg) setSeg(W.reg.id);
  if (name === 'edit') autoPause();
  paint();
}
function paint() {
  if (!S || S.done) return; var r = ret(), ms = colon() ? (r.any ? U.retiro.ms() : S.retMs || 0) : Date.now() - S.t0;
  S.tm.classList.toggle('run', !colon() || r.on); S.tm.classList.toggle('ok', colon() && ms >= 480000); S.bar.hidden = S.rb.hidden = !colon();
  S.clk.textContent = clk(ms);
  S.clkS.textContent = !colon() ? 'Tiempo de examen' : r.on ? 'Retiro en curso' : S.auto ? 'Retiro en pausa: terapéutica' : r.any ? 'Retiro en pausa' : S.retMs ? 'Retiro terminado' : 'El retiro parte al llegar al ciego';
  S.bar.firstChild.style.width = Math.min(100, ms / 4800) + '%'; S.rb.textContent = r.on ? 'Pausar' : r.any ? 'Seguir' : 'Llegué al ciego';
  S.tag.textContent = S.seg ? reg(S.seg).name : ''; S.tag.hidden = !S.seg;
  Array.prototype.forEach.call(S.track.children, function (b) { var id = b.getAttribute('data-s'), c = id === S.seg; b.classList.toggle('cur', c); if (c) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('seen', !!S.seen[id]); });
}
function live() {
  if (!S) return; autoPause(); var L = F.finds(); S.lvT.innerHTML = '';
  if (!L.length) S.lvT.appendChild(mk('p', 'z', 'Sin hallazgos: el informe queda como examen normal.'));
  L.forEach(function (x) { S.lvT.appendChild(mk('p', null, M.tight(M.upper(F.sum(x, false))))); }); S.lvT.scrollTop = 1e5;
}
function key(e) {
  if (!S || e.defaultPrevented || e.key !== 'Escape') return;
  if (document.querySelector('.scpop')) return; var ovs = document.querySelectorAll('.ov'); if (ovs[ovs.length - 1] !== S.ov) return;
  if (S.done) { e.preventDefault(); e.stopPropagation(); back(); return; }
  if (S.ov.querySelector('.mwp').getAttribute('data-v') === 'home') { e.preventDefault(); e.stopPropagation(); close(); }
}
// volver tras «Terminar»: el retiro medido queda en pausa y se puede seguir
function back() {
  if (!S.done) return; S.done.remove(); S.done = null; S.hecho = 0;
  if (S.retMs && !ret().any) { U.state()._ret = { acc: S.retMs, t0: 0 }; S.retBack = S.retMs; S.retMs = 0; }
  paint();
}
function finish() {
  if (S.W.uid || S.W.reg) S.W.home(); S.auto = false;
  if (ret().any) { S.retMs = U.retiro.ms(); U.retiro.stop(); }
  resumen();
}
// ---------- segmentos que nadie marcó (v1.2.79): el informe los daría por normales sin que el médico lo haya dicho ----------
var HASTA = { recto: 'recto', sigma: 'colon sigmoides', desc: 'colon descendente', espl: 'ángulo esplénico', transv: 'colon transverso', hep: 'ángulo hepático', asc: 'colon ascendente' };
var SECD = { eso_sup: 'esofago', eso_med: 'esofago', eso_inf: 'esofago', ueg: 'esofago', fondo: 'estomago', cuerpo: 'estomago', angulo: 'estomago', antro: 'estomago', piloro: 'piloro', bulbo: 'duodeno', d2: 'duodeno' };
var NOM = { eso_sup: 'tercio superior del esófago', eso_med: 'tercio medio del esófago', eso_inf: 'tercio inferior del esófago', ueg: 'unión esofagogástrica', fondo: 'fondo', cuerpo: 'cuerpo', angulo: 'ángulo', antro: 'antro', piloro: 'píloro' };
function lista(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]; }
function ni(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' ni ' + a[a.length - 1]; }
function sinMarcar(part) {
  var st = U.state(), sec = st.sections, seen = Object.assign({}, S.seen);
  if (st.exam !== 'ambos' && st.exam !== part) return [];
  F.finds().forEach(function (x) { var g = null; try { g = F.regionOf(x.sec, x.fi); } catch (e) { } if (g) seen[g.id] = 1; });
  if (part === 'colono') {
    var v = sec.col_datos && sec.col_datos.v || {}, A = v.alcance || 'ciego'; if (A !== 'ciego' && A !== 'incompleto') return []; // colon operado: el recorrido es otro
    var tope = A === 'incompleto' ? Object.keys(HASTA).filter(function (k) { return HASTA[k] === v.hasta; })[0] : '';
    return SEGS.colono.filter(function (id, i) { return !seen[id] && !(id === 'ileon' && v.ileo === 'No') && !(tope && i < SEGS.colono.indexOf(tope)); });
  }
  var corto = F.finds().some(function (x) { return x.fi.fid === 'duo_limitacion'; }), solo = sec.duodeno && sec.duodeno.v.alcance === 'bulbo';
  var ov = function (k) { return sec[k] && HAS(sec[k].ovNormal); };
  return SEGS.eda.filter(function (id) { return !seen[id] && !(corto && SECD[id] === 'duodeno') && !(solo && id === 'd2') && !(id === 'bulbo' && seen.d2) && !ov(SECD[id]); });
}
// colono: lo no marcado más allá del último segmento marcado es «hasta dónde llegué»; lo de en medio se pasó
function llegue(M) { var i = 0; while (i < SEGS.colono.length && M.indexOf(SEGS.colono[i]) >= 0) i++; var k = SEGS.colono[i]; return i > 1 && HASTA[k] ? k : ''; }
function vistos(M) { M.forEach(function (id) { S.seen[id] = 1; }); S.dicho = 1; resumen(); }
function noExplore(part, M) {
  U.rapido.undoGroup(function () {
    var st = U.state(), sec = st.sections;
    if (part === 'colono') {
      var k = llegue(M), v = sec.col_datos.v; st._qc = st._qc || {};
      if (k) { v.alcance = 'incompleto'; v.hasta = HASTA[k]; v.motivo = ''; st._qc['col_datos|alcance'] = 1; st._falta = (st._falta || []).filter(function (x) { return x.k !== 'motivo'; }).concat({ k: 'motivo', sec: 'col_datos', fid: 'motivo', label: 'Motivo del examen incompleto' }); }
      else if (M.indexOf('ileon') >= 0) { v.ileo = 'No'; st._qc['col_datos|ileo'] = 1; }
      return;
    }
    var duo = M.filter(function (id) { return SECD[id] === 'duodeno'; });
    if (duo.length === 2) { var u = U.addFinding('duodeno', 'duo_limitacion', true, true), f = sec.duodeno.findings.filter(function (x) { return x.uid === u || x.fid === 'duo_limitacion'; }).pop(); if (f) f.v.hasta = ''; }
    else if (duo[0] === 'd2') sec.duodeno.v.alcance = 'bulbo';
    var fuera = [];
    ['esofago', 'estomago', 'piloro'].forEach(function (k) {
      if (!sec[k]) return; var T = SEGS.eda.filter(function (id) { return SECD[id] === k; }), N = T.filter(function (id) { return M.indexOf(id) >= 0; }); if (!N.length) return;
      var V = T.filter(function (id) { return N.indexOf(id) < 0; }), corto = function (L) { return L.map(function (id) { return NOM[id].replace(/ del esófago$/, ''); }); };
      var no = !V.length ? 'No se explora' + (k === 'piloro' ? '' : k === 'esofago' ? ' el esófago' : ' el estómago') + '.' : 'No se explora' + (N.length > 1 ? 'n ' : ' ') + ni(corto(N)) + '.';
      if (sec[k].findings.length) sec[k].note = (HAS(sec[k].note) ? String(sec[k].note).replace(/\s*$/, ' ') : '') + no;
      else sec[k].ovNormal = (V.length ? 'Mucosa de ' + lista(corto(V)) + ' de aspecto normal. ' : '') + no;
      fuera = fuera.concat(V.length ? N.map(function (id) { return NOM[id]; }) : [{ esofago: 'esófago', estomago: 'estómago', piloro: 'píloro' }[k]]);
    });
    if (fuera.length) {
      var tx = 'Examen incompleto: no se explora' + (fuera.length > 1 ? 'n ' : ' ') + ni(fuera) + '.', hay = SEGS.eda.some(function (id) { return sec[SECD[id]] && sec[SECD[id]].findings.length; });
      if (hay) st.conclExtra.push({ uid: 'sala' + Date.now().toString(36), text: tx, exam: 'eda' }); else { st.conclNormOv = st.conclNormOv || {}; st.conclNormOv.eda = tx; }
    }
  });
  M.forEach(function (id) { S.seen[id] = 1; }); S.dicho = 1; U.rapido.renderAll(); resumen();
}
// lo que siga sin responder queda «por confirmar» antes de copiar
function pendientes() {
  var st = U.state(); if (!st || !st.sections) return; st._falta = (st._falta || []).filter(function (x) { return !/^sala/.test(x.k); });
  ['eda', 'colono'].forEach(function (p) { var M = S.hecho ? sinMarcar(p) : []; if (!M.length) return; var k = SECD[M[0]] || (M[0] === 'ileon' ? 'ileon' : M[0] === 'recto' ? 'recto' : 'colon'); st._falta.push({ k: 'sala|' + p, sec: k, fid: '', soft: 1, label: 'Sin marcar en Modo sala: ' + M.map(function (id) { return SHORT[id] || reg(id).s; }).join(', ') }); });
}
function resumen() {
  if (S.done) { S.done.remove(); S.done = null; } S.hecho = 1;
  var L = F.finds(), miss = L.filter(function (x) { return F.miss(x).length; }), mi = Math.floor((S.retMs || 0) / 30000) / 2, sin = { eda: sinMarcar('eda'), colono: sinMarcar('colono') }, falta = sin.eda.length + sin.colono.length, fr = (U.toText().match(/^Frasco \d+/gm) || []).length, col = U.state().exam !== 'eda';
  paint(); var d = S.done = mk('div', 'sadone'), c = mk('div', 'sadc'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Resumen del examen'); c.appendChild(mk('h2', null, miss.length || falta ? 'Falta poco' : 'Informe listo para revisar'));
  var ul = mk('div', 'sast'), st = function (n, t) { var x = mk('div'); x.appendChild(mk('b', null, String(n))); x.appendChild(mk('span', null, t)); ul.appendChild(x); }, pl = function (n, a, b) { st(n, n === 1 ? a : b); };
  pl(L.length, 'hallazgo', 'hallazgos'); pl(fr, 'frasco', 'frascos'); pl(U.fotos.count(), 'foto', 'fotos'); if (mi >= 1) st(String(mi).replace('.', ',') + ' min', 'de retiro'); c.appendChild(ul);
  ['eda', 'colono'].forEach(function (p) {
    var M = sin[p]; if (!M.length) return; var bx = mk('div', 'sasin'), k = p === 'colono' ? llegue(M) : '', ileo = p === 'colono' && !k && M[0] === 'ileon';
    bx.appendChild(mk('b', null, (S.both ? (p === 'eda' ? 'EDA: ' : 'Colonoscopia: ') : '') + (M.length === 1 ? 'Sin marcar: ' + reg(M[0]).name : M.length + ' segmentos sin marcar')));
    bx.appendChild(mk('p', null, 'El informe ' + (M.length === 1 ? 'lo describe como normal' : 'los describe como normales') + '. ' + (M.length === 1 ? '¿Lo viste?' : 'Toca los que sí viste o responde por todos.')));
    var ch = mk('div', 'sasch'); if (M.length > 1 || k) M.forEach(function (id) { ch.appendChild(btn('sasg', reg(id).name, 'Lo vi, sin lesiones', function () { vistos([id]); })); }); bx.appendChild(ch);
    var bb = mk('div', 'saft'); bb.appendChild(btn('btn', M.length === 1 ? 'Lo vi, sin lesiones' : 'Los vi, sin lesiones', 'Queda descrito como normal', function () { vistos(M); }));
    if (p === 'eda' || k || ileo) bb.appendChild(btn('btn', p === 'eda' ? (M.length === 1 ? 'No lo exploré' : 'No los exploré') : k ? 'Llegué hasta ' + HASTA[k] : 'Sin ileoscopia', 'El informe lo dice así', function () { noExplore(p, k ? M.filter(function (id) { return SEGS.colono.indexOf(id) < SEGS.colono.indexOf(k); }) : ileo ? ['ileon'] : M); }));
    bx.appendChild(bb); c.appendChild(bx);
  });
  miss.forEach(function (x) { c.appendChild(btn('sams', F.sum(x) + '. Falta: ' + F.miss(x).join(', '), 'Completar', function () { back(); S.W.edit(x.fi.uid); })); });
  if (col && mi < 1) c.appendChild(mk('p', 'sanr', 'No se midió el retiro: el informe queda con el tiempo que escribas en «Tiempo de retiro».'));
  var ft = mk('div', 'saft'); ft.appendChild(btn('btn primary', 'Revisar el informe', '', close)); if (U.fotoed && U.fotos.count()) ft.appendChild(btn('btn', 'Editar las fotos', 'Luz, recorte, flechas y medidas antes de cerrar el informe', function () { U.fotoed.open(); })); ft.appendChild(btn('btn ghost', 'Volver a la sala', '', back)); c.appendChild(ft); d.appendChild(c); S.ov.appendChild(d); ft.firstChild.focus();
}
function close() {
  if (!S) return; resume(); pendientes(); if (S.retBack && !ret().on && U.retiro.ms() === S.retBack) U.retiro.reset(); // no siguió midiendo: ya está escrito en el informe
  var s = S; S = null;
  clearInterval(s.tick); document.removeEventListener('keydown', key, true); document.removeEventListener('endo:refresh', live); document.removeEventListener('endo:torrefoto', onShot); document.removeEventListener('endo:torrecerrada', noVideo);
  U.torre.label = null; if (U.carpeta) U.carpeta.label = null; U.torre.close(); try { if (s.wake) s.wake.release(); } catch (e) { }
  Element.prototype.remove.call(s.ov); document.documentElement.setAttribute('data-theme', s.theme || 'light'); U.rapido.renderAll();
  try { if (s.prev && s.prev.isConnected) s.prev.focus({ preventScroll: true }); } catch (e) { }
}
// ---------- entradas: una por examen en el Inicio y un botón en la barra superior ----------
var IC = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><circle cx="12" cy="10" r="2.6"/></svg>';
function scan() {
  Array.prototype.forEach.call(document.querySelectorAll('#home .hcard[data-home]'), function (c) {
    if (c.querySelector('.sahm')) return; var ex = c.getAttribute('data-home'), at = c.querySelector('.dx-hb2') || c.querySelector('.hgo'); if (!at) return;
    var b = btn('sahm', '', 'Para usar durante el examen: torre en vivo, mapa, retiro y fotos en una pantalla', function (e) { e.stopPropagation(); e.preventDefault(); open(ex); }); b.innerHTML = IC + '<span>Modo sala</span>';
    b.addEventListener('keydown', function (e) { e.stopPropagation(); }); at.parentNode.insertBefore(b, at.nextSibling);
  });
  var tb = document.querySelector('.top .tb'); if (!tb || tb.querySelector('.salabtn')) return;
  var t = btn('btn ghost salabtn', '', 'Modo sala: torre, mapa, retiro y fotos en una pantalla, durante el examen', function () { open(); }); t.setAttribute('aria-label', 'Modo sala'); t.innerHTML = IC + '<span class="salx">Sala</span>';
  tb.insertBefore(t, tb.firstChild);
}
(function boot() { var t = document.querySelector('.top'); if (!t) return setTimeout(boot, 50); scan(); try { new MutationObserver(scan).observe(document.body, { childList: true }); new MutationObserver(scan).observe(t, { childList: true, subtree: true }); } catch (e) { } })();
U.sala = { open: open, close: close, go: function (id) { if (S) go(id); }, isOpen: function () { return !!S; } };
