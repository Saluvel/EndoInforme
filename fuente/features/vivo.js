/* ===== vivo.js — Informe vivo (v1.2.80) =====
   La hoja impresa lleva un código QR con el examen entero ADENTRO: quien le apunta la cámara del teléfono ve el mapa, los
   hallazgos y sus medidas, y puede traerlo al informe de hoy como examen anterior. En el PDF el código también es un enlace.
   · No hay servidor: los datos van detrás del «#» de la dirección, que el navegador nunca envía.
   · Solo viajan palabras que la app ya conoce (assets/vivo1.json) y números. Nada escrito a mano puede entrar: ni nombre, ni
     RUT, ni texto libre. Si algo quedó fuera, el visor lo dice.
   · La lista de palabras es para siempre: tools/vivo-tabla.js solo agrega al final (caso 406 abre un código guardado).
   Bits: tipo de examen (2) · días desde el 01-01-2020 (14) · editado a mano (1) · quedó algo fuera (1) · datos de sección
   (6 + n) · hallazgos (6 + n). Un hallazgo igual al anterior guarda solo lo que cambia. Cada 23 bits son 7 dígitos. */
var U = window.EndoUI; if (!U || !U.mapaFeature || !window.EndoQR) return;
var T = %%JSON:vivo1%%, IX = null, MF = U.mapaFeature, EX = ['eda', 'colono', 'ambos'], TIT = { eda: 'EDA', colono: 'Colonoscopia', ambos: 'EDA + colonoscopia' }, D0 = Date.UTC(2020, 0, 1);
var DAT = { col_datos: ['bost_d', 'bost_t', 'bost_i', 'alcance', 'hasta', 'anast_tipo', 'ileo', 'retiro'], esofago: ['zAspecto', 'lineaZ'], estomago: ['hill', 'kimura', 'eggim_on', 'eg_ame', 'eg_ama', 'eg_inc', 'eg_cme', 'eg_cma'], duodeno: ['alcance'] };
var OK = { chips: 1, select: 1, loc: 1, locs: 1, multi: 1, bool: 1, num: 1, size: 1 };
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, f) { var b = mk('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
function has(x) { return x === true || (Array.isArray(x) ? x.length > 0 : x !== false && x != null && String(x).trim() !== ''); }
function toast(m, ms) { U.rapido.toast(m, ms); }
function secD(id) { return U.ctx.SEC[id]; } function fin(id) { return U.mapa.FIND[id]; }
function ex1(s, x) { return s.exam === 'both' ? (x === 'ambos' ? 'eda' : x) : s.exam; }

// ---------- bits ----------
function W() { this.b = []; } W.prototype.n = function (x, k) { for (var i = k - 1; i >= 0; i--) this.b.push(x >>> i & 1); };
W.prototype.t = function (t) { var i = IX[t]; if (i < 64) this.n(i, 7); else { this.n(1, 1); this.n(i - 64, 12); } };
function R(b) { this.b = b; this.p = 0; } R.prototype.n = function (k) { if (this.p + k > this.b.length) throw new Error('corto'); var x = 0; while (k--) x = x * 2 + this.b[this.p++]; return x; };
R.prototype.t = function () { var i = this.n(1) ? this.n(12) + 64 : this.n(6); if (i >= T.length) throw new Error('nuevo'); return T[i]; };
function conoce(t) { if (!IX) { IX = Object.create(null); T.forEach(function (x, i) { IX[x] = i; }); } return IX[t] !== undefined; }
function cabe(v) { // ¿se puede escribir con la lista? (si no, no viaja)
  if (Array.isArray(v)) return v.length < 16 && v.every(function (x) { return conoce(String(x)); });
  if (v === true || v === false || v === '' || v == null) return true; if (typeof v === 'string' && conoce(v)) return true;
  var n = Number(String(v).replace(',', '.')); return isFinite(n) && n >= 0 && n < 65536 && Math.round(n * 10) / 10 === n;
}
function val(w, v, num) {
  if (Array.isArray(v)) { if (!v.length) { w.n(12, 4); return; } w.n(14, 4); w.n(v.length, 4); v.forEach(function (x) { w.t(String(x)); }); return; }
  if (v === true) { w.n(2, 2); return; } if (!has(v)) { w.n(12, 4); return; }
  if (!num && conoce(String(v))) { w.n(0, 2); w.t(String(v)); return; }
  var n = Number(String(v).replace(',', '.')); if (n === Math.floor(n) && n < 256) { w.n(1, 2); w.n(n, 8); } else if (n === Math.floor(n)) { w.n(15, 4); w.n(n, 16); } else { w.n(13, 4); w.n(Math.round(n * 10), 20); }
}
function lee(r) { var k = r.n(2), i, a; if (k === 0) return r.t(); if (k === 1) return r.n(8); if (k === 2) return true; k = r.n(2); if (k === 0) return ''; if (k === 1) return r.n(20) / 10; if (k === 3) return r.n(16); a = []; for (i = r.n(4); i > 0; i--) a.push(r.t()); return a; }
function suma(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 8388608; }
function siete(n) { return ('000000' + n).slice(-7); }
function aDig(b) { var o = ''; for (var i = 0; i < b.length; i += 23) { var x = 0; for (var j = 0; j < 23; j++) x = x * 2 + (b[i + j] || 0); o += siete(x); } return siete(suma(o)) + o; }
function deDig(s) { if (!/^\d+$/.test(s) || s.length % 7 || s.length < 14 || siete(suma(s.slice(7))) !== s.slice(0, 7)) return null; var b = []; for (var i = 7; i < s.length; i += 7) { var x = +s.substr(i, 7); if (x > 8388607) return null; for (var j = 22; j >= 0; j--) b.push(x >>> j & 1); } return b; }

// ---------- empacar el informe en curso ----------
function iso(f) { return window.EndoPend && EndoPend.isoOf ? EndoPend.isoOf(f) : ''; }
function dias(f) { var t = Date.parse((f || '') + 'T00:00:00Z'), n = Math.round((t - D0) / 864e5); return n >= 0 && n < 16384 ? n : -1; } // sin fecha legible (o antes de 2020) no hay código: no se inventa una
function aIso(n) { return new Date(D0 + n * 864e5).toISOString().slice(0, 10); }
function visibles(def, s, ex, v, fi) { var cx = U.campo.ctx(s, ex, fi); return (def.fields || []).filter(function (f) { return f.id && has(v[f.id]) && U.campo.ver(f, v, cx); }); }
function igual(a, b) { return JSON.stringify(has(a) ? a : '') === JSON.stringify(has(b) ? b : ''); }
function examen() { // el informe en curso, ya filtrado: { x, d, mano, mas, sec, h }
  var s = U.state(), o = { x: s.exam, d: dias(iso((U.patient() || {}).fecha)), mano: false, mas: false, sec: [], h: [] };
  Object.keys(DAT).forEach(function (sid) {
    var S = secD(sid), ss = s.sections[sid]; if (!S || !ss || ss.hide || (S.exam !== 'both' && s.exam !== 'ambos' && S.exam !== s.exam)) return; var V = {}; visibles(S, S, ex1(S, s.exam), ss.v || {}).forEach(function (f) { V[f.id] = f; });
    DAT[sid].forEach(function (k) { var f = V[k]; if (!f) return; if (cabe(ss.v[k])) o.sec.push({ s: sid, f: k, v: ss.v[k], num: f.type === 'num' || f.type === 'size' }); else o.mas = true; });
  });
  Object.keys(s.sections).forEach(function (sid) { var S = secD(sid), ss = s.sections[sid]; if (S && has(ss.note) && !ss.hide && (s.exam === 'ambos' || S.exam === s.exam)) o.mas = true; });
  MF.finds().forEach(function (x) {
    if (!conoce(x.fi.fid) || !conoce(x.sec)) { o.mas = true; return; }
    if (x.fi.ot != null || x.fi.oc != null) o.mano = true; var v = x.fi.v || {}, S = secD(x.sec), e = { s: x.sec, d: x.fi.fid, v: {}, num: {}, key: {} };
    visibles(x.def, S, ex1(S, s.exam), v, x.fi).forEach(function (f) { if (!OK[f.type] || !conoce(f.id) || !cabe(v[f.id])) { o.mas = true; return; } e.v[f.id] = v[f.id]; e.num[f.id] = f.type === 'num' || f.type === 'size'; e.key[f.id] = f.key || f.type === 'loc' || f.type === 'locs' || f.type === 'size'; });
    var r = MF.regionOf(x.sec, x.fi); if (x.fi.mp && r && x.fi.mp.r === r.id && conoce(r.id)) e.p = { r: r.id, x: x.fi.mp.x, y: x.fi.mp.y }; o.h.push(e);
  });
  if (o.h.length > 63) { o.h = o.h.slice(0, 63); o.mas = true; } if (Object.keys(s.conclOv || {}).length || (s.conclExtra || []).length) o.mano = true; return o;
}
function empaca(o, nivel) { // nivel 0: todo · 1: sin el punto exacto en el mapa · 2: además, solo los datos principales de cada hallazgo
  conoce(''); var w = new W(), pa = null; w.n(EX.indexOf(o.x), 2); w.n(o.d, 14); w.n(o.mano ? 1 : 0, 1); w.n(o.mas || nivel > 1 ? 1 : 0, 1);
  w.n(o.sec.length, 6); o.sec.forEach(function (x) { w.t(x.s); w.t(x.f); val(w, x.v, x.num); }); w.n(o.h.length, 6);
  o.h.forEach(function (e) {
    var mismo = pa && pa.s === e.s && pa.d === e.d, ks = Object.keys(e.v).filter(function (k) { return nivel < 2 || e.key[k]; }); w.n(mismo ? 1 : 0, 1); if (!mismo) { w.t(e.s); w.t(e.d); }
    var V = {}; ks.forEach(function (k) { V[k] = e.v[k]; }); var A = mismo ? pa.V : {};
    ks.forEach(function (k) { if (igual(A[k], V[k])) return; w.n(1, 1); w.t(k); val(w, V[k], e.num[k]); }); Object.keys(A).forEach(function (k) { if (has(A[k]) && !has(V[k])) { w.n(1, 1); w.t(k); val(w, ''); } }); w.n(0, 1);
    if (e.p && nivel < 1) { w.n(1, 1); w.t(e.p.r); w.n(Math.max(0, Math.min(1023, Math.round((e.p.x + 40) * 4))), 10); w.n(Math.max(0, Math.min(1023, Math.round((e.p.y + 40) * 4))), 10); } else w.n(0, 1); pa = { s: e.s, d: e.d, V: V };
  }); w.n(nivel > 1 ? 1 : 0, 1); return aDig(w.b); // última marca: van solo los datos principales, así que al leerlo no se arma la frase (le faltaría la mitad)
}
function abre(dig) { // → { x, f, mano, mas, sec, h } · 'cortado' · 'nuevo'
  var b = deDig(String(dig || '')); if (!b) return 'cortado';
  try {
    var r = new R(b), o = { x: EX[r.n(2)], f: aIso(r.n(14)), mano: !!r.n(1), mas: !!r.n(1), sec: [], h: [] }, i, s, pa = null; if (!o.x) return 'cortado';
    for (i = r.n(6); i > 0; i--) o.sec.push({ s: r.t(), f: r.t(), v: lee(r) });
    for (i = r.n(6); i > 0; i--) {
      var e = r.n(1) && pa ? { s: pa.s, d: pa.d, v: Object.assign({}, pa.v) } : { s: r.t(), d: r.t(), v: {} }; while (r.n(1)) { s = r.t(); e.v[s] = lee(r); if (!has(e.v[s])) delete e.v[s]; }
      if (r.n(1)) e.p = { r: r.t(), x: r.n(10) / 4 - 40, y: r.n(10) / 4 - 40 }; o.h.push(e); pa = e;
    } o.corto = r.p < r.b.length && !!r.n(1); return o;
  } catch (e) { return e.message === 'nuevo' ? 'nuevo' : 'cortado'; }
}
function base() { return (window.ENDO_WEB_URL || 'https://saluvel.github.io/EndoInforme/').replace(/#.*$/, ''); }
// lo que dice el papel en el cuerpo y la conclusión: si al leer el código no sale lo mismo, el código lo avisa
function papel() { return JSON.stringify(U.build().blocks.map(function (b) { return [b.exam, b.body.map(function (x) { return x.id + ':' + x.text; }), b.header.concat(b.post || []).filter(function (l) { return /^(Inspección anal|Tacto rectal|Eventos adversos)/.test(l); }), b.concl.filter(function (c) { return !c.off && !c.blank; }).map(function (c) { return c.text; }), b.ureasa && b.ureasa !== 'NO' ? b.ureasa : '']; })).replace(/\s*\(#\d+\)/g, ''); }
var NOVA = ''; // por qué este informe no lleva código
function codigo() {
  var o = examen(), q = null, d = ''; NOVA = ''; if (o.d < 0) { NOVA = 'Sin código: revisa la fecha del examen'; return null; }
  if (!o.mas) { var A = papel(), B = ''; try { B = arma(abre(empaca(o, 0))).papel; } catch (e) { } if (A !== B) o.mas = true; }
  q = cod(o); if (!q) NOVA = 'Este informe es muy largo para el código: se imprime sin él'; return q;
}
function cod(o) { var q = null, d = ''; for (var n = 0; n < 3 && !q; n++) { d = empaca(o, n); q = EndoQR.matriz([{ t: base() + '#v1' }, { n: d }]); if (q && q.v > 13) q = null; } return q ? { d: d, u: base() + '#v1' + d, q: q } : null; }

// ---------- en la hoja ----------
var ult = '', blk = null, tm = null;
function on() { var v = U.state()._vivo; return v === true || v === false ? v : U.gustos.on('vivo'); }
function sync() {
  clearTimeout(tm); var P = document.getElementById('paper'); if (!P) return; if (U.campo.plantilla()) { if (blk) blk.remove(); return; }
  var si = on(), c = null; try { c = si ? codigo() : null; } catch (e) { console.error('informe vivo', e); } var sg = si + '|' + (c ? c.d : NOVA);
  if (!blk || sg !== ult) {
    var n = mk('section', 'vivblk' + (si ? '' : ' off')); n.setAttribute('contenteditable', 'false');
    if (!si) n.appendChild(mk('span', null, 'Este informe va sin código')); else if (!c) { n.classList.add('off'); n.appendChild(mk('span', null, NOVA || 'Este informe va sin código')); } else {
      var a = mk('a', 'vivqr'); a.href = c.u; a.title = 'Ver lo que abre este código'; a.setAttribute('aria-label', 'Código del examen: ver lo que abre'); a.innerHTML = EndoQR.svg(c.q, 'Código QR del examen'); a.style.setProperty('--mm', Math.max(22, Math.min(30, (c.q.n + 8) * .375)).toFixed(1) + 'mm');
      a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); ver(c.d, { hoja: true }); }); n.appendChild(a);
      var t = mk('div', 'vivtx'); t.appendChild(mk('b', null, 'Este examen, en el teléfono')); t.appendChild(mk('span', null, 'Apunta la cámara: se abre con su mapa, sus hallazgos y sus medidas. No lleva nombre ni RUT.')); n.appendChild(t);
    }
    if (!si || c) n.appendChild(btn('vivsw', si ? 'Quitar código' : 'Poner código', function (e) { e.stopPropagation(); var s = U.state(); delete s._vivo; if (on() === si && !U.gustos.set('vivo', !si, 'Tus próximos informes vuelven a llevar el código', 'Lo recuerdo: tus próximos informes van sin código', function () { s._vivo = !si; sync(); })) s._vivo = !si; sync(); }));
    if (si && c && U.tuto) { var tu = U.tuto(n, null, 'vivo', 1); if (tu) tu.classList.add('vivtu'); }
    n.addEventListener('click', function (e) { e.stopPropagation(); }); if (blk && blk.parentNode) blk.parentNode.replaceChild(n, blk); blk = n; ult = sg;
  }
  coloca(P);
}
// con el mapa al lado de la firma va bajo su lista; si no, a la izquierda de la firma: así no gasta otra hoja
function coloca(P) {
  var l = on() && P.querySelector('.mapblk.lado:not(.off) .mapl'), f = P.querySelector(':scope > .endblk > .sig'); blk.classList.toggle('vjunto', !!l);
  if (l) { if (blk.parentNode !== l) l.appendChild(blk); } else if (f) { if (blk.nextSibling !== f) f.parentNode.insertBefore(blk, f); } else blk.remove();
}
function luego() { clearTimeout(tm); tm = setTimeout(sync, 260); }
// la hoja se vuelve a escribir en cada cambio: el bloque ya hecho vuelve a su sitio al tiro y se recalcula un momento después
document.addEventListener('endo:refresh', function () { var P = document.getElementById('paper'); if (blk && !blk.isConnected && P && !U.campo.plantilla()) coloca(P); luego(); });
window.addEventListener('beforeprint', function () { try { sync(); } catch (e) { } }); document.addEventListener('endo:gustos', luego); document.addEventListener('endo:patient', luego);

// ---------- de vuelta: el examen leído, con las palabras de la app ----------
// código de un informe muy largo: nombre del hallazgo, lugar y tamaño. Con los datos a medias la frase podía decir otra cosa que el papel
function breve(def, S, ex, v, fi) { var L = visibles(def, S, ex, v, fi), de = function (re) { return L.filter(function (f) { return re.test(f.type); }).map(function (f) { return lab(f, v[f.id], S); }).filter(Boolean).join(', '); }; return [def.label.replace(/\s*\(.*$/, ''), de(/^locs?$/), de(/^size$/)].filter(Boolean).join(' · '); }
function lab(f, v, S) { if (v === true) return ''; var L = [], u = f.unit || (f.type === 'size' ? 'mm' : ''); try { L = U.campo.opts(f, (S && S.locations) || []); } catch (e) { } var uno = function (x) { var o = L.filter(function (z) { return String(z.v) === String(x); })[0]; return String(o ? o.label : x); }; return Array.isArray(v) ? v.map(uno).join(', ') : uno(v) + (u && /^\d+(?:[.,]\d+)?$/.test(v) && uno(v) === String(v) ? (u === 'mm' || u === 'cm' ? '' : ' ') + u : ''); }
function fila(def, S, ex, v, fi) { return visibles(def, S, ex, v, fi).filter(function (f) { return OK[f.type] && v[f.id] !== 'auto'; }).map(function (f) { return { id: f.id, l: f.label || f.id, t: lab(f, v[f.id], S) }; }); }
function arma(o) { // carga el examen en un informe de prueba (el tuyo no se toca) y saca frases, medidas y lugares
  return U.probar(o.x, function (s) {
    var M = {}, i = 0, raro = false; o.sec.forEach(function (x) { var ss = s.sections[x.s]; if (ss && ss.v) ss.v[x.f] = x.v; });
    Object.keys(DAT).forEach(function (sid) { var S = secD(sid), ss = s.sections[sid]; if (!ss) return; DAT[sid].forEach(function (k) { if (!o.sec.some(function (x) { return x.s === sid && x.f === k; })) ss.v[k] = typeof ss.v[k] === 'boolean' ? false : ''; }); });
    o.h.forEach(function (e) {
      var d = fin(e.d), ss = s.sections[e.s]; if (!d || !ss) { raro = true; return; } var v = {};
      (d.fields || []).forEach(function (f) { var x = e.v[f.id]; v[f.id] = x !== undefined ? x : f.type === 'multi' || f.type === 'locs' ? [] : f.type === 'bool' ? false : ''; if (x !== undefined && typeof x === 'string' && f.type !== 'loc') (f.options || []).some(function (q) { var z = typeof q === 'object' ? q.v : q; if (String(z) === x) { v[f.id] = z; return true; } }); });
      ss.findings.push({ uid: 'viv' + i++, fid: e.d, v: v, mp: e.p || undefined });
    });
    var pa = ''; try { pa = papel(); } catch (e) { }
    var h = MF.finds().map(function (x, k) { var r = MF.regionOf(x.sec, x.fi) || {}, S = secD(x.sec); return { uid: x.fi.uid, s: x.sec, d: x.fi.fid, r: r.id || '', rn: r.name || S.title, n: k + 1, k: S.exam, t: o.corto ? breve(x.def, S, ex1(S, o.x), x.fi.v, x.fi) : MF.sum(x) || x.def.label, p: x.fi.mp && x.fi.mp.r === r.id ? [x.fi.mp.x, x.fi.mp.y] : null, v: x.fi.v, det: fila(x.def, S, ex1(S, o.x), x.fi.v, x.fi) }; });
    var g = function (a, b) { return (s.sections[a] || { v: {} }).v[b]; }, dat = [], b = ['bost_d', 'bost_t', 'bost_i'].map(function (k) { return g('col_datos', k); }), m = window.EndoPrevio ? EndoPrevio.measures() : {};
    if (b.every(has)) dat.push('Boston ' + b.join(' + ') + ' = ' + b.reduce(function (z, x) { return z + (+x || 0); }, 0)); if (m.eggim != null) dat.push('EGGIM ' + m.eggim + '/10');
    o.sec.forEach(function (x) { if (/^bost_|^eg/.test(x.f)) return; var S = secD(x.s), f = S && (S.fields || []).filter(function (z) { return z.id === x.f; })[0]; if (f && s.sections[x.s]) { var t = lab(f, x.v, S); dat.push((x.f === 'kimura' ? 'Kimura-Takemoto' : f.label || x.f) + (t ? ': ' + t : '')); } });
    return { x: o.x, f: o.f, m: m, h: h, dat: dat, mano: o.mano, mas: o.mas || raro, papel: pa };
  });
}
function lineas(e) { return e.h.map(function (x) { return x.t; }); }

// ---------- visor ----------
var V = null, PEND = null;
function fechaL(f) { var a = (f || '').split('-'), M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']; return a.length === 3 ? +a[2] + ' de ' + M[a[1] - 1] + ' de ' + a[0] : ''; }
function hace(f) { var d = Math.round((Date.now() - Date.parse(f + 'T12:00:00')) / 864e5); if (isNaN(d) || d < 1) return d < 0 ? '' : 'hoy'; if (d < 60) return 'hace ' + d + (d === 1 ? ' día' : ' días'); var m = Math.round(d / 30.44); if (m < 24) return 'hace ' + m + ' meses'; var a = Math.floor(m / 12); m = m % 12; return 'hace ' + a + ' años' + (m ? ' y ' + m + (m === 1 ? ' mes' : ' meses') : ''); }
function cerrar() { if (!V) return; var v = V; V = null; if (v.fin) v.fin(); document.removeEventListener('keydown', v.esc, true); v.ov.remove(); document.documentElement.classList.remove('vivo-on'); if (/^#v1\d/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } if (v.foco && v.foco.isConnected) v.foco.focus(); }
function mapa(E, k) { return MF.preview(k, E.h.filter(function (x) { return x.k === k; }).map(function (x) { return { uid: x.uid, sec: x.s, fid: x.d, v: x.v, n: x.n, label: x.t, mp: x.p ? { r: x.r, x: x.p[0], y: x.p[1] } : undefined }; }), {}, { all: true }); }
function ver(dig, o) {
  o = o || {}; cerrar(); var E = abre(dig), mal = typeof E === 'string', ov = mk('div', 'vivo'), bx = mk('div', 'vivbx'); if (!mal) try { E = arma(E); } catch (e) { console.error('informe vivo', e); mal = true; E = 'nuevo'; }
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Informe vivo'); ov.tabIndex = -1; ov.setAttribute('data-libre', ''); ov.appendChild(bx); // data-libre: se ve aunque la app esté con clave (acceso.js); no trae datos de este equipo
  var hd = mk('header', 'vivhd'), x = btn('vivx', '×', cerrar); x.setAttribute('aria-label', 'Cerrar'); hd.appendChild(mk('span', 'vivlg', 'EndoInforme')); hd.appendChild(x); bx.appendChild(hd); V = { ov: ov, foco: document.activeElement };
  V.esc = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(); } else if (e.key === 'Tab') { var F = Array.prototype.filter.call(ov.querySelectorAll('button,[tabindex="0"],summary'), function (z) { return z.offsetParent || z.ownerSVGElement; }), i = F.indexOf(document.activeElement); if (F.length && (e.shiftKey ? i <= 0 : i === F.length - 1 || i < 0)) { e.preventDefault(); e.stopPropagation(); F[e.shiftKey ? F.length - 1 : 0].focus(); } } };
  if (mal) {
    bx.appendChild(mk('h2', null, E === 'nuevo' ? 'Este código es de una versión más nueva' : 'El código llegó incompleto')); bx.appendChild(mk('p', 'vivp', E === 'nuevo' ? 'Actualiza la app (cierra esta página y vuelve a abrirla con internet) y léelo de nuevo.' : 'Acerca la cámara, que se vea el código entero y con luz pareja, y vuelve a leerlo. El informe en papel sigue siendo el válido.'));
  } else {
    bx.appendChild(mk('h2', null, TIT[E.x])); var p = mk('p', 'vivf'); p.appendChild(mk('b', null, fechaL(E.f))); var hc = hace(E.f); if (hc) p.appendChild(mk('span', null, hc)); bx.appendChild(p);
    var ms = mk('div', 'vivms' + (E.x === 'ambos' ? ' dos' : '')), ks = E.x === 'ambos' ? ['eda', 'colono'] : [E.x]; ks.forEach(function (k) { var d = mk('div', 'vivm'); d.dataset.k = k; d.innerHTML = mapa(E, k); ms.appendChild(d); }); bx.appendChild(ms);
    Array.prototype.forEach.call(ms.querySelectorAll('.mreg'), function (g) { g.removeAttribute('tabindex'); g.removeAttribute('role'); var t = g.querySelector('title'); if (t) t.remove(); }); Array.prototype.forEach.call(ms.querySelectorAll('.mmk title'), function (t) { t.textContent = t.textContent.replace(/ · clic:.*/, ''); }); Array.prototype.forEach.call(ms.querySelectorAll('.mmk'), function (g) { g.setAttribute('aria-label', String(g.getAttribute('aria-label')).replace(/^Ir a /, 'Hallazgo: ')); });
    if (E.dat.length) { var dd = mk('div', 'vivd'); E.dat.forEach(function (t) { dd.appendChild(mk('span', null, t)); }); bx.appendChild(dd); }
    var ol = mk('ol', 'vivl'); E.h.forEach(function (h) {
      var li = mk('li'), b = btn('vivi', '', function () { elige(li.classList.contains('on') ? null : h.uid); }); b.appendChild(mk('i', null, h.n)); var s = mk('span'); s.appendChild(mk('b', null, h.t)); b.appendChild(s); b.setAttribute('aria-expanded', 'false'); li.dataset.uid = h.uid; li.appendChild(b);
      var q = mk('div', 'vivq'), qi = mk('div'); h.det.forEach(function (c) { var z = mk('span'); z.appendChild(mk('small', null, c.l)); if (c.t) z.appendChild(document.createTextNode(c.t)); qi.appendChild(z); }); q.appendChild(qi); li.appendChild(q); ol.appendChild(li);
    }); if (!E.h.length) ol.appendChild(mk('li', 'vivn', E.mano || E.mas ? 'El código no trae hallazgos marcados: mira la conclusión en el papel.' : 'Examen sin hallazgos.')); bx.appendChild(ol);
    if (E.mano || E.mas) bx.appendChild(mk('p', 'vivp av', E.mano ? 'Este informe tiene frases escritas a mano, que no viajan en el código: míralas en el papel.' : 'El papel dice algo más que el código: textos escritos a mano u otros datos. Míralo ahí.'));
    bx.appendChild(mk('p', 'vivp', 'El informe válido es el del papel, con sus frascos y recomendaciones. Este código no trae nombre ni RUT: confirma que sea de tu paciente.'));
    var ft = mk('footer', 'vivft'); 
    if (!o.hoja) ft.appendChild(btn('btn primary', 'Traer al informe de hoy', function () { trae(E); })); ft.appendChild(btn('btn', 'Copiar enlace', function () { var u = base() + '#v1' + dig, ya = function () { toast('Enlace copiado: pégalo en el computador, en «Pegar informe anterior»', 5200); }, no = function () { var t = mk('textarea'); t.value = u; t.style.cssText = 'position:fixed;left:-99px;top:0'; ov.appendChild(t); t.select(); try { if (document.execCommand('copy')) ya(); else throw 0; } catch (e) { toast('No se pudo copiar el enlace'); } t.remove(); }; try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ya, no); else no(); } catch (e) { no(); } })); bx.appendChild(ft);
    ms.addEventListener('click', function (e) { var g = e.target.closest('.mmk'); if (g) elige(g.getAttribute('data-uid')); }); ms.addEventListener('keydown', function (e) { var g = e.target.closest && e.target.closest('.mmk'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); elige(g.getAttribute('data-uid')); } });
  }
  function elige(u) { Array.prototype.forEach.call(ov.querySelectorAll('.vivl li'), function (l) { var si = l.dataset.uid === u; l.classList.toggle('on', si); var b = l.querySelector('button'); if (b) b.setAttribute('aria-expanded', si); if (si) l.scrollIntoView({ block: 'nearest', behavior: U.mov && U.mov.quieto() ? 'auto' : 'smooth' }); }); Array.prototype.forEach.call(ov.querySelectorAll('.mmk'), function (g) { g.classList.toggle('on', g.getAttribute('data-uid') === u); g.classList.toggle('no', !!u && g.getAttribute('data-uid') !== u); }); }
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) cerrar(); }); document.addEventListener('keydown', V.esc, true); document.documentElement.classList.add('vivo-on'); document.body.appendChild(ov); ov.focus({ preventScroll: true });
  if (!mal) vuela(ov, dig); return E;
}
// los cuadros del código se sueltan y dibujan el órgano, siguiendo el camino del endoscopio; una vez y un segundo
function vuela(ov, dig) {
  var ms = ov.querySelector('.vivms'), W = ms.clientWidth, H = ms.clientHeight, q; if (!W || !ms.animate || (U.mov && U.mov.quieto())) return; q = EndoQR.matriz([{ t: base() + '#v1' }, { n: dig }]); if (!q) return;
  var c = mk('canvas', 'vivcv'), r = Math.min(2, window.devicePixelRatio || 1), g = c.getContext('2d'); c.width = W * r; c.height = H * r; ms.appendChild(c); ms.classList.add('arma'); g.scale(r, r);
  var L = Math.min(W, H) * .56, u = L / q.n, x0 = (W - L) / 2, y0 = (H - L) / 2, P = [], C = [], o0 = ms.getBoundingClientRect();
  q.f.forEach(function (f, y) { for (var x = 0; x < f.length; x++) if (f.charAt(x) === '1') C.push([x0 + x * u, y0 + y * u]); });
  Array.prototype.forEach.call(ms.querySelectorAll('.vivm'), function (d) { var s = d.querySelector('svg'), m = s.getScreenCTM(), R0 = MF.caminoVisto(d.dataset.k); if (!m) return; R0.forEach(function (p) { P.push([m.a * p[0] + m.c * p[1] + m.e - o0.left, m.b * p[0] + m.d * p[1] + m.f - o0.top, m.a * p[2]]); }); });
  if (!P.length) { c.remove(); ms.classList.remove('arma'); return; }
  // al azar pero siempre igual: cada cuadro toma un sitio del camino, a los lados según el grosor del órgano
  var Z = C.map(function (a, i) { var z = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, w = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1, j = Math.floor(z * (P.length - 1)), p = P[j], n = P[Math.min(P.length - 1, j + 3)], l = P[Math.max(0, j - 3)], dx = n[0] - l[0], dy = n[1] - l[1], h = Math.hypot(dx, dy) || 1, k = (w - .5) * 1.8 * p[2]; return { a: a, b: [p[0] - dy / h * k, p[1] + dx / h * k], t: z }; });
  var t0 = 0, vivo = true, paso = function (t) {
    if (!vivo) return; t0 = t0 || t; var e = t - t0; g.clearRect(0, 0, W, H);
    Z.forEach(function (z) { var k = Math.max(0, Math.min(1, (e - 170 - z.t * 430) / 430)); k = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; var s = u * (1 + k * .12), al = e > 1010 ? Math.max(0, 1 - (e - 1010) / 260) : 1; g.globalAlpha = al; g.fillStyle = k < .02 ? TIN[0] : 'rgb(' + Math.round(TIN[1][0] + (222 - TIN[1][0]) * k) + ',' + Math.round(TIN[1][1] + (120 - TIN[1][1]) * k) + ',' + Math.round(TIN[1][2] + (112 - TIN[1][2]) * k) + ')'; g.fillRect(z.a[0] + (z.b[0] - z.a[0]) * k, z.a[1] + (z.b[1] - z.a[1]) * k - Math.sin(k * Math.PI) * 10, s, s); });
    if (e > 900) ms.classList.add('listo'); if (e < 1290) requestAnimationFrame(paso); else fin();
  }, osc = document.documentElement.getAttribute('data-theme') === 'dark', TIN = osc ? ['rgb(232,240,244)', [232, 240, 244]] : ['rgb(24,32,42)', [24, 32, 42]];
  var fin = function () { if (!vivo) return; vivo = false; c.remove(); ms.classList.remove('arma'); ms.classList.add('listo'); }; V.fin = fin; ov.addEventListener('pointerdown', fin, { once: true }); requestAnimationFrame(paso); setTimeout(fin, 2200);
  Array.prototype.forEach.call(ms.querySelectorAll('.mmk'), function (m, i) { m.style.setProperty('--i', i); });
}
// examen anterior exacto: barra «Examen anterior» (previo.js) y marcas punteadas en el mapa
function trae(E) {
  if (!window.EndoPrevio) return; var e = { f: E.f, x: E.x, m: E.m, c: lineas(E), src: 'código', h: E.h.map(function (h) { return { s: h.s, d: h.d, r: h.r, t: h.t, p: h.p || undefined }; }) };
  cerrar(); if (document.documentElement.classList.contains('acc-locked')) { PEND = e; aviso(e); return; } pone(e);
}
function aviso(e) { var a = document.querySelector('.vivpd'); if (a) a.remove(); a = mk('div', 'vivpd'); a.setAttribute('data-libre', ''); a.setAttribute('role', 'status'); a.appendChild(mk('span', null, (TIT[e.x] || 'Examen') + ' del ' + fechaL(e.f) + ': entra y queda como examen anterior')); a.appendChild(btn('', 'Olvidar', function () { PEND = null; a.remove(); })); document.body.appendChild(a); }
function pone(e) {
  var casa = document.querySelector('#home:not(.out)'), s = U.state(), otro = e.x !== 'ambos' && s.exam !== 'ambos' && s.exam !== e.x; if (casa) try { if (!MF.finds().length && otro) U.loadNormal(e.x); U.hideHome(); } catch (x) { }
  EndoPrevio.trae(e); toast((TIT[e.x] || 'Examen') + ' del ' + fechaL(e.f) + ': quedó como examen anterior' + (e.h.length ? ', con sus marcas punteadas en el mapa' : ''), 5600);
}
document.addEventListener('endo:desbloqueo', function () { var a = document.querySelector('.vivpd'); if (a) a.remove(); if (PEND) { var e = PEND; setTimeout(function () { if (!document.documentElement.classList.contains('acc-locked')) { PEND = null; pone(e); } }, 420); } });

// ---------- llega por la dirección ----------
function deTexto(t) { var m = /#v1(\d{14,})/.exec(String(t || '').replace(/\s+/g, '')); return m ? m[1] : ''; }
function mira() { var d = /^#v1(\d+)$/.exec(location.hash); if (d) ver(d[1]); }
window.addEventListener('hashchange', mira);
if (/^#v1\d/.test(location.hash)) setTimeout(mira, 0);
window.EndoVivo = { ver: ver, codigo: codigo, abre: abre, arma: arma, deTexto: deTexto, trae: trae, sync: sync, cerrar: cerrar, _t: T };
