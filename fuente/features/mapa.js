// Mapa anatómico interactivo (barra lateral) + clic en una frase de la hoja → abre su hallazgo
// Usa window.EndoUI.mapa (expuesto en core.js). No toca el texto clínico: solo navega y preselecciona la ubicación.
var UI = window.EndoUI, M = UI && UI.mapa;
if (!M) throw new Error('EndoUI.mapa no disponible');
var SVGNS = 'http://www.w3.org/2000/svg';
var reduced = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var st = function () { return UI.state(); };

// ---------- regiones ----------
// Anatomía dibujada una sola vez (órganos con volumen) y dividida en regiones con zonas de recorte.
// sec: sección del informe · org: órgano que recorta la zona · z: polígono de la zona · m: posición del marcador ·
// s/l: rótulo corto y su posición [x, y, anclaje] (solo en el mapa grande) · pref/re: ubicación preferida / reconocida
var GEO = {
  eso: { d: 'M51 2 C51 24 52 44 56.5 64', w: 9 },
  sto: { d: 'M52.5 63 C47 54 31 52 24 62 C17 72 18.5 91 24 105 C30 121 43 130 59 129 C75 128 88 119 95.5 106 L100 104.4 L99 95.6 C90 99 78 103.5 68 103 C60 102.5 58 96 59 88 C60 79 61.5 71 61 63 Z' },
  duo: { d: 'M100 100 C106 93 115 95 116 106 C117 119 116 129 108 138 C102 144 92 144 85 140', w: 9 },
  bulb: { d: 'M101.5 99 C105 95.5 110 95.5 113 99.5', w: 12 },
  col: { d: 'M29 110 L29 38 C29 33 33 29 40 29 C52 29 58 38 70 38 C84 38 92 17 102 17 C107 17 110 21 110 29 L110 90 C110 104 98 101 88 104 C77 107.5 80 119 68 122.5 C67.6 130 67.5 138 67.4 145', w: 13 },
  cec: { d: 'M29 104 L29 114', w: 19 },
  app: { d: 'M33 121 C37 128 36 134 31.5 138.5', w: 3.4 },
  ile: { d: 'M54 99 C48 98 44 101 38 105.5', w: 6.5 }
};
var EDA = [
  { id: 'eso_sup', sec: 'esofago', org: 'eso', z: '0,0 130,0 130,22 0,22', name: 'Esófago, tercio superior', s: 'Tercio superior', l: [43, 13, 'end'], m: [51, 12], pref: ['tercio superior', 'tercio superior del esófago'], re: /superior/ },
  { id: 'eso_med', sec: 'esofago', org: 'eso', z: '0,22 130,22 130,43 0,43', name: 'Esófago, tercio medio', s: 'Tercio medio', l: [43, 34, 'end'], m: [51.5, 33], pref: ['tercio medio', 'tercio medio del esófago'], re: /medio/ },
  { id: 'eso_inf', sec: 'esofago', org: 'eso', z: '0,43 130,43 130,56 0,56', name: 'Esófago, tercio inferior', s: 'Tercio inferior', l: [44, 50, 'end'], m: [53, 49.5], pref: ['tercio inferior', 'tercio inferior del esófago'], re: /inferior/ },
  { id: 'ueg', sec: 'esofago', org: 'eso', z: '0,56 130,56 130,70 0,70', name: 'Unión esofagogástrica', s: 'UEG', l: [66, 59, 'start'], m: [55.6, 59.5], pref: ['unión esofagogástrica'], re: /uni[oó]n|ueg|cardias|esofagog/ },
  { id: 'fondo', sec: 'estomago', org: 'sto', z: '0,0 130,0 130,70 0,70', name: 'Fondo gástrico', s: 'Fondo', l: [19, 63, 'end'], m: [37, 63], pref: ['fondo gástrico (fórnix)', 'fondo gástrico', 'fondo'], re: /fondo|f[oó]rnix|cardias|retrovisi/ },
  { id: 'cuerpo', sec: 'estomago', org: 'sto', z: '0,70 70,70 58,96 46,150 0,150', name: 'Cuerpo gástrico', s: 'Cuerpo', l: [15, 92, 'end'], m: [33, 92], pref: ['cuerpo gástrico', 'cuerpo', 'tercio medio del cuerpo'], re: /cuerpo|curvatura|pared/ },
  { id: 'angulo', sec: 'estomago', org: 'sto', z: '58,96 70,70 74,70 74,150 46,150', name: 'Ángulo (incisura)', s: 'Ángulo', l: [60, 139, 'middle'], m: [61, 116], pref: ['ángulo (incisura angularis)', 'ángulo', 'incisura'], re: /[aá]ngulo|incisura/ },
  { id: 'antro', sec: 'estomago', org: 'sto', z: '74,60 97.6,60 97.6,150 74,150', name: 'Antro', s: 'Antro', l: [88, 128, 'middle'], m: [84, 111], pref: ['antro', 'antro gástrico', 'región prepilórica'], re: /antr|prepil/ },
  { id: 'piloro', sec: 'piloro', org: 'pil', name: 'Píloro', s: 'Píloro', l: [94, 89, 'end'], m: [100, 100], pref: ['píloro', 'canal pilórico'], re: /p[ií]lor/ },
  { id: 'bulbo', sec: 'duodeno', org: 'duo', z: '101.2,0 130,0 130,107 101.2,107', name: 'Bulbo duodenal', s: 'Bulbo', l: [109, 88, 'middle'], m: [109, 98], pref: ['bulbo duodenal', 'bulbo', 'bulbo cara anterior'], re: /bulbo/ },
  { id: 'd2', sec: 'duodeno', org: 'duo', z: '60,107 130,107 130,150 60,150', name: 'Segunda porción duodenal', s: 'Segunda porción', l: [123, 121, 'start'], m: [116, 120], pref: ['segunda porción', 'segunda porción duodenal'], re: /segunda|papila|rodilla|tercera|porci/ }
];
var COL = [
  { id: 'ileon', sec: 'ileon', org: 'ile', name: 'Íleon terminal', s: 'Íleon', l: [57, 95, 'start'], m: [49, 99], pref: ['íleon terminal'], re: /./ },
  { id: 'ciego', sec: 'colon', org: 'col', z: '0,100 46,100 46,150 0,150', name: 'Ciego', s: 'Ciego', l: [15, 125, 'end'], m: [29, 111], pref: ['ciego'], re: /ciego|cecal|apendic|ileocecal/ },
  { id: 'asc', sec: 'colon', org: 'col', z: '0,36 46,36 46,100 0,100', name: 'Colon ascendente', s: 'Ascendente', l: [18, 68, 'end'], m: [29, 68], pref: ['colon ascendente'], re: /ascend/ },
  { id: 'hep', sec: 'colon', org: 'col', z: '0,0 50,0 50,36 0,36', name: 'Ángulo hepático', s: 'Á. hepático', l: [30, 24, 'end'], m: [33, 32], pref: ['ángulo hepático'], re: /hep[aá]t/ },
  { id: 'transv', sec: 'colon', org: 'col', z: '50,0 96,0 96,70 50,70', name: 'Colon transverso', s: 'Transverso', l: [72, 50, 'middle'], m: [70, 38], pref: ['colon transverso'], re: /transv/ },
  { id: 'espl', sec: 'colon', org: 'col', z: '96,0 130,0 130,34 96,34', name: 'Ángulo esplénico', s: 'Á. esplénico', l: [114, 10, 'start'], m: [106, 20], pref: ['ángulo esplénico'], re: /espl/ },
  { id: 'desc', sec: 'colon', org: 'col', z: '96,34 130,34 130,96 96,96', name: 'Colon descendente', s: 'Descendente', l: [121, 64, 'start'], m: [110, 63], pref: ['colon descendente'], re: /descend|izquierdo/ },
  { id: 'sigma', sec: 'colon', org: 'col', z: '50,96 130,96 130,150 80,150 80,120.5 50,120.5', name: 'Colon sigmoides', s: 'Sigmoides', l: [100, 118, 'start'], m: [88, 104], pref: ['colon sigmoides'], re: /sigm/ },
  { id: 'recto', sec: 'recto', org: 'col', z: '50,120.5 80,120.5 80,150 50,150', name: 'Recto', s: 'Recto', l: [79, 140, 'start'], m: [67.4, 131], pref: ['recto'], re: /./ }
];
var DEFREG = { esofago: 'eso_inf', estomago: 'cuerpo', piloro: 'piloro', duodeno: 'bulbo', ileon: 'ileon', colon: 'transv', recto: 'recto' };
var ALL = EDA.concat(COL), BYID = {}; ALL.forEach(function (r) { BYID[r.id] = r; });
function examList() { var e = st().exam; return e === 'eda' ? ['eda'] : e === 'colono' ? ['colono'] : ['eda', 'colono']; }

// ubicación (texto) → región dentro de la sección
function locOf(def, fi) {
  var fl = (def.fields || []).filter(function (f) { return (f.type === 'loc' || f.type === 'locs') && f.id !== 'hasta'; });
  for (var i = 0; i < fl.length; i++) { var v = fi.v[fl[i].id]; v = Array.isArray(v) ? v[0] : v; if (v) return String(v); }
  return '';
}
// hallazgos sin campo de ubicación: la región se expresa en un campo de opciones (distribución, extensión, tipo)
var REGOPT = { eso_sup: ['tercio superior'], eso_med: ['tercio medio', 'tercios medio e inferior'], eso_inf: ['tercio inferior'], fondo: ['fúndica', 'fondo'], cuerpo: ['corporal', 'cuerpo'], antro: ['antral', 'antro'], bulbo: ['bulbar', 'bulbo'], d2: ['postbulbar', 'segunda porción'] };
var REGFLD = ['distr', 'ext', 'tipo', 'segs']; // segs (Crohn por segmentos): no se toma del mapa → aviso
function optVals(f) { return (f.options || []).map(function (o) { return typeof o === 'object' ? o.v : o; }); }
function regOpt(def, r) {
  var want = REGOPT[r.id]; if (!want) return null;
  var flds = (def.fields || []).filter(function (f) { return REGFLD.indexOf(f.id) >= 0 && (f.type === 'chips' || f.type === 'select'); });
  for (var i = 0; i < flds.length; i++) { var ov = optVals(flds[i]); for (var j = 0; j < want.length; j++) if (ov.indexOf(want[j]) >= 0) return { f: flds[i], val: want[j] }; }
  return null;
}
var FIJA = { eso_inlet_patch: 'eso_sup' }; // sin campo de ubicación, pero siempre va en el mismo lugar
// ---------- extensión: lo que no es un punto sino un tramo (v1.2.79) ----------
// Colitis ulcerosa: desde el recto hasta el límite proximal. Crohn: los segmentos con compromiso del SES-CD. Kimura-Takemoto y EGGIM: territorios del estómago.
// Son esquemas de lo que ya dice el informe, no una medición del área.
var ORDCOL = ['recto', 'sigma', 'desc', 'espl', 'transv', 'hep', 'asc', 'ciego'];
var HASTACU = { 'recto inferior': 'recto', 'recto medio': 'recto', 'recto superior': 'recto', 'unión rectosigmoidea': 'recto', 'colon sigmoides': 'sigma', 'colon descendente': 'desc', 'ángulo esplénico': 'espl', 'colon transverso': 'transv', 'ángulo hepático': 'hep', 'colon ascendente': 'asc', 'ciego': 'ciego' };
var SEGCD = { 'íleon': ['ileon'], 'colon derecho': ['ciego', 'asc'], 'colon transverso': ['hep', 'transv', 'espl'], 'colon izquierdo': ['desc', 'sigma'], 'recto': ['recto'] };
function tramo(fi) { // regiones que abarca el hallazgo, de distal a proximal
  var v = fi.v || {};
  if (fi.fid === 'eii_cu') { var i = ORDCOL.indexOf(HASTACU[v.hasta]); return i < 0 ? [] : ORDCOL.slice(v.recto_resp === true && i > 0 && String(v.mayo) !== '0' ? 1 : 0, i + 1); }
  if (fi.fid === 'eii_crohn') return [].concat.apply([], (v.segs || []).filter(function (s) { return (v.noexpl || []).indexOf(s) < 0; }).map(function (s) { return SEGCD[s] || []; }));
  return [];
}
var KW = { 'C-1': [18, 4], 'C-2': [36, 8], 'C-3': [54, 11], 'O-1': [66, 16], 'O-2': [70, 23], 'O-3': [70, 33] }; // largo y medio ancho de la banda sobre la curvatura menor
var CMENOR = 'M99 95.6 C90 99 78 103.5 68 103 C60 102.5 58 96 59 88 C60 79 61.5 71 61 63', CMAYOR = 'M100 104.4 L95.5 106 C88 119 75 128 59 129 C43 130 30 121 24 105 C18.5 91 17 72 24 62 C31 52 47 54 52.5 63';
function kimuraD(k, u) { // en el dibujo de siempre (también en la Línea de vida)
  var w = KW[k]; return w ? '<g class="lvk" clip-path="url(#cs' + u + ')"><g clip-path="url(#zantro' + u + ')"><path d="' + GEO.sto.d + '"/></g><path class="b" d="' + CMENOR + '" stroke-width="' + w[1] * 2 + '" stroke-dasharray="' + (w[0] + 14) + ' 200"/></g>' : '';
}
function zonaDe(x, y) { return y < 70 ? 'fondo' : x >= 74 ? 'antro' : x + (y - 70) * 12 / 26 >= 70 ? 'angulo' : 'cuerpo'; }
// curvatura muestreada y repartida por zona, en las coordenadas del dibujo que se está viendo
function curva(d, T3, hasta) {
  var o = [], P = samp(d, 2.5); for (var i = 0; i < P.length && (hasta == null || P[i].s <= hasta); i++) { var z = zonaDe(P[i].x, P[i].y), q = T3 ? T3.de(z, 130 - P[i].x, P[i].y) : [P[i].x, P[i].y]; o.push([q[0], q[1], z]); }
  return o;
}
var EGZ = { eg_ame: [0, 'antro'], eg_ama: [1, 'antro'], eg_inc: [0, 'angulo'], eg_cme: [0, 'cuerpo'], eg_cma: [1, 'cuerpo'] };
function estomagoV() { // solo si hay estómago que describir y el examen lo incluye
  var s = st().sections.estomago; if (!s || SRC || examList().indexOf('eda') < 0) return null;
  return (s.findings || []).some(function (f) { return f.fid === 'est_bypass' || f.fid === 'est_gastrectomia_total'; }) ? null : s.v || {};
}
function eggimDe(v) { var t = 0; if (!v || !v.eggim_on) return 0; Object.keys(EGZ).forEach(function (k) { t += parseInt(v[k], 10) || 0; }); return t; }
function leyExt(kind) { // lo que se explica con color y no con número
  var v = kind === 'eda' ? estomagoV() : null, L = []; if (!v) return L;
  if (KW[v.kimura]) L.push(['atr', 'Aspecto atrófico: Kimura-Takemoto ' + v.kimura]);
  var e = eggimDe(v); if (e) L.push(['mi', 'Aspecto de metaplasia intestinal: EGGIM ' + e + '/10']);
  return L;
}
// Barrett: la mucosa columnar con el largo del Praga (2.3 unidades por cm desde la unión esofagogástrica)
function barrettV() { var s = st().sections.esofago, f = s && (s.findings || []).filter(function (x) { return x.fid === 'eso_barrett'; })[0], c = f ? parseFloat(f.v.c) || 0 : 0, m = f ? parseFloat(f.v.m) || 0 : 0; return m > 0 || c > 0 ? { c: c, m: Math.max(c, m) } : null; }
function capaBar(u, T3) {
  var b = barrettV(); if (!b) return ''; var id = 'xb' + u, Z = ['eso_sup', 'eso_med', 'eso_inf', 'ueg'];
  var tr = function (cm, w, k) { if (!(cm > 0)) return ''; var y0 = Math.max(4, 59.5 - cm * 2.3), c = samp(GEO.eso.d, 1).filter(function (p) { return p.y >= y0 && p.y <= 59.5; }).map(function (p) { var z = p.y < 22 ? Z[0] : p.y < 43 ? Z[1] : p.y < 56 ? Z[2] : Z[3]; return T3 ? T3.de(z, 130 - p.x, p.y) : [p.x, p.y]; }); return c.length < 2 ? '' : '<path class="' + k + '" d="' + pl(c) + '" stroke-width="' + w + '"/>'; };
  return (T3 ? '<clipPath id="' + id + '"><path d="' + Z.map(T3.zona).join('') + '"/></clipPath>' : '') + '<g class="xba"' + (T3 ? ' clip-path="url(#' + id + ')"' : '') + '>' + tr(b.m, 3.6, 'm') + tr(b.c, T3 ? 9.4 : GEO.eso.w - .9, 'c') + '</g>';
}
function capaExt(kind, u, T3) { return kind === 'eda' ? capaBar(u, T3) + capaEst(kind, u, T3) : ''; }
function capaEst(kind, u, T3) {
  var v = kind === 'eda' ? estomagoV() : null, h = ''; if (!v || !(KW[v.kimura] || eggimDe(v))) return '';
  if (T3) h += '<clipPath id="x3' + u + '"><path d="' + ['fondo', 'cuerpo', 'angulo', 'antro'].map(T3.zona).join('') + '"/></clipPath>';
  var clip = ' clip-path="url(#' + (T3 ? 'x3' : 'cs') + u + ')"';
  if (KW[v.kimura]) h += !T3 ? kimuraD(v.kimura, u) : '<g class="lvk"' + clip + '><path d="' + T3.zona('antro') + '"/><path class="b" d="' + pl(curva(CMENOR, T3, KW[v.kimura][0] + 14)) + '" stroke-width="' + KW[v.kimura][1] * 2 + '"/></g>';
  if (eggimDe(v)) h += '<g class="xmi"' + clip + '>' + Object.keys(EGZ).map(function (k) {
    var n = parseInt(v[k], 10) || 0; if (!n) return ''; var c = curva(EGZ[k][0] ? CMAYOR : CMENOR, T3).filter(function (p) { return p[2] === EGZ[k][1]; }); if (c.length < 2) return '';
    return '<path class="g' + Math.min(n, 2) + '" d="' + pl(c) + '"/>'; // 1 = focal (puntos), 2 = extensa (banda)
  }).join('') + '</g>';
  return h;
}
function regionFor(secId, fi, dicha) { // dicha: solo si el hallazgo dice dónde está (sin la región habitual del órgano)
  if (fi.reg && BYID[fi.reg] && BYID[fi.reg].sec === secId) return BYID[fi.reg]; // región fija (escalas dictadas: Kimura en antro, Hill en la UEG)
  var def = M.FIND[fi.fid] || {}, loc = M.norm(locOf(def, fi)), tr = tramo(fi);
  if (tr.length) { var en = tr.filter(function (id) { return BYID[id].sec === secId; }); if (fi.mp && en.indexOf(fi.mp.r) >= 0) return BYID[fi.mp.r]; return BYID[en[en.length >> 1] || tr[tr.length - 1]]; } // el número va dentro del tramo comprometido
  if (!loc && FIJA[fi.fid] && BYID[FIJA[fi.fid]].sec === secId) return BYID[FIJA[fi.fid]];
  if (!loc) { // la región donde ese valor es más propio (corporal: cuerpo antes que fondo)
    var rr = ALL.filter(function (r) { return r.sec === secId; }), best = null, bi = 99;
    for (var q = 0; q < rr.length; q++) { var ro = regOpt(def, rr[q]); if (!ro) continue; var k = (REGOPT[rr[q].id] || []).indexOf(fi.v[ro.f.id]); if (k >= 0 && k < bi) { bi = k; best = rr[q]; } }
    if (best) return best;
  }
  var regs = ALL.filter(function (r) { return r.sec === secId; });
  if (loc) for (var i = 0; i < regs.length; i++) { if (regs[i].re.test(loc) || regs[i].re.test(locOf(def, fi).toLowerCase())) return regs[i]; }
  return dicha ? null : BYID[DEFREG[secId]] || regs[0];
}
// marcadores: un punto por hallazgo, numerado como en el informe (#n)
// marcadores: un punto por hallazgo, numerado como en el informe (#n), agrupados sobre su región
var OFF = [[0, 0], [7.5, -4.5], [7.5, 4.5], [-7.5, -4.5], [-7.5, 4.5], [0, 9], [0, -9]];
var SEEN = {}, FIRST = true, SRC = null; // SRC(sid): hallazgos de otra fuente (vista previa de «Dictar examen»)
function findsOf(sid) { if (SRC) return SRC(sid) || []; var ss = st().sections[sid]; return ss ? ss.findings : []; }
function markers(regs) {
  var out = [], per = {};
  regs.forEach(function (r) { per[r.id] = 0; });
  var secs = {}; regs.forEach(function (r) { secs[r.sec] = 1; });
  Object.keys(secs).forEach(function (sid) {
    if (!SRC && !st().sections[sid]) return;
    findsOf(sid).forEach(function (fi) {
      var r = regionFor(sid, fi); if (!r || per[r.id] === undefined) return;
      var k = per[r.id]++, def = M.FIND[fi.fid] || {}, o = OFF[k % OFF.length];
      var n = /\d+/.exec(fi._tag || ''); n = n ? n[0] : '';
      var mp = fi.mp && fi.mp.r === r.id ? fi.mp : null; if (mp) per[r.id]--; // punto exacto que tocó el médico (si no cambió la ubicación)
      out.push({ r: r.id, mp: mp, o: o, uid: fi.uid, fid: fi.fid, v: fi.v, fresh: fi._fresh, x: mp ? mp.x : r.m[0] + o[0], y: mp ? mp.y : r.m[1] + o[1] + Math.floor(k / OFF.length) * 4, n: n, label: fi.label || (def.label || '') + (locOf(def, fi) ? ' · ' + locOf(def, fi) : '') });
    });
  });
  return out;
}
function count(regId) {
  var r = BYID[regId]; if (!SRC && !st().sections[r.sec]) return 0;
  return findsOf(r.sec).filter(function (fi) { return regionFor(r.sec, fi) === r; }).length;
}
// ---------- ilustración (serosa semi-realista) ----------
// La geometría (GEO) no cambia: se muestrea una vez y se derivan contornos, luces, haustras y vasos. Se cachea por tipo.
var SP = null;
function spath() {
  if (!SP) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('width', '0'); s.setAttribute('height', '0');
    s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none';
    SP = document.createElementNS(SVGNS, 'path'); s.appendChild(SP); (document.body || document.documentElement).appendChild(s);
  }
  return SP;
}
function samp(d, step) {
  var el = spath(); el.setAttribute('d', d);
  var L = el.getTotalLength(), n = Math.max(2, Math.ceil(L / step)), out = [];
  for (var i = 0; i <= n; i++) {
    var s = L * i / n, p = el.getPointAtLength(s), a = el.getPointAtLength(Math.max(0, s - 0.7)), b = el.getPointAtLength(Math.min(L, s + 0.7));
    var tx = b.x - a.x, ty = b.y - a.y, q = Math.sqrt(tx * tx + ty * ty) || 1; tx /= q; ty /= q;
    out.push({ x: p.x, y: p.y, tx: tx, ty: ty, nx: -ty, ny: tx, s: s });
  }
  out.L = L; return out;
}
var rnd = function (i) { var x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }; // pseudoaleatorio estable
var f2 = function (v) { return (Math.round(v * 100) / 100).toString(); };
function pl(a) { return 'M' + a.map(function (p) { return f2(p[0]) + ' ' + f2(p[1]); }).join('L'); }
function offs(P, fn) { return pl(P.map(function (p, i) { var o = fn(p, i); return [p.x + p.nx * o, p.y + p.ny * o]; })); }
function near(P, s) { var b = P[0]; for (var i = 1; i < P.length; i++) if (Math.abs(P[i].s - s) < Math.abs(b.s - s)) b = P[i]; return b; }
var SK = function (cls, d, sw, ex) { return '<path class="' + cls + '" d="' + d + '"' + (sw != null ? ' stroke-width="' + f2(sw) + '"' : '') + (ex || '') + '/>'; };
var BIG = ' x="-60" y="-40" width="260" height="240"';
// vaso fino que se ramifica: tronco que se adelgaza y bifurca en el último tercio
function twig(x, y, dx, dy, len, k) {
  var bx = -dy, by = dx, sg = k % 2 ? 1 : -1, c = sg * len * 0.14;
  var mx = x + dx * len * 0.5 + bx * c, my = y + dy * len * 0.5 + by * c;
  var P = function (px, py) { return f2(px) + ' ' + f2(py); };
  var br = function (ang, l, bend) {
    var ca = Math.cos(ang), sa = Math.sin(ang), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca, vx = -uy, vy = ux;
    return 'M' + P(mx, my) + 'Q' + P(mx + ux * l * 0.5 + vx * bend, my + uy * l * 0.5 + vy * bend) + ' ' + P(mx + ux * l, my + uy * l);
  };
  return { t: 'M' + P(x, y) + 'Q' + P(x + dx * len * 0.25 + bx * c * 1.5, y + dy * len * 0.25 + by * c * 1.5) + ' ' + P(mx, my),
    f: br(0.38 * sg, len * 0.5, len * 0.05 * sg) + br(-0.5 * sg, len * 0.38, -len * 0.04 * sg) };
}
// órgano tubular con volumen. o: {haus (período), amp, rect (largo sin haustras al final), ten, vasa, rings, lon}
function organ(key, o, LX, LY) {
  var g = GEO[key], w = g.w, hw = w / 2, P = samp(g.d, 0.7), L = P.L, id = key + '#U#';
  var rect = o.rect || 0;
  var fade = function (s) { if (!rect) return 1; var e = L - rect; return s < e - 6 ? 1 : s > e ? 0 : (e - s) / 6; };
  var bump = o.haus ? function (p) { return (o.amp || 0.9) * Math.pow(Math.abs(Math.sin(Math.PI * p.s / o.haus)), 0.6) * fade(p.s); } : function () { return 0; };
  var lit = function (p) { return p.nx * LX + p.ny * LY; };
  var rim = hw - 0.3;
  var left = P.map(function (p) { var r = rim + bump(p); return [p.x + p.nx * r, p.y + p.ny * r]; });
  var right = P.map(function (p) { var r = rim + bump(p); return [p.x - p.nx * r, p.y - p.ny * r]; }).reverse();
  var poly = pl(left.concat(right)) + 'Z';
  var h = [];
  // máscara = silueta (con sacos haustrales) + extremos redondeados
  h.push('<mask id="m' + id + '" maskUnits="userSpaceOnUse"' + BIG + '><path d="' + poly + '" fill="#fff"/><path d="' + g.d + '" fill="none" stroke="#fff" stroke-width="' + f2(w - 0.6) + '" stroke-linecap="round"/></mask>');
  // contorno suave
  h.push('<path class="s-edge" d="' + poly + '"/>' + SK('s-edgs', g.d, w - 0.1));
  h.push('<g mask="url(#m' + id + ')"><rect class="s-rim"' + BIG + '/>');
  // cuerpo cilíndrico: capas desplazadas hacia la luz y difuminadas (luz que entra en el tejido)
  h.push('<g filter="url(#bL#U#)">' + SK('s-mid', offs(P, function (p) { return lit(p) * w * 0.06; }), w * 0.86) +
    SK('s-core', offs(P, function (p) { return lit(p) * w * 0.14; }), w * 0.5) +
    SK('s-shd', offs(P, function (p) { return -lit(p) * w * 0.44; }), w * 0.2) + '</g>');
  if (o.haus) {
    var cr = [], hl = [];
    for (var k = 1; k * o.haus < L - 1; k++) {
      var p = near(P, k * o.haus); if (fade(p.s) < 0.35) continue;
      var r = rim - 0.1, bw = 1.5 * (k % 2 ? 1 : 0.8);
      var A = [p.x + p.nx * r, p.y + p.ny * r], B = [p.x - p.nx * r, p.y - p.ny * r], C = [p.x + p.tx * bw, p.y + p.ty * bw];
      cr.push('M' + f2(A[0]) + ' ' + f2(A[1]) + 'Q' + f2(C[0]) + ' ' + f2(C[1]) + ' ' + f2(B[0]) + ' ' + f2(B[1]));
      hl.push('M' + f2(A[0] + p.tx) + ' ' + f2(A[1] + p.ty) + 'Q' + f2(C[0] + p.tx) + ' ' + f2(C[1] + p.ty) + ' ' + f2(B[0] + p.tx) + ' ' + f2(B[1] + p.ty));
    }
    h.push('<g filter="url(#bS#U#)">' + SK('s-crease', cr.join('')) + SK('s-fhl', hl.join('')) + '</g>');
  }
  if (o.rings) {
    var rg = [];
    for (var s = o.rings; s < L - 1; s += o.rings) { var q = near(P, s), rr = hw - 0.6; rg.push('M' + f2(q.x + q.nx * rr) + ' ' + f2(q.y + q.ny * rr) + 'Q' + f2(q.x + q.tx * 0.7) + ' ' + f2(q.y + q.ty * 0.7) + ' ' + f2(q.x - q.nx * rr) + ' ' + f2(q.y - q.ny * rr)); }
    h.push('<g filter="url(#bS#U#)">' + SK('s-ring', rg.join('')) + '</g>');
  }
  if (o.lon) h.push('<g filter="url(#bS#U#)">' + SK('s-lon', offs(P, function () { return -w * 0.22; })) + SK('s-lon', offs(P, function () { return w * 0.02; })) + SK('s-lonh', offs(P, function () { return -w * 0.1; })) + SK('s-lon', offs(P, function () { return w * 0.26; })) + '</g>');
  var PT = rect ? P.filter(function (p) { return p.s < L - rect - 2; }) : P;
  if (o.vasa) {
    // arteria marginal en el borde mesentérico y vasos rectos que abrazan la pared
    var mA = [], mV = [], vt = [], vf = [];
    mA.push(offs(PT, function (p) { return rim - 0.5 + bump(p) * 0.6; }));
    mV.push(offs(PT, function (p) { return rim - 1.1 + bump(p) * 0.5; }));
    var j = 0;
    for (var s2 = o.vasa * 0.5; s2 < (PT.length ? PT[PT.length - 1].s : 0) - 1; s2 += o.vasa * (0.7 + rnd(j + w) * 0.6), j++) {
      var v = near(P, s2), sx = v.x + v.nx * (rim - 0.5 + bump(v) * 0.6), sy = v.y + v.ny * (rim - 0.5 + bump(v) * 0.6), ja = (rnd(j * 3 + w) - 0.5) * 0.9;
      var len = w * (0.28 + rnd(j * 7 + w) * 0.3), dx = -v.nx + v.tx * ja, dy = -v.ny + v.ty * ja, qq = Math.sqrt(dx * dx + dy * dy); dx /= qq; dy /= qq;
      var t = twig(sx, sy, dx, dy, len, j); vt.push(t.t); vf.push(t.f);
    }
    h.push('<g class="o-vs">' + SK('v', mV.join('')) + SK('a', mA.join('')) + SK('b', vt.join('')) + SK('c', vf.join('')) + '</g>');
  }
  if (o.ten) h.push('<g filter="url(#bS#U#)">' + SK('s-ten', offs(PT, function (p) { return -w * 0.1; })) + '</g>');
  // brillo especular suave del lado iluminado
  h.push('<g filter="url(#bM#U#)">' + SK('s-hi', offs(P, function (p) { return lit(p) * w * 0.27; }), w * 0.16) + '</g>');
  h.push('</g>');
  return h.join('');
}
// estómago: volumen por sombreado difuso del borde, luz cenital, pliegues insinuados y arcadas vasculares con ramas
function stomach() {
  var d = GEO.sto.d, dO = d.replace(/\s*Z$/, ''), h = [];
  h.push('<path class="s-edge" d="' + dO + '" stroke-width=".9"/>');
  h.push('<path class="o-sto" d="' + d + '" style="fill:url(#gs#U#)"/>');
  h.push('<g clip-path="url(#cs#U#)">' +
    '<path class="s-vig" d="' + dO + '" stroke-width="13" filter="url(#bXL#U#)"/>' +
    '<path class="s-vig2" d="' + dO + '" stroke-width="3.4" filter="url(#bM#U#)"/>' +
    '<g filter="url(#bM#U#)"><path class="s-rug" d="M28 72 C23 87 27 104 38 116"/><path class="s-rug" d="M35 69 C30 86 35 104 48 119"/><path class="s-rug" d="M43 69 C39 85 43 101 57 111 C67 118 80 115 91 105"/><path class="s-rug" d="M51 71 C48 85 51 96 61 105 C71 111 82 109 93 101"/>' +
    '<path class="s-rugh" d="M29.2 72 C24.2 87 28.2 104 39.2 116"/><path class="s-rugh" d="M36.2 69 C31.2 86 36.2 104 49.2 119"/><path class="s-rugh" d="M44.2 69 C40.2 85 44.2 101 58.2 110.5 C68 117 80.5 114 91.5 104"/></g>' +
    '<path class="s-lc" d="M61 63 C61.5 71 60 79 59 88 C58 96 60 102.5 68 103 C78 103.5 90 99 99 95.6" stroke-width="6" filter="url(#bL#U#)"/>' +
    '<ellipse class="s-glow" cx="47" cy="85" rx="11" ry="19" transform="rotate(-24 47 85)" filter="url(#bXL#U#)"/>' +
    '<ellipse class="s-glow" cx="34" cy="64" rx="7" ry="4" transform="rotate(-25 34 64)" filter="url(#bL#U#)"/>' +
    '<ellipse class="s-spec" cx="51.5" cy="78" rx="2.2" ry="7" transform="rotate(-18 51.5 78)" filter="url(#bM#U#)"/>' +
    '<path class="s-bounce" d="M30 116 C40 127 56 131 72 127" stroke-width="3" filter="url(#bL#U#)"/>' +
    '</g>');
  // arcadas: gastroepiploicas (curvatura mayor) y gástricas izquierda/derecha (curvatura menor), con ramas hacia la pared
  var GA = 'M23.2 68.5 C17.6 82 18.6 98 23.6 107.4 C30.4 122.8 43.6 130.9 59 130.4 C75.2 129.7 88.6 120.4 96 107.2';
  var GV = 'M22 69 C16.2 82 17.2 98 22.3 108.2 C29.3 124.4 43.2 132.4 59 131.8 C75.8 131.1 89.8 121.4 97.4 107.8';
  var LA = 'M60.5 65 C60.9 71.8 59.4 79.6 58.6 88 C57.8 96.3 60.4 103.1 67.9 103.5 C77.9 103.9 89.8 99.8 98.9 96.5';
  var tr = [], fk = [];
  [[GA, -1, 5.6, 66], [LA, 1, 6, 64.5]].forEach(function (A) {
    var P = samp(A[0], 0.8), j = 0;
    for (var s = 2.2; s < P.L - 1.5; s += A[2] * (0.65 + rnd(j * 5 + A[2]) * 0.7), j++) {
      var p = near(P, s), sg = A[1], len = (6 + rnd(j * 11 + A[2]) * 6.5) * (A[1] > 0 ? 0.8 : 1), ja = (rnd(j * 13 + A[2]) - 0.5) * 0.8;
      var dx = p.nx * sg + p.tx * ja, dy = p.ny * sg + p.ty * ja, q = Math.sqrt(dx * dx + dy * dy);
      var t = twig(p.x, p.y, dx / q, dy / q, len, j); tr.push(t.t); fk.push(t.f);
    }
  });
  h.push('<g class="o-vs">' + SK('v', GV) + SK('a', GA) + SK('a', LA) +
    '<g clip-path="url(#cs#U#)">' + SK('b', tr.join('')) + SK('c', fk.join('')) + '</g></g>');
  h.push('<path class="s-out" d="' + d.replace(/\s*Z$/, '') + '"/>');

  return h.join('');
}
var NID = 0, ACACHE = {};
function anatomy(kind, u) {
  if (!ACACHE[kind]) {
    var G = GEO, p = [], LX = kind === 'eda' ? 0.55 : -0.55, LY = -0.83;
    if (kind === 'eda') {
      p.push(stomach());
      // esófago sobre el estómago, con el extremo distal fundido en el cardias
      p.push('<linearGradient id="fe#U#" gradientUnits="userSpaceOnUse" x1="0" y1="63.2" x2="0" y2="69.5"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
        '<mask id="mf#U#" maskUnits="userSpaceOnUse"' + BIG + '><rect' + BIG + ' fill="url(#fe#U#)"/></mask>');
      p.push('<g mask="url(#mf#U#)">' + organ('eso', { lon: 1 }, LX, LY) + '</g>');
      p.push('<path class="o-z" d="M51.2 58.6 l1.5 -1.2 l1.5 1.2 l1.5 -1.2 l1.5 1.2 l1.5 -1.2"/>');
      p.push(organ('duo', { rings: 2.3 }, LX, LY));
      p.push(organ('bulb', {}, LX, LY));
      p.push('<g filter="url(#bS#U#)"><ellipse class="o-pil" cx="100" cy="100" rx="2.4" ry="5.6"/></g><ellipse class="o-pilr" cx="100" cy="100" rx="2.4" ry="5.6"/><ellipse class="o-pilh" cx="100.6" cy="98.2" rx=".7" ry="2.3" filter="url(#bS#U#)"/>');
      p.push('<circle class="o-pap" cx="112.4" cy="119" r="1.2"/>');
    } else {
      p.push(organ('ile', { rings: 1.9, vasa: 3.6 }, LX, LY));
      p.push(organ('app', {}, LX, LY));
      p.push(organ('cec', { haus: 7, amp: 1.2 }, LX, LY));
      p.push(organ('col', { haus: 6, amp: 1, rect: 21, ten: 1, vasa: 4.4 }, LX, LY));
    }
    ACACHE[kind] = p.join('');
  }
  return ACACHE[kind].split('#U#').join(String(u));
}
// forma de la región para el realce (recortada a su zona)
function overlay(r, u) {
  var G = GEO;
  if (r.org === 'sto') return '<path class="r-ov f" d="' + G.sto.d + '"/>';
  if (r.org === 'pil') return '<ellipse class="r-ov f" cx="100" cy="100" rx="3.6" ry="6.4"/>';
  var gs = r.org === 'col' ? [G.col, G.cec, G.app] : r.org === 'duo' ? [G.duo, G.bulb] : [G[r.org]];
  return gs.map(function (g) { return '<path class="r-ov" d="' + g.d + '" stroke-width="' + (g.w + 2) + '"/>'; }).join('') + '<path class="r-hit" d="' + gs[0].d + '"/>';
}
// Dibujo con relieve (mapa-arte.js): dónde va el número de cada lesión para no taparla ni pisar rótulos, otros números o el órgano
function ubicar(kind, mks, regs, V, f, big) {
  var A = window.EndoArte, R = 4.2 * f, oc = [], x0 = V[0] + R + .5, y0 = V[1] + R + .5, x1 = V[0] + V[2] - R - .5, y1 = V[1] + V[3] - R - .5, FL = kind === 'eda', T3 = kind.slice(-1) === '3' ? window.EndoMapa3D : null;
  if (big && f === 1) regs.forEach(function (r) { var w = r.s.length * 2.7, l = T3 ? T3.L[r.id] : r.l, a = FL ? 130 - l[0] : l[0], an = l[2], iz = an === 'middle' ? a - w / 2 : (an === 'end') !== FL ? a - w : a; oc.push([iz - 1, l[1] - 5, iz + w + 1, l[1] + 1.6]); });
  mks.forEach(function (m) { if (!m.les.length) { m.nx = m.x; m.ny = m.y; oc.push([m.x - R, m.y - R, m.x + R, m.y + R]); } });
  mks.forEach(function (m) {
    if (!m.les.length) return; var l = m.les[0], q = A.radio(l), mj = 1e9, i = l.t === 'pediculado' ? q * .35 : 0; m.x = l.x + i; m.y = l.y + i; m.q = q;
    for (var d = q + R + 1.6 * f; d < q + 34; d += 1.6 * f) for (var a = 0; a < 24; a++) {
      var x = m.x + Math.cos(a * .2618) * d, y = m.y + Math.sin(a * .2618) * d; if (x < x0 || y < y0 || x > x1 || y > y1) continue;
      var c = d * 1.5; for (var b = 0; b < 9; b++) if (A.sd(kind, x + (b ? Math.cos(b * .785) * R : 0), y + (b ? Math.sin(b * .785) * R : 0)) > -1) c += f < 1 ? .8 : 4;
      oc.forEach(function (o) { if (x > o[0] - R && x < o[2] + R && y > o[1] - R && y < o[3] + R) c += 120; for (var t = .25; t < 1; t += .15) { var tx = m.x + (x - m.x) * t, ty = m.y + (y - m.y) * t; if (tx > o[0] && tx < o[2] && ty > o[1] && ty < o[3]) { c += 40; break; } } });
      mks.forEach(function (n) { n.les.forEach(function (o) { if (Math.hypot(o.x - x, o.y - y) < A.radio(o) + R + .6) c += 90; }); }); if (c < mj) { mj = c; m.nx = x; m.ny = y; }
    }
    if (mj === 1e9) { m.nx = m.x; m.ny = m.y; } oc.push([m.nx - R, m.ny - R, m.nx + R, m.ny + R]);
  });
}
// fig: figura fija del informe impreso (sin interacción); fig.lab(uid) = número o letra de la leyenda · z: caja de acercamiento
function svgFor(kind, big, fig, z) {
  var regs = kind === 'eda' ? EDA : COL, u = ++NID, label = kind === 'eda' ? 'Mapa EDA' : 'Mapa colon';
  var vb = big ? (kind === 'eda' ? '-35 -2 170 154' : '-13 -2 168 154') : '0 0 130 150';
  var AR = window.EndoArte && !(SRC && SRC.clasico) && window.EndoArte.estilo() !== 'clasico' ? window.EndoArte : null;
  var T3 = AR && AR.estilo() === 'transparente' ? window.EndoMapa3D : null; if (T3 && SRC && SRC.capa !== undefined) AR = T3 = null; // «Línea de vida» dibuja sobre el órgano de siempre
  if (AR && big) vb = (T3 ? T3.VB : VBX)[kind].join(' ');
  if (T3 && big && !fig && !SRC && kind === 'eda' && examList().length > 1) vb = '-49 -4 204 158'; // los dos exámenes: paneles iguales y misma escala
  if (T3 && fig && kind !== 'eda') vb = '-29 -4 188 158'; // en el informe los rótulos van sin conteo: menos margen, dibujo más grande
  if (T3 && !big) vb = kind === 'eda' ? '8 -4 114 156' : '-2 -4 132 156';
  var es = AR ? AR.estilo() : '', V = (z || vb.split(' ').map(Number)), fz = z ? z[2] / 170 : 1; // sin mapa-arte.js (o en la Película): el dibujo simple
  if (z) vb = z.join(' ');
  var p = ['<svg viewBox="' + vb + '"' + (z ? ' preserveAspectRatio="xMidYMid slice"' : '') + ' class="mmap' + (big ? ' big' : '') + (fig ? ' fig' : '') + (AR ? ' arte ' + es : '') + (z ? ' zm' : '') + '" role="' + (fig ? 'img' : 'group') + '" aria-label="' + esc(label) + '">'];
  var fb = function (n, sd) { return '<filter id="' + n + u + '" filterUnits="userSpaceOnUse" x="-60" y="-40" width="260" height="240"><feGaussianBlur stdDeviation="' + sd + '"/></filter>'; };
  p.push('<defs><radialGradient id="gs' + u + '" cx=".56" cy=".34" r=".8" fx=".6" fy=".3"><stop offset="0" style="stop-color:var(--sCore)"/><stop offset=".5" style="stop-color:var(--sMid)"/><stop offset=".86" style="stop-color:var(--sRim)"/><stop offset="1" style="stop-color:var(--sDeep)"/></radialGradient>' +
    '<radialGradient id="gk' + u + '" cx=".35" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--mkHi)"/><stop offset="1" style="stop-color:var(--mk)"/></radialGradient>' +
    fb('bS', .35) + fb('bM', .9) + fb('bL', 1.6) + fb('bXL', 3.4) +
    '<filter id="v' + u + '" filterUnits="userSpaceOnUse" x="-60" y="-40" width="260" height="240" color-interpolation-filters="sRGB"><feDropShadow dx=".3" dy="1.8" stdDeviation="2.2" style="flood-color:var(--mShC)" flood-opacity="1"/><feDropShadow dx="0" dy=".4" stdDeviation=".5" style="flood-color:var(--mShC2)" flood-opacity="1"/></filter>' +
    '<clipPath id="cs' + u + '"><path d="' + GEO.sto.d + '"/></clipPath>' +
    regs.filter(function (r) { return r.z; }).map(function (r) { return '<clipPath id="z' + r.id + u + '"><polygon points="' + r.z + '"/></clipPath>'; }).join('') + '</defs>');
  // EDA en espejo: el estómago mira hacia la izquierda (vista anatómica). Rótulos y marcadores se reflejan aparte.
  var FL = kind === 'eda' && !T3, k3 = T3 ? kind + '3' : kind, lr = function (r) { return T3 ? T3.L[r.id] : r.l; }, fx = function (x) { return FL ? +(130 - x).toFixed(2) : x; }, fa = function (a) { return !FL ? a : a === 'start' ? 'end' : a === 'end' ? 'start' : a; };
  var TF = FL ? ' transform="matrix(-1 0 0 1 130 0)"' : '';
  var simple = function () { return '<g class="o-3d" filter="url(#v' + u + ')"><g class="o-base" aria-hidden="true"' + TF + '>' + anatomy(kind, u) + '</g></g>'; }, mks = markers(regs);
  var zona = function (r) { return T3 ? '<g><path class="r-ov f" d="' + T3.zona(r.id) + '"/></g>' : '<g' + TF + '><g' + (r.z ? ' clip-path="url(#z' + r.id + u + ')"' : '') + '>' + overlay(r, u) + '</g></g>'; };
  mks.forEach(function (m) { if (T3) { var q = m.mp ? m.mp.t || T3.de(m.r, kind === 'eda' ? 130 - m.mp.x : m.mp.x, m.mp.y) : T3.marca(m.r).slice(0, 2); m.x = q[0] + (m.mp ? 0 : m.o[0]); m.y = q[1] + (m.mp ? 0 : m.o[1]); } else m.x = fx(m.x); m.les = AR ? AR.lesiones(k3, m.fid, m.v, m.x, m.y) : []; });
  if (AR) { p.push(AR.grupo({ k: kind, e: es, p: !!fig, l: mks.map(function (m) { return m.les; }).filter(function (l) { return l.length; }), z: z || undefined, h: big && !fig && AR.nitido() ? 1 : undefined }, simple)); ubicar(k3, mks, regs, V, fz, big); } else p.push(simple());
  if (!SRC) { var cx = capaExt(kind, u, T3); if (cx) p.push('<g class="mcapa" aria-hidden="true"' + TF + '>' + cx + '</g>'); }
  if (SRC && SRC.capa) p.push('<g class="mcapa" aria-hidden="true"' + TF + '>' + SRC.capa(u) + '</g>'); // esquema extra (linea.js)
  var ext = {}; regs.forEach(function (r) { if (!SRC && !st().sections[r.sec]) return; findsOf(r.sec).forEach(function (fi) { tramo(fi).forEach(function (id) { ext[id] = 1; }); }); });
  regs.forEach(function (r) {
    if (!M.SEC[r.sec] || (!(SRC && SRC.all) && !st().sections[r.sec])) return;
    var k = count(r.id), nm = esc(r.name) + (k ? ', ' + k + (k === 1 ? ' hallazgo' : ' hallazgos') : '');
    if (fig) { p.push('<g class="mreg' + (k ? ' f' : '') + (ext[r.id] ? ' ext' : '') + '">' + zona(r) + '<text class="mlab" x="' + fx(lr(r)[0]) + '" y="' + lr(r)[1] + '" text-anchor="' + fa(lr(r)[2]) + '">' + esc(r.s) + '</text></g>'); return; }
    p.push('<g class="mreg' + (k ? ' f' : '') + (ext[r.id] ? ' ext' : '') + (SRC && SRC.nrm && SRC.nrm[r.sec] && !k ? ' nrm' : '') + '" data-reg="' + r.id + '" tabindex="0" role="button" aria-label="' + nm + '">' +
      '<title>' + esc(r.name) + (k ? ' · ' + k + (k === 1 ? ' hallazgo' : ' hallazgos') : '') + ' · clic: agregar hallazgo aquí</title>' +
      zona(r) +
      (big ? '<text class="mlab" x="' + fx(lr(r)[0]) + '" y="' + lr(r)[1] + '" text-anchor="' + fa(lr(r)[2]) + '">' + esc(r.s) + (k ? ' · ' + k : '') + '</text>' : '') + '</g>');
  });
  if (!fig && !SRC) p.push(previas(regs, kind, T3, FL)); // examen anterior traído (previo.js): marcas punteadas, debajo de las de hoy
  mks.forEach(function (mk) {
    var R = f2(4.6 * (mk.les.length ? .9 : 1) * fz), X = f2(mk.les.length ? mk.nx : mk.x), Y = f2(mk.les.length ? mk.ny : mk.y), T = ' x="' + X + '" y="' + f2(+Y + 2.1 * fz) + '"' + (z ? ' style="font-size:' + f2(5.6 * fz) + 'px"' : ''), ln = '', D = ' cx="' + X + '" cy="' + Y + '" r="' + R + '"' + (z ? ' style="r:' + R + 'px;stroke-width:' + f2(1.3 * fz) + '"' : '');
    if (mk.les.length) { // línea fina del número a la lesión, sin taparla
      var dx = mk.x - X, dy = mk.y - Y, q = Math.sqrt(dx * dx + dy * dy) || 1, e = Math.max(0, q - mk.q - .5 * fz); if (e > R) { var L = ' x1="' + X + '" y1="' + Y + '" x2="' + f2(+X + dx / q * e) + '" y2="' + f2(+Y + dy / q * e) + '"'; ln = '<line class="ml0" stroke-width="' + f2(1.7 * fz) + '"' + L + '/><line class="ml1" stroke-width="' + f2(.7 * fz) + '"' + L + '/>'; }
      if (!fig) ln += '<circle class="mhit" cx="' + f2(mk.x) + '" cy="' + f2(mk.y) + '" r="' + f2(Math.max(mk.q, 1.5 * fz)) + '"/>';
    }
    if (fig) { p.push('<g class="mmk">' + ln + '<circle class="mdot"' + D + '/><text' + T + '>' + esc(fig.lab(mk.uid)) + '</text></g>'); return; }
    var isNew = SRC ? !!mk.fresh : !FIRST && !SEEN[mk.uid]; if (!SRC) SEEN[mk.uid] = 1;
    p.push('<g class="mmk' + (isNew ? ' new' : '') + '" data-uid="' + esc(mk.uid) + '" tabindex="0" role="button" aria-label="Ir a ' + esc(mk.label) + '"><title>' + esc((mk.n ? '#' + mk.n + ' ' : '') + mk.label) + ' · clic: ir a la tarjeta</title>' + ln +
      (isNew ? '<circle class="mping" cx="' + X + '" cy="' + Y + '" r="' + R + '"/>' : '') +
      '<circle class="mdot"' + D + ' fill="url(#gk' + u + ')"/>' + (mk.n ? '<text' + T + '>' + mk.n + '</text>' : '') + '</g>');
  });
  p.push('</svg>');
  return p.join('');
}
function previas(regs, kind, T3, FL) {
  var L = window.EndoPrevio && EndoPrevio.marcas ? EndoPrevio.marcas() : [], per = {}; if (!L.length) return '';
  var h = L.map(function (x) {
    var r = regs.filter(function (z) { return z.id === x.r; })[0]; if (!r) return ''; var k = x.p ? 0 : (per[r.id] = (per[r.id] || 0) + 1) - 1, o = x.p ? [0, 0] : OFF[k % OFF.length], X = x.p ? x.p[0] : r.m[0], Y = x.p ? x.p[1] : r.m[1], q;
    if (T3) { q = x.p ? T3.de(r.id, FL || kind === 'eda' ? 130 - X : X, Y) : T3.marca(r.id); q = [q[0] + o[0], q[1] + o[1]]; } else { q = [X + o[0], Y + o[1]]; if (FL) q[0] = 130 - q[0]; }
    return '<g class="mant"><title>Examen anterior: ' + esc(x.t) + '</title><circle class="mantb" cx="' + f2(q[0]) + '" cy="' + f2(q[1]) + '" r="5.4"/><circle cx="' + f2(q[0]) + '" cy="' + f2(q[1]) + '" r="5.4"/></g>';
  }).join(''); return h ? '<g class="mants">' + h + '</g>' : '';
}
var VBX = { eda: [-36, -2, 180, 154], colono: [-20, -2, 182, 154] }; // con relieve: algo más de aire a los lados para los rótulos
function mapHTML(big, z) { // z: { k: examen, c: caja } = acercado
  var ex = examList(), h = '';
  if (ex.indexOf('eda') >= 0) h += '<div class="mfig">' + svgFor('eda', big, null, z && z.k === 'eda' ? z.c : null) + (big ? '<div class="mcap">Endoscopia digestiva alta</div>' : '') + '</div>';
  if (ex.indexOf('colono') >= 0) h += '<div class="mfig">' + svgFor('colono', big, null, z && z.k === 'colono' ? z.c : null) + (big ? '<div class="mcap">Colonoscopia</div>' : '') + '</div>';
  setTimeout(function () { FIRST = false; }, 0);
  return h;
}

// ---------- interacción ----------
function cardOf(uid) { return document.getElementById('f-' + uid); }
function wire(box, big) {
  var tip = box.querySelector('.mtip');
  var hov = function (g) {
    Array.prototype.forEach.call(box.querySelectorAll('.mreg.hov'), function (x) { x.classList.remove('hov'); });
    if (g) g.classList.add('hov');
    if (tip) { var r = g && BYID[g.getAttribute('data-reg')]; tip.textContent = r ? r.name + (count(r.id) ? ' · ' + count(r.id) : '') : (big ? 'Toca el lugar exacto del hallazgo' : 'Clic en un segmento'); tip.classList.toggle('on', !!r); }
  };
  var hovMk = function (mk, on) {
    var c = mk && cardOf(mk.getAttribute('data-uid')); if (c) c.classList.toggle('mapahl', on);
  };
  box.addEventListener('mouseover', function (e) {
    var mk = e.target.closest('.mmk'); if (mk) { hovMk(mk, true); return; }
    hov(e.target.closest('.mreg'));
  });
  box.addEventListener('mouseout', function (e) {
    var mk = e.target.closest('.mmk'); if (mk) hovMk(mk, false);
    if (!box.contains(e.relatedTarget)) hov(null);
  });
  var act = function (e) {
    var mk = e.target.closest('.mmk');
    if (mk) { e.preventDefault(); e.stopPropagation(); hovMk(mk, false); if (big) { big.edit(mk.getAttribute('data-uid')); return; } closeAll(); openCard(mk.getAttribute('data-uid')); return; }
    var g = e.target.closest('.mreg'); if (!g) return;
    e.preventDefault(); e.stopPropagation();
    var pt = e.type === 'click' && e.detail ? svgPoint(g, e) : null, rg = BYID[g.getAttribute('data-reg')];
    if (big) big.region(rg, pt); else openBig({ reg: rg, mp: pt });
  };
  box.addEventListener('click', act);
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') act(e); });
}
function openCard(uid) {
  if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches && document.body.classList.contains('m-pv')) M.mview('ed');
  M.goFinding(uid);
}
function closeAll() { Array.prototype.forEach.call(document.querySelectorAll('.ov.mapov'), function (x) { x.remove(); }); }

// hallazgos de la sección, los más usados primero
function rankedFor(secId) {
  var fl = M.findingsFor(secId);
  return fl.slice().sort(function (a, b) { return M.useCmp(secId, a.id, secId, b.id) || (b.prio || 0) - (a.prio || 0) || fl.indexOf(a) - fl.indexOf(b); });
}
// «Igual al anterior»: copia sin nada que diga dónde está (sitio, distancia, pared)
function sinSitio(def, v) {
  var o = JSON.parse(JSON.stringify(v || {}));
  (def.fields || []).forEach(function (f) {
    if (f.type === 'locs') o[f.id] = [];
    else if (f.type === 'loc' || (/^pared/.test(f.id) && !Array.isArray(o[f.id]))) o[f.id] = '';
    else if (/^pared/.test(f.id)) o[f.id] = [];
    else if (f.type === 'num' && /^(cm|cmd|cmh|dist)$/.test(f.id) && /arcada|margen anal|a la válvula/i.test([f.label, f.unit, f.hint].join(' '))) o[f.id] = '';
  });
  return o;
}
// agrega el hallazgo en la sección con la ubicación de la región ya marcada
// q (desde «Informar en el mapa»): sin avisos ni mover el foco a la tarjeta; q.mp = punto tocado; q.like = hallazgo que se repite
var AFINA = /\b(?:cara|pared|curvatura|tercio|anterior|posterior|proximal|distal)\b/;
function addAt(r, fid, q) {
  var def = M.FIND[fid], s = M.SEC[r.sec]; if (!def || !s) return;
  var uid = q ? UI.addFinding(r.sec, fid, true, true) : UI.addFinding(r.sec, fid);
  if (!uid) return;
  var ss = st().sections[r.sec], fi = ss && ss.findings.filter(function (x) { return x.uid === uid; })[0];
  if (fi) {
    if (q && q.mp) { fi.mp = { r: r.id, x: q.mp.x, y: q.mp.y }; if (q.mp.t) fi.mp.t = q.mp.t; } // t: el punto exacto en «Transparente»
    if (q && q.like) { fi.v = sinSitio(def, q.like.v); if (fi._s) fi._s = q.like._s ? JSON.parse(JSON.stringify(q.like._s)) : {}; } // copia: en lápiz solo lo que ya lo estaba
    var fl = (def.fields || []).filter(function (f) { return (f.type === 'loc' || f.type === 'locs') && f.id !== 'hasta'; });
    var f = fl.filter(function (x) { return /^locs?$/.test(x.id); })[0] || fl[0], val = '';
    if (f) {
      var ch = M.locChoices(f, s) || [];
      for (var i = 0; i < r.pref.length && !val; i++) if (ch.indexOf(r.pref[i]) >= 0) val = r.pref[i];
      if (!val && r.id !== 'recto' && r.id !== 'ileon') val = ch.filter(function (c) { return r.re.test(M.norm(c)) || r.re.test(String(c).toLowerCase()); })[0] || '';
      if (val) {
        if (f.type === 'locs') fi.v[f.id] = [val]; else fi.v[f.id] = val;
        // «Bulbo» tocado y la lista solo ofrece «bulbo cara anterior»: la cara no la dijo nadie, queda en gris por confirmar
        var resto = M.norm(val); [r.name, r.name.split(',').pop().trim()].forEach(function (n) { resto = resto.split(M.norm(n)).join(' '); }); // «Esófago, tercio medio» y «tercio medio» son el mismo sitio
        if (AFINA.test(resto)) { if (fi._s) fi._s[f.id] = JSON.stringify(fi.v[f.id]); } else UI.campo.dicho(uid, f.id); M.renderAll();
      }
    }
    var warn = false;
    if (fid === 'eii_cu') { // la colitis no es un punto: llega al menos hasta lo tocado; queda en gris por confirmar
      var hs = Object.keys(HASTACU).filter(function (k) { return HASTACU[k] === r.id; }).pop(), fh = (def.fields || []).filter(function (x) { return x.id === 'hasta'; })[0];
      if (hs === 'unión rectosigmoidea') hs = 'recto superior';
      if (hs && fh && optVals(fh).indexOf(hs) >= 0) { fi.v.hasta = hs; if (fi._s) fi._s.hasta = JSON.stringify(hs); val = 'hasta ' + hs; M.renderAll(); } else warn = true;
    } else if (!f) {
      // sin campo de ubicación: usar la distribución/extensión equivalente; si no hay, avisar que la ubicación no se tomó del mapa
      var ro = regOpt(def, r);
      if (ro) { fi.v[ro.f.id] = ro.val; UI.campo.dicho(uid, ro.f.id); val = (ro.f.label || '') + ': ' + ro.val; M.renderAll(); }
      else if ((def.fields || []).some(function (x) { return REGFLD.indexOf(x.id) >= 0; }) || ['bulbo', 'd2', 'cuerpo', 'fondo', 'angulo', 'eso_sup', 'eso_med'].indexOf(r.id) >= 0 || (r.id !== DEFREG[r.sec] && ALL.filter(function (x) { return x.sec === r.sec; }).length > 1)) warn = true;
    }
    if (FIJA[fid] && FIJA[fid] !== r.id) warn = true;
    if (q) { if (q.mp || q.like) M.renderAll(); q.warn = warn; return uid; }
    var sec = document.getElementById('sec-' + r.sec); if (sec) sec.classList.remove('collapsed');
    M.flashFind(uid, true);
    if (val) M.toast('+ ' + def.label + ' · ' + val);
    else if (warn) M.toast('+ ' + def.label + ': este hallazgo no toma la ubicación del mapa (' + r.s + '); revísala en la tarjeta', 4500);
  }
}

// ---------- «Informar en el mapa»: tocar el lugar, elegir el hallazgo, afinar los campos clave y seguir, sin salir del mapa ----------
// Punto tocado en coordenadas del dibujo (la EDA se dibuja en espejo: x → 130 − x)
function svgPoint(g, e) {
  var sv = g.closest('svg'), m = sv && sv.getScreenCTM && sv.getScreenCTM(); if (!m || !sv.createSVGPoint) return null;
  var p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; p = p.matrixTransform(m.inverse());
  if (e.target.closest && e.target.closest('text')) return null; // tocó el rótulo, no el órgano
  var r = BYID[g.getAttribute('data-reg')], x = EDA.indexOf(r) >= 0 ? 130 - p.x : p.x;
  if (sv.classList.contains('transparente')) { var q = window.EndoMapa3D.a(r.id, p.x, p.y); return { x: +(EDA.indexOf(r) >= 0 ? 130 - q[0] : q[0]).toFixed(1), y: q[1], t: [+p.x.toFixed(1), +p.y.toFixed(1)] }; }
  return { x: +x.toFixed(1), y: +p.y.toFixed(1) };
}
function mkE(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function mkB(cls, txt, title, fn) { var b = mkE('button', cls, txt); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; }
function findBy(uid) { var S = st().sections, r = null; Object.keys(S).forEach(function (k) { (S[k].findings || []).forEach(function (fi) { if (fi.uid === uid) r = { sec: k, fi: fi, def: M.FIND[fi.fid] }; }); }); return r; }
function curSecs() { var a = []; (examList().indexOf('eda') >= 0 ? EDA : []).concat(examList().indexOf('colono') >= 0 ? COL : []).forEach(function (r) { if (a.indexOf(r.sec) < 0) a.push(r.sec); }); return a; }
// todos los hallazgos del mapa en orden del recorrido, con el texto que va en la conclusión
function mapFinds() {
  var out = []; curSecs().forEach(function (k) { ((st().sections[k] || {}).findings || []).forEach(function (fi) { var d = M.FIND[fi.fid]; if (d) out.push({ sec: k, fi: fi, def: d }); }); });
  return out;
}
function sumOf(x, noTag) {
  var t = M.soloConcl(x.sec, x.fi).split('\n')[0].trim(); if (!t) t = x.def.label + (locOf(x.def, x.fi) ? ' en ' + locOf(x.def, x.fi) : '');
  if (noTag !== false) t = t.replace(/\s*\(#\d+\)/g, '');
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/\.\s*$/, '');
}
function missOf(x) {
  if (typeof x.def.warn !== 'function') return [];
  try { var s = M.SEC[x.sec], w = x.def.warn(x.fi.v, M.fieldCtx(s, s.exam, x.fi)); return (Array.isArray(w) ? w : w ? [w] : []).map(function (o) { return String((o && o.text) || o || '').replace(/ (del|de la) (p[óo]lipo|lesi[óo]n)$/, ''); }).filter(Boolean); } catch (e) { return []; }
}
var lastUid = ''; // último hallazgo trabajado: se ofrece «Igual al anterior»
function workspace(root, opts) {
  opts = opts || {};
  var W = { root: root, uid: '', reg: null, mp: null };
  var left = mkE('div', 'mbb'), pan = mkE('aside', 'mwp'); pan.setAttribute('aria-label', 'Hallazgo');
  root.appendChild(left); root.appendChild(pan);
  function foco() { // recuadro alrededor del hallazgo (o del lugar tocado), dentro del dibujo
    var x = W.uid && findBy(W.uid), rg = x ? regionFor(x.sec, x.fi) : W.reg; if (!rg) return null;
    var k = EDA.indexOf(rg) >= 0 ? 'eda' : 'colono', mp = x ? (x.fi.mp && x.fi.mp.r === rg.id ? x.fi.mp : null) : W.mp, c = mp ? [mp.x, mp.y] : rg.m, T3 = left.querySelector('.mmap.transparente') && window.EndoMapa3D, V = (T3 ? T3.VB : VBX)[k], w = 52, h = w * V[3] / V[2], cx = k === 'eda' ? 130 - c[0] : c[0];
    if (T3) { c = mp ? mp.t || T3.de(rg.id, cx, c[1]) : T3.marca(rg.id); cx = c[0]; }
    return { k: k, c: [Math.round(Math.max(V[0], Math.min(V[0] + V[2] - w, cx - w / 2))), Math.round(Math.max(V[1], Math.min(V[1] + V[3] - h, c[1] - h / 2))), w, +h.toFixed(2)] };
  }
  function drawMap() {
    var z = W.zoom && foco(); if (!z) W.zoom = false;
    left.innerHTML = mapHTML(true, z); if (z) Array.prototype.forEach.call(left.querySelectorAll('.mfig'), function (f) { f.classList.toggle('no', !f.querySelector('.zm')); });
    if (window.EndoArte && (W.uid || W.reg)) left.appendChild(mkB('btn sm mzoom', z ? 'Ver completo' : 'Acercar', z ? 'Volver al órgano completo' : 'Ver de cerca este lugar', function (e) { e.stopPropagation(); W.zoom = !W.zoom; drawMap(); var b = left.querySelector('.mzoom'); if (b) b.focus({ preventScroll: true }); }));
    if (W.uid) { var k = left.querySelector('.mmk[data-uid="' + W.uid + '"]'); if (k) k.classList.add('cur'); }
    if (W.reg && !W.uid) { var g = left.querySelector('.mreg[data-reg="' + W.reg.id + '"]'); if (g) g.classList.add('sel'); }
  }
  function show(name) { pan.setAttribute('data-v', name); pan.innerHTML = ''; pan.scrollTop = 0; if (opts.onView) opts.onView(name, W); }
  function head(t, sub, back) {
    var h = mkE('div', 'mwh'); if (back) h.appendChild(mkB('btn ghost sm mwback', '‹', 'Volver a la lista', function () { W.home(); }));
    var d = mkE('div', 'mwt'); d.appendChild(mkE('b', null, t)); if (sub) d.appendChild(mkE('span', null, sub)); h.appendChild(d); pan.appendChild(h); return h;
  }
  // 1) lista de lo informado
  W.home = function () {
    W.uid = ''; W.reg = null; W.mp = null; show('home'); drawMap();
    var L = mapFinds();
    head(L.length ? 'En este informe' : 'Toca el lugar del hallazgo', L.length ? L.length + (L.length === 1 ? ' hallazgo' : ' hallazgos') + ' · toca el mapa para agregar otro' : 'Lo que no toques queda como está en el informe.');
    var ul = mkE('div', 'mwl');
    L.forEach(function (x) {
      var n = /\d+/.exec(x.fi._tag || ''), row = mkB('mwr', null, 'Editar', function () { W.edit(x.fi.uid); });
      row.appendChild(mkE('i', n ? 'n' : '', n ? n[0] : '')); var t = mkE('span'); t.appendChild(mkE('b', null, sumOf(x))); var r = regionFor(x.sec, x.fi), ms = missOf(x);
      t.appendChild(mkE('small', ms.length ? 'w' : '', ms.length ? 'Falta: ' + ms.join(', ') : r ? r.name : '')); row.appendChild(t); ul.appendChild(row);
    });
    if (!L.length) { var st0 = mkE('ol', 'mwsteps'); ['Toca el punto exacto en el dibujo', 'Elige qué viste', 'Marca tamaño y técnica: el texto se escribe solo'].forEach(function (s) { st0.appendChild(mkE('li', null, s)); }); ul.appendChild(st0); }
    pan.appendChild(ul);
  };
  // 2) región tocada: qué hallazgo es
  W.region = function (r, mp) {
    if (!r || !M.SEC[r.sec]) return;
    W.uid = ''; W.reg = r; W.mp = mp || null; show('pick'); drawMap();
    head(r.name, '¿Qué viste aquí?', true);
    var all = rankedFor(r.sec), go = function (fid, like) {
      var q = { mp: W.mp, like: like || null }, uid = addAt(r, fid, q); if (!uid) return;
      W.edit(uid); if (q.warn) M.toast('Este hallazgo no toma la ubicación del mapa (' + r.s + '): revísala', 4000);
    };
    var p = lastUid && findBy(lastUid), ok = p && p.def && all.indexOf(p.def) >= 0;
    if (ok) {
      var b = mkB('mwlike', null, 'Copia todo menos la ubicación (también los detalles); revisa el tamaño', function () { go(p.fi.fid, p.fi); });
      b.appendChild(mkE('b', null, 'Igual al anterior')); var o = JSON.parse(JSON.stringify(p.fi)); o.v = sinSitio(p.def, p.fi.v);
      b.appendChild(mkE('span', null, sumOf(p).replace(/ en (el |la )?(fondo cecal|orificio apendicular|ciego|v[áa]lvula ileocecal|colon( \w+)?|[áa]ngulo \w+|recto|uni[óo]n \w+)(?=,|$)/i, ''))); pan.appendChild(b);
    }
    var inp = mkE('input', 'mps'); inp.type = 'search'; inp.placeholder = 'Buscar otro hallazgo…'; inp.setAttribute('aria-label', 'Buscar hallazgo'); inp.autocomplete = 'off';
    var list = mkE('div', 'mwg'), shown = [], sel = -1; pan.appendChild(list); pan.insertBefore(inp, list);
    var draw = function () {
      var toks = M.norm(inp.value).trim().split(/\s+/).filter(Boolean);
      shown = !toks.length ? all.slice(0, 8) : all.filter(function (f) { var hay = M.norm(f.label + ' ' + (f.keywords || '') + ' ' + (f.group || '')); return toks.every(function (t) { return hay.indexOf(t) >= 0; }); }).slice(0, 14);
      sel = toks.length ? 0 : -1; list.innerHTML = '';
      shown.forEach(function (f, i) { var c = mkB('mwi' + (i === sel ? ' on' : ''), null, '', function () { go(f.id); }); c.appendChild(mkE('b', null, f.label)); if (f.group) c.appendChild(mkE('small', null, f.group)); list.appendChild(c); });
      if (!shown.length) list.appendChild(mkE('div', 'mpe', 'Sin resultados'));
    };
    draw(); inp.addEventListener('input', draw);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (shown[Math.max(0, sel)] && inp.value.trim()) go(shown[Math.max(0, sel)].id); } });
    if (!(window.matchMedia && window.matchMedia('(pointer:coarse)').matches)) try { inp.focus({ preventScroll: true }); } catch (x) { }
  };
  // 3) campos clave del hallazgo + el texto que queda en el informe
  var live = null, ttl = null;
  function drawLive() {
    var x = findBy(W.uid); if (!x || !live) return;
    // la ubicación ya la dio el mapa: queda al final; si falta, arriba
    Array.prototype.forEach.call(pan.querySelectorAll('.mwf > .fields > .fld'), function (d) { var f = (x.def.fields || []).filter(function (y) { return y.id === d.getAttribute('data-f'); })[0], v = f && x.fi.v[f.id]; d.classList.toggle('mwlast', !!f && (f.type === 'loc' || f.type === 'locs') && !!(Array.isArray(v) ? v.length : v)); });
    var r = regionFor(x.sec, x.fi); ttl.b.textContent = x.def.label + (x.fi._tag ? ' ' + x.fi._tag.replace(/[()]/g, '') : ''); ttl.s.textContent = r ? r.name : '';
    var ms = missOf(x), LG = window.EndoUI.lugares, fv = LG ? LG.frascosDe(W.uid) : []; live.innerHTML = '';
    if (fv.length) { var vb = mkE('span', 'lgv'); vb.innerHTML = LG.vial(fv[0], true); vb.title = 'Frasco ' + (fv[0] + 1); live.appendChild(vb); }
    live.appendChild(mkE('p', null, M.tight(x.fi.ot != null ? x.fi.ot : x.fi._at || ''))); live.appendChild(mkE('p', 'c', M.tight(M.upper(sumOf(x, false)))));
    if (x.fi.ot != null) live.appendChild(mkE('small', null, 'Texto editado a mano: los cambios de aquí no lo modifican.'));
    if (ms.length) live.appendChild(mkE('small', 'w', 'Falta: ' + ms.join(', ')));
  }
  W.edit = function (uid) {
    var x = findBy(uid); if (!x) return W.home();
    W.uid = lastUid = uid; W.reg = null; W.fi = x.fi; show('edit'); drawMap();
    var h = head('', '', true); ttl = { b: h.querySelector('b'), s: h.querySelector('.mwt span') || h.querySelector('.mwt').appendChild(mkE('span')) };
    h.appendChild(mkB('btn ghost sm danger', 'Quitar', 'Quitar este hallazgo (Ctrl+Z lo recupera)', function () { var y = findBy(uid); if (!y) return; M.snapshot(); var a = st().sections[y.sec].findings; a.splice(a.indexOf(y.fi), 1); M.renderAll(); W.home(); }));
    var fb = mkE('div', 'mwf'); pan.appendChild(fb);
    var forma0 = '', onF = function (f) { var a = window.EndoArte && EndoArte.forma(x.fi.fid, x.fi.v), s = a ? JSON.stringify(a) : ''; if ((f && (f.type === 'loc' || f.type === 'locs')) || s !== forma0) { forma0 = s; drawMap(); } drawLive(); }; // cambió el tamaño o la forma: se dibuja al tiro
    forma0 = window.EndoArte ? JSON.stringify(EndoArte.forma(x.fi.fid, x.fi.v) || '').replace(/^""$/, '') : '';
    M.quickFields(fb, x.sec, x.fi, onF);
    var sp = M.splitFields(x.def);
    if (sp.more.length) { var d = mkE('details', 'params more'), sm = mkE('summary', null, 'Más detalles (' + sp.more.length + ')'); d.appendChild(sm); fb.appendChild(d); d.addEventListener('toggle', function () { if (d.open && !d._ok) { d._ok = 1; M.quickFields(d, x.sec, x.fi, onF, 'more'); } }); }
    live = mkE('div', 'mwlive'); pan.appendChild(live);
    var ft = mkE('div', 'mwft'); ft.appendChild(mkB('btn primary', 'Listo', 'Volver a la lista (Enter)', function () { W.home(); })); ft.appendChild(mkE('span', null, 'o toca otro punto del mapa')); pan.appendChild(ft);
    drawLive();
  };
  // deshacer, cambio de unidad u otro cambio desde fuera: se vuelve a leer el hallazgo
  W.sync = function () {
    if (!W.uid) { if (pan.getAttribute('data-v') === 'home') W.home(); return; }
    var x = findBy(W.uid); if (!x) return W.home();
    if (x.fi !== W.fi) W.edit(W.uid);
  };
  wire(root, W);
  root.addEventListener('click', function (e) { if (e.target.closest('.ubtn') && W.uid) W.edit(W.uid); });
  // el foco puede quedar fuera al redibujar el panel: se escucha en el documento mientras el mapa esté abierto
  document.addEventListener('keydown', function onK(e) {
    if (!root.isConnected) { document.removeEventListener('keydown', onK, true); return; }
    var ovs = document.querySelectorAll('.ov'); if (ovs.length && !ovs[ovs.length - 1].contains(root)) return; // hay otra ventana encima (escala ⓘ, aviso)
    if (e.key === 'Escape' && pan.getAttribute('data-v') !== 'home' && !document.querySelector('.scpop')) { e.preventDefault(); e.stopPropagation(); W.home(); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && !(e.target.tagName === 'INPUT' && e.target.type !== 'number' && e.target.value)) { e.preventDefault(); e.stopPropagation(); M.undo(); W.sync(); return; }
    if (e.key === 'Enter' && W.uid && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); W.home(); }
  }, true);
  W.home(); return W;
}
// pantalla ancha: la ventana ocupa el lado del editor y deja la hoja a la vista (ver lugares.js)
function alLado(ov) {
  var f = function () {
    if (!ov.isConnected) return window.removeEventListener('resize', f); var P = document.querySelector('.pv'), r = P && P.getBoundingClientRect(), si = r && r.width > 300 && r.left >= 760 && document.querySelector('.sheet') && !document.querySelector('.rvov') && !document.querySelector('#home:not(.out)');
    ov.classList.toggle('lado', !!si); if (si) ov.style.setProperty('--corte', Math.round(r.left - 7) + 'px');
  };
  f(); window.addEventListener('resize', f); var fz = setInterval(function () { if (!ov.isConnected) { clearInterval(fz); window.removeEventListener('resize', f); } }, 3000);
  ov.addEventListener('wheel', function (e) { var c = document.querySelector('.pv .sheetcv'); if (e.target === ov && c && ov.classList.contains('lado')) c.scrollTop += e.deltaY; }, { passive: true });
}
function openBig(o) {
  closeAll();
  var ov = document.createElement('div'); ov.className = 'ov mapov';
  ov.innerHTML = '<div class="mbig mwork" role="dialog" aria-modal="true" aria-label="Informar en el mapa"><div class="mbh"><b>Informar en el mapa</b><span class="mtip">Toca el lugar exacto del hallazgo</span></div><div class="mwb"></div></div>';
  document.body.appendChild(ov); alLado(ov);
  var big = ov.querySelector('.mbig'), hd = ov.querySelector('.mbh'), W;
  hd.appendChild(mkB('btn ghost sm', '↶ Deshacer', 'Deshacer (Ctrl+Z)', function () { M.undo(); W.sync(); }));
  hd.appendChild(mkB('btn primary sm', 'Volver al informe', 'Cerrar el mapa (Esc)', function () { ov.remove(); }));
  var prev = document.activeElement;
  ov.remove = function () { if (!ov.isConnected) return; Element.prototype.remove.call(ov); M.renderAll(); try { if (prev && prev.isConnected) prev.focus({ preventScroll: true }); } catch (e) { } };
  W = workspace(ov.querySelector('.mwb')); big._ws = W;
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) { e.preventDefault(); ov.remove(); } });
  big.tabIndex = -1; try { big.focus({ preventScroll: true }); } catch (e) { }
  if (o && o.uid) W.edit(o.uid); else if (o && o.reg) W.region(o.reg, o.mp);
  return W;
}

// ---------- mapa con los hallazgos numerados: viene puesto en todo informe (EDA y colonoscopia) y se actualiza solo con los hallazgos ----------
// Quien lo quita en la vista previa lo deja quitado para sus próximos informes, solo en su usuario, hasta que toque «Poner mapa».
// Sin hallazgos en un examen queda el dibujo limpio. Número = el mismo (#n) del informe; los hallazgos sin número llevan letra. Va antes de las imágenes. No entra al texto copiado.
var FIG = (function () {
  var F = {}, blk = null, sg = '';
  try { localStorage.removeItem('endoinforme.v1.mapaInf'); } catch (e) { } // casilla antigua «Imprimir el mapa en el informe»
  // gusto del usuario (EndoUI.gustos); state._mapa solo existe si eligió «Solo en este» para este informe
  F.on = function () { var m = st()._mapa; return m === true || m === false ? m : window.EndoUI.gustos.on('mapa'); };
  F.set = function (v) {
    var s = st(), G = window.EndoUI.gustos;
    delete s._mapa;
    if (G.on('mapa') !== v && !G.set('mapa', v, 'Tus próximos informes vuelven a llevar el mapa', 'Lo recuerdo: tus próximos informes van sin mapa', function () { s._mapa = v; F.sync(); })) s._mapa = v; // editando una plantilla: no se aprende nada
    M.renderAll();
  };
  F.sync = function () {
    var paper = document.getElementById('paper'); if (!paper) return;
    var on = F.on(), L = on ? mapFinds() : [], AR = window.EndoArte;
    var lab = {}, c = 0; L.forEach(function (x) { var n = /\d+/.exec(x.fi._tag || ''); lab[x.fi.uid] = n ? n[0] : String.fromCharCode(97 + c++ % 26); });
    var s = L.map(function (x) { return lab[x.fi.uid] + sumOf(x) + (regionFor(x.sec, x.fi) || {}).id + JSON.stringify(x.fi.mp || 0) + tramo(x.fi).join() + (AR ? JSON.stringify(AR.forma(x.fi.fid, x.fi.v)) : ''); }).join('|') + st().exam + on + (AR ? AR.estilo() : '') + (on ? JSON.stringify(barrettV()) : '') + (on && estomagoV() ? JSON.stringify([leyExt('eda')].concat(Object.keys(EGZ).map(function (k) { return estomagoV()[k]; }))) : '');
    if (!blk || s !== sg) {
      var nb = mkE('section', 'mapblk' + (on ? '' : ' off') + (examList().length === 1 && L.length <= 3 ? ' lado' : '')); nb.setAttribute('contenteditable', 'false');
      if (on) nb.appendChild(mkE('h3', null, 'MAPA DE HALLAZGOS:')); else nb.appendChild(mkE('span', null, 'Este informe va sin mapa'));
      nb.appendChild(mkB('mapsw', on ? 'Quitar mapa' : 'Poner mapa', on ? 'Quita el mapa de este informe y de tus próximos informes, solo en tu usuario' : 'Vuelve a poner el mapa en este informe y en los próximos', function (e) { e.stopPropagation(); F.set(!on); }));
      var g = mkE('div', 'mapfig');
      if (on) examList().forEach(function (k) {
        var mine = L.filter(function (x) { return M.SEC[x.sec].exam === k; });
        var f = mkE('div', 'mapf1'), d = mkE('div', 'mapd'); d.innerHTML = svgFor(k, true, { lab: function (u) { return lab[u] || ''; } }); f.appendChild(d);
        var ol = mkE('div', 'mapl'), le = leyExt(k); if (!mine.length && !le.length) ol.appendChild(mkE('p', null, 'Sin hallazgos marcados.')); mine.forEach(function (x) { var p = mkE('div'); p.appendChild(mkE('i', null, lab[x.fi.uid])); p.appendChild(mkE('span', null, sumOf(x))); ol.appendChild(p); }); le.forEach(function (x) { var p = mkE('div', 'mapx'); p.appendChild(mkE('i', x[0])); p.appendChild(mkE('span', null, x[1])); ol.appendChild(p); }); ol.appendChild(mkE('small', null, 'Esquema de referencia.')); f.appendChild(ol); g.appendChild(f);
      });
      nb.appendChild(g); if (on) { nb.addEventListener('click', function (e) { e.stopPropagation(); openBig(); }); nb.title = 'Clic: abrir el mapa'; }
      if (blk && blk.parentNode) blk.parentNode.replaceChild(nb, blk); blk = nb; sg = s;
    }
    // un examen con pocos hallazgos: al lado de la firma, para que el informe siga cabiendo en una hoja
    var sg1 = blk.classList.contains('lado') && paper.querySelector(':scope > .endblk > .sig');
    if (sg1) { if (blk.nextSibling !== sg1) sg1.parentNode.insertBefore(blk, sg1); return; }
    var ref = paper.querySelector(':scope > .fotosblk') || paper.querySelector(':scope > .medrec');
    if (ref ? blk.nextSibling !== ref : blk.parentNode !== paper || (paper.lastChild !== blk)) paper.insertBefore(blk, ref);
  };
  document.addEventListener('endo:refresh', function () { try { F.sync(); } catch (e) { console.error('mapa del informe', e); } });
  return F;
})();

// ---------- reemplazo del mapa de la barra lateral ----------
function upgrade() {
  var rail = document.getElementById('rail'); if (!rail || !rail.offsetParent) return; // riel oculto (teléfono/tablet): no dibujar el mapa
  var old = rail.querySelector('.amapbox:not(.mapa)');
  if (!old) return;
  var box = document.createElement('div'); box.className = 'amapbox mapa';
  box.innerHTML = '<div class="mmaps">' + mapHTML() + '</div><div class="mfoot"><span class="mtip">Clic en un segmento</span><button type="button" class="mbigb" title="Abrir el mapa grande: toca el lugar, elige el hallazgo y el texto se escribe solo">Informar en el mapa</button></div>';
  old.replaceWith(box);
  wire(box, false);
  box.querySelector('.mbigb').addEventListener('click', function (e) { e.stopPropagation(); openBig(); });
  }
var railObs = new MutationObserver(function () { upgrade(); });
function startRail() { var rail = document.getElementById('rail'); if (!rail) return setTimeout(startRail, 50); railObs.observe(rail, { childList: true }); upgrade(); }
startRail();
window.addEventListener('resize', function () { upgrade(); }); // el riel puede aparecer al agrandar la ventana
// botón "Mapa" en la barra superior: solo se ve (CSS) cuando el mapa del riel está oculto (notebook 1366x768, tablet)
function mapBtn() {
  var tb = document.querySelector('.top .tb'); if (!tb || tb.querySelector('.mapbtn')) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost mapbtn'; b.title = 'Informar en el mapa: toca el lugar del hallazgo y el texto se escribe solo'; b.setAttribute('aria-label', 'Mapa anatómico');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg><span class="mapx">Mapa</span>';
  b.addEventListener('click', function () { openBig(); });
  var f = tb.querySelector('.fotbtn'), nu = null; Array.prototype.forEach.call(tb.children, function (c) { if (/^Nuevo informe/.test(c.title || '')) nu = c; });
  var ref = f || nu; tb.insertBefore(b, ref ? ref.nextSibling : tb.firstChild);
}
(function startBtn() { var t = document.querySelector('.top'); if (!t) return setTimeout(startBtn, 50); mapBtn(); try { new MutationObserver(mapBtn).observe(t, { childList: true, subtree: true }); } catch (e) { } })();

document.addEventListener('endo:refresh', function () { var b = document.querySelector('.top .tb .mapbtn'); if (b) b.classList.toggle('dos', examList().length > 1); });

// ---------- hoja: clic en una frase → su hallazgo ----------
var HL = window.CSS && CSS.highlights && typeof window.Highlight === 'function';
function findText(fi) {
  // tight: la hoja lleva las unidades pegadas («6mm»); sin esto el clic en una frase con medidas no encontraba su hallazgo
  return M.tight(fi.ot != null ? String(fi.ot).replace(/\(#\d+\)/g, fi._tag || '') : fi._at || '');
}
// segmentos [ini, fin, uid] del texto de cada hallazgo dentro del párrafo de su sección
function segments(p) {
  var sid = p.getAttribute('data-s'), ss = st().sections[sid]; if (!ss || !ss.findings.length) return [];
  var txt = p.textContent, pos = 0, out = [];
  ss.findings.forEach(function (fi) {
    var t = findText(fi).trim(); if (!t) return;
    var i = txt.indexOf(t, pos);
    if (i < 0) { var t2 = t.replace(/\s+\n/g, '\n'); i = txt.indexOf(t2, pos); if (i >= 0) t = t2; }
    if (i < 0) return;
    out.push([i, i + t.length, fi.uid]); pos = i + t.length;
  });
  return out;
}
function caretAt(x, y) {
  if (document.caretPositionFromPoint) { var cp = document.caretPositionFromPoint(x, y); return cp ? { node: cp.offsetNode, off: cp.offset } : null; }
  if (document.caretRangeFromPoint) { var r = document.caretRangeFromPoint(x, y); return r ? { node: r.startContainer, off: r.startOffset } : null; }
  return null;
}
function offsetIn(p, node, off) {
  if (!node || !p.contains(node)) return -1;
  var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n, acc = 0;
  while ((n = w.nextNode())) { if (n === node) return acc + off; acc += n.nodeValue.length; }
  return -1;
}
function rangeOf(p, a, b) {
  var w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n, acc = 0, r = document.createRange(), sa = false;
  while ((n = w.nextNode())) {
    var L = n.nodeValue.length;
    if (!sa && a <= acc + L) { r.setStart(n, a - acc); sa = true; }
    if (sa && b <= acc + L) { r.setEnd(n, b - acc); return r; }
    acc += L;
  }
  return null;
}
// hallazgo bajo el puntero (o null)
function hitAt(e) {
  var p = e.target.closest && e.target.closest('#paper p[data-s]'); if (!p) return null;
  var c = caretAt(e.clientX, e.clientY); if (!c) return null;
  var o = offsetIn(p, c.node, c.off); if (o < 0) return null;
  var segs = segments(p);
  for (var i = 0; i < segs.length; i++) if (o >= segs[i][0] && o < segs[i][1]) {
    // el caret puede caer al final de la línea aunque el puntero esté fuera del texto: comprobar con el rectángulo
    var r = rangeOf(p, segs[i][0], segs[i][1]);
    if (r) { var ok = Array.prototype.some.call(r.getClientRects(), function (q) { return e.clientX >= q.left - 1 && e.clientX <= q.right + 1 && e.clientY >= q.top - 1 && e.clientY <= q.bottom + 1; }); if (!ok) return null; }
    return { p: p, seg: segs[i], range: r };
  }
  return null;
}
var cur = null, origTitle = null;
function setHover(hit) {
  var key = hit ? hit.seg[2] : null;
  if (cur && cur.key === key) return;
  if (cur) { cur.p.classList.remove('msent'); if (cur.p.getAttribute('data-otitle') != null) { cur.p.title = cur.p.getAttribute('data-otitle'); cur.p.removeAttribute('data-otitle'); } }
  cur = null;
  if (HL) try { CSS.highlights.delete('mapsent'); } catch (x) { }
  if (!hit) return;
  cur = { key: key, p: hit.p };
  hit.p.classList.add('msent');
  hit.p.setAttribute('data-otitle', hit.p.title || ''); hit.p.title = 'Editar este hallazgo';
  if (HL && hit.range) try { CSS.highlights.set('mapsent', new Highlight(hit.range)); } catch (x) { }
}
function startPaper() {
  var paper = document.getElementById('paper'); if (!paper) return setTimeout(startPaper, 50);
  var raf = 0, last = null;
  paper.addEventListener('mousemove', function (e) {
    last = e; if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; if (String(window.getSelection && window.getSelection()).length) return setHover(null); setHover(hitAt(last)); });
  });
  paper.addEventListener('mouseleave', function () { setHover(null); });
  // captura: va antes del clic propio de la hoja (que lleva a la sección)
  paper.addEventListener('click', function (e) {
    if (window.getSelection && String(window.getSelection()).length > 0) return; // está seleccionando texto
    var t = e.target; if (!t || !t.closest) return;
    var hit = hitAt(e);
    if (hit) { e.stopPropagation(); e.preventDefault(); setHover(null); openCard(hit.seg[2]); return; }
    var h3 = t.closest('#paper h3');
    if (h3) {
      var nx = h3.nextElementSibling, sid = nx && nx.getAttribute('data-s');
      if (!sid && h3.parentElement && h3.parentElement.classList.contains('endblk') && /CONCLUSI/.test(h3.textContent)) sid = 'concl';
      if (!sid && /BIOPSIAS/.test(h3.textContent)) sid = 'frascos';
      var sec = sid && document.getElementById('sec-' + sid);
      if (sec) { e.stopPropagation(); if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches && document.body.classList.contains('m-pv')) M.mview('ed'); M.goSection(sec); }
    }
  }, true);
  window.addEventListener('beforeprint', function () { setHover(null); });
  document.addEventListener('copy', function () { setHover(null); });
}
startPaper();
// vista previa para «Dictar examen»: el mapa se ilumina con lo dictado antes de aplicarlo.
// list: [{ uid, sec, fid, v, n, fresh }] · nrm: { secId: 1 } secciones dictadas como normales
// o: { clasico: dibujo simple, sin imágenes (la Película lo convierte en imagen) · all: dibuja también las secciones que no están en el informe en pantalla · capa(u): SVG extra sobre el órgano · fig: rótulos fijos }
function preview(kind, list, nrm, o) {
  o = o || {};
  var by = {}; (list || []).forEach(function (x) { (by[x.sec] = by[x.sec] || []).push({ uid: x.uid, fid: x.fid, v: x.v || {}, _tag: x.n ? '(#' + x.n + ')' : '', _fresh: x.fresh, reg: x.reg, label: x.label, mp: x.mp }); });
  SRC = function (sid) { return by[sid]; }; SRC.nrm = nrm || {}; SRC.all = o.all; SRC.capa = o.capa; SRC.clasico = o.clasico;
  try { return svgFor(kind, true, o.fig); } finally { SRC = null; }
}
// recorrido del endoscopio (pelicula.js): puntos en coordenadas del mapa ya reflejadas, desde la entrada
var RUTA = { eda: GEO.eso.d + ' C58 74 40 78 37 92 C35 112 62 121 82 109 C90 104 95 101 100 100 C106 93 115 95 116 106 C117 119 116 129 108 138' };
function ruta(kind) {
  var P = samp(kind === 'eda' ? RUTA.eda : GEO.col.d + ' ', 1), out = P.map(function (p) { return { x: kind === 'eda' ? 130 - p.x : p.x, y: p.y }; });
  return kind === 'eda' ? out : out.reverse();
}
function lugar(regId) { var r = BYID[regId], e = EDA.indexOf(r) >= 0; return r ? { x: e ? 130 - r.m[0] : r.m[0], y: r.m[1], kind: e ? 'eda' : 'colono', name: r.name } : null; }
// el mismo camino en el dibujo que se está viendo, con el ancho del órgano: [x, y, medio ancho] desde la entrada (recorrido.js, vivo.js)
function caminoVisto(k) {
  var T = window.EndoArte && EndoArte.estilo() === 'transparente' && window.EndoMapa3D, P = [];
  if (T) { (k === 'eda' ? EDA : COL.slice(1).reverse()).forEach(function (r) { var a = T.eje(r.id).slice(); if (k !== 'eda') a.reverse(); P = P.concat(P.length ? a.slice(1) : a); }); }
  else { var R = ruta(k), n = R.length; P = R.map(function (p, i) { return [p.x, p.y, k !== 'eda' ? 6.6 : p.y < 58 && i < n * .3 ? 3.4 : i > n * .74 ? 4.6 : 10]; }); }
  for (var o = [], i = 0; i + 1 < P.length; i++) { var u = P[i], v = P[i + 1], m = Math.max(1, Math.round(Math.hypot(v[0] - u[0], v[1] - u[1]))); for (var j = 0; j < m; j++) o.push([u[0] + (v[0] - u[0]) * j / m, u[1] + (v[1] - u[1]) * j / m, u[2] + (v[2] - u[2]) * j / m]); } if (P.length) o.push(P[P.length - 1]); return o;
}
// dónde queda la marca de una región en el dibujo que se está viendo
function donde(id) { var T = window.EndoArte && EndoArte.estilo() === 'transparente' && window.EndoMapa3D, l = lugar(id); return T ? T.marca(id).slice(0, 2) : [l.x, l.y]; }
// los hallazgos informados, en las coordenadas del dibujo «Transparente» (hilos.js, recorrido.js)
function puntos3(k) {
  var T3 = window.EndoMapa3D; if (!T3) return [];
  return markers(k === 'eda' ? EDA : COL).map(function (m) { var q = m.mp ? m.mp.t || T3.de(m.r, k === 'eda' ? 130 - m.mp.x : m.mp.x, m.mp.y) : T3.marca(m.r).slice(0, 2); return { uid: m.uid, fid: m.fid, r: m.r, n: m.n, label: m.label, x: q[0] + (m.mp ? 0 : m.o[0]), y: q[1] + (m.mp ? 0 : m.o[1]) }; });
}
UI.mapaFeature = { puntos3: puntos3, rango: rangeOf, donde: donde, ruta: ruta, caminoVisto: caminoVisto, lugar: lugar, geo: GEO, workspace: workspace, finds: mapFinds, sum: sumOf, miss: missOf, addAt: addAt, sinSitio: sinSitio, regionOf: regionFor, tramo: tramo, regions: ALL, openBig: openBig, segments: segments, preview: preview, kimura: kimuraD };
