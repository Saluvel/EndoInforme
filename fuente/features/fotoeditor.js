/* ===== fotoeditor.js — Editor de fotos (v1.2.65) =====
   Abre cualquier foto del examen (torre en vivo, ventana del computador, carpeta vigilada o importada) y la deja lista
   para el informe: luz y color, recorte, flechas y textos, lupa, medida en mm, datos ocultos y leyenda.
   Lo editado pasa solo a «Fotos del examen», al informe y al PDF; no hay que guardar. El original no se pierde.
   La imagen la calcula fotomotor.js. PRIVACIDAD: igual que fotos.js, todo en memoria; solo sale un archivo o una copia
   al portapapeles cuando el médico lo pide, sin nombre ni RUT en el nombre del archivo.
   Preferencias: endoinforme.v1.fotoed (color, grosor y largo de referencia de la regla). */
var U = window.EndoUI; if (!U || !U.rapido) return;
var KP = 'endoinforme.v1.fotoed', PREF = { col: '#ffe14d', s: 2, ref: '' };
try { Object.assign(PREF, JSON.parse(localStorage.getItem(KP) || '{}') || {}); } catch (e) { }
function save() { try { localStorage.setItem(KP, JSON.stringify(PREF)); } catch (e) { } }
function F() { return U.fotos && U.fotos.ed; }
function M() { return U.fotomotor; }
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function ico(p) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
function btn(c, html, title, fn) { var b = mk('button', c); b.type = 'button'; b.innerHTML = html; if (title) { b.title = title; if (!/\w/.test(b.textContent)) b.setAttribute('aria-label', title); } if (fn) b.addEventListener('click', fn); return b; }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function toast(m, ms, a) { try { U.rapido.toast(m, ms, a); } catch (e) { } }
function cp(o) { return JSON.parse(JSON.stringify(o)); }
var IC = {
  adj: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', crop: '<path d="M7 2v15h15M2 7h15v15"/>', ann: '<path d="M5 19L19 5M19 5h-8M19 5v8"/>', rule: '<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',
  hide: '<path d="M4 4l16 16M9.9 5.2A10 10 0 0 1 12 5c6 0 9.5 7 9.5 7a16 16 0 0 1-3 3.7M6.4 6.9C4 8.6 2.5 12 2.5 12s3.500 7 9.500 7a10 10 0 0 0 4.500-1.100"/>', rep: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/><path d="M14 3v5h5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>', split: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 3v18"/>', eye: '<path d="M2.500 12S6 5 12 5s9.500 7 9.500 7-3.500 7-9.500 7-9.500-7-9.500-7z"/><circle cx="12" cy="12" r="2.800"/>',
  exp: '<path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5"/>', chk: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>', spark: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/>',
  rl: '<path d="M4 11a8 8 0 1 1 2.300 5.700"/><path d="M4 4v7h7"/>', rr: '<path d="M20 11a8 8 0 1 0-2.300 5.700"/><path d="M20 4v7h-7"/>',
  arrow: '<path d="M5 19L19 5M19 5h-8M19 5v8"/>', oval: '<ellipse cx="12" cy="12" rx="9" ry="7"/>', rect: '<rect x="4" y="5" width="16" height="14" rx="1"/>', pen: '<path d="M4 17c3-9 6-9 7-4s4 4 9-6"/>', line: '<path d="M5 19L19 5"/>', text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', num: '<circle cx="12" cy="12" r="9"/><path d="M10.500 9l2-1.500V16"/>', zoom: '<circle cx="8" cy="15" r="3.500"/><circle cx="16.500" cy="7.500" r="5"/><path d="M10.500 12.500l2.200-1.800"/>', tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.500" cy="8.500" r="1.400"/>'
};
var TOOLS = [['adj', 'Ajustar', 'A', 'Luz, color y detalle'], ['crop', 'Recortar', 'C', 'Recortar, rotar y enderezar'], ['ann', 'Anotar', 'F', 'Flechas, círculos, textos y lupa'], ['rule', 'Medir', 'M', 'Medir en mm con una referencia'], ['hide', 'Ocultar', 'H', 'Tapar nombre, RUT u otros datos'], ['rep', 'Informe', 'I', 'Leyenda y tamaño en el informe']];
var SL = [['Luz', [['exp', 'Exposición'], ['con', 'Contraste'], ['alt', 'Brillos'], ['som', 'Sombras'], ['luz', 'Emparejar luz', 1]]], ['Detalle', [['sha', 'Nitidez', 1], ['cla', 'Textura', 1], ['vas', 'Vasos', 1], ['den', 'Quitar ruido', 1]]], ['Color', [['sat', 'Saturación'], ['tem', 'Temperatura'], ['tin', 'Tinte']]]];
var LOOK = [['Original', {}], ['Automático', null], ['Luz pareja', { luz: 55, alt: -25, som: 15, sha: 20 }], ['Nítida', { sha: 50, cla: 25, con: 6 }], ['Vasos', { vas: 60, sha: 20, con: 6 }], ['Grises', { sat: -100, con: 14, cla: 25, sha: 20 }]];
var ANN = [['arrow', 'Flecha'], ['oval', 'Círculo'], ['rect', 'Cuadro'], ['line', 'Línea'], ['pen', 'Lápiz'], ['text', 'Texto'], ['num', 'Número'], ['zoom', 'Lupa']];
var COLS = [['#ffe14d', 'Amarillo'], ['#ffffff', 'Blanco'], ['#4de3ff', 'Celeste'], ['#6dff8a', 'Verde'], ['#ff5a52', 'Rojo'], ['#0a1116', 'Negro']];
var ASP = [['Libre', 0], ['4:3', 4 / 3], ['1:1', 1], ['16:9', 16 / 9]];
var E = null, HS = {}; // E: editor abierto; HS: historial de deshacer por foto (se borra con las fotos)

// ---------- estado de la foto ----------
function snap() { return JSON.stringify({ r: E.p.rot, e: E.ed }); }
function hist() { var id = E.p.id; return HS[id] || (HS[id] = { l: [snap()], i: 0 }); }
function commit() { // fin de un gesto: queda para deshacer y pasa al informe
  var h = hist(), s = snap(); if (h.l[h.i] === s) return bar(); h.l = h.l.slice(0, h.i + 1); h.l.push(s); if (h.l.length > 80) h.l.shift(); h.i = h.l.length - 1; put(); bar();
}
function step(d) {
  var h = hist(), j = h.i + d; if (j < 0 || j >= h.l.length) return; h.i = j; var s = JSON.parse(h.l[j]);
  E.p.rot = s.r; E.ed = s.e; E.sel = -1; closeText(); put(); rebuild(); panel(); bar();
}
function tapa(ed) { return JSON.stringify(((ed && ed.ann) || []).filter(function (a) { return a.t === 'hide'; })); }
// tapar un dato vale desde ya: la foto sale del informe hasta que su versión tapada esté lista (si no, imprimir al tiro mostraría la anterior)
function espera(p, antes) { var h = tapa(p.ed); if (h !== '[]' && h !== antes) { p.wait = true; F().changed(); } }
function put() { var p = E.p, a = tapa(p.ed); p.ed = M().clean(cp(E.ed)); espera(p, a); clearTimeout(E.dt); E.dirty = p; E.dt = setTimeout(flush, 350); film(); }
function flush() { if (!E || !E.dirty) return; var p = E.dirty; E.dirty = null; clearTimeout(E.dt); F().derive(p).then(function () { F().changed(); film(); }); }

// ---------- abrir / cerrar ----------
function open(id) {
  if (!F() || !M()) return; var L = F().list(), p = id ? F().get(id) : L[0]; if (!p || !p.base) return;
  F().closePick(); if (!E) build(); load(p);
}
function close(now) {
  if (!E) return; closeText(); if (!now) flush(); var e = E; E = null; clearTimeout(e.dt); cancelAnimationFrame(e.raf); clearTimeout(e.full); window.removeEventListener('resize', layout);
  if (e.src && e.src.close) try { e.src.close(); } catch (x) { } e.ov.remove(); document.body.classList.remove('fed-open'); if (F() && !now) F().closePick(); if (now) HS = {};
  try { if (e.prev && e.prev.isConnected) e.prev.focus({ preventScroll: true }); } catch (x) { }
}
function load(p) {
  flush(); closeText(); E.p = p; E.ed = M().get(cp({ ed: p.ed || null })); E.sel = -1; E.z = 1; E.px = E.py = 0; E.geoK = ''; E.look = null; E.ready = false; E.ov.classList.add('wait');
  var tk = ++E.tk; hist();
  F().decode(p.base).then(function (s) { if (!E || tk !== E.tk) { if (s.close) s.close(); return; } if (E.src && E.src.close) try { E.src.close(); } catch (x) { } E.src = s; E.d = M().dims(s); E.ready = true; E.ov.classList.remove('wait'); rebuild(); panel(); bar(); film(); }, function () { toast('No se pudo abrir esta foto'); });
  bar(); film();
}
function go(d) { var L = F().list(), i = L.indexOf(E.p); if (L.length < 2) return; load(L[(i + d + L.length) % L.length]); }
function build() {
  var ov = mk('div', 'fed'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Editor de fotos'); ov.tabIndex = -1;
  E = { ov: ov, tool: 'adj', at: 'arrow', asp: 0, sel: -1, z: 1, px: 0, py: 0, tk: 0, prev: document.activeElement, split: false, sx: .5, ptr: {}, ed: M().blank() };
  var top = mk('header', 'fedt'); E.ttl = mk('div', 'fedn'); top.appendChild(E.ttl);
  var mid = mk('div', 'fedm2'); E.bU = btn('fbt', ico(IC.undo), 'Deshacer (Ctrl+Z)', function () { step(-1); }); E.bR = btn('fbt', ico(IC.redo), 'Rehacer (Ctrl+Y)', function () { step(1); });
  E.bO = btn('fbt', ico(IC.eye) + '<span>Original</span>', 'Mantén apretado para ver la foto original (O)'); ['pointerdown', 'pointerup', 'pointerleave', 'pointercancel'].forEach(function (t, i) { E.bO.addEventListener(t, function () { orig(!i); }); });
  E.bS = btn('fbt', ico(IC.split) + '<span>Antes y después</span>', 'Comparar la foto original con la editada en la misma imagen', function () { E.split = !E.split; bar(); paint(); });
  [E.bU, E.bR, E.bO, E.bS].forEach(function (b) { mid.appendChild(b); }); top.appendChild(mid);
  var rt = mk('div', 'fedr'); E.bI = btn('fbt finf', ico(IC.chk) + '<span></span>', 'Incluir o no esta foto en el informe', function () { E.p.inf = !E.p.inf; F().changed(); bar(); film(); if (E.tool === 'rep') panel(); });
  var ex = mk('div', 'fedx'); E.menu = mk('div', 'fedmenu'); E.menu.hidden = true; E.menu.setAttribute('role', 'menu');
  ex.appendChild(btn('fbt', ico(IC.exp) + '<span>Exportar</span>', 'Copiar o guardar la imagen', function (e) { e.stopPropagation(); E.menu.hidden = !E.menu.hidden; if (!E.menu.hidden) E.menu.firstChild.focus(); })); ex.appendChild(E.menu);
  [['Copiar esta foto', 'Para pegarla en Word o en el programa del hospital', function () { copyOne(); }], ['Guardar esta foto (JPG)', '', function () { saveOne(E.p); }], ['Copiar todas las del informe', 'Una sola imagen con las fotos y sus leyendas', copySheet], ['Guardar todas las del informe', 'Una sola imagen JPG con las fotos y sus leyendas', saveSheet]].forEach(function (m) { var b = btn('', '<b>' + m[0] + '</b>' + (m[1] ? '<small>' + m[1] + '</small>' : ''), '', function () { E.menu.hidden = true; m[2](); }); b.setAttribute('role', 'menuitem'); E.menu.appendChild(b); });
  rt.appendChild(E.bI); rt.appendChild(ex); rt.appendChild(btn('fbt pri', '<span>Listo</span>', 'Volver (Esc). Los cambios ya están en el informe', function () { close(); })); top.appendChild(rt);
  var rail = mk('nav', 'fedl'); rail.setAttribute('aria-label', 'Herramientas'); E.rail = rail;
  TOOLS.forEach(function (t) { var b = btn('', ico(IC[t[0]]) + '<span>' + t[1] + '</span>', t[3] + ' (' + t[2] + ')', function () { tool(t[0]); }); b.setAttribute('data-t', t[0]); rail.appendChild(b); });
  var st = mk('div', 'feds'); E.st = st; E.cv = mk('canvas', 'fcv'); E.oc = mk('canvas', 'foc2'); st.appendChild(E.cv); st.appendChild(E.oc); E.tip = mk('div', 'fedtip'); st.appendChild(E.tip);
  var zb = mk('div', 'fedz'); zb.appendChild(btn('', '−', 'Alejar (-)', function () { zoom(1 / 1.35); })); E.zt = btn('', '100%', 'Ajustar a la pantalla (0)', function () { E.z = 1; E.px = E.py = 0; layout(); }); zb.appendChild(E.zt); zb.appendChild(btn('', '+', 'Acercar (+)', function () { zoom(1.35); })); st.appendChild(zb);
  E.pn = mk('aside', 'fedp'); E.pn.setAttribute('aria-label', 'Opciones'); E.fl = mk('div', 'fedf'); E.fl.setAttribute('role', 'list'); E.fl.setAttribute('aria-label', 'Fotos del examen');
  [top, rail, st, E.pn, E.fl].forEach(function (x) { ov.appendChild(x); }); document.body.appendChild(ov); document.body.classList.add('fed-open');
  ov.addEventListener('click', function (e) { if (!e.target.closest('.fedx')) E && (E.menu.hidden = true); });
  bindStage(); window.addEventListener('resize', layout); ov.focus({ preventScroll: true });
}
function tool(t) { closeText(); E.tool = t; E.sel = -1; E.pend = null; if (t === 'crop') { E.z = 1; E.px = E.py = 0; } rebuild(); panel(); bar(); }
function orig(v) { if (!E || !E.ready || E.showO === v) return; E.showO = v; E.bO.classList.toggle('on', v); paint(); }
function bar() {
  if (!E) return; var L = F().list(), p = E.p, h = hist(), c = F().caption(p);
  E.ttl.innerHTML = '<b>Foto ' + (L.indexOf(p) + 1) + ' de ' + L.length + '</b><small>' + esc(c || p.name || '') + '</small>';
  E.bU.disabled = h.i < 1; E.bR.disabled = h.i >= h.l.length - 1; E.bI.classList.toggle('on', p.inf); E.bI.setAttribute('aria-pressed', p.inf ? 'true' : 'false'); E.bI.querySelector('span').textContent = p.inf ? 'En el informe' : 'No va al informe';
  E.bS.classList.toggle('on', E.split); E.bS.setAttribute('aria-pressed', E.split ? 'true' : 'false'); E.bS.hidden = E.tool === 'crop';
  Array.prototype.forEach.call(E.rail.children, function (b) { var on = b.getAttribute('data-t') === E.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
}
// tira de fotos (abajo): se reutilizan los elementos para no parpadear
function film() {
  if (!E) return; var L = F().list(), fl = E.fl;
  while (fl.children.length > L.length) fl.lastChild.remove();
  L.forEach(function (p, i) {
    var b = fl.children[i]; if (!b) { b = btn('', '<img alt="" draggable="false"><i></i><u></u>', '', function () { var q = F().get(b.getAttribute('data-id')); if (q && q !== E.p) load(q); }); b.setAttribute('role', 'listitem'); fl.appendChild(b); }
    b.setAttribute('data-id', p.id); var im = b.firstChild; if (p.turl && im.getAttribute('src') !== p.turl) im.src = p.turl; b.children[1].textContent = i + 1; b.classList.toggle('off', !p.inf); b.classList.toggle('ised', !!p.ed);
    b.title = b.ariaLabel = 'Foto ' + (i + 1) + (F().caption(p) ? ': ' + F().caption(p) : '') + (p.ed ? ' (editada)' : '');
    if (b.classList.contains('on') !== (p === E.p)) { b.classList.toggle('on', p === E.p); if (p === E.p) try { b.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (x) { } }
  });
  fl.hidden = L.length < 2;
}
function refresh() { if (!E) return; var L = F().list(); if (!L.length) return close(true); if (E.p && L.indexOf(E.p) < 0) { E.dirty = null; clearTimeout(E.dt); return load(L[0]); } if (E.p) { bar(); film(); if (E.tool === 'rep' && !E.pn.contains(document.activeElement)) { if (E.pd) E.pr = 1; else panel(); } } }

// ---------- imagen ----------
function cropping() { return E.tool === 'crop'; }
// durante un gesto se calcula en chico (fluido); al soltar, en tamaño completo
function rebuild(fast) {
  if (!E || !E.ready) return; cancelAnimationFrame(E.raf); E.raf = requestAnimationFrame(function () { calc(fast); });
  clearTimeout(E.full); if (fast) E.full = setTimeout(function () { if (E) calc(false); }, 220);
}
function calc(fast) {
  if (!E || !E.ready) return; var max = fast ? 760 : 1500, ed = E.ed, m = M(), g = m.geom(E.d, E.p.rot, ed, max, cropping()), k = [E.p.id, E.p.rot, ed.a, JSON.stringify(cropping() ? 0 : ed.c), max].join();
  if (k !== E.geoK) { E.geo = m.geo(E.src, g); E.geoK = k; }
  E.g = g; var c = m.cv(E.geo.width, E.geo.height); c.getContext('2d').drawImage(E.geo, 0, 0); m.color(c, ed.adj); E.img = c;
  layout(); if (E.tool === 'adj') histo();
}
function layout() {
  if (!E || !E.img) return; var W = E.st.clientWidth, H = E.st.clientHeight, pad = W < 600 ? 10 : 28, iw = E.img.width, ih = E.img.height, s = Math.min((W - pad * 2) / iw, (H - pad * 2) / ih) * E.z, w = iw * s, h = ih * s;
  var mx = Math.max(0, (w - W) / 2 + 40), my = Math.max(0, (h - H) / 2 + 40); if (E.z <= 1) mx = my = 0; E.px = M().clamp(E.px, -mx, mx); E.py = M().clamp(E.py, -my, my);
  E.R = { x: (W - w) / 2 + E.px, y: (H - h) / 2 + E.py, w: w, h: h, s: w / iw }; E.zt.textContent = Math.round(E.z * 100) + '%'; paint();
}
function env(k) { // coordenadas de la pantalla ↔ original
  var R = E.R, s = R.w / E.img.width; return { map: function (q) { var o = E.g.map(q), f = E.img.width / E.g.w; return [(R.x + o[0] * f * s) * k, (R.y + o[1] * f * s) * k]; }, u: Math.max(R.w, R.h) / 1000 * k, d: E.d, cal: E.ed.cal, img: E.img, toImg: function (q) { return [(q[0] / k - R.x) / s, (q[1] / k - R.y) / s]; }, k: 1 / (s * k) };
}
function toBase(x, y) { var R = E.R; return E.g.inv([(x - R.x) / R.w * E.g.w, (y - R.y) / R.h * E.g.h]); }
function paint() {
  if (!E || !E.img || !E.R) return; var R = E.R, c = E.cv, im = E.showO ? E.geo : E.img; if (c.width !== im.width || c.height !== im.height) { c.width = im.width; c.height = im.height; }
  var x = c.getContext('2d'); x.drawImage(im, 0, 0); c.style.cssText = 'left:' + R.x + 'px;top:' + R.y + 'px;width:' + R.w + 'px;height:' + R.h + 'px';
  var sp = E.split && !cropping() && !E.showO; if (sp) { var w = Math.round(im.width * E.sx); if (w > 0) x.drawImage(E.geo, 0, 0, w, im.height, 0, 0, w, im.height); }
  var k = Math.min(2, window.devicePixelRatio || 1), W = E.st.clientWidth, H = E.st.clientHeight, o = E.oc; if (o.width !== W * k || o.height !== H * k) { o.width = W * k; o.height = H * k; } x = o.getContext('2d'); x.clearRect(0, 0, o.width, o.height);
  var en = env(k); x.save(); x.beginPath(); x.rect(R.x * k, R.y * k, R.w * k, R.h * k); x.clip();
  if (E.showO) M().drawAll(x, E.ed.ann.filter(function (a) { return a.t === 'hide'; }), en);
  else M().drawAll(x, E.ed.ann.map(function (a) { return a.t === 'cal' && E.tool === 'rule' ? Object.assign({ show: 1 }, a) : a; }), en);
  x.restore();
  if (sp) { var X = (R.x + R.w * E.sx) * k; x.fillStyle = '#fff'; x.fillRect(X - k, R.y * k, 2 * k, R.h * k); x.beginPath(); x.arc(X, (R.y + R.h / 2) * k, 13 * k, 0, 7); x.fill(); x.fillStyle = '#0b1218'; x.font = '700 ' + 12 * k + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('◂▸', X, (R.y + R.h / 2) * k); lab(x, 'Antes', (R.x + 10) * k, (R.y + 16) * k, k, 'left'); lab(x, 'Después', (R.x + R.w - 10) * k, (R.y + 16) * k, k, 'right'); }
  if (cropping()) drawCrop(x, k); else if (E.ed.ann[E.sel] && !E.showO) handles(x, k, en);
}
function lab(x, t, X, Y, k, al) { x.font = '700 ' + 12 * k + 'px sans-serif'; x.textAlign = al; x.textBaseline = 'middle'; x.lineWidth = 3 * k; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(t, X, Y); x.fillStyle = '#fff'; x.fillText(t, X, Y); }
function hp(a) { return a.t === 'rect' || a.t === 'oval' || a.t === 'hide' ? M().rectPts(a) : a.t === 'pen' || a.t === 'text' || a.t === 'num' ? [] : a.p; }
function handles(x, k, en) {
  var a = E.ed.ann[E.sel], b = bounds(a, en); x.setLineDash([5 * k, 4 * k]); x.lineWidth = 1.3 * k; x.strokeStyle = '#4fb8c1'; x.strokeRect(b.x - 6 * k, b.y - 6 * k, b.w + 12 * k, b.h + 12 * k); x.setLineDash([]);
  hp(a).map(en.map).forEach(function (q) { x.beginPath(); x.arc(q[0], q[1], 6.5 * k, 0, 7); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2 * k; x.strokeStyle = '#0d7480'; x.stroke(); });
}
function bounds(a, en) {
  var P = (a.t === 'rect' || a.t === 'oval' || a.t === 'hide' ? M().rectPts(a) : a.t === 'zoom' ? a.p.slice(0, 2) : a.p).map(en.map), u = en.u, s = a.s === 1 ? .7 : a.s === 3 ? 1.42 : 1;
  if (a.t === 'text') { var f = 34 * s * u, c = M().cv(1, 1).getContext('2d'); c.font = '700 ' + f + 'px "Segoe UI",system-ui,sans-serif'; var w = c.measureText(a.x || '').width; return { x: P[0][0], y: P[0][1] - f * .6, w: w, h: f * 1.2 }; }
  if (a.t === 'num') { var r = 21 * s * u; return { x: P[0][0] - r, y: P[0][1] - r, w: r * 2, h: r * 2 }; }
  if (a.t === 'zoom') { var r1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), C = en.map(a.p[2]), R = r1 * (a.k || 2.2); P = [[P[0][0] - r1, P[0][1] - r1], [P[0][0] + r1, P[0][1] + r1], [C[0] - R, C[1] - R], [C[0] + R, C[1] + R]]; }
  var X = P.map(function (q) { return q[0]; }), Y = P.map(function (q) { return q[1]; }), x0 = Math.min.apply(0, X), y0 = Math.min.apply(0, Y); return { x: x0, y: y0, w: Math.max.apply(0, X) - x0, h: Math.max.apply(0, Y) - y0 };
}
function segD(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], t = M().clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
function hit(x, y) { // anotación bajo el puntero, de arriba hacia abajo
  var en = env(1), A = E.ed.ann, only = E.tool === 'hide' ? /hide/ : E.tool === 'rule' ? /rule|cal/ : /^(?!hide|cal)/;
  for (var i = A.length - 1; i >= 0; i--) {
    var a = A[i]; if (!only.test(a.t)) continue; var P = a.p.map(en.map), q = [x, y], b = bounds(a, en), ins = x > b.x - 8 && x < b.x + b.w + 8 && y > b.y - 8 && y < b.y + b.h + 8;
    if (/text|num|hide/.test(a.t)) { if (ins) return i; } else if (a.t === 'zoom') { var r = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]); if (Math.hypot(x - P[2][0], y - P[2][1]) < r * (a.k || 2.2) + 4 || Math.hypot(x - P[0][0], y - P[0][1]) < r + 6) return i; }
    else if (/rect|oval/.test(a.t)) { var Q = M().rectPts(a).map(en.map); if (a.t === 'oval' ? Math.abs(Math.hypot((x - b.x - b.w / 2) / (b.w / 2 || 1), (y - b.y - b.h / 2) / (b.h / 2 || 1)) - 1) < Math.max(.18, 14 / Math.max(20, Math.min(b.w, b.h) / 2)) : Q.some(function (z, j) { return segD(q, z, Q[(j + 1) % 4]) < 11; })) return i; }
    else for (var j = 0; j + 1 < P.length; j++) if (segD(q, P[j], P[j + 1]) < 12) return i;
  }
  return -1;
}

// ---------- recorte ----------
function curCrop() { return E.ed.c || { x: 0, y: 0, w: 1, h: 1 }; }
function cropR() { var c = curCrop(), R = E.R; return { x: R.x + c.x * R.w, y: R.y + c.y * R.h, w: c.w * R.w, h: c.h * R.h }; }
function drawCrop(x, k) {
  var R = E.R, r = cropR(), i; x.save(); x.scale(k, k); x.fillStyle = 'rgba(4,9,13,.66)'; x.beginPath(); x.rect(R.x, R.y, R.w, R.h); x.rect(r.x, r.y, r.w, r.h); x.fill('evenodd');
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.beginPath(); for (i = 1; i < 3; i++) { x.moveTo(r.x + r.w * i / 3, r.y); x.lineTo(r.x + r.w * i / 3, r.y + r.h); x.moveTo(r.x, r.y + r.h * i / 3); x.lineTo(r.x + r.w, r.y + r.h * i / 3); } x.stroke();
  x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(r.x, r.y, r.w, r.h); x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); var L = Math.min(22, r.w / 4, r.h / 4);
  [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(function (c) { var X = r.x + c[0] * r.w, Y = r.y + c[1] * r.h; x.moveTo(X + c[2] * L, Y); x.lineTo(X, Y); x.lineTo(X, Y + c[3] * L); }); x.stroke(); x.restore();
}
function cropHit(x, y) { var r = cropR(), t = 16, l = Math.abs(x - r.x) < t, R = Math.abs(x - r.x - r.w) < t, u = Math.abs(y - r.y) < t, d = Math.abs(y - r.y - r.h) < t, inX = x > r.x - t && x < r.x + r.w + t, inY = y > r.y - t && y < r.y + r.h + t; if (!inX || !inY) return ''; var s = (u ? 'n' : d ? 's' : '') + (l ? 'w' : R ? 'e' : ''); return s || 'move'; }
function cropDrag(m, c0, dx, dy) { // dx, dy en 0-1 del marco
  var c = { x: c0.x, y: c0.y, w: c0.w, h: c0.h }, cl = M().clamp, mn = .06;
  if (m === 'move') { c.x = cl(c0.x + dx, 0, 1 - c.w); c.y = cl(c0.y + dy, 0, 1 - c.h); return c; }
  var x0 = c0.x, y0 = c0.y, x1 = x0 + c0.w, y1 = y0 + c0.h; if (/w/.test(m)) x0 = cl(x0 + dx, 0, x1 - mn); if (/e/.test(m)) x1 = cl(x1 + dx, x0 + mn, 1); if (/n/.test(m)) y0 = cl(y0 + dy, 0, y1 - mn); if (/s/.test(m)) y1 = cl(y1 + dy, y0 + mn, 1);
  if (E.asp) { // proporción fija: manda el lado que se arrastra, sin salirse de la foto
    var A = E.asp * E.g.FH / E.g.FW, w = x1 - x0, h = y1 - y0; if (/^[ns]$/.test(m)) w = h * A; else h = w / A;
    var mw = /w/.test(m) ? x1 : 1 - x0, mh = /n/.test(m) ? y1 : 1 - y0, f = Math.min(1, mw / w, mh / h); w *= f; h *= f; if (/w/.test(m)) x0 = x1 - w; else x1 = x0 + w; if (/n/.test(m)) y0 = y1 - h; else y1 = y0 + h;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
function setAsp(a) { E.asp = a; if (a) { var A = a * E.g.FH / E.g.FW, c = curCrop(), cx = c.x + c.w / 2, cy = c.y + c.h / 2, w = c.w, h = w / A; if (h > c.h) { h = c.h; w = h * A; } E.ed.c = { x: M().clamp(cx - w / 2, 0, 1 - w), y: M().clamp(cy - h / 2, 0, 1 - h), w: w, h: h }; commit(); } paint(); panel(); }
function rot(d) { var n = d > 0 ? 1 : 3; for (var i = 0; i < n; i++) { E.ed.c = M().rotCrop(E.ed.c); E.p.rot = (E.p.rot + 90) % 360; } rebuild(); commit(); }

// ---------- puntero ----------
function bindStage() {
  // si el panel se redibuja entre apretar y soltar (al salir de un campo de texto), el clic se pierde: esperar a soltar
  E.pn.addEventListener('pointerdown', function () { E.pd = 1; ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, off, true); }); });
  function off() { ['pointerup', 'pointercancel'].forEach(function (t) { window.removeEventListener(t, off, true); }); setTimeout(function () { if (!E) return; E.pd = 0; if (E.pr) { E.pr = 0; if (E.tool === 'rep' && !E.pn.contains(document.activeElement)) panel(); } }, 0); }
  var st = E.st, G = null, pinch = null, sp = false;
  function xy(e) { var r = st.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function isPan(e) { return e.button === 1 || E.space || (E.z > 1 && (E.tool === 'adj' || E.tool === 'rep')); }
  st.addEventListener('pointerdown', function (e) {
    if (!E.ready || e.target.closest('.fedz,.fedtxt')) return; closeText(true); E.menu.hidden = true; var q = xy(e); E.ptr[e.pointerId] = q; try { st.setPointerCapture(e.pointerId); } catch (x) { } var ids = Object.keys(E.ptr);
    if (ids.length === 2) { if (G && G.isNew) { E.ed.ann.splice(E.ed.ann.indexOf(G.a), 1); E.sel = -1; } G = null; var a = E.ptr[ids[0]], b = E.ptr[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: E.z, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], px: E.px, py: E.py }; return; }
    if (e.button === 2) return; e.preventDefault(); E.ov.focus({ preventScroll: true });
    if (E.split && !cropping() && Math.abs(q[0] - E.R.x - E.R.w * E.sx) < 18) { G = { m: 'split' }; return; }
    if (isPan(e)) { G = { m: 'pan', q: q, px: E.px, py: E.py }; st.classList.add('pan'); return; }
    if (cropping()) { var m = cropHit(q[0], q[1]); if (m) G = { m: 'crop', h: m, q: q, c: curCrop() }; return; }
    if (E.tool === 'adj' || E.tool === 'rep') return;
    var en = env(1), A = E.ed.ann[E.sel], h = -1; if (A) hp(A).map(en.map).forEach(function (z, i) { if (Math.hypot(z[0] - q[0], z[1] - q[1]) < (e.pointerType === 'touch' ? 24 : 13)) h = i; });
    if (h >= 0) { G = { m: 'handle', a: A, h: h, p: cp(A.p) }; return; }
    var i = hit(q[0], q[1]); if (i >= 0) { E.sel = i; G = { m: 'mv', a: E.ed.ann[i], q: q, p: cp(E.ed.ann[i].p) }; paint(); panel(); return; }
    var R = E.R, bx = E.tool === 'hide' || (E.tool === 'ann' && /rect|oval/.test(E.at)); if (bx && E.sel < 0) q = [M().clamp(q[0], R.x, R.x + R.w), M().clamp(q[1], R.y, R.y + R.h)]; // tapar una esquina: se puede partir desde fuera de la foto
    if (q[0] < R.x || q[1] < R.y || q[0] > R.x + R.w || q[1] > R.y + R.h) { if (E.sel >= 0) { E.sel = -1; paint(); panel(); } return; }
    var t = E.tool === 'hide' ? 'hide' : E.tool === 'rule' ? (E.ed.cal && !E.recal ? 'rule' : 'cal') : E.at, b0 = toBase(q[0], q[1]), n = { t: t, p: [b0], c: PREF.col, s: PREF.s };
    if (t === 'text') { E.sel = -1; paint(); textAt(q, b0); G = null; return; }
    if (t === 'num') { n.x = String(E.ed.ann.filter(function (a) { return a.t === 'num'; }).length + 1); E.ed.ann.push(n); E.sel = E.ed.ann.length - 1; G = { m: 'mv', a: n, q: q, p: cp(n.p) }; paint(); return; }
    if (t !== 'pen') n.p.push(b0.slice()); if (t === 'zoom') n.p.push(b0.slice());
    E.ed.ann.push(n); E.sel = E.ed.ann.length - 1; G = { m: 'new', isNew: 1, a: n, q: q };
  });
  st.addEventListener('pointermove', function (e) {
    if (!E.ready) return; var q = xy(e); if (E.ptr[e.pointerId]) E.ptr[e.pointerId] = q; var ids = Object.keys(E.ptr);
    if (pinch && ids.length === 2) { var a = E.ptr[ids[0]], b = E.ptr[ids[1]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; E.z = pinch.z; E.px = pinch.px; E.py = pinch.py; zoom(Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, pinch.m, true); E.px += m[0] - pinch.m[0]; E.py += m[1] - pinch.m[1]; layout(); return; }
    if (!G) { cursor(q); return; } var R = E.R;
    if (G.m === 'split') { E.sx = M().clamp((q[0] - R.x) / R.w, 0, 1); paint(); }
    else if (G.m === 'pan') { E.px = G.px + q[0] - G.q[0]; E.py = G.py + q[1] - G.q[1]; layout(); }
    else if (G.m === 'crop') { E.ed.c = cropDrag(G.h, G.c, (q[0] - G.q[0]) / R.w, (q[1] - G.q[1]) / R.h); paint(); }
    else if (G.m === 'mv') { var d0 = toBase(G.q[0], G.q[1]), d1 = toBase(q[0], q[1]), dx = d1[0] - d0[0], dy = d1[1] - d0[1]; G.a.p = G.p.map(function (z) { return [z[0] + dx, z[1] + dy]; }); if (Math.hypot(q[0] - G.q[0], q[1] - G.q[1]) > 2) G.moved = 1; recal(G.a); paint(); }
    else if (G.m === 'handle') {
      var w = toBase(q[0], q[1]), A = G.a; if (/rect|oval|hide/.test(A.t)) { if (G.h === 0) A.p[0] = w; else if (G.h === 2) A.p[1] = w; else if (G.h === 1) { A.p[1][0] = w[0]; A.p[0][1] = w[1]; } else { A.p[0][0] = w[0]; A.p[1][1] = w[1]; } }
      else if (A.t === 'zoom' && G.h === 0) { var ex = w[0] - A.p[0][0], ey = w[1] - A.p[0][1]; A.p[0] = w; A.p[1] = [A.p[1][0] + ex, A.p[1][1] + ey]; } else A.p[G.h] = w; recal(A); paint(); if (A.t === 'cal' || A.t === 'rule') meas();
    } else if (G.m === 'new') {
      var v = toBase(q[0], q[1]), N = G.a; if (N.t === 'pen') { var l = N.p[N.p.length - 1], L = env(1).map(l); if (Math.hypot(L[0] - q[0], L[1] - q[1]) > 3) N.p.push(v); }
      else if (N.t === 'zoom') { N.p[1] = v; N.p[2] = zoomSpot(N); } else { if (e.shiftKey && /rect|oval/.test(N.t)) { var sx = (v[0] - N.p[0][0]) * E.d.w, sy = (v[1] - N.p[0][1]) * E.d.h, mm = Math.max(Math.abs(sx), Math.abs(sy)); v = [N.p[0][0] + (sx < 0 ? -mm : mm) / E.d.w, N.p[0][1] + (sy < 0 ? -mm : mm) / E.d.h]; } N.p[1] = v; }
      G.big = Math.max(G.big || 0, Math.hypot(q[0] - G.q[0], q[1] - G.q[1])); paint(); if (N.t === 'rule') meas();
    }
  });
  function up(e) {
    if (!E) return; delete E.ptr[e.pointerId]; st.classList.remove('pan'); if (pinch) { if (Object.keys(E.ptr).length < 2) pinch = null; return; } var g = G; G = null; if (!g) return;
    if (g.m === 'new') {
      if ((g.big || 0) < 9) { E.ed.ann.splice(E.ed.ann.indexOf(g.a), 1); E.sel = -1; paint(); panel(); if (g.a.t !== 'pen') toast(g.a.t === 'arrow' ? 'Arrastra: la punta queda donde sueltas' : 'Arrastra sobre la foto para dibujar', 2200); return; }
      if (g.a.t === 'pen') E.sel = -1;
      if (g.a.t === 'cal') { E.ed.ann = E.ed.ann.filter(function (a) { return a.t !== 'cal' || a === g.a; }); E.sel = E.ed.ann.length - 1; g.a.mm = 0; E.pend = g.a; E.recal = false; paint(); panel(); var i = E.pn.querySelector('.fedmm'); if (i) { i.focus(); i.select(); } return; }
      commit(); panel(); return;
    }
    if (g.m === 'mv' && !g.moved && g.a.t === 'text' && Date.now() - (g.a === E.lastA ? E.lastT : 0) < 450) { var P = env(1).map(g.a.p[0]); textAt(P, g.a.p[0], g.a); return; }
    if (g.m === 'mv') { E.lastA = g.a; E.lastT = Date.now(); }
    if (g.m === 'crop' && E.ed.c && E.ed.c.w > .997 && E.ed.c.h > .997) E.ed.c = null;
    if (g.m !== 'split' && g.m !== 'pan') { commit(); panel(); }
  }
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  st.addEventListener('wheel', function (e) { if (!E.ready || cropping()) return; e.preventDefault(); var r = st.getBoundingClientRect(); zoom(Math.exp(-M().clamp(e.deltaY, -120, 120) * .0024), [e.clientX - r.left, e.clientY - r.top]); }, { passive: false });
  function cursor(q) {
    var c = ''; if (E.split && !cropping() && Math.abs(q[0] - E.R.x - E.R.w * E.sx) < 18) c = 'ew-resize'; else if (cropping()) { var h = cropHit(q[0], q[1]); c = h === 'move' ? 'move' : h ? h + '-resize' : ''; }
    else if (E.tool === 'adj' || E.tool === 'rep') c = E.z > 1 ? 'grab' : ''; else c = hit(q[0], q[1]) >= 0 ? 'move' : E.tool === 'ann' && E.at === 'text' ? 'text' : 'crosshair'; if (st._c !== c) { st._c = c; st.style.cursor = c; }
  }
}
function zoom(f, at, raw) {
  if (!E.ready || cropping()) return; var W = E.st.clientWidth, H = E.st.clientHeight, z = M().clamp(E.z * f, 1, 8), k = z / E.z; at = at || [W / 2, H / 2]; E.px = at[0] - W / 2 - (at[0] - W / 2 - E.px) * k; E.py = at[1] - H / 2 - (at[1] - H / 2 - E.py) * k; E.z = z; if (!raw) layout();
}
function zoomSpot(a) { // la ampliación va a la esquina más libre de la foto
  var en = env(1), c = en.map(a.p[0]), q = en.map(a.p[1]), r = Math.hypot(q[0] - c[0], q[1] - c[1]) * (a.k || 2.2), R = E.R, m = 10, best = null; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(function (o) { var p = [o[0] ? R.x + R.w - r - m : R.x + r + m, o[1] ? R.y + R.h - r - m : R.y + r + m], d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (!best || d > best.d) best = { d: d, p: p }; }); return toBase(best.p[0], best.p[1]);
}

// ---------- texto sobre la foto ----------
var TX = null;
function textAt(q, b, a) {
  closeText(true); var w = mk('div', 'fedtxt'), i = mk('input'); i.type = 'text'; i.maxLength = 60; i.placeholder = 'Escribe y Enter'; i.value = a ? a.x : ''; i.setAttribute('aria-label', 'Texto sobre la foto'); w.appendChild(i);
  w.style.left = M().clamp(q[0], 6, Math.max(6, E.st.clientWidth - 236)) + 'px'; w.style.top = M().clamp(q[1] - 20, 6, E.st.clientHeight - 90) + 'px'; TX = { w: w, i: i, b: b, a: a };
  if (!a) { var r = mk('div', 'fedqt'); quick().forEach(function (t) { r.appendChild(btn('', esc(t), '', function () { i.value = t; closeText(true); })); }); w.appendChild(r); }
  i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); closeText(true); } else if (e.key === 'Escape') { e.preventDefault(); closeText(); } });
  E.st.appendChild(w); setTimeout(function () { try { i.focus(); } catch (x) { } }, 0);
}
function quick() { var L = [], s = F().site(E.p), f = F().finds().filter(function (x) { return x.uid === E.p.fuid; })[0]; if (f) L.push(f.label); if (s) L.push(s); return L.concat(['Lesión', 'Antes', 'Después', 'Clip', 'NBI']).slice(0, 6); }
function closeText(keep) {
  if (!TX) return; var t = TX, v = t.i.value.trim(); TX = null; t.w.remove(); if (!keep || !E) return;
  if (t.a) { if (v) t.a.x = v; else E.ed.ann.splice(E.ed.ann.indexOf(t.a), 1); E.sel = E.ed.ann.indexOf(t.a); } else if (v) { E.ed.ann.push({ t: 'text', p: [t.b], c: PREF.col, s: PREF.s, x: v }); E.sel = E.ed.ann.length - 1; } else return;
  commit(); paint(); panel(); E.ov.focus({ preventScroll: true });
}

// ---------- medida ----------
function recal(a) { if (a && a.t === 'cal' && a.mm) { var L = M().len(E.d, a.p); if (L > 2) E.ed.cal = a.mm / L; } }
function meas() { var a = E.ed.ann[E.sel], o = E.pn.querySelector('.fedmv'); if (o && a && a.t === 'rule' && E.ed.cal) o.textContent = M().mmTxt(M().len(E.d, a.p) * E.ed.cal); }
function sizable() { var X = (U.mapa || {}).FIND || {}, st = U.state() || {}, o = []; Object.keys(st.sections || {}).forEach(function (k) { ((st.sections[k] || {}).findings || []).forEach(function (fi) { var d = X[fi.fid]; if (d && (d.fields || []).some(function (f) { return f.id === 'size' && f.type === 'size'; })) o.push({ fi: fi, label: d.label + (fi._tag ? ' ' + fi._tag : '') }); }); }); return o; }
function useSize(x, mm) { U.rapido.snapshot(); x.fi.v.size = mm; U.rapido.renderAll(); if (!E.p.fuid) E.p.fuid = x.fi.uid; F().changed(); bar(); panel(); toast('Tamaño en «' + x.label + '»: ' + String(mm).replace('.', ',') + 'mm', 3200, { label: 'Deshacer', fn: function () { U.mapa.undo(); if (E) panel(); } }); }

// ---------- paneles ----------
function h3(t, s) { E.pn.appendChild(mk('h3', '', t)); if (s) E.pn.appendChild(mk('p', 'fedh', s)); }
function row(L) { var r = mk('div', 'fedrow'); L.forEach(function (b) { if (b) r.appendChild(b); }); E.pn.appendChild(r); return r; }
function pb(c, t, tt, fn) { return btn('btn sm ' + c, t, tt, fn); }
function others() { return F().list().filter(function (p) { return p !== E.p && p.base; }); }
function panel() {
  if (!E || !E.p) return; var P = E.pn, top = P._t === E.tool ? P.scrollTop : 0; P._t = E.tool; P.innerHTML = ''; ({ adj: pAdj, crop: pCrop, ann: pAnn, rule: pRule, hide: pHide, rep: pRep })[E.tool](); P.scrollTop = top; tip();
}
function tip() { var n = E.ed.ann, t = E.tool === 'ann' && !n.some(function (a) { return a.t !== 'hide' && a.t !== 'cal'; }) ? { arrow: 'Arrastra: la punta de la flecha queda donde sueltas', text: 'Toca donde va el texto', num: 'Toca cada punto que quieras numerar', zoom: 'Arrastra desde el centro de la zona que quieres ampliar' }[E.at] || 'Arrastra sobre la foto' : E.tool === 'hide' && !n.some(function (a) { return a.t === 'hide'; }) ? 'Arrastra sobre los datos que quieres tapar' : E.tool === 'rule' && !E.ed.cal && !E.pend ? 'Arrastra sobre algo de tamaño conocido' : ''; E.tip.textContent = t; E.tip.hidden = !t; }
function pAdj() {
  var o0 = others().length; h3('Preparar para el informe'); row([pb('primary', ico(IC.spark) + 'Esta foto', 'Recorta la imagen endoscópica y corrige la luz, en un clic', function () { autoAll([E.p]); }), o0 ? pb('', 'Todas (' + (o0 + 1) + ')', 'Lo mismo en todas las fotos del examen. No toca lo que ya recortaste o ajustaste a mano', function () { autoAll(); }) : null]);
  h3('Mejoras rápidas'); var g = mk('div', 'fedlk'); E.pn.appendChild(g); var A = M().auto(M().geo(E.src, M().geom(E.d, E.p.rot, E.ed, 400)));
  if (!E.look || E.look.k !== E.p.id + E.p.rot + JSON.stringify(E.ed.c) + E.ed.a) { E.look = { k: E.p.id + E.p.rot + JSON.stringify(E.ed.c) + E.ed.a, im: LOOK.map(function (l) { var c = M().geo(E.src, M().geom(E.d, E.p.rot, E.ed, 132)); return M().color(c, l[1] || A); }) }; }
  var cur = JSON.stringify(M().clean({ adj: E.ed.adj, a: 1 }).adj);
  LOOK.forEach(function (l, i) { var a = l[1] || A, b = btn(JSON.stringify(a) === cur ? 'on' : '', '', l[0] === 'Automático' ? 'Corrige luz y nitidez sin cambiar el color' : l[0] === 'Vasos' ? 'Resalta el patrón vascular por software. No reemplaza a NBI, LCI ni BLI' : l[0], function () { E.ed.adj = cp(a); rebuild(); commit(); panel(); }); b.appendChild(E.look.im[i]); b.appendChild(mk('span', '', l[0])); g.appendChild(b); });
  E.hc = mk('canvas', 'fedhi'); E.hc.width = 280; E.hc.height = 44; E.hc.title = 'Histograma: oscuros a la izquierda, brillantes a la derecha'; E.pn.appendChild(E.hc);
  SL.forEach(function (s) { h3(s[0]); s[1].forEach(slider); });
  if (M().enhanced(E.ed)) E.pn.appendChild(mk('p', 'fedh warn', 'La leyenda del informe dirá «realce digital», porque el color o el patrón ya no es el que entregó el equipo.'));
  row([others().length ? pb('', 'Aplicar a todas', 'Copia esta luz y color a las otras ' + others().length + ' fotos', function () { all('Luz y color aplicados a todas', function (p, ed) { ed.adj = cp(E.ed.adj); }); }) : null, pb('ghost', 'Volver al original', 'Quita luz y color. El recorte y las anotaciones se mantienen', function () { E.ed.adj = {}; rebuild(); commit(); panel(); })]); histo();
}
function slider(d) {
  var r = mk('label', 'fedsl'), n = mk('span', '', d[1]), i = mk('input'), o = mk('output'), v = E.ed.adj[d[0]] || 0; i.type = 'range'; i.min = d[2] ? 0 : -100; i.max = 100; i.step = 1; i.value = v; o.textContent = v; i.setAttribute('aria-label', d[1]); i.setAttribute('data-k', d[0]);
  var fill = function () { var a = d[2] ? 0 : 50, b = d[2] ? +i.value : (+i.value + 100) / 2; i.style.setProperty('--a', Math.min(a, b) + '%'); i.style.setProperty('--b', Math.max(a, b) + '%'); r.classList.toggle('set', +i.value !== 0); }; fill();
  i.addEventListener('input', function () { if (!d[2] && Math.abs(+i.value) < 3) i.value = 0; E.ed.adj[d[0]] = +i.value; o.textContent = i.value; fill(); rebuild(true); });
  i.addEventListener('change', function () { commit(); var w = !!E.pn.querySelector('.warn'); if (w !== M().enhanced(E.ed)) { panel(); var j = E.pn.querySelector('input[data-k="' + d[0] + '"]'); if (j) j.focus({ preventScroll: true }); } });
  r.addEventListener('dblclick', function (e) { e.preventDefault(); i.value = 0; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); }); r.title = 'Doble clic: volver a 0'; [n, i, o].forEach(function (x) { r.appendChild(x); }); E.pn.appendChild(r);
}
function histo() {
  var c = E && E.hc; if (!c || !c.isConnected || !E.img) return; var x = c.getContext('2d'), d = E.img.getContext('2d').getImageData(0, 0, E.img.width, E.img.height).data, H = [new Float32Array(70), new Float32Array(70), new Float32Array(70)], mx = 1, i, k;
  for (i = 0; i < d.length; i += 4 * 13) if (d[i] + d[i + 1] + d[i + 2] > 42) for (k = 0; k < 3; k++) H[k][Math.min(69, d[i + k] * 70 / 256 | 0)]++;
  for (k = 0; k < 3; k++) for (i = 1; i < 69; i++) mx = Math.max(mx, H[k][i]); x.clearRect(0, 0, 280, 44); x.globalCompositeOperation = 'lighter';
  ['#a33b3b', '#2f8f4e', '#2f62b0'].forEach(function (col, k) { x.fillStyle = col; x.beginPath(); x.moveTo(0, 44); for (i = 0; i < 70; i++) x.lineTo(i * 4.06, 44 - 42 * Math.min(1, Math.sqrt(H[k][i] / mx))); x.lineTo(280, 44); x.fill(); }); x.globalCompositeOperation = 'source-over';
}
// aplica algo a las demás fotos, con «Deshacer»
function all(msg, fn, list) {
  var L = list || others(), old = L.map(function (p) { return { p: p, ed: p.ed, r: p.rot }; }); if (!L.length) return;
  var run = function (f) { old.forEach(function (o) { if (o.p.base) { f(o); delete HS[o.p.id]; } }); return old.reduce(function (pr, o) { return pr.then(function () { if (!o.p.base) return; return F().derive(o.p); }); }, Promise.resolve()).then(function () { F().changed(); if (E && L.indexOf(E.p) >= 0) load(E.p); film(); }); };
  return Promise.resolve(run(function (o) { var ed = M().get(cp({ ed: o.p.ed || null })); var a = tapa(o.p.ed); fn(o.p, ed); o.p.ed = M().clean(ed); espera(o.p, a); })).then(function () { toast(msg + ' (' + L.length + ')', 6000, { label: 'Deshacer', fn: function () { run(function (o) { o.p.ed = o.ed; o.p.rot = o.r; }); } }); });
}
function pCrop() {
  h3('Recorte', 'Arrastra las esquinas o deja que la app encuentre la imagen endoscópica.');
  row([pb('primary', ico(IC.spark) + 'Recorte automático', 'Deja solo la imagen endoscópica: saca el marco negro y los textos de la torre', function () { var c = M().autoCrop(E.src, E.p.rot, E.ed.a); if (!c) return toast('No hay un marco negro que recortar en esta foto'); E.asp = 0; E.ed.c = c; commit(); paint(); panel(); })]);
  h3('Proporción'); var s = mk('div', 'fedseg'); ASP.forEach(function (a) { var b = btn(E.asp === a[1] ? 'on' : '', a[0], '', function () { setAsp(a[1]); }); b.setAttribute('aria-pressed', E.asp === a[1] ? 'true' : 'false'); s.appendChild(b); }); E.pn.appendChild(s);
  h3('Rotar y enderezar'); row([pb('', ico(IC.rl) + 'Izquierda', 'Rotar 90° a la izquierda', function () { rot(-1); }), pb('', ico(IC.rr) + 'Derecha', 'Rotar 90° a la derecha (R)', function () { rot(1); })]);
  var r = mk('label', 'fedsl'), i = mk('input'), o = mk('output'); i.type = 'range'; i.min = -45; i.max = 45; i.step = .5; i.value = E.ed.a; o.textContent = E.ed.a + '°'; i.setAttribute('aria-label', 'Enderezar'); i.style.setProperty('--a', Math.min(50, 50 + E.ed.a / .9) + '%'); i.style.setProperty('--b', Math.max(50, 50 + E.ed.a / .9) + '%');
  i.addEventListener('input', function () { E.ed.a = Math.abs(+i.value) < 1 ? 0 : +i.value; o.textContent = E.ed.a + '°'; i.style.setProperty('--a', Math.min(50, 50 + E.ed.a / .9) + '%'); i.style.setProperty('--b', Math.max(50, 50 + E.ed.a / .9) + '%'); rebuild(true); }); i.addEventListener('change', commit); [mk('span', '', 'Enderezar'), i, o].forEach(function (x) { r.appendChild(x); }); E.pn.appendChild(r);
  var ar = E.d.w / E.d.h, same = others().filter(function (p) { return p.rot === E.p.rot && p.ow && Math.abs(p.ow / p.oh - ar) < .02; });
  row([E.ed.c && same.length ? pb('', 'Mismo recorte a todas', 'Copia este recorte a las otras fotos tomadas con el mismo formato', function () { all('Recorte aplicado', function (p, ed) { ed.c = cp(E.ed.c); ed.a = E.ed.a; }, same); }) : null, pb('ghost', 'Quitar recorte', 'Volver a la foto completa', function () { E.ed.c = null; E.ed.a = 0; E.asp = 0; rebuild(); commit(); panel(); })]);
}
function style(a) { // color y grosor: del elemento elegido o de los próximos
  h3('Color'); var w = mk('div', 'fedco'); COLS.forEach(function (c) { var on = (a ? a.c : PREF.col) === c[0], b = btn(on ? 'on' : '', '', c[1], function () { PREF.col = c[0]; save(); if (a) { a.c = c[0]; commit(); paint(); } panel(); }); b.style.setProperty('--c', c[0]); b.setAttribute('aria-pressed', on ? 'true' : 'false'); w.appendChild(b); }); E.pn.appendChild(w);
  h3('Tamaño'); var s = mk('div', 'fedseg'); [[1, 'Fino'], [2, 'Medio'], [3, 'Grueso']].forEach(function (z) { var on = (a ? a.s : PREF.s) === z[0]; s.appendChild(btn(on ? 'on' : '', z[1], '', function () { PREF.s = z[0]; save(); if (a) { a.s = z[0]; commit(); paint(); } panel(); })); }); E.pn.appendChild(s);
}
function selActs(a) { row([a.t === 'text' ? pb('', 'Cambiar texto', 'También con doble clic sobre el texto', function () { textAt(env(1).map(a.p[0]), a.p[0], a); }) : null, pb('ghost', ico(IC.del) + 'Borrar', 'Borrar lo seleccionado (Supr)', del)]); }
function del() { if (!E.ed.ann[E.sel]) return; var a = E.ed.ann.splice(E.sel, 1)[0]; if (a.t === 'cal') { E.ed.cal = 0; E.pend = null; } if (a.t === 'num') { var n = 0; E.ed.ann.forEach(function (x) { if (x.t === 'num') x.x = String(++n); }); } E.sel = -1; commit(); paint(); panel(); }
function pAnn() {
  h3('Dibujar'); var g = mk('div', 'fedan'); ANN.forEach(function (a) { var on = E.at === a[0], b = btn(on ? 'on' : '', ico(IC[a[0]]) + '<span>' + a[1] + '</span>', a[0] === 'zoom' ? 'Amplía una zona dentro de la misma foto' : a[1], function () { closeText(true); E.at = a[0]; E.sel = -1; paint(); panel(); }); b.setAttribute('aria-pressed', on ? 'true' : 'false'); g.appendChild(b); }); E.pn.appendChild(g);
  var a = E.ed.ann[E.sel]; if (a && a.t === 'zoom') { h3('Aumento de la lupa'); var s = mk('div', 'fedseg'); [1.6, 2.2, 3].forEach(function (k) { s.appendChild(btn((a.k || 2.2) === k ? 'on' : '', String(k).replace('.', ',') + '×', '', function () { a.k = k; commit(); paint(); panel(); })); }); E.pn.appendChild(s); }
  style(a); if (a) selActs(a); var n = E.ed.ann.filter(function (x) { return !/hide|cal|rule/.test(x.t); }).length;
  E.pn.appendChild(mk('p', 'fedh', 'Toca un dibujo para moverlo o cambiarlo. Queda pegado a la lesión aunque después recortes o rotes la foto.')); if (n > 1) row([pb('ghost', 'Borrar todos los dibujos', '', function () { E.ed.ann = E.ed.ann.filter(function (x) { return /hide|cal|rule/.test(x.t); }); E.sel = -1; commit(); paint(); panel(); })]);
}
function pRule() {
  var a = E.ed.ann[E.sel], cal = E.ed.ann.filter(function (x) { return x.t === 'cal'; })[0];
  h3('1. Referencia', 'Arrastra una línea sobre algo de tamaño conocido que esté junto a la lesión: la pinza abierta, el asa o un clip.');
  if (cal && (E.pend || E.ed.cal)) {
    var f = mk('div', 'fedmmr'), i = mk('input', 'fedmm'); i.type = 'text'; i.inputMode = 'decimal'; i.value = String(cal.mm || PREF.ref || '').replace('.', ','); i.placeholder = '0'; i.setAttribute('aria-label', 'Tamaño real de la referencia en mm');
    var set = function (v) { v = parseFloat(String(v).replace(',', '.')); if (!(v > 0 && v <= 300)) return toast('Escribe cuánto mide la referencia, en mm'); cal.mm = v; PREF.ref = v; save(); E.pend = null; recal(cal); E.sel = -1; commit(); paint(); panel(); E.ov.focus({ preventScroll: true }); };
    i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); set(i.value); } if (e.key === 'Escape') i.blur(); }); f.appendChild(mk('span', '', 'Mide')); f.appendChild(i); f.appendChild(mk('span', '', 'mm')); f.appendChild(pb(E.pend ? 'primary' : '', E.pend ? 'Usar' : 'Cambiar', 'Fijar la referencia', function () { set(i.value); })); E.pn.appendChild(f);
  }
  if (E.ed.cal) {
    h3('2. Medir', 'Ahora arrastra de un borde al otro de la lesión.'); var rs = E.ed.ann.filter(function (x) { return x.t === 'rule'; }), r = a && a.t === 'rule' ? a : rs[rs.length - 1];
    if (r) {
      var mm = M().len(E.d, r.p) * E.ed.cal, v = mm >= 10 ? Math.round(mm) : Math.round(mm * 2) / 2; E.pn.appendChild(mk('div', 'fedmv', M().mmTxt(mm)));
      var S = sizable(), lk = S.filter(function (x) { return x.fi.uid === E.p.fuid; }); (lk.length ? lk : S.slice(0, 4)).forEach(function (x) { var o = x.fi.v.size, same = +o === v; var b = pb(same ? 'ghost' : '', same ? ico(IC.chk) + esc(x.label) + ': ' + String(v).replace('.', ',') + 'mm' : (o ? 'Cambiar ' + String(o).replace('.', ',') + 'mm por ' : 'Poner ') + String(v).replace('.', ',') + 'mm en ' + esc(x.label), 'Escribe este tamaño en el hallazgo del informe', function () { useSize(x, v); }); b.classList.add('fedw'); b.disabled = same; E.pn.appendChild(b); });
    }
    style(a && a.t === 'rule' ? a : null); if (a) selActs(a);
  }
  E.pn.appendChild(mk('p', 'fedh warn', 'Es una estimación: sirve si la referencia y la lesión están a la misma distancia del endoscopio y cerca del centro de la imagen.'));
}
function pHide() {
  var n = E.ed.ann.filter(function (x) { return x.t === 'hide'; }), a = E.ed.ann[E.sel];
  h3('Ocultar datos', 'Arrastra sobre el nombre, el RUT o la fecha. Quedan tapados en negro en el informe, en el PDF y en todo lo que copies o guardes.');
  if (a) selActs(a); var o = others(); if (n.length && o.length) row([pb('', 'Tapar lo mismo en todas', 'Pone los mismos recuadros en las otras fotos. Sirve cuando el dato sale siempre en el mismo lugar', function () { all('Datos tapados en las demás fotos', function (p, ed) { ed.ann = ed.ann.filter(function (x) { return x.t !== 'hide'; }).concat(cp(n)); }); })]);
  if (n.length && o.length) E.pn.appendChild(mk('p', 'fedh', 'Revisa cada foto después: el dato puede cambiar de lugar entre una y otra.'));
}
function pRep() {
  var p = E.p; h3('En el informe'); var pv = mk('figure', 'fedpv' + (p.big ? ' big' : '')), im = mk('img'); im.src = p.url; im.alt = ''; pv.appendChild(im); var fc = mk('figcaption'); pv.appendChild(fc); E.pn.appendChild(pv);
  var cap = function () { var L = F().list().filter(function (x) { return x.inf; }), i = L.indexOf(p); fc.innerHTML = p.inf ? '<b>' + (i + 1) + '</b> ' + esc(F().caption(p, true) || 'Sin leyenda') : 'No va al informe'; }; cap(); if (!F().legend()) pv.appendChild(mk('p', 'fedh', 'La leyenda está apagada en «Fotos del examen».'));
  h3('Sitio y hallazgo'); var b = pb('', ico(IC.tag) + esc(F().caption(Object.assign({}, p, { cap: '' })) || 'Elegir sitio o hallazgo'), 'Sitio anatómico y hallazgo del informe', function () { F().pick(p, b, E.ov); }); b.classList.add('fedw'); E.pn.appendChild(b);
  h3('Descripción'); var t = mk('input', 'fedin'); t.type = 'text'; t.maxLength = 90; t.value = p.cap || ''; t.placeholder = 'Opcional: antes de la resección, NBI…'; t.setAttribute('aria-label', 'Descripción de la foto'); t.addEventListener('input', function () { p.cap = t.value.trim(); cap(); }); t.addEventListener('change', function () { F().changed(); bar(); }); t.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); t.blur(); E.ov.focus({ preventScroll: true }); } }); E.pn.appendChild(t);
  h3('Tamaño'); var s = mk('div', 'fedseg'); [[false, 'Normal'], [true, 'Destacada']].forEach(function (z) { var x = btn(!!p.big === z[0] ? 'on' : '', z[1], z[0] ? 'Ocupa dos columnas' : 'Ocupa una columna', function () { if (!!p.big === z[0]) return; p.big = z[0]; F().derive(p).then(function () { F().changed(); film(); panel(); }); }); x.setAttribute('aria-pressed', !!p.big === z[0] ? 'true' : 'false'); s.appendChild(x); }); E.pn.appendChild(s);
}

// ---------- varias fotos: mejorar, lámina, copiar, guardar ----------
// «Preparar»: recorta la imagen endoscópica (con eso salen los textos de la torre) y corrige la luz. Respeta lo ya recortado o ajustado a mano
function autoAll(L) {
  L = (L || F().list()).filter(function (p) { return p.base; }); if (!L.length) return Promise.resolve(); if (E) flush(); var A = {}, C = {}, m = M();
  return L.reduce(function (pr, p) { return pr.then(function () { return F().decode(p.base).then(function (s) {
    var e = m.get(p), c = e.c || m.autoCrop(s, p.rot, e.a), q = m.blank(); q.c = c; q.a = e.a; C[p.id] = c; A[p.id] = m.on(e.adj) ? e.adj : m.auto(m.geo(s, m.geom(m.dims(s), p.rot, q, 400))); if (s.close) s.close();
  }); }); }, Promise.resolve()).then(function () { return all(L.length === 1 ? 'Foto recortada y con la luz corregida' : 'Fotos recortadas y con la luz corregida', function (p, ed) { ed.adj = cp(A[p.id]); ed.c = C[p.id]; }, L); });
}
function img(u) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = u; }); }
function wrapT(x, t, w, max) { var W = t.split(' '), L = [''], i; for (i = 0; i < W.length; i++) { var c = L[L.length - 1], n = c ? c + ' ' + W[i] : W[i]; if (x.measureText(n).width <= w || !c) L[L.length - 1] = n; else if (L.length < max) L.push(W[i]); else { L[L.length - 1] = c + '…'; break; } } return L[0] ? L : []; }
// lámina comparativa: 2 a 6 fotos en una, con letras. Queda como una foto más del examen
function montage(L) {
  if (L.length < 2 || L.length > 6) return toast('Elige entre 2 y 6 fotos (Ctrl + clic)'); var n = L.length, C = n === 4 ? 2 : Math.min(3, n), rows = Math.ceil(n / C), W = 1760, gap = 12, cw = (W - gap * (C - 1)) / C;
  return Promise.all(L.map(function (p) { return img(p.url); })).then(function (I) {
    var ar = I.reduce(function (s, i) { return s + i.width / i.height; }, 0) / n, ch = Math.round(cw / M().clamp(ar, .8, 1.8)), c = M().cv(W, rows * ch + gap * (rows - 1)), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
    I.forEach(function (i, k) { var X = (k % C) * (cw + gap), Y = ((k / C) | 0) * (ch + gap), s = Math.min(cw / i.width, ch / i.height), w = i.width * s, h = i.height * s; x.fillStyle = '#000'; x.fillRect(X, Y, cw, ch); x.drawImage(i, X + (cw - w) / 2, Y + (ch - h) / 2, w, h); x.font = '800 44px "Segoe UI",system-ui,sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(X, Y, 68, 64); x.fillStyle = '#fff'; x.fillText('ABCDEF'[k], X + 34, Y + 34); });
    var cap = L.map(function (p, k) { var t = F().caption(p, true); return t ? 'ABCDEF'[k] + ': ' + t : ''; }).filter(Boolean).join('. ');
    return F().addCanvas(c, { name: 'Lámina', cap: cap, big: true, after: L[n - 1] });
  }).then(function (np) { var was = L.filter(function (p) { return p.inf; }); L.forEach(function (p) { p.inf = false; }); F().changed(); if (E) load(np); toast('Lámina lista. Las fotos sueltas quedaron fuera del informe', 6500, was.length ? { label: 'Incluirlas igual', fn: function () { was.forEach(function (p) { p.inf = true; }); F().changed(); } } : null); return np; }, function () { toast('No se pudo armar la lámina'); });
}

// las fotos del informe en una sola imagen (para Word o el programa del hospital)
function sheet() {
  var LM = null, L = F().list().filter(function (p) { return p.inf && p.base; }); if (!L.length) return Promise.reject(new Error('vacia'));
  if (E) { var q = E.dirty; if (q) { E.dirty = null; clearTimeout(E.dt); } var pr = q ? F().derive(q).then(function () { F().changed(); }) : Promise.resolve(); } return (pr || Promise.resolve()).then(function () { return Promise.all(L.map(function (p) { return p.wait ? F().derive(p).then(function () { F().changed(); }) : 0; })); }).then(function () { return F().hilo && F().hilo() ? window.EndoUI.hilos.lienzo(L, 1800) : { c: null, resto: L }; }).then(function (h) { LM = h.c; L = h.resto; return Promise.all(L.map(function (p) { return img(p.url); })); }).then(function (I) {
    if (LM && !I.length) return LM;
    var C = Math.min(F().cols(), L.reduce(function (s, p) { return s + (p.big ? 2 : 1); }, 0)), W = 1800, pad = 24, g = 22, cw = (W - pad * 2 - g * (C - 1)) / C, m = M().cv(1, 1).getContext('2d'), fs = C > 3 ? 24 : 28, F0 = fs + 'px "Segoe UI",system-ui,sans-serif', col = 0, y = pad + (LM ? LM.height : 0), rh = 0, cells = [];
    I.forEach(function (i, k) { var sp = L[k].big ? Math.min(2, C) : 1; if (col + sp > C) { col = 0; y += rh + g; rh = 0; } var w = cw * sp + g * (sp - 1), h = sp > 1 ? Math.min(w * i.height / i.width, W * .8) : cw * .75; m.font = F0; var t = F().legend() ? wrapT(m, (LM ? '' : (k + 1) + '. ') + F().caption(L[k], true), w, 3) : []; cells.push({ i: i, x: pad + col * (cw + g), y: y, w: w, h: h, t: t }); rh = Math.max(rh, h + (t.length ? 10 + t.length * fs * 1.3 : 0)); col += sp; });
    var c = M().cv(W, y + rh + pad), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); if (LM) x.drawImage(LM, 0, 0); x.imageSmoothingQuality = 'high'; cells.forEach(function (z) { x.fillStyle = '#0a0e12'; x.fillRect(z.x, z.y, z.w, z.h); var s = Math.min(z.w / z.i.width, z.h / z.i.height), w = z.i.width * s, h = z.i.height * s; x.drawImage(z.i, z.x + (z.w - w) / 2, z.y + (z.h - h) / 2, w, h); x.fillStyle = '#1a2632'; x.font = F0; x.textBaseline = 'top'; z.t.forEach(function (l, j) { x.fillText(l, z.x, z.y + z.h + 10 + j * fs * 1.3); }); });
    return c;
  });
}
function blob(c, t) { return new Promise(function (r, j) { c.toBlob(function (b) { b ? r(b) : j(new Error('blob')); }, t, .93); }); }
function fin(p) { return F().decode(p.base).then(function (s) { var c = M().render(s, p.rot, p.ed, 1800); if (s.close) s.close(); return c; }); }
function clip(pr, msg) { // la promesa va dentro del ClipboardItem: Safari exige escribir en el mismo clic
  if (!navigator.clipboard || !navigator.clipboard.write || !window.ClipboardItem) return toast('Este navegador no permite copiar imágenes. Usa «Guardar»', 5000);
  var b = pr.then(function (c) { return blob(c, 'image/png'); }), w; b.catch(function () {}); try { w = navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); } catch (e) { w = b.then(function (x) { return navigator.clipboard.write([new ClipboardItem({ 'image/png': x })]); }); }
  return w.then(function () { toast('✓ ' + msg + ': pégala con Ctrl+V', 3600); }, function () { return b.then(function () { toast('No se pudo copiar la imagen. Usa «Guardar» desde el editor', 5000); }, function () { toast('No hay fotos incluidas en el informe'); }); });
}
function down(c, name) { return blob(c, 'image/jpeg').then(function (b) { var a = mk('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000); toast('Guardada como «' + name + '». Esa copia sí queda en el computador', 5000); }); }
function slug(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function copyOne() { if (E) flush(); return clip(fin(E.p), 'Foto copiada'); }
function saveOne(p) { flush(); var s = slug(F().site(p)); return fin(p).then(function (c) { return down(c, 'foto-' + (F().list().indexOf(p) + 1) + (s ? '-' + s : '') + '.jpg'); }); } // sin nombre del archivo original: puede traer datos del paciente
function copySheet() { return clip(sheet(), 'Fotos del informe copiadas en una imagen'); }
function saveSheet() { return sheet().then(function (c) { return down(c, 'fotos-del-examen.jpg'); }, function () { toast('No hay fotos incluidas en el informe'); }); }

// ---------- teclado (este archivo carga antes que fotos.js: sus teclas van primero) ----------
window.addEventListener('keydown', function (e) {
  if (!E) return; var k = e.key, c = e.ctrlKey || e.metaKey, ae = document.activeElement || {}, typing = /^(TEXTAREA|SELECT)$/.test(ae.tagName || '') || (ae.tagName === 'INPUT' && ae.type !== 'range'), range = ae.tagName === 'INPUT' && ae.type === 'range';
  if (U.torre && U.torre.isKey && U.torre.isKey(e) && !(typing && k.length === 1)) return; // F8 o el pedal siguen tomando fotos con el editor abierto
  if (F().picking()) { if (k === 'Escape') { F().closePick(); stop(); } else e.stopPropagation(); return; }
  function stop() { e.preventDefault(); e.stopImmediatePropagation(); }
  if (typing) { if (!E.ov.contains(ae)) e.stopPropagation(); return; }
  if (c && !e.altKey) { var l = k.toLowerCase(); if (l === 'z') { step(e.shiftKey ? 1 : -1); return stop(); } if (l === 'y') { step(1); return stop(); } if (l === 'c') { copyOne(); return stop(); } if (l !== 'v') e.stopPropagation(); return; }
  if (e.altKey) { e.stopPropagation(); return; }
  if (k === 'Escape') { if (!E.menu.hidden) E.menu.hidden = true; else if (E.sel >= 0) { E.sel = -1; paint(); panel(); } else close(); return stop(); }
  if (k === 'Tab') { trap(e); e.stopPropagation(); return; }
  if (k === 'Enter' || (k === ' ' && ae.tagName === 'BUTTON')) { e.stopPropagation(); return; }
  if (k === ' ') { E.space = true; return stop(); }
  if ((k === 'Delete' || k === 'Backspace')) { del(); return stop(); }
  if (/^Arrow/.test(k) && range) { e.stopPropagation(); return; }
  if (/^Arrow/.test(k) && E.ed.ann[E.sel]) { var a = E.ed.ann[E.sel], o = toBase(0, 0), q = toBase(k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0, k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0), n = e.shiftKey ? 10 : 2; a.p = a.p.map(function (z) { return [z[0] + (q[0] - o[0]) * n, z[1] + (q[1] - o[1]) * n]; }); recal(a); paint(); clearTimeout(E.nt); E.nt = setTimeout(function () { if (E) commit(); }, 300); return stop(); }
  if (k === 'ArrowRight' || k === 'ArrowLeft') { go(k === 'ArrowRight' ? 1 : -1); return stop(); }
  if (k === '+' || k === '=') { zoom(1.35); return stop(); } if (k === '-') { zoom(1 / 1.35); return stop(); } if (k === '0') { E.z = 1; E.px = E.py = 0; layout(); return stop(); }
  var K = k.toUpperCase(), t = TOOLS.filter(function (x) { return x[2] === K; })[0]; if (t) { tool(t[0]); return stop(); }
  if (K === 'O') { orig(true); return stop(); } if (K === 'R' && E.ready) { rot(1); return stop(); } if (K === 'T') { E.at = 'text'; tool('ann'); return stop(); }
  e.stopPropagation();
}, true);
window.addEventListener('keyup', function (e) { if (!E) return; if (e.key === ' ') E.space = false; if (e.key.toUpperCase() === 'O') orig(false); }, true);
window.addEventListener('blur', function () { if (E) { E.space = false; orig(false); } });
function trap(e) { var L = Array.prototype.filter.call(E.ov.querySelectorAll('button,input'), function (x) { return !x.disabled && x.offsetParent; }), a = document.activeElement, i = L.indexOf(a); if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } }
U.fotoed = { open: open, close: close, isOpen: function () { return !!E; }, refresh: refresh, autoAll: autoAll, montage: montage, copySheet: copySheet, sheet: sheet };
