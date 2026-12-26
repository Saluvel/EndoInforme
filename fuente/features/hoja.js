/* ===== hoja.js — "Hoja como documento real" + "Modo Revisión final" =====
   1) El panel derecho muestra una hoja carta real (lienzo gris, hoja blanca): membrete (logo, institución,
      datos del paciente editables) DENTRO de la hoja, luego el informe y el bloque de firma.
   2) Revisión final (botón "Revisar" o Alt+R): hoja grande centrada, datos asumidos / faltantes resaltados
      en azul sobre el texto, confirmación con un clic (misma lógica que la barra de calidad), Copiar / Imprimir
      con las mismas funciones que los botones principales. Datos del paciente: solo en memoria (no se guardan). */
var U = window.EndoUI, H = U && U.hoja; if (!U || !H) return;
var R = (window.EndoApp && EndoApp._R) || { sections: [] };
function $(s, r) { return (r || document).querySelector(s); }
function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function rmo() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
var EYE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
var PRINT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>';
var COPY = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

// ---------- 1) Hoja ----------
function setupSheet() {
  var paper = $('#paper'), memb = $('#memb'); if (!paper || $('.sheetcv')) return;
  var cv = mk('div', 'sheetcv'), sh = mk('div', 'sheet');
  cv.setAttribute('aria-label', 'Hoja del informe');
  paper.parentNode.insertBefore(cv, paper);
  cv.appendChild(sh);
  if (memb) sh.appendChild(memb);
  sh.appendChild(paper);
  // el resaltado al pasar sobre un hallazgo desplazaba #paper; ahora el que tiene scroll es el lienzo
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var t = ms[i].target;
        if (t.classList && t.classList.contains('hl') && !(ms[i].oldValue || '').match(/\bhl\b/)) { nearIn(cv, t); return; }
      }
    }).observe(paper, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  } catch (e) { }
}
function nearIn(sc, t) {
  if (sc.scrollHeight <= sc.clientHeight + 1) return;
  var r = t.getBoundingClientRect(), R0 = sc.getBoundingClientRect();
  if (r.top < R0.top || r.bottom > R0.bottom) sc.scrollTo({ top: sc.scrollTop + r.top - R0.top - 40, behavior: rmo() ? 'auto' : 'smooth' });
}

// ---------- 2) Revisión final ----------
function secDef(id) { for (var i = 0; i < R.sections.length; i++) if (R.sections[i].id === id) return R.sections[i]; return null; }
function fldDef(s, fid) { var fs = (s && s.fields) || []; for (var i = 0; i < fs.length; i++) if (fs[i].id === fid) return fs[i]; return null; }
function nch(c) { var x = c.normalize ? c.normalize('NFD').replace(/[̀-ͯ]/g, '') : c; x = x.toLowerCase(); return x.length === 1 ? x : c.toLowerCase().charAt(0) || c; }
function norm(s) { var o = ''; for (var i = 0; i < s.length; i++) o += nch(s.charAt(i)); return o; }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
// offset de texto de un elemento dentro del contenedor
function offOf(root, e) { try { var r = document.createRange(); r.setStart(root, 0); r.setEnd(e, 0); return r.toString().length; } catch (x) { return -1; } }
var STOP = { colon: 1, de: 1, del: 1, total: 1, dosis: 1 };
function keyWords(label) { return norm(label).split(/[^a-z0-9µμ]+/).filter(function (w) { return w.length >= 4 && !STOP[w]; }); }
// ubica en el texto de la hoja el tramo que corresponde al dato (para resaltarlo); null si no se encuentra
function locate(it, txt, ntxt, scopes) {
  var s = secDef(it.sec), f = fldDef(s, it.fid), ss = (U.state().sections || {})[it.sec] || {}, val = (ss.v || {})[it.fid];
  var kws = keyWords(it.label); if (!kws.length) return null;
  function wordAt(i, a) { return i <= a || !/[a-z0-9]/.test(ntxt.charAt(i - 1)); }
  function findKw(a, b) {
    for (var k = 0; k < kws.length; k++) {
      var i = ntxt.indexOf(kws[k], a);
      while (i >= 0 && i < b) { if (wordAt(i, a)) return i; i = ntxt.indexOf(kws[k], i + 1); }
    }
    return -1;
  }
  function lineEnd(i) { var e = ntxt.indexOf('\n', i); return e < 0 ? ntxt.length : e; }
  for (var q = 0; q < scopes.length; q++) {
    var a = scopes[q][0], b = scopes[q][1], i = findKw(a, b); if (i < 0) continue;
    var le = Math.min(lineEnd(i), b);
    if (f && f.type === 'num' && val !== '' && val != null) {
      var m = new RegExp('\\b' + escRe(norm(String(val))) + '(\\s*' + escRe(norm(String(f.unit || ''))) + ')?').exec(ntxt.slice(i, le));
      if (m) return [i, i + m.index + m[0].length];
    }
    // "Etiqueta: valor" (líneas de datos del examen) → se resalta el valor
    var colon = ntxt.indexOf(':', i);
    if (colon >= 0 && colon < le && colon - i <= 40) { var st = colon + 1; while (st < le && /\s/.test(ntxt.charAt(st))) st++; if (st < le) return [st, le]; }
    // dentro de un paréntesis: "(Toronto 3+3+3+3 = 12)"
    var po = txt.lastIndexOf('(', i), pc = txt.lastIndexOf(')', i - 1);
    if (po > pc && po >= a) { var ce = txt.indexOf(')', i); if (ce > i && ce <= le) return [i, ce]; }
    var dot = txt.slice(i, le).search(/\.(\s|$)/);
    return [i, dot >= 0 ? i + dot : le];
  }
  return null;
}
// pinta tramos [s, e, key] sobre los nodos de texto del contenedor
function paint(root, spans) {
  if (!spans.length) return;
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n, pos = 0;
  while ((n = w.nextNode())) { nodes.push([n, pos]); pos += n.nodeValue.length; }
  nodes.forEach(function (x) {
    var node = x[0], p0 = x[1], len = node.nodeValue.length, p1 = p0 + len;
    var cuts = [p0, p1];
    spans.forEach(function (s) { if (s[1] > p0 && s[0] < p1) { cuts.push(Math.max(p0, s[0]), Math.min(p1, s[1])); } });
    cuts = cuts.filter(function (v, i, A) { return A.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
    if (cuts.length <= 2 && !spans.some(function (s) { return s[0] <= p0 && s[1] >= p1; })) return;
    var frag = document.createDocumentFragment(), t = node.nodeValue;
    for (var c = 0; c < cuts.length - 1; c++) {
      var a = cuts[c], b = cuts[c + 1]; if (b <= a) continue;
      var piece = t.slice(a - p0, b - p0), keys = spans.filter(function (s) { return s[0] <= a && s[1] >= b; });
      if (!keys.length || !piece.trim()) { frag.appendChild(document.createTextNode(piece)); continue; }
      var mkk = mk('mark', 'rvmk' + (keys.some(function (s) { return s[3]; }) ? ' miss' : ''), piece);
      mkk.setAttribute('data-q', keys.map(function (s) { return s[2]; }).join(' '));
      frag.appendChild(mkk);
    }
    node.parentNode.replaceChild(frag, node);
  });
}

var RV = null; // overlay abierto
function qkey(x) { return x.k || x.sec + '|' + x.fid; }
function openReview() {
  if (RV) return;
  if ($('#home:not(.out)')) return;
  var src = $('.sheet'); if (!src) return;
  try { H.refresh(); } catch (e) { }
  var ov = mk('div', 'ov rvov'), box = mk('div', 'rvbox');
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Revisión final del informe');
  var hd = mk('div', 'rvhd'), h2 = mk('h2'); h2.innerHTML = EYE + '<span>Revisión final</span>';
  var sub = mk('small', '', 'Así se verá el informe impreso · los datos en azul están asumidos o faltan');
  var bx = mk('button', 'btn sm', 'Cerrar · Esc'); bx.type = 'button'; bx.onclick = closeReview;
  hd.appendChild(h2); hd.appendChild(sub); hd.appendChild(mk('span', 'sp')); hd.appendChild(bx);
  var cv = mk('div', 'rvcv'), side = mk('aside', 'rvside');
  side.setAttribute('aria-label', 'Datos por revisar');
  box.appendChild(hd); box.appendChild(cv); box.appendChild(side); ov.appendChild(box);
  RV = { ov: ov, cv: cv, side: side, done: {}, prevFocus: document.activeElement };
  ov.addEventListener('mousedown', function (e) { if (e.target === ov || e.target === box || e.target === cv) RV.downOut = true; else RV.downOut = false; });
  ov.addEventListener('click', function (e) { if ((e.target === ov || e.target === box || e.target === cv) && RV && RV.downOut) closeReview(); });
  document.body.appendChild(ov);
  renderReview(true);
  try { (side.querySelector('.rvit:not(.done) .btn') || side.querySelector('.rvcopy')).focus({ preventScroll: true }); } catch (e) { }
}
function closeReview() {
  if (!RV) return;
  var r = RV; RV = null;
  var fin = function () { if (r.ov.parentNode) r.ov.remove(); };
  if (rmo()) fin(); else { r.ov.classList.add('out'); setTimeout(fin, 150); }
  try { if (r.prevFocus && r.prevFocus.focus && document.contains(r.prevFocus) && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#ed'))) r.prevFocus.focus({ preventScroll: true }); } catch (e) { }
}
function renderReview(first) {
  if (!RV) return;
  var cv = RV.cv, side = RV.side, st = cv.scrollTop;
  var src = $('.sheet'); if (!src) return;
  var sh = src.cloneNode(true);
  sh.classList.add('rvsheet'); if (!first) sh.style.animation = 'none';
  Array.prototype.forEach.call(sh.querySelectorAll('[id]'), function (e) { e.removeAttribute('id'); });
  Array.prototype.forEach.call(sh.querySelectorAll('.mcfg, .mlogoadd, .fotedit, .mfp, .vivsw, .tutb, .vivblk.off, .mapsw, .mapblk.off, .mrbar'), function (e) { e.remove(); });
  Array.prototype.forEach.call(sh.querySelectorAll('a.vivqr'), function (e) { e.removeAttribute('href'); }); // en la copia el código es solo dibujo: con el enlace vivo, un toque sacaba de la app
  // datos del paciente: misma información que la hoja; si se edita aquí, se escribe en la hoja (solo memoria)
  var oi = src.querySelectorAll('.memb input'), ci = sh.querySelectorAll('.memb input');
  Array.prototype.forEach.call(ci, function (c, i) {
    var o = oi[i]; if (!o) return; c.value = o.value;
    c.addEventListener('input', function () { o.value = c.value; o.dispatchEvent(new Event('input', { bubbles: true })); });
  });
  var pp = sh.querySelector('.paper');
  pp.querySelectorAll('[title]').forEach(function (e) { e.setAttribute('title', 'Clic: ir a este texto en el editor'); });
  // ítems de calidad
  var all = [];
  try { all = H.qualityItems(); } catch (e) { }
  var pend = all.filter(function (x) { return !x.ok; }), miss = pend.filter(function (x) { return x.empty; }), def = pend.filter(function (x) { return !x.empty; });
  var doneL = all.filter(function (x) { return x.ok && RV.done[qkey(x)]; });
  RV.sig = JSON.stringify(all.map(function (x) { return x.ok; }));
  // resaltado en el texto
  var txt = pp.textContent, ntxt = norm(txt), spans = [], found = {};
  def.forEach(function (x) {
    var hb = x.sec + '|' + (x.uid || '') + '|' + x.fid, dz = Array.prototype.filter.call(pp.querySelectorAll('.dz'), function (e) { return e.getAttribute('data-h') === hb; })[0]; // tinta.js ya sabe qué palabra es
    if (dz) { var od = offOf(pp, dz); if (od >= 0) { spans.push([od, od + dz.textContent.length, qkey(x), false]); found[qkey(x)] = dz.textContent.trim(); return; } }
    var s = secDef(x.sec), scopes = [];
    var ps = pp.querySelector('[data-s="' + x.sec + '"]');
    if (ps) { var o = offOf(pp, ps); if (o >= 0) scopes.push([o, o + ps.textContent.length]); }
    if (s && s.exam) { var hd = pp.querySelector('.hdr[data-go="' + s.exam + '"]'); if (hd) { var o2 = offOf(pp, hd); if (o2 >= 0) scopes.push([o2, o2 + hd.textContent.length]); } }
    scopes.push([0, txt.length]);
    var sp = locate(x, txt, ntxt, scopes);
    if (sp && sp[1] > sp[0]) { spans.push([sp[0], sp[1], qkey(x), false]); found[qkey(x)] = txt.slice(sp[0], sp[1]).trim(); }
  });
  paint(pp, spans);
  // faltantes: marcador visible solo en la revisión (no es parte del informe)
  miss.forEach(function (x) {
    var s = secDef(x.sec), host = pp.querySelector('[data-s="' + x.sec + '"]'), hd = s && s.exam ? pp.querySelector('.hdr[data-go="' + s.exam + '"]') : null;
    var ph = mk('span', 'rvph', x.label + ': falta'); ph.setAttribute('data-q', qkey(x)); ph.title = 'Falta este dato: clic para completarlo en el editor';
    if (hd && (!host || s.kind === 'header')) {
      if (x.indic) { hd.insertBefore(document.createTextNode('\n'), hd.firstChild); hd.insertBefore(ph, hd.firstChild); }
      else { hd.appendChild(document.createTextNode('\n')); hd.appendChild(ph); }
      found[qkey(x)] = 1;
    } else if (host) { host.appendChild(document.createTextNode(' ')); host.appendChild(ph); found[qkey(x)] = 1; }
  });
  cv.innerHTML = ''; cv.appendChild(sh); cv.scrollTop = st;
  // clic en el texto: marca → ítem; resto → ir al editor (misma lógica que la hoja)
  pp.addEventListener('click', function (e) {
    var t = e.target, mq = t.closest && t.closest('[data-q]');
    if (mq) { e.stopPropagation(); var k = mq.getAttribute('data-q').split(' ')[0], it = pend.filter(function (x) { return qkey(x) === k; })[0]; if (it && it.empty) return goEdit(it); focusItem(k, true); return; }
    var sel = '.tagref, [data-k], [data-s], [data-go]', c = t.closest && t.closest(sel); if (!c) return;
    var list = pp.querySelectorAll(sel), idx = Array.prototype.indexOf.call(list, c), orig = $('#paper').querySelectorAll(sel)[idx];
    if (orig) { closeReview(); orig.click(); }
  });
  // franja lateral
  side.innerHTML = '';
  var nP = def.length, nM = miss.length, sum = mk('div', 'rvsum' + (nP + nM ? '' : ' ok')), dot = mk('span', 'rvdot', nP + nM ? String(nP + nM) : '✓');
  var stx = mk('div'); stx.appendChild(document.createTextNode(nP + nM ? 'Revisa antes de copiar' : 'Todo confirmado'));
  stx.appendChild(mk('small', '', nP + nM ? [nP ? nP + ' por confirmar' : '', nM ? nM + (nM === 1 ? ' falta' : ' faltan') : ''].filter(Boolean).join(' · ') : 'Datos de calidad completos y confirmados'));
  sum.appendChild(dot); sum.appendChild(stx); side.appendChild(sum);
  var list = mk('div', 'rvlist'); side.appendChild(list);
  var grp = function (title, items, kind) {
    if (!items.length) return;
    var g = mk('div', 'rvgrp'); g.appendChild(mk('b', '', title));
    items.forEach(function (x) {
      var k = qkey(x), row = mk('div', 'rvit' + (kind === 'miss' ? ' miss' : kind === 'done' ? ' done' : '')); row.setAttribute('data-q', k);
      var l = mk('div', 'rvl'); l.appendChild(mk('b', '', x.label));
      l.appendChild(mk('span', '', kind === 'miss' ? 'Sin dato · completar en el editor' : typeof found[k] === 'string' ? found[k] : kind === 'done' ? 'Confirmado' : 'Valor por defecto'));
      l.title = kind === 'miss' ? 'Ir a este dato en el editor' : 'Ver en la hoja';
      l.onclick = function () { if (kind === 'miss') goEdit(x); else focusItem(k, false); };
      row.appendChild(l);
      if (kind === 'def') {
        var b = mk('button', 'btn sm', '✓ Confirmar'); b.type = 'button'; b.title = 'El valor actual es correcto';
        b.onclick = function () { H.qconfirm(x); RV.done[k] = 1; renderReview(false); var nx = RV && RV.side.querySelector('.rvit:not(.done) .btn'); try { (nx || RV.side.querySelector('.rvcopy')).focus({ preventScroll: true }); } catch (e) { } };
        row.appendChild(b);
        var ed = mk('button', 'btn ghost sm', 'Editar'); ed.type = 'button'; ed.title = 'Cambiar este dato en el editor'; ed.onclick = function () { goEdit(x); };
        row.appendChild(ed);
      } else if (kind === 'miss') {
        var c = mk('button', 'btn sm', 'Completar →'); c.type = 'button'; c.onclick = function () { goEdit(x); }; row.appendChild(c);
      } else row.appendChild(mk('span', 'rvck', '✓ confirmado'));
      row.addEventListener('mouseenter', function () { hlKey(k, true); }); row.addEventListener('mouseleave', function () { hlKey(k, false); });
      g.appendChild(row);
    });
    list.appendChild(g);
  };
  grp('⚠ Falta por llenar', miss, 'miss');
  grp('Por confirmar (datos asumidos)', def, 'def');
  grp('Confirmados ahora', doneL, 'done');
  if (def.length > 1) {
    var ba = mk('button', 'btn rvall', '✓ Todo correcto (' + def.length + ')'); ba.type = 'button'; ba.title = 'Confirmar todos los valores por defecto (los vacíos siguen pendientes)';
    ba.onclick = function () { def.forEach(function (x) { H.qconfirm(x); RV.done[qkey(x)] = 1; }); renderReview(false); try { RV.side.querySelector('.rvcopy').focus({ preventScroll: true }); } catch (e) { } };
    list.appendChild(ba);
  }
  if (!nP && !nM) list.appendChild(mk('div', 'muted', 'Lee la hoja una última vez y copia o imprime.'));
  var acts = mk('div', 'rvacts');
  var bc = mk('button', 'btn primary rvcopy'); bc.type = 'button'; bc.innerHTML = COPY + 'Copiar informe'; bc.title = 'Copiar informe completo (Ctrl+Enter)';
  bc.onclick = function () { H.copy(); };
  acts.appendChild(bc);
  if (!window.ENDO_ARTIFACT) { var bp = mk('button', 'btn'); bp.type = 'button'; bp.innerHTML = PRINT + 'Imprimir'; bp.onclick = function () { H.print(); }; acts.appendChild(bp); }
  acts.appendChild(mk('div', 'muted', 'Ctrl+Enter copiar · Esc cerrar · clic en el texto: ir al editor'));
  side.appendChild(acts);
}
function hlKey(k, on) { if (!RV) return; Array.prototype.forEach.call(RV.cv.querySelectorAll('[data-q]'), function (m) { if ((' ' + m.getAttribute('data-q') + ' ').indexOf(' ' + k + ' ') >= 0) m.classList.toggle('on', on); }); }
function focusItem(k, fromText) {
  if (!RV) return;
  Array.prototype.forEach.call(RV.side.querySelectorAll('.rvit.on'), function (r) { r.classList.remove('on'); });
  Array.prototype.forEach.call(RV.cv.querySelectorAll('[data-q].on'), function (m) { m.classList.remove('on'); });
  var row = RV.side.querySelector('.rvit[data-q="' + k + '"]');
  if (row) { row.classList.add('on'); if (fromText) { row.scrollIntoView({ block: 'nearest', behavior: rmo() ? 'auto' : 'smooth' }); var b = row.querySelector('.btn'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { } } }
  hlKey(k, true);
  if (!fromText) { var m = RV.cv.querySelector('[data-q~="' + k.replace(/"/g, '') + '"]'); if (m) m.scrollIntoView({ block: 'center', behavior: rmo() ? 'auto' : 'smooth' }); }
}
function goEdit(x) {
  closeReview();
  if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) { var t = $('#mtabs [data-v="ed"]'); if (t) t.click(); }
  H.goField(x.sec, x.fid, x.uid);
}

// atajos: Alt+R abre/cierra; dentro de la revisión, Esc cierra y Ctrl+Enter copia
document.addEventListener('keydown', function (e) {
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyR' || (e.key || '').toLowerCase() === 'r')) {
    if ($('#home:not(.out)')) return;
    if (RV) { e.preventDefault(); e.stopPropagation(); return closeReview(); }
    if ($('.ov')) return;
    e.preventDefault(); e.stopPropagation(); return openReview();
  }
  if (!RV) return;
  var ovs = document.querySelectorAll('.ov'); if (ovs[ovs.length - 1] !== RV.ov) return; // hay un aviso encima (p. ej. antes de copiar)
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeReview(); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); H.copy(); }
}, true);
// si algo lleva al editor (p. ej. "Revisar" en el aviso antes de copiar), la revisión se cierra
document.addEventListener('focusin', function (e) { if (RV && e.target && e.target.closest && e.target.closest('#ed')) closeReview(); }, true);
// el informe cambió por debajo (p. ej. guardado del aviso "Todo correcto y copiar"): refrescar la franja
document.addEventListener('click', function () { if (RV) setTimeout(function () { if (RV && !document.querySelector('.ov.guardov')) { var n = JSON.stringify(H.qualityItems().map(function (x) { return x.ok; })); if (n !== RV.sig) { RV.sig = n; renderReview(false); } } }, 60); }, true);

function addButton() {
  var bar = $('#pvbar'); if (!bar || bar.querySelector('.rvbtn')) return;
  var b = mk('button', 'btn rvbtn'); b.type = 'button'; b.innerHTML = EYE + '<span class="rvtx">Revisar</span>'; b.setAttribute('aria-label', 'Revisar');
  b.title = 'Revisión final: la hoja tal como se imprimirá, con los datos por confirmar (Alt+R)';
  b.setAttribute('aria-keyshortcuts', 'Alt+R'); b.onclick = openReview;
  var list = bar.querySelector('.pvlist');
  if (list) { b.className = 'pvi rvbtn'; b.setAttribute('role', 'menuitem'); b.innerHTML = EYE + '<span class="rvtx">Revisar (hoja final)</span>'; list.insertBefore(b, list.firstChild); return; }
  var pr = bar.querySelector('.btn.primary');
  if (pr && pr.nextSibling) bar.insertBefore(b, pr.nextSibling); else bar.appendChild(b);
}
function addTip() {
  var tb = $('#rail .tipsb'); if (!tb || tb.querySelector('.rvtip')) return;
  var s = mk('span', 'rvtip'); s.innerHTML = '<br><span class="kbd">Alt</span> <span class="kbd">R</span> revisión final';
  tb.appendChild(s);
}
function init() {
  setupSheet(); addButton(); addTip();
  var rail = $('#rail'); if (rail) try { new MutationObserver(addTip).observe(rail, { childList: true, subtree: true }); } catch (e) { }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
U.openReview = openReview;
