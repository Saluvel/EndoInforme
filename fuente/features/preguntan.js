/* ===== preguntan.js — «Te van a preguntar» (v1.2.80) =====
   En los hallazgos que deciden algo (cáncer, LST, pólipo grande, estenosis, úlcera sangrante) la barra «Falta por llenar» cambia
   de voz: pregunta ahora lo que el cirujano, quien deriva o el próximo endoscopista preguntaría por teléfono en tres días.
   Una pregunta a la vez, máximo 4 por hallazgo, todas se pueden saltar y ninguna detiene la copia. Son de documentación
   («¿la tatuaste?»), nunca de conducta. Un «No» también se puede dejar escrito. Lo que la app supuso sale en lápiz. */
var U = window.EndoUI, C = U && U.campo, M = U && U.mapa; if (!C || !M) return;
var hoja = document.getElementById('paper');
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function quieto() { return !!(window.EndoUI.mov && window.EndoUI.mov.quieto()); }
function hay(x) { return x !== undefined && x !== null && x !== '' && !(Array.isArray(x) && !x.length); }

// ---------- quién pregunta y qué ----------
var CIR = 'El cirujano pregunta', DER = 'Quien lo deriva pregunta', PROX = 'El próximo endoscopista pregunta', RES = 'Quien la reseque pregunta', DIL = 'Quien la dilate pregunta';
var SN = function (no) { return [['si', 'Sí'], ['no', 'No']]; };
function tat(d) { return { f: 'tatuaje', q: '¿La tatuaste? ¿De qué lado?', d: d, ops: [['no', 'No'], ['distal', 'Distal'], ['proximal', 'Proximal'], ['distal y proximal', 'Ambos']], no: 'tat_no', mas: { f: 'tat_cm', q: '¿A cuántos cm de la lesión?', ops: [[1, '1cm'], [2, '2cm'], [3, '3cm'], [4, '4cm'], [5, '5cm']], d: d } }; }
var CIRCQ = { f: 'circ', q: '¿Cuánta circunferencia compromete?' };
function cmAnal(rec) { return { f: 'dist', q: '¿A cuántos cm del margen anal?', d: 'anal', ops: rec ? [[3, '3cm'], [5, '5cm'], [7, '7cm'], [10, '10cm'], [12, '12cm']] : [[15, '15cm'], [20, '20cm'], [25, '25cm'], [30, '30cm'], [35, '35cm']] }; }
var BLOQ = { f: 'bloque', q: '¿Salió en bloque o fragmentada?' }, MARG = { f: 'margen', q: '¿Cómo quedó el margen?' }, RECU = { f: 'recup', q: '¿Recuperaste la pieza?' };
function lista(fi, sec) { // { quien, L: [preguntas] }
  var v = fi.v, rec = sec === 'recto', sig = sec === 'colon' && /sigm/i.test(String(v.loc || '')), P;
  switch (fi.fid) {
    case 'col_neoplasia': P = [CIR, (rec || sig ? [cmAnal(rec)] : []).concat([{ f: 'esten', q: '¿Pasó el colonoscopio?', d: rec || sig ? 'anal' : 'tubo', ops: [['no', 'Pasó libre'], ['pasa', 'Pasó justo'], ['no pasa', 'No pasó']] }, tat(rec || sig ? 'anal' : 'tubo'), CIRCQ])]; break;
    case 'col_lst': P = v.manejo && v.manejo !== 'no' ? [PROX, [BLOQ, MARG, RECU, tat('tubo')]] : [RES, [{ f: 'size', q: '¿Cuánto mide?' }, tat('tubo'), { f: 'pliegues', q: '¿Cuántos pliegues toma?' }, CIRCQ]]; break;
    case 'col_polipo': if (!(+v.size >= 20)) return null; P = v.reseccion === 'no' ? [RES, [tat('tubo')]] : [PROX, [BLOQ, MARG, RECU]]; break;
    case 'cb_estenosis': P = [PROX, [{ f: 'paso', q: '¿Pasó el colonoscopio?' }, { f: 'cm', q: '¿A cuántos cm del margen anal?' }, { f: 'diam', q: '¿Qué diámetro tiene?' }]]; break;
    case 'eso_estenosis': P = [DIL, [{ f: 'cm', q: '¿A cuántos cm de la arcada?', ops: [[20, '20cm'], [25, '25cm'], [30, '30cm'], [35, '35cm'], [38, '38cm']] }, { f: 'paso', q: '¿Pasó el endoscopio?' }, { f: 'diam', q: '¿Qué diámetro tiene?' }, { f: 'long', q: '¿Qué largo tiene?' }]]; break;
    case 'duo_estenosis': P = [DIL, [{ f: 'paso', q: '¿Pasó el endoscopio?' }, { f: 'diam', q: '¿Qué diámetro tiene?' }]]; break;
    case 'les_neo_gastrica_avanzada': P = [CIR, [{ f: 'ueg', q: '¿Compromete la unión esofagogástrica?', no: 'ueg_no' }, { f: 'piloro', q: '¿Compromete el píloro?', no: 'piloro_no' }, { f: 'estenosis', q: '¿Pasó el endoscopio?' }, CIRCQ]]; break;
    case 'les_neo_esofagica_avanzada': P = [CIR, [{ f: 'cmd', q: '¿Desde qué cm de la arcada?' }, { f: 'cmh', q: '¿Hasta qué cm?' }, { f: 'estenosis', q: '¿Pasó el endoscopio?' }, { f: 'ueg', q: '¿Compromete la unión esofagogástrica?', no: 'ueg_no' }]]; break;
    case 'hem_ulcera': if (!/^(Ia|Ib|IIa|IIb)$/.test(v.forrest) && !hay(v.tx)) return null; P = [DER, [{ f: 'forrest', q: '¿Qué Forrest era?' }, { f: sec === 'estomago' ? 'pared_g' : 'loc', q: '¿En qué cara estaba?' }, { f: 'size', q: '¿Cuánto medía?' }, { f: 'tx_res', q: '¿Quedó sin sangrar?' }]]; break;
    default: return null;
  }
  return { quien: P[0], L: P[1] };
}
function dicha(fi, p) { var x = fi.v[p.f]; if (fi._pg && fi._pg[p.f]) return true; if (!fi._s) return true; if (p.f === 'tatuaje' || p.no) return x === true || typeof x === 'string' && hay(x) && x !== 'no' && !C.enLapiz(fi, p.f) || !!(p.no && fi.v[p.no]); return hay(x) && !C.enLapiz(fi, p.f); }
function noVe(fi, p) { return fi.v.estenosis === 'infranqueable' && fi.v[p.f] !== true && (p.no === 'piloro_no' || p.no === 'ueg_no' && fi.fid === 'les_neo_esofagica_avanzada'); } // el equipo no pasó: lo que está más allá no se vio
function visible(s, ex, fi, id) { var f = (M.FIND[fi.fid].fields || []).filter(function (z) { return z.id === id; })[0]; try { return f && (!f.show || f.show(fi.v, C.ctx(s, ex, fi))) ? f : null; } catch (e) { return null; } }
function todas() { // todos los hallazgos que preguntan, en orden: [{ s, fi, quien, L: [{f, q, def, ok}] }]
  var st = U.state(), o = []; if (!st || C.plantilla()) return o;
  C.examList().forEach(function (ex) { C.secs(ex).forEach(function (s) { var ss = st.sections[s.id]; if (!ss) return; ss.findings.forEach(function (fi) {
    var P = M.FIND[fi.fid] && lista(fi, s.id); if (!P) return; var L = [];
    P.L.forEach(function (p) { var f = visible(s, ex, fi, p.f); if (!f || L.length >= 4 || noVe(fi, p)) return; var ok = dicha(fi, p), m = p.mas; L.push({ f: p.f, p: p, def: f, ok: ok }); if (ok && m && hay(fi.v[p.f]) && fi.v[p.f] !== 'no') { var g = visible(s, ex, fi, m.f); if (g && !dicha(fi, m)) { L[L.length - 1] = { f: m.f, p: m, def: g, ok: false }; } } });
    if (L.length) o.push({ s: s, ex: ex, fi: fi, quien: P.quien, L: L });
  }); }); });
  return o;
}
function salt(fi, f) { var st = U.state(); return !!(st._pgx && st._pgx[fi.uid + '|' + f]); }
function turno() { var T = todas(); for (var i = 0; i < T.length; i++) for (var j = 0; j < T[i].L.length; j++) { var q = T[i].L[j]; if (!q.ok && !salt(T[i].fi, q.f)) return { g: T[i], q: q, j: j }; } return null; }

// ---------- responder ----------
function pon(t, val, desde, rot) {
  var g = t.g, fi = g.fi, p = t.q.p; foco(); M.snapshot(); fi._pg = fi._pg || {}; fi._pg[p.f] = 1;
  if (t.q.def.type === 'bool') { fi.v[p.f] = val === 'si'; if (p.no) fi.v[p.no] = val !== 'si'; }
  else { fi.v[p.f] = val; if (p.no) fi.v[p.no] = val === 'no'; if (p.f === 'esten' && val === 'no pasa' && /proximal/.test(String(fi.v.tatuaje || ''))) { fi.v.tatuaje = 'no'; delete fi._pg.tatuaje; } if (p.f === 'estenosis' && val === 'infranqueable') g.L.forEach(function (x) { if (noVe(fi, x.p)) { fi.v[x.p.no] = false; delete fi._pg[x.f]; } }); }
  if (fi._s && fi._s[p.f] === undefined) fi._s[p.f] = 1; C.dicho(fi.uid, p.f); ULT = { uid: fi.uid, f: p.f }; var a = desde && desde.getBoundingClientRect(), antes = marcas(); U.hoja.guarda(); U.rapido.renderAll();
  var q = document.querySelector('#qual'), mv = !!(window.matchMedia && window.matchMedia('(max-width: 820px)').matches); if (!mv && U.trazo && U.trazo.ve) { U.trazo.ve({ sec: g.s.id, uid: fi.uid, fid: p.f }, fi, q); setTimeout(function () { vuela(a, antes, rot); }, quieto() ? 0 : 260); } else vuela(a, antes, rot);
}
// respondiendo con el teclado, el foco pasa a la primera respuesta de la pregunta siguiente
function foco() { var a = document.activeElement, q = document.querySelector('#qual'); if (!a || !q || !q.contains(a) || !a.closest('.pgc') || !(a.matches && a.matches(':focus-visible'))) return; setTimeout(function () { if (document.activeElement && document.activeElement !== document.body) return; var b = document.querySelector('#qual .pgr button:not([disabled]),#qual .pgr input'); if (b) b.focus({ preventScroll: true }); }, 0); }
function salta(t) { foco(); M.snapshot(); var st = U.state(); st._pgx = st._pgx || {}; st._pgx[t.g.fi.uid + '|' + t.q.f] = 1; U.hoja.refresh(); }
function marcas() { var o = {}; [].forEach.call(hoja.querySelectorAll('p'), function (p) { o[p.textContent] = 1; }); return o; }
// la respuesta vuela del botón a la frase que cambió (420ms)
function vuela(a, antes, rot) {
  if (quieto() || !a || !rot || !document.body.animate) return; var P = [].filter.call(hoja.querySelectorAll('p'), function (p) { return !antes[p.textContent]; }), p = P[0]; if (!p) return;
  var z = p.getBoundingClientRect(); if (!z.width || z.top > window.innerHeight || z.bottom < 0) return; var e = mk('span', 'pgv', rot); e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); var x2 = z.left + Math.min(z.width * .4, 160), y2 = Math.max(8, z.top);
  var q = e.animate([{ transform: 'translate(' + a.left + 'px,' + a.top + 'px)', opacity: 1 }, { transform: 'translate(' + (a.left + x2) / 2 + 'px,' + ((a.top + y2) / 2 - 14) + 'px) scale(.96)', opacity: .95, offset: .55 }, { transform: 'translate(' + x2 + 'px,' + y2 + 'px) scale(.8)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.3,1)' });
  q.onfinish = q.oncancel = function () { e.remove(); }; setTimeout(function () { e.remove(); }, 700); P.forEach(function (x) { x.classList.add('pgnu'); setTimeout(function () { x.classList.remove('pgnu'); }, 1500); });
}

// ---------- el dibujo: el tramo estirado, el equipo que pasa o se detiene y la tinta del lado elegido ----------
var CY = 47, DM = 9, MAX = 40, W = 300, ULT = null, ND = 0;
function X(c) { return DM + c * (W - 2 * DM) / MAX; }
function suave(a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }
function alto(c) { return c < 9 ? 7 + 20 * suave(2, 9, c) : c < 15 ? 27 - 6 * suave(9, 15, c) : 21 + 5.5 * Math.pow(Math.abs(Math.sin(Math.PI * (c - 15) / 5)), .7); }
function tubo(menos, plano) { var a = '', b = ''; for (var c = -2; c <= MAX + 3; c += .25) { var h = Math.max(2.5, (plano ? 21 + 5.5 * Math.pow(Math.abs(Math.sin(Math.PI * c / 5)), .7) : alto(Math.max(0, c))) - menos), x = X(c).toFixed(1); a += (a ? 'L' : 'M') + x + ' ' + (CY - h).toFixed(1); b = 'L' + x + ' ' + (CY + h).toFixed(1) + b; } return a + b + 'Z'; }
var BULTO = 'M-21 1C-24-7-17-13-12-12-11-21-1-24 3-18 8-24 17-19 16-12 22-12 24-5 21 1Z';
function gota(c) { return '<g class="pggota ' + c + '"><ellipse cx="0" cy="' + (CY + 20) + '" rx="14" ry="6.500" fill="var(--pgTinta)" opacity=".3"/><path d="M-9 ' + (CY + 18) + 'c1-4 4.500-6 8-5.500 4.500-1 9 1 10 4.500 .5 3.500-4 5-9 5s-9.500-1-9-4z" fill="var(--pgTinta)"/><ellipse cx="-2" cy="' + (CY + 15.5) + '" rx="3.600" ry="1.100" fill="#93a2e0" opacity=".55"/></g>'; }
function dibujo(host, t) {
  var fi = t.g.fi, plano = t.q.p.d !== 'anal', v = fi.v, n = ++ND, e = mk('div', 'pgdib' + (plano ? ' plano' : '')); W = Math.max(240, Math.min(520, host.clientWidth - 2 || 300)); host.appendChild(e);
  var rg = '', pl = '', c, x, h; for (c = plano ? 5 : 15; c < 40; c += 5) { x = X(c); h = alto(15) - 4; pl += 'M' + (x - 3) + ' ' + (CY - h) + 'q4 5 2 10M' + (x - 3) + ' ' + (CY + h) + 'q4-5 2-10'; }
  if (!plano) for (c = 0; c <= 40; c += 5) rg += 'M' + X(c) + ' 80v' + (c % 10 ? 4 : 7);
  e.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + (plano ? 80 : 101) + '" role="img" aria-label="' + (plano ? 'Colon estirado, con la lesión' : 'Recto y sigmoides estirados sobre una regla, con la lesión') + '"><defs><linearGradient id="pgl' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pgLuz2)"/><stop offset=".35" stop-color="var(--pgLuz)"/><stop offset="1" stop-color="var(--pgLuz2)"/></linearGradient>' +
    '<linearGradient id="pgt' + n + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pgTu3)"/><stop offset=".45" stop-color="var(--pgTu)"/><stop offset="1" stop-color="var(--pgTu2)"/></linearGradient><linearGradient id="pgh' + n + '"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient><clipPath id="pgc' + n + '"><path d="' + tubo(4.5, plano) + '"/></clipPath></defs>' +
    '<path d="' + tubo(0, plano) + '" fill="var(--pgPared)" stroke="var(--pgPared2)" stroke-width="1.400"/><path d="' + tubo(4.5, plano) + '" fill="url(#pgl' + n + ')"/><path d="' + pl + '" fill="none" stroke="var(--pgPl)" stroke-width="1.800" stroke-linecap="round"/>' +
    (plano ? '' : '<path d="M' + X(0) + ' 80H' + X(40) + rg + '" stroke="var(--line2)" stroke-width="1.500" fill="none"/>' + [0, 10, 20, 30, 40].map(function (c) { return '<text x="' + X(c) + '" y="99" text-anchor="' + (c === 40 ? 'end' : c ? 'middle' : 'start') + '">' + c + (c === 40 ? 'cm' : '') + '</text>'; }).join('') + '<rect class="pgmed" x="' + X(0) + '" y="78.500" width="0" height="3" rx="1" fill="var(--accent)"/>') +
    '<g clip-path="url(#pgc' + n + ')"><g class="pgeq pgmv"><path d="M-900 0H-5" stroke="var(--pgEq)" stroke-width="8.500"/><path d="M-900-1.800H-6" stroke="var(--pgEq2)" stroke-width="1.300" opacity=".7"/><path d="M-9 0H-3" stroke="var(--pgEq2)" stroke-width="8.500"/><path d="M-2-3.500L26-15V15L-2 3.500Z" fill="url(#pgh' + n + ')"/></g></g>' +
    '<g class="pgvelo"><rect x="0" y="' + (CY - 29) + '" width="600" height="58" fill="var(--panel)" opacity=".72"/><text x="28" y="' + (CY + 5) + '">sin ver</text></g>' +
    '<g clip-path="url(#pgc' + n + ')"><g class="pgmasa pgmv l"><g transform="translate(0 ' + (CY + 26) + ')"><g class="pgab"><path d="' + BULTO + '" fill="url(#pgt' + n + ')" stroke="var(--pgTu2)"/><ellipse cx="1" cy="-9" rx="7" ry="4" fill="var(--pgTu2)" opacity=".75"/><circle cx="-13" cy="-7" r="2.400" fill="var(--pgTu3)"/><circle cx="13" cy="-9" r="2.200" fill="var(--pgTu3)"/></g></g><g transform="translate(0 ' + (CY - 26) + ') scale(-1 -1)"><g class="pgar"><path d="' + BULTO + '" fill="url(#pgt' + n + ')" stroke="var(--pgTu2)"/></g></g></g></g>' +
    '<g class="pgles pgmv l">' + gota('d') + gota('p') + (plano ? '' : '<g class="pgpas"><rect x="-23" y="0" width="46" height="20" rx="7" fill="var(--accent)"/><text x="0" y="15" text-anchor="middle"></text></g>') + '<rect x="-34" y="0" width="68" height="82" fill="transparent"/></g></svg>';
  var cm = !plano && +v.dist || 0, L = { cm: cm, paso: v.esten, tat: v.tatuaje, sabe: !!cm || plano };
  var ant = !quieto() && ULT && ULT.uid === fi.uid ? { cm: ULT.f === 'dist' ? 0 : cm, paso: ULT.f === 'esten' ? '' : v.esten, tat: ULT.f === 'tatuaje' ? 'no' : v.tatuaje, sabe: L.sabe } : null;
  if (!plano && !cm) L.cm = t.g.s.id === 'recto' ? 8 : 25;
  if (ant) { if (!ant.cm) ant.cm = L.cm; pinta1(e, ant, plano); e.classList.add('ya'); e.getBoundingClientRect(); setTimeout(function () { e.classList.add('mueve'); pinta1(e, L, plano); }, 30); } else { pinta1(e, L, plano); e.getBoundingClientRect(); e.classList.add('mueve'); }
  if (t.q.f === 'dist') arrastra(e, t, L);
}
function pinta1(e, L, plano) {
  var $ = function (c) { return e.querySelector(c); }, x = plano ? W / 2 : X(L.cm), p = L.paso, T = function (c, t) { var g = $(c); if (g) g.style.transform = t; }, d = Math.max(34, X(3) - X(0));
  T('.pgles', 'translateX(' + x + 'px)'); T('.pgmasa', 'translateX(' + x + 'px)'); T('.pgab', 'scaleY(' + (p === 'no pasa' ? 1.24 : .93) + ')'); T('.pgar', 'scaleY(' + (p === 'no pasa' ? 1.26 : p === 'pasa' ? .8 : 0) + ')');
  T('.pgeq', 'translate(' + (p && p !== 'no pasa' ? X(39) : x - 27) + 'px,' + (CY - (p ? 1.5 : 0)) + 'px)'); $('.pgvelo').classList.toggle('si', p === 'no pasa'); $('.pgvelo').setAttribute('transform', 'translate(' + (x + 21) + ' 0)');
  [['.pggota.d', -d, 'distal'], ['.pggota.p', d, 'proximal']].forEach(function (g) { var si = String(L.tat || '').indexOf(g[2]) >= 0, z = $(g[0]); z.style.transformOrigin = '0px ' + (CY + 18) + 'px'; z.style.transform = 'translateX(' + g[1] + 'px) scale(' + (si ? 1 : .2) + ')'; z.classList.toggle('si', si); });
  if (!plano) { $('.pgpas text').textContent = L.sabe ? L.cm + 'cm' : '?'; $('.pgmed').setAttribute('width', L.sabe ? X(L.cm) - X(0) : 0); }
}
function arrastra(e, t, L) { // arrastrar la lesión sobre la regla
  var s = e.querySelector('svg'), on = false, cmDe = function (ev) { var r = s.getBoundingClientRect(); return Math.max(1, Math.min(38, Math.round(((ev.clientX - r.left) * W / r.width - DM) / (W - 2 * DM) * MAX))); };
  e.classList.add('toma'); s.addEventListener('pointerdown', function (ev) { on = true; e.classList.remove('mueve'); try { s.setPointerCapture(ev.pointerId); } catch (x) { } L.cm = cmDe(ev); L.sabe = true; pinta1(e, L, false); ev.preventDefault(); });
  s.addEventListener('pointermove', function (ev) { if (!on) return; L.cm = cmDe(ev); pinta1(e, L, false); });
  s.addEventListener('pointerup', function () { if (!on) return; on = false; pon(t, L.cm, e.querySelector('.pgpas'), L.cm + 'cm'); }); s.addEventListener('pointercancel', function () { on = false; });
}

// ---------- la tarjeta en la barra ----------
var CARA = '<svg width="38" height="38" viewBox="0 0 46 46" aria-hidden="true"><rect width="46" height="46" fill="var(--accentSoft2)"/><path d="M5 48c1-9.500 7.500-13 18-13s17 3.500 18 13z" fill="#2f8b96"/><path d="M19 30h8v6.500a4 4 0 0 1-8 0z" fill="#dba987"/><path d="M13.500 18h19v5.500a9.500 10 0 0 1-19 0z" fill="#efc4a4"/>%%<circle cx="19" cy="21.300" r="1.250" fill="#3b2b25"/><circle cx="27" cy="21.300" r="1.250" fill="#3b2b25"/></svg>';
var GORRO = '<path d="M13.200 24.200c6 1.900 13.600 1.900 19.600 0v1.300a9.800 9 0 0 1-19.600 0z" fill="#f7fbfc"/><path d="M12.200 18.800C11.500 11 16.300 6.600 23 6.600S34.500 11 33.800 18.800c-7-2.300-14.600-2.300-21.600 0z" fill="#0d7480"/>', PELO = '<path d="M12.800 20.500C11 11.500 16.300 7 23 7s12.200 4.500 10.200 13.500c-1-3.400-2.600-5.200-5-6.300-4 2-9.300 2.400-12.400 1.400-1.500 1.300-2.500 2.900-3 4.900z" fill="#4a352c"/><path d="M20 28.200q3 2 6 0" stroke="#a8694f" stroke-width="1.300" fill="none" stroke-linecap="round"/>';
function opsDe(t) { // [valor, rótulo] de cada respuesta; vacío = se escribe el número
  var p = t.q.p, f = t.q.def; if (p.ops) return p.ops; if (f.type === 'bool') return SN();
  if (f.options || f.type === 'loc') { var L = C.opts(f, t.g.s.locations) || []; L = L.filter(function (o) { return (typeof o === 'string' ? o : o.v) !== ''; }).map(function (o) { return typeof o === 'string' ? [o, o] : [o.v, o.label || o.v]; }); if (p.f === 'loc') L = L.map(function (o) { return [o[0], String(o[1]).replace(/^bulbo[, ]+/i, 'Bulbo ')]; }); return L; }
  return [];
}
var CAJA = { k: '' };
function pinta(q) {
  var t = turno(); q.classList.toggle('pg', !!t); if (!t) { CAJA.k = ''; return; }
  var g = t.g, fi = g.fi, p = t.q.p, f = t.q.def, k = fi.uid + '|' + t.q.f, nace = CAJA.k !== k; CAJA.k = k;
  var c = mk('div', 'pgc' + (nace && !quieto() ? ' nace' : '')), cab = mk('div', 'pgq'), cara = mk('span', 'pgcara'); cara.innerHTML = CARA.replace('%%', g.quien === CIR ? GORRO : PELO); cab.appendChild(cara);
  var tx = mk('div'), sm = mk('small'), nm = String(M.FIND[fi.fid].label).replace(/\s*[(\/].*$/, ''); sm.appendChild(mk('span', null, g.quien + ' · ' + (fi._tag ? fi._tag + ' ' : '') + nm)); var pt = mk('i', 'pgp'); pt.setAttribute('aria-hidden', 'true'); g.L.forEach(function (x) { pt.appendChild(mk('b', x.ok ? 'si' : salt(fi, x.f) ? 'no' : null)); }); if (g.L.length > 1) sm.appendChild(pt); tx.appendChild(sm);
  var st = mk('strong', null, p.q); st.setAttribute('aria-live', 'polite'); tx.appendChild(st); cab.appendChild(tx); if (U.tuto) U.tuto(cab, null, 'preguntan', 1); c.appendChild(cab); q.insertBefore(c, q.firstChild);
  if (p.d) dibujo(c, t);
  var O = opsDe(t), r = mk('div', 'pgr'), lz = C.enLapiz(fi, t.q.f), act = fi.v[t.q.f];
  O.forEach(function (o) {
    var b = mk('button', 'chip' + (lz && act === o[0] && f.type !== 'bool' && !p.no ? ' lz' : ''), o[1]); b.type = 'button'; if (b.classList.contains('lz')) b.title = 'Lo puso la app: tócalo si es correcto'; if (p.f === 'tatuaje' && /proximal/.test(o[0]) && fi.v.esten === 'no pasa') { b.disabled = true; b.title = 'El equipo no pasó la lesión'; }
    b.onclick = function () { pon(t, o[0], b, o[1]); }; r.appendChild(b);
  });
  if (f.type === 'num' || f.type === 'size') {
    var i = mk('input', 'pgn'); i.type = 'text'; i.inputMode = 'decimal'; i.placeholder = O.length ? 'otro' : (f.unit || (f.type === 'size' ? 'mm' : '')); i.setAttribute('aria-label', p.q + (f.unit ? ' (' + f.unit + ')' : '')); if (hay(act)) i.value = String(act).replace('.', ',');
    var va = function () { var n = parseFloat(i.value.replace(',', '.')); if (!isFinite(n) || n < 0 || f.max && n > f.max) { if (i.value.trim()) { i.classList.add('mal'); i.title = 'Revisa el número'; } return; } pon(t, n, i, String(n).replace('.', ',') + (f.unit || (f.type === 'size' ? 'mm' : ''))); };
    i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); va(); } }; r.appendChild(i); var ok = mk('button', 'chip pgok', 'Listo'); ok.type = 'button'; ok.onclick = va; r.appendChild(ok);
  }
  var s = mk('button', 'pgs', 'Saltar'); s.type = 'button'; s.title = 'No la contesto. El informe se copia igual'; s.onclick = function () { salta(t); }; r.appendChild(s); c.appendChild(r);
}
// en el panel de «Llenar datos», la misma pregunta con su voz
function voz(x) { if (!x || !x.uid) return ''; var r = ''; todas().forEach(function (g) { if (g.fi.uid === x.uid) g.L.forEach(function (q) { if (q.f === x.fid) r = (g.fi._tag ? g.fi._tag + ' ' : '') + q.p.q; }); }); return r; }
U.preguntan = { pinta: pinta, voz: voz, todas: todas, turno: turno };
