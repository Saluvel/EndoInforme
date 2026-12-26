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

// los segmentos ya vistos de este informe: salir de la sala (o recargar) y volver no los borra
var KV = 'endoinforme.v1.salaVistos', VI = null; // { informe: { segmento: 1 } }, los últimos 6
function VIS() { var r = U.state()._rid; if (!VI) try { VI = JSON.parse(sessionStorage.getItem(KV) || 'null'); } catch (e) { } if (!VI || VI.s && VI.r) VI = {}; return VI[r] = VI[r] || {}; }
document.addEventListener('endo:otroid', function (e) { var d = e.detail || {}; if (!VI) return; if (VI[d.de]) VI[d.a] = VI[d.de]; }); // el mismo examen con otro número
function guardaVistos() { if (S && VI) { var r = U.state()._rid; delete VI[r]; VI[r] = S.seen; Object.keys(VI).slice(0, -6).forEach(function (k) { delete VI[k]; }); try { sessionStorage.setItem(KV, JSON.stringify(VI)); } catch (e) { } } }
function open(ex) {
  if (S) return;
  if (typeof ex === 'string') { U.loadNormal(ex); try { U.hideHome(); } catch (e) { } }
  var both = U.state().exam === 'ambos', ov = mk('div', 'ov mapov sala'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Modo sala');
  S = { ov: ov, both: both, part: both ? 'eda' : U.state().exam, seg: '', seen: VIS(), shots: 0, auto: false, t0: Date.now(), known: {}, theme: document.documentElement.getAttribute('data-theme'), prev: document.activeElement };
  F.finds().forEach(function (x) { S.known[x.fi.uid] = 1; });
  document.documentElement.setAttribute('data-theme', 'dark'); // sala en penumbra; al salir vuelve el tema de siempre
  var hd = mk('div', 'sahd'); S.ttl = mk('b'); hd.appendChild(S.ttl); S.track = mk('div', 'satrk'); hd.appendChild(S.track);
  if (both) { S.swap = btn('btn', '', '', function () { S.part = colon() ? 'eda' : 'colono'; S.seg = ''; track(); paint(); }); hd.appendChild(S.swap); }
  if (U.tuto) U.tuto(hd, null, 'sala', 1);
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
  S.cta = mk('div', 'sacta'); S.cta.hidden = true; R.appendChild(S.cta); var wb = mk('div', 'mwb'); R.appendChild(wb);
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
  S.seg = id; S.seen[id] = 1; guardaVistos(); var dv0 = (U.state()._sno || {}).dv; if (sinVer(id) || enTodo(id) || quedo(id) || SECD[id] === 'duodeno' && dv0 && (id === 'd2' || dv0.indexOf(id) >= 0)) { U.rapido.undoGroup(function () { var k = SECD[id], x = U.state().sections[k] && U.state().sections[k].nx, q = function (y) { return y !== id; }; if (x && (sinVer(id) || enTodo(id))) { noVi(k, x.ids.filter(q), (x.todo || x.ids).filter(q)); noViC(); } vuelve(id); }); U.rapido.renderAll(); } /* lo había dado por no explorado y volvió */
  if (id === 'ciego' && !ret().any && !S.retMs) U.retiro.start();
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
  S.tag.textContent = S.seg ? reg(S.seg).name : ''; S.tag.hidden = !S.seg; haces();
  Array.prototype.forEach.call(S.track.children, function (b) { var id = b.getAttribute('data-s'), c = id === S.seg; b.classList.toggle('cur', c); if (c) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('seen', !!S.seen[id]); });
}
function live() {
  if (!S) return; autoPause(); cuenta(); if (S.done && S.fr !== firmaR()) resumen(); /* Ctrl+Z con el resumen abierto */ var L = F.finds(), ant = S.lvA, N = {}; S.lvT.innerHTML = '';
  if (!L.length) S.lvT.appendChild(mk('p', 'z', 'Sin hallazgos: el informe queda como examen normal.'));
  L.forEach(function (x) { var t = M.tight(M.upper(F.sum(x, false))), p = mk('p', ant && ant[x.fi.uid] !== t ? 'nuevo' : null, t); N[x.fi.uid] = t; S.lvT.appendChild(p); }); S.lvA = N; var nv = S.lvT.querySelector('.nuevo'); if (nv) nv.scrollIntoView({ block: 'nearest' }); else S.lvT.scrollTop = 1e5;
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
// ---------- «La cuenta de la sala» (v1.2.80): cada clip, banda, ml o dosis se cuenta con un toque mientras pasa ----------
// La ficha aparece solo con la terapia marcada (o el fármaco elegido). Mientras no se toca no hay número: queda por llenar.
// Se guarda la hora de cada toque en state._cta; al informe va solo el total. Cuenta y recuerda, nunca opina sobre la dosis.
var CT = [['adr_ml', 'tx', 'adrenalina', 'Adrenalina', 'ml', 1], ['clips_n', 'tx', 'clips', 'Hemoclips', '', 1], ['bandas_tx', 'tx', 'banda', 'Bandas', '', 1], ['bandas', 'txv', 'ligadura', 'Bandas', '', 1], ['esc_ml', 'txv', 'esclero', 'Esclerosante', 'ml', 1],
  ['bandas', 'txg', 'ligadura', 'Bandas', '', 1], ['ciano_ml', 'txg', 'ciano', 'Cianoacrilato', 'ml', 0.5], ['clips', 'hemostasia', 'clips', 'Clips', '', 1]];
var SED = { eda_datos: [['midazolam_mg', 'Midazolam', 'mg', 1], ['fentanilo_ug', 'Fentanilo', 'µg', 25]], col_datos: [['midaz', 'Midazolam', 'mg', 1], ['fenta', 'Fentanilo', 'µg', 25]] };
var C = U.campo;
function numero(x) { var n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) ? n : 0; }
function coma(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }
function hora(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function hace(t) { var s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'hace ' + s + 's' : s < 3600 ? 'hace ' + Math.floor(s / 60) + ' min' : 'a las ' + hora(t); }
function campoV(sid, fi, id) { var s = M.SEC[sid], def = fi ? M.FIND[fi.fid] : s, f = def && (def.fields || []).filter(function (z) { return z.id === id; })[0]; if (!f) return null; try { return !f.show || f.show(fi ? fi.v : U.state().sections[sid].v, C.ctx(s, s.exam === 'both' ? S ? S.part : 'eda' : s.exam, fi || undefined)) ? f : null; } catch (e) { return null; } }
function eventos(k) { var st = U.state(), T = st && st._cta; return T && T[k] || []; }
function fichas() { // [{ k, sid, fi, id, n: nombre, de: a qué hallazgo, u: unidad, p: paso, v: valor, hab: dosis habitual sin contar }]
  var o = [], st = U.state(), sec = st.sections, qi = null;
  ['eda_datos', 'col_datos'].forEach(function (sid) {
    if (!sec[sid] || !S || (sid === 'col_datos') !== (st.exam === 'colono')) return; SED[sid].forEach(function (x) {
      if (!campoV(sid, null, x[0])) return; var k = sid + '||' + x[0], v = sec[sid].v[x[0]], E = eventos(k), hab = false;
      if (HAS(v) && !E.length) { qi = qi || U.hoja.qualityItems(); hab = qi.some(function (q) { return q.sec === sid && q.fid === x[0] && !q.ok; }); }
      o.push({ k: k, sid: sid, fi: null, id: x[0], n: x[1], de: '', u: x[2], p: x[3], v: v, hab: hab, sed: 1 });
    });
  });
  F.finds().forEach(function (x) {
    CT.forEach(function (c) { var t = x.fi.v[c[1]]; if (!(Array.isArray(t) ? t.indexOf(c[2]) >= 0 : t === c[2]) || !campoV(x.sec, x.fi, c[0]) || !campoV(x.sec, x.fi, c[1])) return; o.push({ k: x.sec + '|' + x.fi.uid + '|' + c[0], sid: x.sec, fi: x.fi, id: c[0], n: c[3], de: x.def.label.replace(/\s*[(\/].*$/, ''), u: c[4], p: c[5], v: x.fi.v[c[0]] }); });
    var r = campoV(x.sec, x.fi, 'tx_res'); if (r) o.push({ k: x.sec + '|' + x.fi.uid + '|tx_res', sid: x.sec, fi: x.fi, id: 'tx_res', n: 'Resultado', de: x.def.label.replace(/\s*[(\/].*$/, ''), res: r.options, v: x.fi.v.tx_res });
  });
  return o;
}
function escribe(f, v) {
  var st = U.state(); if (f.fi) { f.fi.v[f.id] = v; C.dicho(f.fi.uid, f.id); } else { st.sections[f.sid].v[f.id] = v; st._qc = st._qc || {}; st._qc[f.sid + '|' + f.id] = 1; }
  S.gira = f.k; U.hoja.refresh(); if (f.fi && S.W.uid === f.fi.uid) S.W.edit(f.fi.uid);
}
function suma(k, d) {
  var f = fichas().filter(function (x) { return x.k === k; })[0]; if (!f) return; M.snapshot(); var st = U.state(); st._cta = st._cta || {}; var E = st._cta[k] = (st._cta[k] || []).slice(), v = f.hab ? 0 : numero(f.v);
  if (d > 0) { E.push([Date.now(), f.p]); v += f.p; } else { var u = E.pop(); v = Math.max(0, v - (u ? u[1] : f.p)); }
  if (!E.length) delete st._cta[k]; S.sube = d > 0; escribe(f, v > 0 ? Math.round(v * 100) / 100 : '');
}
function sinEvento(k, i) { var f = fichas().filter(function (x) { return x.k === k; })[0], st = U.state(), E = eventos(k); if (!f || !E[i]) return; M.snapshot(); var v = Math.max(0, numero(f.v) - E[i][1]); st._cta[k] = E.filter(function (z, j) { return j !== i; }); if (!st._cta[k].length) delete st._cta[k]; S.sube = false; escribe(f, v > 0 ? Math.round(v * 100) / 100 : ''); }
function cuenta() {
  if (!S || !S.cta) return; var fo = document.activeElement, fc = fo && S.cta.contains(fo) ? fo.closest('[data-k]') : null, fk = fc && fc.getAttribute('data-k'), fi0 = fc ? [].indexOf.call(fc.querySelectorAll('button'), fo) : -1;
  if (fk) setTimeout(function () { if (!S || document.activeElement !== document.body) return; var c = [].filter.call(S.cta.children, function (x) { return x.getAttribute('data-k') === fk; })[0], B = c ? c.querySelectorAll('button') : [], b = B[Math.min(fi0, B.length - 1)]; if (b) b.focus({ preventScroll: true }); }, 0); // con teclado, el foco se queda en el mismo botón
  var L = fichas(), gira = S.gira, ab = S.lista; S.gira = ''; S.cta.hidden = !L.length; S.cta.innerHTML = ''; var haySed = L.some(function (f) { return f.sed; }), hayTx = L.some(function (f) { return !f.sed; }); S.cta.classList.toggle('solo', haySed && !hayTx);
  L.sort(function (a, b) { return (a.sed || 0) - (b.sed || 0); }).forEach(function (f) {
    var c = mk('div', 'sacf' + (f.sed ? ' sed' : '') + (f.res ? ' res' : '')), E = eventos(f.k), hay = HAS(f.v), h = mk('div', 'sacn'); c.setAttribute('data-k', f.k); h.appendChild(mk('b', null, f.n)); if (f.de && L.filter(function (z) { return z.de && z.de !== f.de; }).length) h.appendChild(mk('small', null, f.de)); c.appendChild(h);
    if (f.res) {
      var g = mk('div', 'sacr'); f.res.forEach(function (r) { var b = btn('chip' + (f.v === r.v ? ' on' : ''), r.label, r.hint || '', function () { M.snapshot(); escribe(f, f.v === r.v ? '' : r.v); }); b.setAttribute('aria-pressed', f.v === r.v); g.appendChild(b); }); c.appendChild(g); S.cta.appendChild(c); return;
    }
    var n = mk('div', 'sacv2' + (hay ? f.hab ? ' lz' : '' : ' vac')), t = mk('span', gira === f.k ? S.sube ? 'rueda' : 'baja' : null, hay ? coma(numero(f.v)) : '0'); n.appendChild(t); if (f.u) n.appendChild(mk('i', null, f.u)); c.appendChild(n);
    var e = btn('sach', '', E.length ? 'Ver las horas o quitar una' : '', function () { if (!eventos(f.k).length) return; S.lista = S.lista === f.k ? '' : f.k; cuenta(); }); e.setAttribute('data-t', E.length ? E[E.length - 1][0] : ''); e.textContent = E.length ? hace(E[E.length - 1][0]) : f.hab ? 'habitual, sin contar' : hay ? 'escrito a mano' : 'nada aún'; c.appendChild(e);
    var w = mk('div', 'sacb'), mas = btn('btn primary', '+' + coma(f.p) + (f.u && f.p !== 1 ? '' : ''), 'Sumar ' + coma(f.p) + (f.u || '') + ' de ' + f.n.toLowerCase(), function () { suma(f.k, 1); }), men = f.hab ? btn('btn', '✓ ' + coma(numero(f.v)), 'Confirmar la dosis habitual sin contarla', function () { M.snapshot(); escribe(f, f.v); }) : btn('btn', '−', 'Quitar el último', function () { suma(f.k, -1); });
    if (!f.hab && !hay) men.disabled = true; mas.setAttribute('aria-label', 'Sumar ' + coma(f.p) + (f.u || '') + ' de ' + f.n); men.setAttribute('aria-label', f.hab ? 'Confirmar ' + coma(numero(f.v)) + f.u + ' de ' + f.n : 'Quitar el último de ' + f.n); w.appendChild(men); w.appendChild(mas); if (gira === f.k && S.sube) mas.classList.add('late'); c.appendChild(w);
    if (ab === f.k && E.length) { var p = mk('div', 'sacl'); E.forEach(function (x, i) { var r = mk('span', null, hora(x[0]) + ' · ' + coma(x[1]) + (f.u || '')); r.appendChild(btn('', '✕', 'Quitar', function () { sinEvento(f.k, i); })); p.appendChild(r); }); c.appendChild(p); }
    S.cta.appendChild(c);
  });
}
function haces() { if (S.hz === Math.floor(Date.now() / 1000)) return; S.hz = Math.floor(Date.now() / 1000); Array.prototype.forEach.call(S.cta ? S.cta.querySelectorAll('.sach[data-t]') : [], function (e) { var t = +e.getAttribute('data-t'); if (t) e.textContent = hace(t); }); }
function registro() { // para la hoja de enfermería: qué y a qué hora
  return fichas().filter(function (f) { return !f.res && eventos(f.k).length; }).map(function (f) { return f.n + ' ' + coma(numero(f.v)) + (f.u || '') + ': ' + eventos(f.k).map(function (x) { return hora(x[0]) + (f.p === x[1] && !f.u ? '' : ' (' + coma(x[1]) + (f.u || '') + ')'); }).join(', '); });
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
  F.finds().forEach(function (x) { var g = null; try { g = F.regionOf(x.sec, x.fi, true); } catch (e) { } if (g) seen[g.id] = 1; nombra(x.sec, x.fi).concat(F.tramo ? F.tramo(x.fi) : []).forEach(function (id) { seen[id] = 1; }); if (x.sec === 'duodeno' && esD2(x.fi)) seen.d2 = 1; }); // lo que el hallazgo nombra ya está descrito
  if (part === 'colono') {
    var v = sec.col_datos && sec.col_datos.v || {}, A = v.alcance || 'ciego'; if (A !== 'ciego' && A !== 'incompleto') return []; // colon operado: el recorrido es otro
    var mas = masAlla('colono'); return SEGS.colono.filter(function (id) { return !seen[id] && !mas[id] && !(id === 'ileon' && v.ileo === 'No'); });
  }
  var corto = F.finds().some(function (x) { return x.fi.fid === 'duo_limitacion'; }), solo = sec.duodeno && sec.duodeno.v.alcance === 'bulbo';
  var ov = function (k) { return sec[k] && HAS(sec[k].ovNormal); }, qx = operado(), mas = masAlla('eda'); // operado: por lo que ya no está no se pregunta
  return SEGS.eda.filter(function (id) { return !seen[id] && !qx[id] && !mas[id] && !(corto && SECD[id] === 'duodeno') && !(solo && id === 'd2') && !(id === 'bulbo' && seen.d2) && !ov(SECD[id]) && !sinVer(id); });
}
function operado() {
  var qx = {}, saca = function (t) { t.split(' ').forEach(function (id) { qx[id] = 1; }); }, S0 = U.state().sections; ['esofago', 'estomago'].forEach(function (k) { (S0[k] && S0[k].findings || []).forEach(function (x) { var f = x.fid, v = x.v || {};
    if (/^est_(gastrectomia_total|bypass)$/.test(f) || f === 'eso_anastomosis' && v.tipo === 'esofagoyeyunal') saca('fondo cuerpo angulo antro piloro bulbo d2' + (f === 'est_bypass' ? '' : ' ueg')); else if (f === 'est_billroth') saca('angulo antro piloro' + (v.tipo === 'I' ? '' : ' bulbo d2')); else if (f === 'est_manga') saca('fondo'); else if (f === 'eso_anastomosis') saca('ueg fondo'); }); }); return qx;
}
// lo que quedó más allá de una lesión que no deja pasar el equipo: el informe ya dice que no se evaluó, así que no se pregunta ni «quedaría normal»
function masAlla(part) {
  var sec = U.state().sections, A = window.EndoAlcance || {}, V = {}, o = {}, L = SEGS[part], i = -1; Object.keys(sec).forEach(function (k) { V[k] = sec[k].v || {}; });
  try {
    if (part === 'colono') {
      var c = A.colono && A.colono(V.col_datos || {}, { sections: sec, values: V, exam: 'colono' }); if (!c || c.alcance !== 'incompleto') return o; var t = Object.keys(HASTA).filter(function (k) { return HASTA[k] === c.hasta; })[0];
      if (!t && HAS(c.hasta)) { var g = F.regionOf(/recto/.test(c.hasta) ? 'recto' : 'colon', { fid: 'col_polipo', v: { loc: c.hasta } }); t = g && g.id; } i = t ? L.indexOf(t) : c.derived ? L.length : -1; if (i > 0) L.slice(0, i).forEach(function (id) { o[id] = 1; }); return o;
    }
    var r = A.eda && A.eda({ sections: sec, values: V, exam: 'eda' }); if (!r) return o; var l = String(r.loc || '').toLowerCase(), d = r.seg === 'bulbo' ? 'bulbo' : r.seg === 'estomago' ? (r.pre ? 'antro' : 'piloro') : /sup|cervic/.test(l) ? 'eso_sup' : /med/.test(l) ? 'eso_med' : /inf|dist/.test(l) ? 'eso_inf' : 'ueg'; i = L.indexOf(d);
    if (r.fid === 'les_neo_gastrica_avanzada') (sec.estomago.findings || []).forEach(function (x) { var v = x.v || {}; if (x.fid !== r.fid || v.estenosis !== 'infranqueable' || !HAS(v.loc)) return; var g = F.regionOf('estomago', { fid: x.fid, v: { loc: v.loc } }), j = v.ueg === true || /cardias|uni[oó]n/.test(v.loc) ? L.indexOf('ueg') : g ? L.indexOf(g.id) : i; if (j >= 0) i = Math.min(i, j); });
    L.slice(i + 1).forEach(function (id) { o[id] = 1; });
  } catch (e) { } return o;
}
// las regiones que un hallazgo sin campo de ubicación nombra por sí mismo
var PROPIA = { eso_esofagitis_la: 'eso_inf ueg', eso_hernia_hiatal: 'ueg', eso_barrett: 'eso_inf ueg', eso_schatzki: 'ueg', eso_acalasia: 'ueg', eso_post_miotomia: 'ueg', eso_inlet_patch: 'eso_sup', hem_varices_eso: 'eso_inf', x_eso_negro: 'eso_med eso_inf', est_hernia_pe: 'fondo', duo_deformidad: 'piloro', duo_estenosis: 'piloro' };
function nombra(k, fi) {
  var v = fi.v || {}, L = [].concat(v.loc || [], v.locs || []).filter(HAS), o = [];
  L.forEach(function (l) { try { var g = F.regionOf(k, Object.assign({}, fi, { v: Object.assign({}, v, { loc: l, locs: [l] }) })); if (g) o.push(g.id); } catch (e) { } }); if (L.length) return o;
  if (k === 'estomago' && window.EndoAlcance && window.EndoAlcance.gastricas) try { o = window.EndoAlcance.gastricas(fi).map(function (x) { return x === 'ángulo' ? 'angulo' : x; }); } catch (e) { }
  if (fi.fid === 'eso_diverticulo' && k === 'esofago') o.push(v.tipo === 'epifrenico' ? 'eso_inf' : v.tipo === 'medio' ? 'eso_med' : 'eso_sup'); if (fi.fid === 'hem_mallory' && k === 'esofago') o.push('ueg'); return o.concat((PROPIA[fi.fid] || '').split(' ').filter(function (id) { return id && SECD[id] === k; }));
}
// colono: lo no marcado más allá del último segmento marcado es «hasta dónde llegué»; lo de en medio se pasó
function llegue(M) { var i = 0; while (i < SEGS.colono.length && M.indexOf(SEGS.colono[i]) >= 0) i++; var k = SEGS.colono[i]; return i > 1 && HASTA[k] ? k : ''; }
function vistos(M) { M.forEach(function (id) { S.seen[id] = 1; }); guardaVistos(); S.dicho = 1; resumen(); }
function noExplore(part, M) {
  U.rapido.undoGroup(function () {
    var st = U.state(), sec = st.sections;
    if (part === 'colono') {
      var k = llegue(M), v = sec.col_datos.v, z = st._sno = st._sno || {}; st._qc = st._qc || {};
      if (k) { z.col = { a: v.alcance, h: v.hasta, m: v.motivo }; v.alcance = 'incompleto'; v.hasta = HASTA[k]; v.motivo = ''; st._qc['col_datos|alcance'] = 1; st._falta = (st._falta || []).filter(function (x) { return x.k !== 'motivo'; }).concat({ k: 'motivo', sec: 'col_datos', fid: 'motivo', label: 'Motivo del examen incompleto' }); }
      else if (M.indexOf('ileon') >= 0) { z.ileo = v.ileo || ''; v.ileo = 'No'; st._qc['col_datos|ileo'] = 1; }
      return;
    }
    var duo = M.filter(function (id) { return SECD[id] === 'duodeno'; }), zd = st._sno = st._sno || {};
    if (duo.length === 2) { var u = U.addFinding('duodeno', 'duo_limitacion', true, true), f = sec.duodeno.findings.filter(function (x) { return x.uid === u || x.fid === 'duo_limitacion'; }).pop(); if (f) { f.v.hasta = ''; zd.duo = f.uid; zd.dv = ['bulbo', 'd2']; } }
    else if (duo[0] === 'd2') { zd.dv = ['d2']; zd.d2 = sec.duodeno.v.alcance || ''; sec.duodeno.v.alcance = 'bulbo'; }
    NVK.forEach(function (k) { var N = segs(k).filter(function (id) { return M.indexOf(id) >= 0 || sinVer(id); }); if (N.length) noVi(k, N, segs(k).filter(function (id) { return N.indexOf(id) >= 0 || enTodo(id); })); }); noViC();
  });
  S.dicho = 1; U.rapido.renderAll(); resumen();
}
// lo no explorado vive en el informe (sección.nx), no en la sala: deshacer lo devuelve a «sin marcar» y la hoja no lo describe
var NVK = ['esofago', 'estomago', 'piloro'];
function segs(k) { return SEGS.eda.filter(function (id) { return SECD[id] === k; }); }
function sinVer(id) { var s = U.state().sections[SECD[id]], x = s && s.nx; return !!(x && Array.isArray(x.ids) && x.ids.indexOf(id) >= 0); }
function enTodo(id) { var s = U.state().sections[SECD[id]], x = s && s.nx; return !!(x && (x.todo || []).indexOf(id) >= 0); } // lo dio por no explorado y después puso ahí un hallazgo
// lo que «No lo exploré», «Llegué hasta…» o «Sin ileoscopia» dejaron puesto y este segmento desmiente
function quedo(id) {
  var st = U.state(), z = st._sno, sec = st.sections; if (!z) return ''; var dv = sec.duodeno && sec.duodeno.v, cv = sec.col_datos && sec.col_datos.v, i = SEGS.colono.indexOf(id);
  if (SECD[id] === 'duodeno' && dv) { if (z.duo && sec.duodeno.findings.some(function (f) { return f.uid === z.duo; })) return 'duo'; if (id === 'd2' && z.d2 != null && dv.alcance === 'bulbo') return 'd2'; }
  if (i >= 0 && cv) { var t = SEGS.colono.findIndex(function (k) { return HASTA[k] === cv.hasta; }); if (z.col && cv.alcance === 'incompleto' && t >= 0 && i < t) return 'col'; if (id === 'ileon' && z.ileo != null && cv.ileo === 'No') return 'ileo'; }
  return '';
}
function vuelve(id) {
  var q = quedo(id), z0 = U.state()._sno; if (z0 && z0.dv && SECD[id] === 'duodeno') { z0.dv = id === 'd2' || S.seen.d2 ? [] : z0.dv.filter(function (x) { return x !== id; }); if (!z0.dv.length) delete z0.dv; }
  if (!q) return; var st = U.state(), z = st._sno, sec = st.sections, cv = (sec.col_datos || {}).v;
  if (q === 'duo') { sec.duodeno.findings = sec.duodeno.findings.filter(function (f) { return f.uid !== z.duo; }); delete z.duo; if (id === 'bulbo' && !S.seen.d2) { z.d2 = sec.duodeno.v.alcance || ''; sec.duodeno.v.alcance = 'bulbo'; } }
  else if (q === 'd2') { sec.duodeno.v.alcance = z.d2; delete z.d2; }
  else if (q === 'col') { if (id === 'ciego' || id === 'ileon') { cv.alcance = z.col.a; cv.hasta = z.col.h; cv.motivo = z.col.m; delete z.col; st._falta = (st._falta || []).filter(function (x) { return x.k !== 'motivo'; }); } else cv.hasta = HASTA[id]; }
  if (quedo(id) === 'ileo') { cv.ileo = z.ileo; delete z.ileo; }
}
// lo que está en la segunda porción aunque no tenga campo de sitio: la papila, el divertículo periampular, Spigelman
function esD2(f) {
  var v = f.v || {}, g = null; if (/^(?:duo_papil|les_spigelman$)/.test(f.fid) || f.fid === 'duo_diverticulo' && v.tipo !== 'bulbo' || f.fid === 'x_pseudomelanosis' && ![].concat(v.locs || []).some(HAS)) return true;
  try { g = F.regionOf('duodeno', f); } catch (e) { } return !!(g && g.id === 'd2');
}
// duodeno: _sno.dv son los segmentos que dio por no explorados. Con un hallazgo ahí sí se exploró; si después lo quita, vuelve a quedar como lo dijo
function duoNo(st) {
  var z = st._sno, du = st.sections.duodeno; if (!z || !z.dv || !du) return; var suyo = z.duo && du.findings.filter(function (f) { return f.uid === z.duo; })[0];
  if (z.duo && !suyo || z.d2 != null && du.v.alcance !== 'bulbo') { delete z.dv; delete z.duo; delete z.dg; delete z.d2; return; } // lo cambió a mano
  var otros = du.findings.filter(function (f) { return f !== suyo && !/^(duo_limitacion|hem_riesgo)$/.test(f.fid); }), bu = otros.length || ((st.sections.piloro || {}).findings || []).some(function (f) { return f.fid === 'duo_deformidad' || f.fid === 'duo_estenosis' && /bulbar/.test((f.v || {}).sitio || ''); }), N = otros.some(esD2) ? 0 : z.dv.filter(function (id) { return id !== 'bulbo' || !bu; }).length, q = N === 2 ? 'duo' : N ? 'd2' : '', hoy = suyo ? 'duo' : z.d2 != null ? 'd2' : '';
  if (q === hoy) return; if (hoy === 'duo' && suyo.v && (HAS(suyo.v.hasta) || HAS(suyo.v.motivo))) { if (!HAS(suyo.v.hasta) && q === 'd2') suyo.v.hasta = 'bulbo'; delete z.dv; delete z.duo; delete z.dg; return; } // ya la completó el médico: el motivo que escribió se queda (v1.2.80)
  if (hoy === 'duo') { z.dg = suyo; du.findings = du.findings.filter(function (f) { return f !== suyo; }); delete z.duo; } else if (hoy === 'd2') { du.v.alcance = z.d2; delete z.d2; }
  if (q === 'duo' && z.dg) { du.findings.push(z.dg); z.duo = z.dg.uid; delete z.dg; } else if (q === 'd2') { z.d2 = du.v.alcance || ''; du.v.alcance = 'bulbo'; }
}
function hayH(s) { return !!(s && (s.findings.length || s.nHall && HAS(s.note))); }
// el informe cambió (se agregó, se movió o se quitó un hallazgo): lo no explorado se vuelve a decir como corresponde
function concuerda() {
  var st = U.state(), S0 = st && st.sections, toca = 0; if (!S0) return; var qx = operado(); duoNo(st);
  NVK.forEach(function (k) {
    var s = S0[k], x = s && s.nx; if (!x || !Array.isArray(x.ids)) return; var T = x.todo || x.ids, con = {}, hay = hayH(s);
    s.findings.forEach(function (fi) { nombra(k, fi).forEach(function (id) { con[id] = 1; }); }); Object.keys(qx).forEach(function (id) { con[id] = 1; }); // lo operado ya no está: no es que no se haya explorado
    var ids = T.filter(function (id) { return !con[id]; });
    if (ids.join() !== x.ids.join() || hay && HAS(x.ov) && s.ovNormal === x.ov || !hay && !HAS(x.ov) && HAS(x.no) && HAS(s.note) && s.note.indexOf(x.no) >= 0) { noVi(k, ids, T); toca = 1; }
  });
  var c = st._nxc, hayE = SEGS.eda.some(function (id) { return S0[SECD[id]] && S0[SECD[id]].findings.length; }), enN = HAS(c) && st.conclNormOv && st.conclNormOv.eda === c, enX = HAS(c) && (st.conclExtra || []).some(function (y) { return y.text === c; });
  if (toca && (enN || enX || !HAS(c)) || enN && hayE || enX && !hayE) noViC();
}
function noVi(k, N, T, fr) { // escribe (o reescribe) la frase de lo que no se exploró en ese órgano. fr: la frase dicha tal cual («no se visualiza bien el fondo por coágulos»)
  var s = U.state().sections[k], a = s && s.nx; if (!s) return; if (a) { if (HAS(s.note) && HAS(a.no)) s.note = String(s.note).replace(a.no, '').replace(/\s+/g, ' ').trim(); if (HAS(a.ov) && s.ovNormal === a.ov) delete s.ovNormal; } delete s.nx; T = T || N; if (!T.length) return; if (!fr && a && a.fr && a.ids.join() === N.join()) fr = a.fr; if (!N.length) { s.nx = { ids: [], no: '', todo: T }; return; }
  var qx = operado(), V = segs(k).filter(function (id) { return N.indexOf(id) < 0; }), VV = V.filter(function (id) { return !qx[id] || S && S.seen[id]; }), corto = function (L) { return L.map(function (id) { return NOM[id].replace(/ del esófago$/, ''); }); };
  var no = !V.length ? 'No se explora' + (k === 'piloro' ? '' : k === 'esofago' ? ' el esófago' : ' el estómago') + '.' : 'No se explora' + (N.length > 1 ? 'n ' : N[0] === 'ueg' ? ' la ' : ' el ') + ni(corto(N)) + '.', x; if (fr) no = fr; x = s.nx = { ids: N, no: no, todo: T }; if (fr) x.fr = fr;
  if (hayH(s)) s.note = (HAS(s.note) ? String(s.note).replace(/\s*$/, ' ') : '') + no; else x.ov = s.ovNormal = (VV.length ? 'Mucosa de ' + lista(corto(VV)) + ' de aspecto normal. ' : '') + no;
}
function noViC() { // y la conclusión: examen incompleto
  var st = U.state(), sec = st.sections, fuera = [], lim = [], hay = SEGS.eda.some(function (id) { return sec[SECD[id]] && sec[SECD[id]].findings.length; });
  if (HAS(st._nxc)) { st.conclExtra = (st.conclExtra || []).filter(function (c) { return c.text !== st._nxc; }); if (st.conclNormOv && st.conclNormOv.eda === st._nxc) delete st.conclNormOv.eda; } delete st._nxc;
  NVK.forEach(function (k) { var x = sec[k] && sec[k].nx; if (x && x.fr) { lim = lim.concat(x.ids.map(function (id) { return NOM[id]; })); return; } if (x) fuera = fuera.concat(x.ids.length < segs(k).length ? x.ids.map(function (id) { return NOM[id]; }) : [{ esofago: 'esófago', estomago: 'estómago', piloro: 'píloro' }[k]]); }); if (!fuera.length && !lim.length) return;
  var tx = st._nxc = 'Examen incompleto: ' + [fuera.length ? 'no se explora' + (fuera.length > 1 ? 'n ' : ' ') + ni(fuera) : '', lim.length ? 'evaluación limitada de ' + lista(lim) : ''].filter(Boolean).join('; ') + '.'; if (hay) st.conclExtra.push({ uid: 'sala' + Date.now().toString(36), text: tx, exam: 'eda' }); else { st.conclNormOv = st.conclNormOv || {}; st.conclNormOv.eda = tx; }
}
// lo que siga sin responder queda «por confirmar» antes de copiar
function pendientes() {
  var st = U.state(); if (!st || !st.sections) return; st._falta = (st._falta || []).filter(function (x) { return !/^sala/.test(x.k); });
  ['eda', 'colono'].forEach(function (p) { var M = S.hecho ? sinMarcar(p) : []; if (!M.length) return; var k = SECD[M[0]] || (M[0] === 'ileon' ? 'ileon' : M[0] === 'recto' ? 'recto' : 'colon'); st._falta.push({ k: 'sala|' + p, sec: k, fid: '', soft: 1, label: 'Sin marcar en Modo sala: ' + M.map(function (id) { return SHORT[id] || reg(id).s; }).join(', ') }); });
}
function firmaR() { return JSON.stringify([sinMarcar('eda'), sinMarcar('colono'), F.finds().map(function (x) { return [x.fi.uid, F.sum(x), F.miss(x).length]; })]); }
function resumen() {
  if (S.done) { S.done.remove(); S.done = null; } S.hecho = 1; S.fr = firmaR();
  var L = F.finds(), miss = L.filter(function (x) { return F.miss(x).length; }), mi = Math.floor((S.retMs || 0) / 30000) / 2, sin = { eda: sinMarcar('eda'), colono: sinMarcar('colono') }, falta = sin.eda.length + sin.colono.length, fr = (U.toText().match(/^Frasco \d+/gm) || []).length, col = U.state().exam !== 'eda';
  pendientes(); paint(); var d = S.done = mk('div', 'sadone'), c = mk('div', 'sadc'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Resumen del examen'); c.appendChild(mk('h2', null, miss.length || falta ? 'Falta poco' : 'Informe listo para revisar'));
  var ul = mk('div', 'sast'), st = function (n, t) { var x = mk('div'); x.appendChild(mk('b', null, String(n))); x.appendChild(mk('span', null, t)); ul.appendChild(x); }, pl = function (n, a, b) { st(n, n === 1 ? a : b); };
  var lz = U.recorrido && U.gustos.on('recorrido') ? mk('div', 'saluz') : null; if (lz) c.insertBefore(lz, null); // la luz recorre el órgano (recorrido.js)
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
  var rg = registro(); if (rg.length) { var rb = mk('div', 'sareg'); rb.appendChild(mk('b', null, 'Lo que se contó')); rg.forEach(function (t) { rb.appendChild(mk('p', null, t)); }); c.appendChild(rb); }
  miss.forEach(function (x) { c.appendChild(btn('sams', F.sum(x) + '. Falta: ' + F.miss(x).join(', '), 'Completar', function () { back(); S.W.edit(x.fi.uid); })); });
  if (col && mi < 1) c.appendChild(mk('p', 'sanr', 'No se midió el retiro: el informe queda con el tiempo que escribas en «Tiempo de retiro».'));
  var ft = mk('div', 'saft'); ft.appendChild(btn('btn primary', 'Revisar el informe', '', close)); if (U.fotoed && U.fotos.count()) ft.appendChild(btn('btn', 'Editar las fotos', 'Luz, recorte, flechas y medidas antes de cerrar el informe', function () { U.fotoed.open(); })); ft.appendChild(btn('btn ghost', 'Volver a la sala', '', back)); c.appendChild(ft); d.appendChild(c); S.ov.appendChild(d); if (lz) try { U.recorrido.monta(lz, { ms: S.luz ? 0 : S.both ? 1300 : 1800, toca: function (u) { back(); S.W.edit(u); } }); S.luz = 1; } catch (e) { console.error('recorrido', e); lz.remove(); } ft.firstChild.focus();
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
U.sala = { noexplora: function (k, ids, fr) { var s = U.state().sections[k], a = s && s.nx, T = segs(k), N = ids && ids.length ? T.filter(function (id) { return ids.indexOf(id) >= 0 || a && a.ids.indexOf(id) >= 0; }) : T; if (!s) return; noVi(k, N, null, N.length < T.length || k === 'piloro' ? fr : ''); if (k === 'estomago' && N.length === T.length) noVi('piloro', segs('piloro')); noViC(); }, alDia: function () { var S = U.state().sections, hay = 0; NVK.forEach(function (k) { var x = S[k] && S[k].nx; if (x && x.ids.length === segs(k).length) { hay = 1; noVi(k, x.ids); } }); if (hay) noViC(); }, olvida: function (k) { if (k === 'duodeno') { var z = U.state()._sno; if (z) ['dv', 'duo', 'dg', 'd2'].forEach(function (x) { delete z[x]; }); return; } noVi(k, []); noViC(); }, concuerda: concuerda, open: open, close: close, go: function (id) { if (S) go(id); }, fichas: function () { return S ? fichas() : []; }, suma: suma, isOpen: function () { return !!S; } };
