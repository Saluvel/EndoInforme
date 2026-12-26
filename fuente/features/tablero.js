/* ===== tablero.js — «Tablero de pólipos» (v1.2.80) =====
   El botón «Pólipo» de Colon y Recto abre un tablero: la columna es el segmento, la altura es el tamaño y el color del fondo es
   la técnica. Un toque pone el pólipo; si se deja el dedo y se desliza, se afina de a 1mm. Escribe el mismo hallazgo de siempre
   (col_polipo), uno por uno: NICE, JNET y el resto siguen en su tarjeta.
   Todo parte en asa fría. Las franjas de técnica las corre cada médico desde el eje y se recuerdan por usuario (ajuste polFr);
   correr una no cambia lo ya puesto. Lo que no tiene ubicación o tamaño queda abajo, en «Por ubicar», hasta que se toque dónde va. */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M) return;
var FID = 'col_polipo';
var SEG = [
  { c: 'Ciego', n: 'Ciego', s: 'colon', l: 'ciego', re: /ciego|cecal|apendic|ileocecal/ },
  { c: 'Asc.', n: 'Colon ascendente', s: 'colon', l: 'colon ascendente', re: /(^|\s)ascend|derecho/ },
  { c: 'Hep.', n: 'Ángulo hepático', s: 'colon', l: 'ángulo hepático', re: /hepat/ },
  { c: 'Transv.', n: 'Colon transverso', s: 'colon', l: 'colon transverso', re: /transv/ },
  { c: 'Espl.', n: 'Ángulo esplénico', s: 'colon', l: 'ángulo esplénico', re: /esplen/ },
  { c: 'Desc.', n: 'Colon descendente', s: 'colon', l: 'colon descendente', re: /descend|izquierdo/ },
  { c: 'Sigm.', n: 'Colon sigmoides', s: 'colon', l: 'colon sigmoides', re: /sigm/ },
  { c: 'Recto', n: 'Recto', s: 'recto', l: '', re: /./ }];
var TAM = [3, 5, 8, 10, 15, 20], N = TAM.length, LIM = [0, 3, 7, 9, 14, 19, 99]; // tope de cada fila: las franjas se apoyan ahí
var TEC = ['pinza fría', 'asa fría', 'asa caliente', 'EMR'], TN = { 'pinza fría': 'Pinza', 'asa fría': 'Asa fría', 'asa caliente': 'Asa caliente', EMR: 'EMR', UEMR: 'EMR bajo agua', ESD: 'ESD', no: 'No resecado' };
var FOR = ['0-Is', '0-IIa', '0-Ip', '0-Isp'];
var B = null; // tablero abierto
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; if (t === 'button') e.type = 'button'; return e; }
function movil() { return !!(window.matchMedia && window.matchMedia('(max-width: 820px)').matches); }
function num(x) { var n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) && n > 0 ? n : null; }
function mmT(x) { return String(x).replace('.', ',') + 'mm'; }
function franja() { var f = (U.hoja.settings() || {}).polFr; return Array.isArray(f) && f.length === 2 && f[0] >= 0 && f[0] <= f[1] && f[1] <= N ? f : [0, N]; }
function propia() { return Array.isArray((U.hoja.settings() || {}).polFr); }
function tecDe(mm) { var f = franja(); return mm <= LIM[f[0]] ? 'pinza fría' : mm <= LIM[f[1]] ? 'asa fría' : 'asa caliente'; }
// los pólipos del informe, siempre leídos del estado: Ctrl+Z puede cambiarlo todo
function lista() {
  var o = [], S = U.state().sections; ['colon', 'recto'].forEach(function (sid) {
    ((S[sid] || {}).findings || []).forEach(function (fi) {
      if (fi.fid !== FID) return; var l = M.norm(fi.v.loc || ''), k = -1; if (sid === 'recto') k = 7; else if (l) SEG.some(function (g, i) { if (i < 7 && g.re.test(l)) { k = i; return true; } return false; });
      o.push({ u: fi.uid, sec: sid, fi: fi, s: k, mm: num(fi.v.size), fo: fi.v.paris || '', te: fi.v.reseccion || '' });
    });
  }); o.forEach(function (p, i) { p.n = String(p.fi._tag || '').replace(/\D/g, '') || String(i + 1); }); return o;
}
function de(u) { return lista().filter(function (p) { return p.u === u; })[0] || null; }

// ---------- dibujos propios ----------
function forma(p, px) {
  var g = { '0-Is': '<path d="M4 30C4 8 36 8 36 30Q20 35 4 30Z"/><ellipse cx="15" cy="17" rx="5" ry="3" class="b"/>', '0-IIa': '<path d="M0 30C4 18 36 18 40 30Q20 35 0 30Z"/><ellipse cx="14" cy="23.5" rx="6" ry="1.8" class="b"/>',
    '0-Ip': '<path d="M15.5 34C17 29 16.5 25 16 21H24C23.5 25 23 29 24.5 34Q20 36 15.5 34Z"/><path d="M6 14C6 1 34 1 34 14C34 25 6 25 6 14Z"/><ellipse cx="15" cy="9.5" rx="5" ry="3" class="b"/>',
    '0-Isp': '<path d="M11 33C13 29 13 26 11 23H29C27 26 27 29 29 33Q20 36 11 33Z"/><path d="M4 18C4 3 36 3 36 18C36 28 4 28 4 18Z"/><ellipse cx="15" cy="12.5" rx="5" ry="3" class="b"/>' };
  var d = g[p] || (/IIc/.test(p) ? '<path d="M0 30C5 21 13 22 16 26Q20 29 24 26C27 22 35 21 40 30Q20 35 0 30Z"/>' : /^0-II/.test(p) ? '<path d="M0 30C6 25 34 25 40 30Q20 35 0 30Z"/>' : '<circle cx="20" cy="22" r="11"/>');
  return '<svg width="' + px + '" height="' + px + '" viewBox="0 0 40 40" aria-hidden="true">' + d + '</svg>';
}
function tubo() { // colon estirado, del ciego al recto: un tramo por columna
  var a = 'M8 42', b = '', s = '', pl = '', i, x, u;
  for (i = 0; i < 8; i++) { x = i * 100; u = i === 7 ? 8 : 4; a += ' C' + (x + 12) + ' ' + u + ' ' + (x + 88) + ' ' + u + ' ' + (x + (i === 7 ? 92 : 100)) + ' ' + (i === 7 ? 42 : 18); }
  for (i = 7; i >= 0; i--) { x = i * 100; b += ' C' + (x + 88) + ' 80 ' + (x + 12) + ' 80 ' + (x + (i ? 0 : 8)) + ' ' + (i ? 66 : 42); }
  for (i = 1; i < 8; i++) pl += '<path class="h" d="M' + i * 100 + ' 18C' + (i * 100 - 13) + ' 32 ' + (i * 100 - 13) + ' 52 ' + i * 100 + ' 66"/>';
  for (i = 0; i < 8; i++) s += '<rect class="seg" x="' + i * 100 + '" y="0" width="100" height="84"/>';
  var d = a + b + 'Z', ap = 'M36 58C31 73 46 81 60 77';
  return '<svg class="tbtubo" viewBox="0 0 800 84" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="tbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e28f7f"/><stop offset=".3" stop-color="#f7c9bd"/><stop offset=".62" stop-color="#eba497"/><stop offset="1" stop-color="#c96f5f"/></linearGradient><clipPath id="tbc"><path d="' + d + '"/></clipPath></defs>' +
    '<path class="ap1" d="' + ap + '"/><path class="ap2" d="' + ap + '"/><path class="pa" d="' + d + '"/>' + pl + '<path class="br" d="M30 36Q400 30 770 36"/><g clip-path="url(#tbc)">' + s + '</g></svg>';
}

// ---------- medidas ----------
function encima(o) { var L = document.querySelectorAll('.ov'); return L[L.length - 1] !== o; } // hay otra ventana sobre esta
function H() { return B.tab.clientHeight; }
function W() { return B.tab.clientWidth; }
function yDe(mm) { var t = N - 1; if (mm <= 3) t = (mm - 3) / 4; else if (mm >= 20) t = N - 1 + Math.min(.5, (mm - 20) / 40); else for (var i = 0; i < N - 1; i++) if (mm <= TAM[i + 1]) { t = i + (mm - TAM[i]) / (TAM[i + 1] - TAM[i]); break; } return H() * (1 - (t + .5) / N); }
function mmDe(y) { var t = (H() - Math.max(0, Math.min(H(), y))) / H() * N - .5, m, i; if (t <= 0) m = 3 + t * 4; else if (t >= N - 1) m = 20 + (t - N + 1) * 40; else { i = Math.floor(t); m = TAM[i] + (TAM[i + 1] - TAM[i]) * (t - i); } return Math.max(1, Math.min(40, Math.round(m))); }
function filaDe(y) { return TAM[Math.max(0, Math.min(N - 1, Math.floor((H() - y) / H() * N)))]; }
function colDe(x) { return Math.max(0, Math.min(7, Math.floor(x / W() * 8))); }

// ---------- lo que se escribe ----------
function pon(s, mm) {
  var g = SEG[s], te = tecDe(mm), v = { size: mm, reseccion: te }; if (g.l) v.loc = g.l;
  var u = C.pon(g.s, FID, v, propia() ? [] : ['reseccion']); if (!u) return; B.sel = u; B.sucio = true; B.puestos++; pinta(u); nota(u);
}
function cambia(u, f, sigue) { // f(fi) cambia el hallazgo; una sola marca para deshacer por gesto (sigue: es el mismo gesto)
  var p = de(u); if (!p) return; if (!sigue) M.snapshot(); f(p.fi, p); B.sucio = true; U.hoja.refresh(); pinta(); nota(u);
}
function di(fi, id, v) { fi.v[id] = v; C.dicho(fi.uid, id); }
function lleva(fi, sec, s) { // a otro segmento; del colon al recto (o al revés) cambia de sección
  var g = SEG[s], S = U.state().sections; if (g.s !== sec) { var A = S[sec].findings; A.splice(A.indexOf(fi), 1); S[g.s].findings.push(fi); fi.v.dist = ''; } /* el texto escrito a mano se queda: el aviso de abajo ofrece el nuevo */
  di(fi, 'loc', g.l); delete fi.mp; delete fi.reg;
}
function situa(p, s, mm) { // el pólipo que se arrastró o que estaba por ubicar
  cambia(p.u, function (fi) { var a = p.mm; if (s !== p.s) lleva(fi, p.sec, s); if (mm !== a) { di(fi, 'size', mm); var suya = C.enLapiz(fi, 'reseccion') || (propia() && a && fi.v.reseccion === tecDe(a)); if (suya) { fi.v.reseccion = tecDe(mm); if (propia()) C.dicho(fi.uid, 'reseccion'); else if (fi._s) fi._s.reseccion = JSON.stringify(fi.v.reseccion); } } });
}
// la hoja acompaña y marca la frase que cambió
function nota(u) {
  var p = de(u); if (!p) return; var H0 = document.getElementById('paper'), L = H0 ? H0.querySelectorAll('[data-k="' + u + '"]') : [];
  [].forEach.call(L, function (e) { e.classList.remove('tbnace'); void e.offsetWidth; e.classList.add('tbnace'); setTimeout(function () { e.classList.remove('tbnace'); }, 900); });
  if (U.trazo) U.trazo.ve({ sec: p.sec, uid: u, fid: 'size' }, null, B.m);
}

// ---------- dibujo del tablero ----------
function bandas() {
  var f = franja(), y1 = 100 - f[0] * 100 / N, y2 = 100 - f[1] * 100 / N, b = B.ba; b[0].style.cssText = 'top:0;height:' + y2 + '%'; b[1].style.cssText = 'top:' + y2 + '%;height:' + (y1 - y2) + '%'; b[2].style.cssText = 'top:' + y1 + '%;bottom:0';
  b[0].firstChild.hidden = y2 < 1; b[1].firstChild.hidden = y1 - y2 < 1; b[2].firstChild.hidden = y1 > 99; B.li[0].style.top = B.asa[0].style.top = y1 + '%'; B.li[1].style.top = B.asa[1].style.top = y2 + '%'; B.li[0].hidden = f[0] === 0; B.li[1].hidden = f[1] === N;
}
function lugar(p, P) { // los que caen en la misma casilla se abren en abanico
  var g = P.filter(function (q) { return q.s === p.s && Math.abs(yDe(q.mm) - yDe(p.mm)) < 17; }), i = g.map(function (q) { return q.u; }).indexOf(p.u), n = g.length, w = W() / 8;
  return [(p.s + .5) * w + (n > 1 ? (i - (n - 1) / 2) * Math.min(17, w * .9 / n) : 0), yDe(p.mm) + (n > 2 ? (i % 2 ? 7 : -5) : 0)];
}
function puntos(P, nuevo) {
  var ya = {}; P.forEach(function (p) {
    if (p.s < 0 || !p.mm) return; ya[p.u] = 1; var e = B.pol[p.u];
    if (!e) { e = B.pol[p.u] = mk('button', 'tbpol'); e.tabIndex = -1; e.innerHTML = '<span class="aro"></span><span class="d"></span><span class="num"></span>'; e._u = p.u; B.pts.appendChild(e); }
    var xy = lugar(p, P), px = Math.round((movil() ? 22 : 25) + Math.min(30, p.mm) * .8), k = p.fo + px; e.style.transform = 'translate(' + xy[0].toFixed(1) + 'px,' + xy[1].toFixed(1) + 'px)';
    if (e._k !== k) { var d = e.children[1]; d.innerHTML = forma(p.fo, px); d.classList.remove('nace'); if (nuevo === p.u || (e._k && e._fo !== p.fo)) { void d.offsetWidth; d.classList.add('nace'); } e._k = k; e._fo = p.fo; }
    e.lastChild.textContent = p.n; e.classList.toggle('sel', p.u === B.sel); e.style.zIndex = p.u === B.sel ? 3 : 1; e.setAttribute('aria-label', '#' + p.n + ' ' + SEG[p.s].n + ', ' + mmT(p.mm)); e.title = '#' + p.n + ' ' + SEG[p.s].n + ', ' + mmT(p.mm) + ' · ' + (TN[p.te] || 'sin técnica');
  });
  Object.keys(B.pol).forEach(function (u) { if (!ya[u]) { B.pol[u].remove(); delete B.pol[u]; } });
}
function sueltos(P) {
  var L = P.filter(function (p) { return p.s < 0 || !p.mm; }); B.su.innerHTML = ''; B.su.hidden = !L.length; if (!L.length) return; B.su.appendChild(mk('b', '', 'Por ubicar'));
  L.forEach(function (p) { var b = mk('button', 'chip' + (p.u === B.sel ? ' on' : ''), '#' + p.n + (p.s >= 0 ? ' ' + SEG[p.s].n + ', sin tamaño' : p.mm ? ' de ' + mmT(p.mm) + ', sin lugar' : ' sin lugar ni tamaño')); b.onclick = function () { B.sel = B.sel === p.u ? '' : p.u; pinta(); }; B.su.appendChild(b); });
}
function otros(ops, val, base, t, f) { // el resto de las opciones, en una lista corta
  var s = mk('select', 'chip tbsel' + (val && base.indexOf(val) < 0 ? ' on' : '')); s.setAttribute('aria-label', t); var o0 = mk('option', '', 'Otra'); o0.value = ''; s.appendChild(o0);
  ops.forEach(function (o) { var v = o.v == null ? o : o.v; if (base.indexOf(v) >= 0) return; var e = mk('option', '', o.label || TN[v] || v); e.value = v; s.appendChild(e); }); s.value = base.indexOf(val) < 0 ? val : ''; s.onchange = function () { if (s.value) f(s.value); }; return s;
}
function ficha(P) {
  var F = B.fi, p = P.filter(function (q) { return q.u === B.sel; })[0]; F.innerHTML = ''; F.classList.toggle('vac', !p);
  if (!p) {
    F.appendChild(mk('p', 'tbpi', P.length ? 'Toca un pólipo para cambiarlo, o el tablero para sumar otro.' : 'Toca el tablero: la columna es el lugar y la altura es el tamaño. Desliza para afinar de a 1mm.'));
    if (!propia()) F.appendChild(mk('p', 'tbpi2', 'Todo parte en asa fría. Si prefieres que cambie según el tamaño, corre las franjas desde el borde izquierdo: quedan guardadas en tu usuario.')); return;
  }
  var falta = p.s < 0 || !p.mm, h = mk('div', 'tbdato'); h.appendChild(mk('i', '', '#' + p.n)); h.appendChild(mk('span', '', p.s < 0 ? 'Toca el tablero donde va' : SEG[p.s].n));
  var lb = mk('label', 'tbmm'), i = mk('input'); i.type = 'text'; i.inputMode = 'decimal'; i.value = p.fi.v.size === '' || p.fi.v.size == null ? '' : String(p.fi.v.size).replace('.', ','); i.placeholder = '?'; i.setAttribute('aria-label', 'Tamaño en mm'); lb.appendChild(i); lb.appendChild(document.createTextNode('mm')); h.appendChild(lb);
  i.onchange = function () { var x = num(i.value); if (x === p.mm) return; cambia(p.u, function (fi) { di(fi, 'size', x === null ? '' : x); }); };
  if (falta && p.s >= 0) h.appendChild(mk('em', '', 'falta el tamaño'));
  var ac = mk('div', 'tbac'), ot = mk('button', 'btn ghost sm', 'Otro igual'), qu = mk('button', 'btn ghost sm danger', 'Quitar'), ta = mk('button', 'btn ghost sm', 'Tarjeta completa ›'); ta.title = 'NICE, JNET, Kudo, inyección, clips, lecho y márgenes';
  ot.title = 'Otro con el mismo lugar, tamaño, forma y técnica'; ot.onclick = function () { otro(p.u); }; qu.onclick = function () { quita(p.u); }; ta.onclick = function () { cierra(p.u); }; ac.appendChild(ot); ac.appendChild(qu); ac.appendChild(ta); h.appendChild(ac); F.appendChild(h);
  if (C.viejo(p.fi)) { // su texto escrito a mano no sigue estos cambios
    var av = mk('div', 'tbviejo'), us = mk('button', 'btn sm', 'Usar el texto nuevo'), mio = mk('button', 'btn ghost sm', 'Mantener el mío'); av.setAttribute('role', 'status'); av.appendChild(mk('span', '', 'Editaste a mano el texto de este pólipo: no siguió el cambio.'));
    us.onclick = function () { cambia(p.u, function (fi) { delete fi.ot; delete fi.oc; delete fi.ob; }); }; mio.onclick = function () { cambia(p.u, function (fi) { fi.ob = fi._at + '\n' + fi._ac; }); }; av.appendChild(us); av.appendChild(mio); F.appendChild(av);
  }
  var D = M.FIND[FID].fields, op = function (id) { return D.filter(function (f) { return f.id === id; })[0].options; };
  var r1 = mk('div', 'tbf'); FOR.forEach(function (f) { var b = mk('button', 'chip fo' + (p.fo === f ? ' on' : '')); b.innerHTML = forma(f, 22); b.appendChild(mk('span', '', f)); b.setAttribute('aria-pressed', p.fo === f); b.title = (op('paris').filter(function (o) { return o.v === f; })[0] || {}).hint || ''; b.onclick = function () { cambia(p.u, function (fi) { di(fi, 'paris', f); }); }; r1.appendChild(b); });
  r1.appendChild(otros(op('paris'), p.fo, FOR, 'Otra forma de París', function (v) { cambia(p.u, function (fi) { di(fi, 'paris', v); }); })); F.appendChild(r1);
  var r2 = mk('div', 'tbf te'); TEC.forEach(function (t) { var b = mk('button', 'chip' + (p.te === t ? ' on' : '') + (p.te === t && C.enLapiz(p.fi, 'reseccion') ? ' lz' : ''), TN[t]); b.setAttribute('aria-pressed', p.te === t); b.onclick = function () { cambia(p.u, function (fi) { di(fi, 'reseccion', t); }); }; r2.appendChild(b); });
  r2.appendChild(otros(op('reseccion'), p.te, TEC, 'Otra técnica o no resecado', function (v) { cambia(p.u, function (fi) { di(fi, 'reseccion', v); }); })); F.appendChild(r2);
}
function pinta(nuevo) { if (!B) return; var P = lista(); if (B.sel && !P.some(function (p) { return p.u === B.sel; })) B.sel = ''; B.n.textContent = P.length || ''; B.n.hidden = !P.length; bandas(); puntos(P, nuevo); sueltos(P); ficha(P); }
function otro(u) {
  var p = de(u); if (!p) return; var v = {}, lz = []; ['loc', 'size', 'paris', 'reseccion'].forEach(function (k) { if (p.fi.v[k] == null || p.fi.v[k] === '') return; v[k] = p.fi.v[k]; if (C.enLapiz(p.fi, k)) lz.push(k); }); var n = C.pon(p.sec, FID, v, lz), q = n && de(n); if (!q) return; B.sel = n; B.sucio = true; U.hoja.refresh(); pinta(n); nota(n);
}
function quita(u) { var p = de(u); if (!p) return; C.quita(p.sec, u); B.sel = ''; B.sucio = true; pinta(); }

// ---------- la lupa ----------
function lupa(s, a, x, y, b, c) {
  var L = B.lu, t = L.firstChild.children; t[0].textContent = a; t[1].textContent = b; t[2].textContent = c; L.style.transform = 'translate(' + Math.max(48, Math.min(W() - 60, x)) + 'px,' + Math.max(-66, y - 116) + 'px)'; L.classList.add('on');
  B.tu.classList.toggle('act', s >= 0); [].forEach.call(B.tu.querySelectorAll('.seg'), function (e, i) { e.classList.toggle('on', i === s); }); [].forEach.call(B.co.children, function (e, i) { e.classList.toggle('on', i === s); });
}
function sinLupa() { if (!B) return; B.lu.classList.remove('on'); B.mi.classList.remove('on'); B.tu.classList.remove('act'); [].forEach.call(B.co.children, function (e) { e.classList.remove('on'); }); }

// ---------- el gesto: un toque deja el tamaño de la fila; si se desliza, se afina de a 1mm ----------
function gesto() {
  var g = null, tab = B.tab, loc = function (e) { var r = tab.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  var muestra = function (s, mm) { var w = W() / 8, q = g.p, te = q && !C.enLapiz(q.fi, 'reseccion') && !propia() ? q.te : tecDe(mm); B.mi.style.transform = 'translate(' + (s + .5) * w + 'px,' + yDe(mm) + 'px)'; B.mi.classList.toggle('on', !q || !B.pol[q.u]); lupa(s, mmT(mm), (s + .5) * w, yDe(mm), SEG[s].n, TN[te] || ''); };
  var mueve = function (x, y, ini) {
    if (!g) return; if (!ini && !g.fino) { if (Math.hypot(x - g.x, y - g.y) < 6) return; g.fino = true; }
    var s = colDe(x), mm = medida(g, y); g.s = s; g.mm = mm; if (g.p && B.pol[g.p.u]) { var e = B.pol[g.p.u]; e.classList.add('va'); e.style.transform = 'translate(' + (s + .5) * W() / 8 + 'px,' + yDe(mm) + 'px)'; e.style.zIndex = 4; } muestra(s, mm);
  };
  // el pólipo se toma por donde esté: cuenta lo que se mueve el dedo, no dónde lo tocó. Si solo se va de lado, conserva su tamaño exacto
  var medida = function (k, y) {
    if (k.suelto && k.p.mm) return k.p.mm; if (!k.p || k.suelto) return k.fino ? mmDe(y) : filaDe(y);
    var a = k.p.mm, d = y - k.y; if (Math.abs(d) < 12) return a; var n = mmDe(yDe(a) + d + (d < 0 ? 12 : -12)); return d < 0 ? Math.max(a, n) : Math.min(a, n);
  };
  var fin = function (vale, x, y) {
    if (!g) return; if (vale && (x < -14 || x > W() + 14 || y < -26 || y > H() + 26)) vale = false; // soltar fuera del tablero no escribe nada
    clearTimeout(g.t); var k = g; g = null; sinLupa(); if (k.p && B.pol[k.p.u]) B.pol[k.p.u].classList.remove('va'); if (!vale) { pinta(); return; }
    if (k.p && !k.suelto) { if (k.fino) { B.sel = k.p.u; if (k.s === k.p.s && k.mm === k.p.mm) pinta(); else situa(k.p, k.s, k.mm); } else { B.sel = B.sel === k.p.u ? '' : k.p.u; pinta(); } return; }
    var s = colDe(x), mm = medida(k, y); if (k.suelto) { situa(k.p, s, mm); return; } pon(s, mm);
  };
  tab.addEventListener('pointerdown', function (e) {
    if (e.button || !e.isPrimary || e.target.closest('.tbasa')) return; if (g) return fin(false); e.preventDefault(); tab.focus({ preventScroll: true }); try { tab.setPointerCapture(e.pointerId); } catch (x) { }
    var q = loc(e), P = lista().filter(function (p) { return p.s >= 0 && p.mm; }), c = P.map(function (p) { var z = lugar(p, P); return [Math.hypot(z[0] - q[0], z[1] - q[1]), p]; }).sort(function (a, b) { return a[0] - b[0]; })[0], s = B.sel && de(B.sel);
    g = { id: e.pointerId, x: q[0], y: q[1], fino: false, p: c && c[0] < 18 ? c[1] : null }; if (!g.p && s && (s.s < 0 || !s.mm && s.s === colDe(q[0]))) { g.p = s; g.suelto = true; } // el que ya tiene lugar solo espera su tamaño: otra columna es otro pólipo
    if (!g.p || g.suelto) g.t = setTimeout(function () { if (g) mueve(g.x, g.y, true); }, e.pointerType === 'mouse' ? 0 : 90);
  });
  tab.addEventListener('pointermove', function (e) { if (!g || g.id !== e.pointerId) return; var q = loc(e); mueve(q[0], q[1]); });
  tab.addEventListener('pointerup', function (e) { if (!g || g.id !== e.pointerId) return; var q = loc(e); fin(true, q[0], q[1]); });
  tab.addEventListener('pointercancel', function () { fin(false); });
  // franjas propias: se corren desde el eje; los pólipos ya puestos no cambian
  B.asa.forEach(function (a, i) {
    var on = false, va = function (y) {
      var f = franja().slice(), e = Math.max(i ? f[0] : 0, Math.min(i ? N : f[1], Math.round((H() - y) / H() * N))); if (f[i] !== e) { f[i] = e; U.gustos.poner('polFr', f[0] === 0 && f[1] === N ? undefined : f); bandas(); }
      f = franja(); var s = LIM[f[i]]; lupa(-1, s ? (s > 30 ? 'siempre' : 'hasta ' + s + 'mm') : 'nunca', 70, H() * (1 - f[i] / N) + 24, i ? 'Asa fría' : 'Pinza', 'tu franja');
    };
    a.addEventListener('pointerdown', function (e) { on = true; try { a.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); e.stopPropagation(); va(loc(e)[1]); });
    a.addEventListener('pointermove', function (e) { if (on) va(loc(e)[1]); }); ['pointerup', 'pointercancel'].forEach(function (t) { a.addEventListener(t, function () { on = false; sinLupa(); pinta(); }); });
    a.addEventListener('keydown', function (e) { var d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); va(H() * (1 - franja()[i] / N) + d * H() / N); }); a.addEventListener('blur', sinLupa);
  });
}
// teclado: flechas para moverse, Enter pone, números cambian el tamaño, Supr quita
var cur = null, dig = '', digT = 0;
function teclas(e) {
  if (!B || encima(B.ov)) return; var t = e.target, inp = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName), z = (e.ctrlKey || e.metaKey) && !e.altKey;
  if (z && e.key.toLowerCase() === 'z' && !e.shiftKey && !inp) { e.preventDefault(); e.stopPropagation(); M.undo(); B.sel = ''; pinta(); return; }
  if (z && e.key === 'Enter') { cierra(); return; }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (inp) { t.blur(); return; } cierra(); return; }
  if (e.key === 'Tab') { var Q = [].filter.call(B.m.querySelectorAll('button,input,select,[tabindex="0"]'), function (x) { return x.offsetParent && !x.disabled; }), qi = Q.indexOf(document.activeElement); if (Q.length && (e.shiftKey ? qi <= 0 : qi === Q.length - 1 || qi < 0)) { e.preventDefault(); e.stopPropagation(); Q[e.shiftKey ? Q.length - 1 : 0].focus(); } return; }
  if (inp || z || e.altKey) { if (e.key === 'Enter' && t.tagName === 'INPUT') t.blur(); return; }
  var enTab = !t || t === document.body || t === B.m || t === B.tab, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (d && enTab) { e.preventDefault(); e.stopPropagation(); cur = cur ? [Math.max(0, Math.min(7, cur[0] + d[0])), Math.max(0, Math.min(N - 1, cur[1] + d[1]))] : [1, 1]; var mm = TAM[cur[1]], x = (cur[0] + .5) * W() / 8; B.mi.style.transform = 'translate(' + x + 'px,' + yDe(mm) + 'px)'; B.mi.classList.add('on'); lupa(cur[0], mmT(mm), x, yDe(mm), SEG[cur[0]].n, TN[tecDe(mm)]); }
  else if (e.key === 'Enter' && enTab) { e.preventDefault(); e.stopPropagation(); if (cur) { var s = B.sel && de(B.sel), c = cur; sinLupa(); if (s && (s.s < 0 || !s.mm && s.s === c[0])) situa(s, c[0], s.mm || TAM[c[1]]); else pon(c[0], TAM[c[1]]); } else cierra(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && B.sel) { e.preventDefault(); e.stopPropagation(); quita(B.sel); }
  else if (/^\d$/.test(e.key) && B.sel) { e.preventDefault(); e.stopPropagation(); clearTimeout(digT); dig += e.key; digT = setTimeout(function () { dig = ''; }, 900); var v = +dig; if (v > 0 && v < 200) cambia(B.sel, function (fi) { di(fi, 'size', v); }, dig.length > 1); }
  else if (!enTab && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) return; else e.stopPropagation();
}

// ---------- abrir y cerrar ----------
function abre(sec, fid) {
  if (fid !== FID || B || C.plantilla() || !U.state().sections[sec]) return false;
  var ov = mk('div', 'ov tbov'), m = mk('div', 'modal tbm'), h = mk('div', 'tbh'), t = mk('h2', '', 'Pólipos'), n = mk('span', 'tbn'), x = mk('button', 'btn ghost sm', '✕'); m.tabIndex = -1; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Tablero de pólipos');
  x.setAttribute('aria-label', 'Cerrar el tablero'); x.onclick = function () { cierra(); }; h.appendChild(t); h.appendChild(n); if (U.tuto) U.tuto(h, null, 'tablero', 1); h.appendChild(x); m.appendChild(h);
  var pl = mk('div', 'tbplano'); pl.innerHTML = tubo(); var co = mk('div', 'tbcols'); SEG.forEach(function (g) { var s = mk('span', '', g.c); s.title = g.n; co.appendChild(s); }); pl.appendChild(co);
  var tab = mk('div', 'tbtab'); tab.tabIndex = 0; tab.setAttribute('role', 'application'); tab.setAttribute('aria-label', 'Tablero: la columna es el segmento y la altura es el tamaño. Flechas para moverse, Enter para poner.');
  tab.innerHTML = '<div class="tbfo"><div class="tbb c"><em>Asa caliente</em></div><div class="tbb f"><em>Asa fría</em></div><div class="tbb p"><em>Pinza</em></div>' + SEG.slice(1).map(function (g, i) { return '<i style="left:' + (i + 1) * 12.5 + '%"></i>'; }).join('') + TAM.slice(1).map(function (g, i) { return '<u style="top:' + (i + 1) * 100 / N + '%"></u>'; }).join('') + '</div><div class="tbeje">' + TAM.map(function (v, i) { return '<span style="top:' + (100 - (i + .5) * 100 / N) + '%">' + v + (i === N - 1 ? '+' : '') + '</span>'; }).join('') + '</div>';
  var li = [mk('div', 'tbli'), mk('div', 'tbli')], asa = [mk('button', 'tbasa'), mk('button', 'tbasa')]; asa[0].setAttribute('aria-label', 'Límite entre pinza y asa fría'); asa[1].setAttribute('aria-label', 'Límite entre asa fría y asa caliente'); asa[0].title = 'Corre para usar pinza en los más chicos'; asa[1].title = 'Corre para usar asa caliente en los más grandes';
  li.concat(asa).forEach(function (e) { tab.appendChild(e); }); var pts = mk('div', 'tbpts'), mi = mk('div', 'tbmira'), lu = mk('div', 'tblupa'); lu.innerHTML = '<div><b></b><span></span><span></span></div>'; tab.appendChild(pts); tab.appendChild(mi); tab.appendChild(lu); pl.appendChild(tab); m.appendChild(pl);
  var su = mk('div', 'tbsu'), fi = mk('div', 'tbfi'), pie = mk('div', 'tbpie'), una = mk('button', 'btn ghost sm', 'Usar la tarjeta'), ok = mk('button', 'btn primary', 'Listo'); una.title = 'Agrega un pólipo con la tarjeta de siempre, sin tablero'; una.onclick = function () { cierra(); U.addFinding(sec, FID); }; ok.onclick = function () { cierra(); };
  m.appendChild(su); m.appendChild(fi); pie.appendChild(una); pie.appendChild(ok); m.appendChild(pie); ov.appendChild(m); document.body.appendChild(ov); ov.addEventListener('pointerdown', function (e) { if (e.target === ov) { e.preventDefault(); cierra(); } });
  B = { ov: ov, m: m, tab: tab, tu: pl.querySelector('.tbtubo'), co: co, ba: tab.querySelectorAll('.tbb'), li: li, asa: asa, pts: pts, mi: mi, lu: lu, su: su, fi: fi, n: n, pol: {}, sel: '', sucio: false, puestos: 0, sec: sec, antes: document.activeElement, vista: document.body.classList.contains('m-pv') ? 'pv' : 'ed' }; cur = null; dig = '';
  var to = document.getElementById('toast'); if (to) to.classList.remove('show'); coloca(); gesto(); var P = lista(), f = P.filter(function (p) { return p.s < 0 || !p.mm; }); if (f.length) B.sel = f[f.length - 1].u; pinta(); document.addEventListener('keydown', teclas, true); window.addEventListener('resize', coloca); tab.focus({ preventScroll: true }); return true;
}
// al lado de la hoja en el PC; en el teléfono sube desde abajo y la hoja queda a la vista
function coloca() { if (!B) return; ubica(B.ov, B.m); if (B.fi.firstChild) pinta(); }
function ubica(ov, m, ancho, clave) { // también lo usan otros paneles (borde.js, entredos.js); clave: el dato que queda a la vista sobre el panel, en el teléfono
  var hoja = document.querySelector('.sheet'), P = document.querySelector('.pv'), ed = document.getElementById('ed'); ov.classList.remove('lado', 'abajo'); m.style.cssText = '';
  if (movil()) { if (hoja && M.mview && !document.body.classList.contains('m-pv')) { ov._y = window.scrollY; M.mview('pv'); var z = clave && document.querySelector('#paper [data-h^="' + clave + '"]') || hoja; window.scrollTo(0, Math.max(0, z.getBoundingClientRect().top + window.scrollY - (z === hoja ? 8 : 90))); } ov.classList.add('abajo'); }
  else if (P && ed) { var r = P.getBoundingClientRect(), q = ed.getBoundingClientRect(); if (r.width && q.width >= 420 && r.left > q.left) { var w = Math.min(ancho || 680, q.width - 20); ov.classList.add('lado'); ov.style.setProperty('--corte', Math.round(r.left - 7) + 'px'); m.style.width = w + 'px'; m.style.left = Math.round(q.left + (q.width - w) / 2) + 'px'; } }
}
function vuelve(ov) { if (ov._y == null || !movil() || !M.mview) return; var y = ov._y; M.mview('ed'); window.scrollTo(0, y); } // al mismo punto de la tarjeta donde se abrió
function cierra(uid) {
  if (!B) return; var b = B; B = null; document.removeEventListener('keydown', teclas, true); window.removeEventListener('resize', coloca); b.ov.remove(); if (movil() && b.vista === 'ed' && M.mview) M.mview('ed');
  if (b.sucio) M.renderAll(); if (uid) { var fi = de(uid); if (fi && fi.fi._min) { fi.fi._min = false; M.renderAll(); } M.goFinding(uid); return; }
  if (movil()) { var s = document.getElementById('sec-' + b.sec); if (s) s.scrollIntoView({ block: 'start' }); } try { if (b.antes && b.antes.isConnected) b.antes.focus({ preventScroll: true }); } catch (e) { }
}
U.tablero = { ubica: ubica, vuelve: vuelve, abre: abre, cierra: cierra, abierto: function () { return !!B; }, franja: franja, tecDe: tecDe };
