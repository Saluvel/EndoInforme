/* ===== espejo.js — Espejo diagnóstico =====
   Compara lo que el médico CREYÓ ver (NICE, JNET, sospecha de serrada; atrofia y metaplasia en el estómago) con la
   histología. Se alimenta solo: cuando se marca el resultado de un frasco en «Biopsias pendientes», la impresión se toma
   del examen tal como se copió antes de la biopsia y queda congelada con el primer resultado (corregirla después no la cambia).
   Solo mide al médico; no sugiere diagnósticos ni conductas y nada va al informe.
   Datos: EndoPrevio.data().esp (cifrado, sin nombre ni RUT):
     'rid|uid' : { f, t:'pol', o:'hp|ssl|ad|ca', b:'NICE 2 · JNET 2A', h:'hp|ssl|ad|ca', d:'adenoma tubular', mm, rs:1 si recto-sigma, c:'alta|baja|' }
     'rid|at' / 'rid|mi' : { f, t, o:'si|no', b:'Kimura-Takemoto C1', h:'si|no' }
   No cuentan los frascos con varias lesiones: no se sabe a cuál corresponde cada diagnóstico.
   Norma SODA (ESGE 2022, doi 10.1055/a-1689-5130): pólipos de 1 a 5mm, alta confianza, neoplasia sí/no. */
var U = window.EndoUI; if (!U || !U.rapido || !U.ventana) return;
var V = U.ventana, mk = V.mk, btn = V.btn;
var ICO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="9" rx="6.5" ry="7"/><path d="M12 16v5M8 21h8M9.4 7.2 12 4.6M9.6 11.4l5-5"/></svg>';
var CL = { hp: 'Hiperplásico o normal', ssl: 'Serrada sésil', ad: 'Adenoma', ca: 'Carcinoma' }, ORD = ['hp', 'ssl', 'ad', 'ca'];
function has(x) { return String(x == null ? '' : x).trim() !== ''; }
function PV() { return window.EndoPrevio; }
function on() { try { var A = window.EndoAcceso, id = A && A.activeId(); return !!(id && PV() && PV().isOn(id)); } catch (e) { return false; } }
function store() { var d = PV() && PV().data(); if (!d) return null; if (!d.esp || typeof d.esp !== 'object') d.esp = {}; return d.esp; }
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function dmy(f) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(f || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
function neo(c) { return c !== 'hp'; } // adenoma, serrada sésil y carcinoma cuentan como neoplasia

// ---------- impresión óptica ----------
function optica(fid, v) {
  if (['col_polipo', 'col_polipos_mult', 'col_lst'].indexOf(fid) < 0 || !v) return null;
  var n = String(v.nice || ''), j = String(v.jnet || ''), b = []; if (n) b.push('NICE ' + n); if (j) b.push('JNET ' + j); if (v.ssl) b.push('sugerente de serrada sésil');
  if (!b.length) return null;
  return { o: n === '3' || j === '3' ? 'ca' : n === '2' || /^2/.test(j) ? 'ad' : v.ssl ? 'ssl' : 'hp', b: b.join(' · ') };
}
var HC = { adeno: 'ad', ssl: 'ssl', hp: 'hp', normal: 'hp', ca: 'ca' };
function deItem(it) { // un frasco de una sola lesión con impresión óptica y resultado
  if (!it || !it.src || it.n > 1 || !HC[it.cls]) return null;
  var o = optica(it.fid, it.v); if (!o) return null;
  return { t: 'pol', o: o.o, b: o.b, h: HC[it.cls], d: it.desc, mm: Number(it.v.size) || Number(it.v.smax) || 0, rs: it.sec === 'recto' || /recto|sigm/i.test(String(it.v.loc || '')) ? 1 : 0, c: it.v.conf || '' };
}
function gastrico(s, I) {
  var E = ((s.sections || {}).estomago || {}), v = E.v || {}, F = E.findings || [], est = I.filter(function (i) { return i.org === 'est'; }), out = {};
  if (!est.length || est.some(function (i) { return !i.dx.length; })) return out;
  var dx = [].concat.apply([], est.map(function (i) { return i.dx; })), hay = function (re) { return dx.some(function (x) { return re.test(x); }); };
  var foco = function (id) { return F.some(function (f) { return f.fid === id; }); };
  var at = foco('est_atrofia_focal') || foco('est_autoinmune') || (has(v.kimura) && v.kimura !== 'C-0') || F.some(function (f) { return f.fid === 'est_gastropatia' && (f.v || {}).tipo === 'atrofica'; });
  if (at || has(v.kimura)) out.at = { t: 'at', o: at ? 'si' : 'no', b: has(v.kimura) ? 'Kimura-Takemoto ' + String(v.kimura).replace('-', '') : 'aspecto atrófico', h: hay(/^atrofia$/) ? 'si' : 'no' };
  var eg = v.eggim_on ? ['eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'].reduce(function (a, k) { return a + (parseInt(v[k], 10) || 0); }, 0) : null, mi = foco('est_mi_focal') || eg > 0;
  if (mi || eg != null) out.mi = { t: 'mi', o: mi ? 'si' : 'no', b: eg != null ? 'EGGIM ' + eg + '/10' : 'aspecto de metaplasia', h: hay(/^(mi|ol[1-4])$/) ? 'si' : 'no' };
  return out;
}
// toma los resultados del examen guardado y los suma al espejo
function recoger(rid) {
  var S = store(), d = PV().data(), e = d && d.bx && d.bx[rid]; if (!S || !e || !window.EndoPAT) return;
  var I = EndoPAT.items({ s: e.s, p: { rid: rid, fr: (e.ap && e.ap.fr) || {}, notas: {} }, pt: e.p }), ch = false, vivos = {};
  var poner = function (k, r) {
    vivos[k] = 1; var a = S[k];
    if (!a) { r.f = e.f; S[k] = r; ch = true; }
    else if (a.h !== r.h || a.d !== r.d) { a.h = r.h; if (r.d) a.d = r.d; ch = true; } // la impresión no se toca
  };
  I.forEach(function (it) { var r = deItem(it); if (r) poner(rid + '|' + it.src, r); });
  var g = gastrico(e.s, I); Object.keys(g).forEach(function (k) { poner(rid + '|' + k, g[k]); });
  Object.keys(S).forEach(function (k) { if (k.indexOf(rid + '|') === 0 && !vivos[k] && S[k].h) { S[k].h = ''; ch = true; } }); // se desmarcó el resultado
  if (ch) PV().persist();
}
document.addEventListener('endo:histologia', function (e) { try { if (on()) recoger(e.detail.rid); } catch (x) { console.error('espejo', x); } });

// línea bajo el frasco, en el diálogo «Resultado AP»
function linea(rid, it) {
  if (!on()) return null;
  var r = deItem(it); if (!r) return null; var S = store(), a = S && S[rid + '|' + it.src]; if (a) { r.o = a.o; r.b = a.b; }
  var ok = r.o === r.h, l = mk('div', 'esln ' + (ok ? 'ok' : 'no')); l.innerHTML = ICO;
  l.appendChild(mk('span', null, 'Tu impresión: ' + r.b + ' (' + CL[r.o].toLowerCase() + ')')); l.appendChild(mk('b', null, ok ? '✓ Coincide' : '✕ No coincide')); return l;
}

// ---------- cuentas ----------
function wilson(k, n) { // intervalo de confianza del 95 % (Wilson)
  if (!n) return null; var z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return { p: p, lo: Math.max(0, (c - m) / d), hi: Math.min(1, (c + m) / d), k: k, n: n };
}
function sensesp(L) {
  var P = L.filter(function (r) { return neo(r.h); }), N = L.filter(function (r) { return !neo(r.h); });
  return { se: wilson(P.filter(function (r) { return neo(r.o); }).length, P.length), es: wilson(N.filter(function (r) { return !neo(r.o); }).length, N.length), n: L.length };
}
function resumen(L) {
  var P = L.filter(function (r) { return r.t === 'pol' && r.h; }), M = {}, chicos = P.filter(function (r) { return r.mm >= 1 && r.mm <= 5; }), alta = chicos.filter(function (r) { return r.c === 'alta'; });
  ORD.forEach(function (o) { M[o] = {}; ORD.forEach(function (h) { M[o][h] = 0; }); }); P.forEach(function (r) { M[r.o][r.h]++; });
  var fallas = {}; P.forEach(function (r) { if (r.o === r.h) return; var k = r.o + '>' + r.h, x = fallas[k] || (fallas[k] = { o: r.o, h: r.h, n: 0, de: 0, mm: [], rs: 0 }); x.n++; x.mm.push(r.mm); x.rs += r.rs; });
  Object.keys(fallas).forEach(function (k) { var x = fallas[k]; x.de = P.filter(function (r) { return r.o === x.o; }).length; });
  var est = function (t) { var G = L.filter(function (r) { return r.t === t && r.h; }); return { n: G.length, vp: G.filter(function (r) { return r.o === 'si' && r.h === 'si'; }).length, fp: G.filter(function (r) { return r.o === 'si' && r.h === 'no'; }).length, fn: G.filter(function (r) { return r.o === 'no' && r.h === 'si'; }).length, vn: G.filter(function (r) { return r.o === 'no' && r.h === 'no'; }).length }; };
  return { P: P, M: M, ok: P.filter(function (r) { return r.o === r.h; }).length, sinConf: chicos.filter(function (r) { return !r.c; }).length, chicos: chicos.length,
    rd: sensesp(alta), rs: sensesp(alta.filter(function (r) { return r.rs; })), fallas: Object.keys(fallas).map(function (k) { return fallas[k]; }).sort(function (a, b) { return b.n - a.n; }), at: est('at'), mi: est('mi') };
}
// cumple solo si todo el intervalo queda sobre el umbral; no llega si queda entero debajo; si lo cruza, aún no se sabe
function juicio(w, u) { return !w ? ['na', 'Sin casos'] : w.lo >= u ? ['ok', 'Sobre el umbral'] : w.hi < u ? ['bad', 'Bajo el umbral'] : ['na', 'Aún no se puede saber']; }

// ---------- panel ----------
var DEMO = null, tab = 'pol';
function ejemplo() { // casos inventados, solo para mostrar el panel
  var L = [], add = function (n, o, b, h, d, mm, rs, c) { for (var i = 0; i < n; i++) L.push({ f: '2026-' + ('0' + (1 + (L.length * 5) % 11)).slice(-2) + '-' + ('0' + (1 + (L.length * 7) % 27)).slice(-2), t: 'pol', o: o, b: b, h: h, d: d, mm: mm + i % 3, rs: rs, c: c }); };
  add(24, 'ad', 'NICE 2 · JNET 2A', 'ad', 'adenoma tubular con displasia de bajo grado', 3, 0, 'alta'); add(17, 'ad', 'NICE 2', 'ad', 'adenoma tubular', 3, 1, 'alta'); add(9, 'ad', 'NICE 2 · JNET 2A', 'ad', 'adenoma túbulo-velloso', 9, 0, ''); add(3, 'ad', 'NICE 2', 'hp', 'pólipo hiperplásico', 3, 1, 'alta');
  add(19, 'hp', 'NICE 1', 'hp', 'pólipo hiperplásico', 2, 1, 'alta'); add(3, 'hp', 'NICE 1', 'ad', 'adenoma tubular', 2, 1, 'alta'); add(5, 'hp', 'NICE 1', 'ssl', 'lesión serrada sésil sin displasia', 7, 0, 'baja'); add(4, 'ssl', 'NICE 1 · sugerente de serrada sésil', 'ssl', 'lesión serrada sésil sin displasia', 10, 0, ''); add(1, 'ca', 'NICE 3 · JNET 3', 'ca', 'adenocarcinoma', 22, 1, 'alta');
  var g = function (n, t, o, b, h) { for (var i = 0; i < n; i++) L.push({ f: '2026-05-10', t: t, o: o, b: b, h: h }); };
  g(14, 'at', 'si', 'Kimura-Takemoto C2', 'si'); g(5, 'at', 'si', 'Kimura-Takemoto C1', 'no'); g(6, 'at', 'no', 'Kimura-Takemoto C0', 'si'); g(21, 'at', 'no', 'Kimura-Takemoto C0', 'no'); g(9, 'mi', 'si', 'EGGIM 4/10', 'si'); g(3, 'mi', 'si', 'EGGIM 1/10', 'no'); g(4, 'mi', 'no', 'EGGIM 0/10', 'si'); g(16, 'mi', 'no', 'EGGIM 0/10', 'no');
  return L;
}
function lista() { if (DEMO) return DEMO; var S = store(); return S ? Object.keys(S).map(function (k) { return S[k]; }) : []; }
function pc(x) { return Math.round(x * 100) + ' %'; }
function abrir(o) {
  DEMO = o && o.demo ? ejemplo() : null;
  U.ventana({
    cls: 'esov', titulo: 'Espejo diagnóstico', sub: 'Lo que creíste ver, comparado con la histología. Solo tú lo ves.', ico: ICO,
    historial: 'Guarda tu impresión (NICE, JNET, atrofia, metaplasia) y la compara con la biopsia cuando llega el resultado.', ejemplo: function () { DEMO = ejemplo(); }, libre: function () { return !!DEMO; }, alCerrar: function () { DEMO = null; }, cuerpo: cuerpo
  });
}
function cuerpo(bx, win) {
  var L = lista(), R = resumen(L);
  if (DEMO) { var d = mk('div', 'vtdemo'); d.appendChild(mk('b', null, 'Ejemplo con datos inventados')); d.appendChild(btn('', 'Salir del ejemplo', '', function () { DEMO = null; win.draw(); })); bx.appendChild(d); }
  var fb = mk('div', 'calfb'), sg = mk('div', 'calseg'); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', 'Órgano');
  [['pol', 'Pólipos · ' + R.P.length], ['est', 'Estómago · ' + Math.max(R.at.n, R.mi.n)]].forEach(function (t) { var b = mk('button', tab === t[0] ? 'on' : '', t[1]); b.type = 'button'; b.setAttribute('aria-pressed', tab === t[0] ? 'true' : 'false'); b.onclick = function () { tab = t[0]; win.draw(); }; sg.appendChild(b); });
  fb.appendChild(sg); bx.appendChild(fb);
  var vacio = tab === 'pol' ? !R.P.length : !R.at.n && !R.mi.n;
  if (vacio) {
    var v = mk('div', 'esvac'); v.appendChild(mk('b', null, 'Todavía no hay casos')); v.appendChild(mk('p', null, tab === 'pol' ? 'Marca NICE o JNET en el pólipo, copia el informe y, cuando llegue la biopsia, ingresa el resultado en «Biopsias pendientes». El espejo se llena solo.' : 'Registra Kimura-Takemoto o EGGIM, copia el informe y, cuando llegue la biopsia, marca el resultado del frasco en «Biopsias pendientes».'));
    if (!DEMO) v.appendChild(btn('primary', 'Ver un ejemplo', 'Con datos inventados', function () { DEMO = ejemplo(); win.draw(); })); bx.appendChild(v); return;
  }
  if (tab === 'pol') polipos(bx, R); else estomago(bx, R);
}
function polipos(bx, R) {
  var top = mk('div', 'estop'), hero = mk('div', 'eshero'); hero.appendChild(mk('span', null, 'Coincidiste con la histología en')); hero.appendChild(mk('strong', null, pc(R.ok / R.P.length))); hero.appendChild(mk('small', null, R.ok + ' de ' + pl(R.P.length, 'pólipo', 'pólipos')));
  top.appendChild(hero); top.appendChild(matriz(R)); bx.appendChild(top);
  if (R.fallas.length) {
    var w = mk('section', 'essec'); w.appendChild(mk('h3', null, 'Dónde más se aleja de la histología'));
    R.fallas.slice(0, 3).forEach(function (x) { var mm = x.mm.filter(Boolean).sort(function (a, b) { return a - b; }), r = mk('div', 'esfa'); r.appendChild(mk('b', null, x.n + ' de ' + x.de)); r.appendChild(mk('span', null, 'Creíste ' + CL[x.o].toLowerCase() + ' y fue ' + CL[x.h].toLowerCase() + '. ' + [mm.length ? (mm[0] === mm[mm.length - 1] ? mm[0] : mm[0] + ' a ' + mm[mm.length - 1]) + 'mm' : '', x.rs ? x.rs + ' en recto-sigmoides' : 'ninguno en recto-sigmoides'].filter(Boolean).join(', ') + '.')); w.appendChild(r); });
    bx.appendChild(w);
  }
  var s = mk('section', 'essec'); s.appendChild(mk('h3', null, 'Norma SODA de la ESGE: pólipos de 1 a 5mm con alta confianza'));
  var g = mk('div', 'essoda'); g.appendChild(soda('Resecar y descartar', R.rd, .8, .8)); g.appendChild(soda('Dejar in situ (recto-sigmoides)', R.rs, .9, .8)); s.appendChild(g);
  s.appendChild(mk('p', 'bpnote', 'La barra es tu resultado, la zona clara su intervalo de confianza del 95 % y la raya el umbral. Cuentan como neoplasia el adenoma, la lesión serrada sésil y el carcinoma.' + (R.sinConf ? ' ' + pl(R.sinConf, 'pólipo pequeño no entra', 'pólipos pequeños no entran') + ' porque falta marcar «Seguridad».' : '') + ' Es una medición tuya, no una acreditación ni una conducta. ESGE 2022, doi 10.1055/a-1689-5130.'));
  bx.appendChild(s);
  var d = mk('details', 'essec'), T = R.P.slice().sort(function (a, b) { return String(b.f).localeCompare(String(a.f)); }).slice(0, 60); d.appendChild(mk('summary', null, 'Ver los casos'));
  var tw = mk('div', 'bttw'), tb = mk('table', 'estb'), hr = mk('tr'); ['Fecha', 'Tamaño', 'Tu impresión', 'Histología', ''].forEach(function (x) { hr.appendChild(mk('th', null, x)); }); tb.appendChild(hr);
  T.forEach(function (r) { var tr = mk('tr'); [dmy(r.f), r.mm ? r.mm + 'mm' : '—', r.b, r.d || CL[r.h], r.o === r.h ? '✓ coincide' : '✕ no coincide'].forEach(function (x) { tr.appendChild(mk('td', null, x)); }); tb.appendChild(tr); });
  tw.appendChild(tb); d.appendChild(tw); bx.appendChild(d);
}
function matriz(R) {
  var w = mk('div', 'esmat'), mx = 1, t = mk('table'); ORD.forEach(function (o) { ORD.forEach(function (h) { mx = Math.max(mx, R.M[o][h]); }); });
  t.appendChild(mk('caption', null, 'Filas: lo que creíste. Columnas: lo que fue.')); var hr = mk('tr'); hr.appendChild(mk('td')); ORD.forEach(function (h) { var x = mk('th', null, CL[h]); x.scope = 'col'; hr.appendChild(x); }); t.appendChild(hr);
  ORD.forEach(function (o) {
    var tr = mk('tr'), x = mk('th', null, CL[o]); x.scope = 'row'; tr.appendChild(x);
    ORD.forEach(function (h) { var n = R.M[o][h], c = mk('td', (o === h ? 'dg' : '') + (n ? '' : ' z'), n ? String(n) : '·'), k = Math.round(12 + 76 * n / mx); if (n) { c.style.background = 'color-mix(in srgb,var(--accent) ' + k + '%,var(--panel))'; if (k > 50) c.classList.add('hi'); } c.title = 'Creíste ' + CL[o].toLowerCase() + ', fue ' + CL[h].toLowerCase() + ': ' + n; tr.appendChild(c); }); t.appendChild(tr);
  });
  w.appendChild(t); return w;
}
function soda(tit, S, us, ue) {
  var c = mk('div', 'essc'); c.appendChild(mk('b', null, tit)); c.appendChild(mk('small', null, pl(S.n, 'pólipo', 'pólipos')));
  [['Sensibilidad', S.se, us], ['Especificidad', S.es, ue]].forEach(function (x) {
    var j = juicio(x[1], x[2]), r = mk('div', 'esm'), h = mk('div', 'esmh'); h.appendChild(mk('span', null, x[0])); h.appendChild(mk('strong', null, x[1] ? pc(x[1].p) : '—')); if (x[1]) h.appendChild(mk('small', null, x[1].k + ' de ' + x[1].n)); h.appendChild(mk('i', 'j-' + j[0], (j[0] === 'ok' ? '✓ ' : j[0] === 'bad' ? '✕ ' : '') + j[1])); r.appendChild(h);
    var b = mk('div', 'esbar'); if (x[1]) { var ci = mk('u'); ci.style.left = x[1].lo * 100 + '%'; ci.style.width = (x[1].hi - x[1].lo) * 100 + '%'; var f = mk('em'); f.style.width = x[1].p * 100 + '%'; b.appendChild(f); b.appendChild(ci); b.title = x[0] + ' ' + pc(x[1].p) + ' (IC 95 %: ' + pc(x[1].lo) + ' a ' + pc(x[1].hi) + ')'; }
    var u = mk('s'); u.style.left = x[2] * 100 + '%'; b.appendChild(u); r.appendChild(b); r.appendChild(mk('small', 'esu', 'Umbral ' + pc(x[2]))); c.appendChild(r);
  }); return c;
}
function estomago(bx, R) {
  var g = mk('div', 'essoda');
  [['Atrofia', R.at], ['Metaplasia intestinal', R.mi]].forEach(function (x) {
    var S = x[1], c = mk('div', 'essc'); c.appendChild(mk('b', null, x[0])); if (!S.n) { c.appendChild(mk('small', null, 'Sin casos')); g.appendChild(c); return; }
    var h = mk('div', 'eshero'); h.appendChild(mk('span', null, 'Coincidiste en')); h.appendChild(mk('strong', null, pc((S.vp + S.vn) / S.n))); h.appendChild(mk('small', null, (S.vp + S.vn) + ' de ' + pl(S.n, 'examen', 'exámenes'))); c.appendChild(h);
    [['La viste y estaba', S.vp, 1], ['La viste y la biopsia no la informó', S.fp], ['No la viste y estaba', S.fn], ['No la viste y no estaba', S.vn, 1]].forEach(function (q) { var r = mk('div', 'esfa'); r.appendChild(mk('b', null, String(q[1]))); r.appendChild(mk('span', null, q[0])); c.appendChild(r); }); g.appendChild(c);
  });
  bx.appendChild(g); bx.appendChild(mk('p', 'bpnote', 'Lo que no se marca en el resultado cuenta como no informado. Una biopsia puede no alcanzar la zona que viste, así que una diferencia no siempre es un error tuyo.'));
}

// ---------- entrada en el inicio ----------
function home(force) {
  var hin = document.querySelector('#home .hin'); if (!hin) return; var old = hin.querySelector('.eshome'); if (old && !force) return; if (old) old.remove(); var si = on();
  var S = store(), n = S ? Object.keys(S).filter(function (k) { return S[k].h; }).length : 0, b = mk('button', 'calhome eshome'); b.type = 'button'; b.innerHTML = ICO; b.appendChild(mk('span', null, 'Espejo diagnóstico')); b.appendChild(mk('small', null, !si ? 'ver un ejemplo' : !S ? '🔒 abrir con tu clave' : n ? pl(n, 'caso', 'casos') : 'impresión y biopsia')); b.onclick = function () { abrir({ demo: !si }); };
  var bp = hin.querySelector('.bphome:not(.top)'); hin.insertBefore(b, bp ? bp.nextSibling : hin.querySelector('.calhome:not(.bphome)') || hin.querySelector('.hfoot') || null);
}
var tm = 0; new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; home(); }, 60); }).observe(document.body, { childList: true, subtree: true });
['endo:historial', 'endo:desbloqueo', 'endo:histologia'].forEach(function (n) { document.addEventListener(n, function () { setTimeout(function () { home(true); }, 60); }); });

window.EndoEspejo = { on: on, open: abrir, linea: linea, recoger: recoger, resumen: resumen, juicio: juicio, wilson: wilson, optica: optica, lista: lista, _ejemplo: ejemplo };
