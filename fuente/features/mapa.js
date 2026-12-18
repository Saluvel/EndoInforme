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
  { id: 'cuerpo', sec: 'estomago', org: 'sto', z: '0,70 70,70 58,96 46,150 0,150', name: 'Cuerpo gástrico', s: 'Cuerpo', l: [15, 92, 'end'], m: [33, 92], pref: ['tercio medio del cuerpo', 'cuerpo gástrico', 'cuerpo'], re: /cuerpo|curvatura|pared/ },
  { id: 'angulo', sec: 'estomago', org: 'sto', z: '58,96 70,70 74,70 74,150 46,150', name: 'Ángulo (incisura)', s: 'Ángulo', l: [60, 139, 'middle'], m: [61, 116], pref: ['ángulo (incisura angularis)', 'ángulo', 'incisura'], re: /[aá]ngulo|incisura/ },
  { id: 'antro', sec: 'estomago', org: 'sto', z: '74,60 97.6,60 97.6,150 74,150', name: 'Antro', s: 'Antro', l: [88, 128, 'middle'], m: [84, 111], pref: ['antro', 'antro gástrico', 'región prepilórica'], re: /antr|prepil/ },
  { id: 'piloro', sec: 'piloro', org: 'pil', name: 'Píloro', s: 'Píloro', l: [94, 89, 'end'], m: [100, 100], pref: ['píloro', 'canal pilórico'], re: /p[ií]lor/ },
  { id: 'bulbo', sec: 'duodeno', org: 'duo', z: '101.2,0 130,0 130,107 101.2,107', name: 'Bulbo duodenal', s: 'Bulbo', l: [109, 88, 'middle'], m: [109, 98], pref: ['bulbo cara anterior', 'bulbo duodenal', 'bulbo'], re: /bulbo/ },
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
var REGOPT = { eso_sup: ['tercio superior'], eso_med: ['tercio medio', 'tercios medio e inferior'], eso_inf: ['tercio inferior'], fondo: ['fúndica', 'fondo', 'corporal'], cuerpo: ['corporal', 'cuerpo'], antro: ['antral', 'antro'], bulbo: ['bulbar', 'bulbo'], d2: ['postbulbar', 'segunda porción'] };
var REGFLD = ['distr', 'ext', 'tipo', 'segs']; // segs (Crohn por segmentos): no se toma del mapa → aviso
function optVals(f) { return (f.options || []).map(function (o) { return typeof o === 'object' ? o.v : o; }); }
function regOpt(def, r) {
  var want = REGOPT[r.id]; if (!want) return null;
  var flds = (def.fields || []).filter(function (f) { return REGFLD.indexOf(f.id) >= 0 && (f.type === 'chips' || f.type === 'select'); });
  for (var i = 0; i < flds.length; i++) { var ov = optVals(flds[i]); for (var j = 0; j < want.length; j++) if (ov.indexOf(want[j]) >= 0) return { f: flds[i], val: want[j] }; }
  return null;
}
function regionFor(secId, fi) {
  if (fi.reg && BYID[fi.reg] && BYID[fi.reg].sec === secId) return BYID[fi.reg]; // región fija (escalas dictadas: Kimura en antro, Hill en la UEG)
  var def = M.FIND[fi.fid] || {}, loc = M.norm(locOf(def, fi));
  if (!loc) { // la región donde ese valor es más propio (corporal: cuerpo antes que fondo)
    var rr = ALL.filter(function (r) { return r.sec === secId; }), best = null, bi = 99;
    for (var q = 0; q < rr.length; q++) { var ro = regOpt(def, rr[q]); if (!ro) continue; var k = (REGOPT[rr[q].id] || []).indexOf(fi.v[ro.f.id]); if (k >= 0 && k < bi) { bi = k; best = rr[q]; } }
    if (best) return best;
  }
  var regs = ALL.filter(function (r) { return r.sec === secId; });
  if (loc) for (var i = 0; i < regs.length; i++) { if (regs[i].re.test(loc) || regs[i].re.test(locOf(def, fi).toLowerCase())) return regs[i]; }
  return BYID[DEFREG[secId]] || regs[0];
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
      out.push({ uid: fi.uid, fresh: fi._fresh, x: r.m[0] + o[0], y: r.m[1] + o[1] + Math.floor(k / OFF.length) * 4, n: n, label: fi.label || (def.label || '') + (locOf(def, fi) ? ' · ' + locOf(def, fi) : '') });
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
function svgFor(kind, big) {
  var regs = kind === 'eda' ? EDA : COL, u = ++NID, label = kind === 'eda' ? 'Mapa EDA' : 'Mapa colon';
  var vb = big ? (kind === 'eda' ? '-35 -2 170 154' : '-13 -2 168 154') : '0 0 130 150';
  var p = ['<svg viewBox="' + vb + '" class="mmap' + (big ? ' big' : '') + '" role="group" aria-label="' + esc(label) + '">'];
  var fb = function (n, sd) { return '<filter id="' + n + u + '" filterUnits="userSpaceOnUse" x="-60" y="-40" width="260" height="240"><feGaussianBlur stdDeviation="' + sd + '"/></filter>'; };
  p.push('<defs><radialGradient id="gs' + u + '" cx=".56" cy=".34" r=".8" fx=".6" fy=".3"><stop offset="0" style="stop-color:var(--sCore)"/><stop offset=".5" style="stop-color:var(--sMid)"/><stop offset=".86" style="stop-color:var(--sRim)"/><stop offset="1" style="stop-color:var(--sDeep)"/></radialGradient>' +
    '<radialGradient id="gk' + u + '" cx=".35" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--mkHi)"/><stop offset="1" style="stop-color:var(--mk)"/></radialGradient>' +
    fb('bS', .35) + fb('bM', .9) + fb('bL', 1.6) + fb('bXL', 3.4) +
    '<filter id="v' + u + '" filterUnits="userSpaceOnUse" x="-60" y="-40" width="260" height="240" color-interpolation-filters="sRGB"><feDropShadow dx=".3" dy="1.8" stdDeviation="2.2" style="flood-color:var(--mShC)" flood-opacity="1"/><feDropShadow dx="0" dy=".4" stdDeviation=".5" style="flood-color:var(--mShC2)" flood-opacity="1"/></filter>' +
    '<clipPath id="cs' + u + '"><path d="' + GEO.sto.d + '"/></clipPath>' +
    regs.filter(function (r) { return r.z; }).map(function (r) { return '<clipPath id="z' + r.id + u + '"><polygon points="' + r.z + '"/></clipPath>'; }).join('') + '</defs>');
  // EDA en espejo: el estómago mira hacia la izquierda (vista anatómica). Rótulos y marcadores se reflejan aparte.
  var FL = kind === 'eda', fx = function (x) { return FL ? +(130 - x).toFixed(2) : x; }, fa = function (a) { return !FL ? a : a === 'start' ? 'end' : a === 'end' ? 'start' : a; };
  var TF = FL ? ' transform="matrix(-1 0 0 1 130 0)"' : '';
  p.push('<g class="o-3d" filter="url(#v' + u + ')"><g class="o-base" aria-hidden="true"' + TF + '>' + anatomy(kind, u) + '</g></g>');
  regs.forEach(function (r) {
    if (!M.SEC[r.sec] || !st().sections[r.sec]) return;
    var k = count(r.id), nm = esc(r.name) + (k ? ', ' + k + (k === 1 ? ' hallazgo' : ' hallazgos') : '');
    p.push('<g class="mreg' + (k ? ' f' : '') + (SRC && SRC.nrm && SRC.nrm[r.sec] && !k ? ' nrm' : '') + '" data-reg="' + r.id + '" tabindex="0" role="button" aria-label="' + nm + '">' +
      '<title>' + esc(r.name) + (k ? ' · ' + k + (k === 1 ? ' hallazgo' : ' hallazgos') : '') + ' · clic: agregar hallazgo aquí</title>' +
      '<g' + TF + '><g' + (r.z ? ' clip-path="url(#z' + r.id + u + ')"' : '') + '>' + overlay(r, u) + '</g></g>' +
      (big ? '<text class="mlab" x="' + fx(r.l[0]) + '" y="' + r.l[1] + '" text-anchor="' + fa(r.l[2]) + '">' + esc(r.s) + (k ? ' · ' + k : '') + '</text>' : '') + '</g>');
  });
  markers(regs).forEach(function (mk) {
    mk.x = fx(mk.x);
    var isNew = SRC ? !!mk.fresh : !FIRST && !SEEN[mk.uid]; if (!SRC) SEEN[mk.uid] = 1;
    p.push('<g class="mmk' + (isNew ? ' new' : '') + '" data-uid="' + mk.uid + '" tabindex="0" role="button" aria-label="Ir a ' + esc(mk.label) + '"><title>' + esc((mk.n ? '#' + mk.n + ' ' : '') + mk.label) + ' · clic: ir a la tarjeta</title>' +
      (isNew ? '<circle class="mping" cx="' + mk.x + '" cy="' + mk.y + '" r="4.6"/>' : '') +
      '<circle class="mdot" cx="' + mk.x + '" cy="' + mk.y + '" r="4.6" fill="url(#gk' + u + ')"/>' + (mk.n ? '<text x="' + mk.x + '" y="' + (mk.y + 2.1).toFixed(2) + '">' + mk.n + '</text>' : '') + '</g>');
  });
  p.push('</svg>');
  return p.join('');
}
function mapHTML(big) {
  var ex = examList(), h = '';
  if (ex.indexOf('eda') >= 0) h += '<div class="mfig">' + svgFor('eda', big) + (big ? '<div class="mcap">Endoscopia digestiva alta</div>' : '') + '</div>';
  if (ex.indexOf('colono') >= 0) h += '<div class="mfig">' + svgFor('colono', big) + (big ? '<div class="mcap">Colonoscopia</div>' : '') + '</div>';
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
    if (tip) { var r = g && BYID[g.getAttribute('data-reg')]; tip.textContent = r ? r.name + (count(r.id) ? ' · ' + count(r.id) : '') : (big ? 'Toca un segmento para agregar un hallazgo' : 'Clic en un segmento'); tip.classList.toggle('on', !!r); }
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
    if (mk) { e.preventDefault(); e.stopPropagation(); hovMk(mk, false); closeAll(); openCard(mk.getAttribute('data-uid')); return; }
    var g = e.target.closest('.mreg'); if (!g) return;
    e.preventDefault(); e.stopPropagation();
    openPop(BYID[g.getAttribute('data-reg')], g);
  };
  box.addEventListener('click', act);
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') act(e); });
}
function openCard(uid) {
  if (window.matchMedia && window.matchMedia('(max-width: 820px)').matches && document.body.classList.contains('m-pv')) M.mview('ed');
  M.goFinding(uid);
}
function closeAll() { Array.prototype.forEach.call(document.querySelectorAll('.ov.mapov, .ov.mappop'), function (x) { x.remove(); }); }
function closePop() { Array.prototype.forEach.call(document.querySelectorAll('.ov.mappop'), function (x) { x.remove(); }); }

// popover: hallazgos más frecuentes de la sección + buscador
function rankedFor(secId) {
  var fl = M.findingsFor(secId);
  return fl.slice().sort(function (a, b) { return M.useCmp(secId, a.id, secId, b.id) || (b.prio || 0) - (a.prio || 0) || fl.indexOf(a) - fl.indexOf(b); });
}
function openPop(r, anchor) {
  closePop();
  if (!r || !M.SEC[r.sec]) return;
  var ov = document.createElement('div'); ov.className = 'ov mappop';
  var pop = document.createElement('div'); pop.className = 'mpop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Agregar hallazgo en ' + r.name);
  pop.innerHTML = '<div class="mph"><b>' + esc(r.name) + '</b><span>' + esc(M.SEC[r.sec].title) + '</span><button type="button" class="mpx" title="Cerrar (Esc)" aria-label="Cerrar">×</button></div>' +
    '<input type="search" class="mps" placeholder="Buscar hallazgo…" aria-label="Buscar hallazgo" autocomplete="off"><div class="mpl" role="listbox"></div>' +
    '<div class="mpf"><button type="button" class="mpgo">Ir a ' + esc(M.SEC[r.sec].title) + '</button></div>';
  ov.appendChild(pop); document.body.appendChild(ov);
  anchor.classList.add('sel'); ov.remove = function () { anchor.classList.remove('sel'); Element.prototype.remove.call(ov); };
  var all = rankedFor(r.sec), inp = pop.querySelector('.mps'), list = pop.querySelector('.mpl'), sel = 0, shown = [];
  var draw = function () {
    var q = M.norm(inp.value).trim(), toks = q.split(/\s+/).filter(Boolean);
    shown = !toks.length ? all.slice(0, 8) : all.filter(function (f) { var hay = M.norm(f.label + ' ' + (f.keywords || '') + ' ' + (f.group || '')); return toks.every(function (t) { return hay.indexOf(t) >= 0; }); }).slice(0, 12);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.innerHTML = shown.length ? shown.map(function (f, i) { return '<button type="button" role="option" class="mpi' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' + esc(f.label) + (f.group ? '<small>' + esc(f.group) + '</small>' : '') + '</button>'; }).join('') : '<div class="mpe">Sin resultados</div>';
  };
  draw();
  // posición: junto a la región (o centrado en pantallas angostas)
  var ar = anchor.getBoundingClientRect(), pw = Math.min(300, window.innerWidth - 24);
  pop.style.width = pw + 'px';
  var left = ar.right + 10; if (left + pw > window.innerWidth - 12) left = Math.max(12, ar.left - pw - 10);
  if (left < 12 || window.innerWidth < 560) left = (window.innerWidth - pw) / 2;
  var top = Math.max(12, Math.min(ar.top - 40, window.innerHeight - 452));
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  var pick = function (f) { closeAll(); addAt(r, f.id); };
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) { e.preventDefault(); ov.remove(); } });
  pop.querySelector('.mpx').onclick = function () { ov.remove(); };
  pop.querySelector('.mpgo').onclick = function () { closeAll(); M.goSection(document.getElementById('sec-' + r.sec)); };
  list.addEventListener('click', function (e) { var b = e.target.closest('.mpi'); if (b) pick(shown[+b.getAttribute('data-i')]); });
  inp.addEventListener('input', function () { sel = 0; draw(); });
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % Math.max(1, shown.length); draw(); var b = list.querySelector('.on'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (shown[sel]) pick(shown[sel]); }
  });
  try { inp.focus({ preventScroll: true }); } catch (x) { inp.focus(); }
}
// agrega el hallazgo en la sección con la ubicación de la región ya marcada
function addAt(r, fid) {
  var def = M.FIND[fid], s = M.SEC[r.sec]; if (!def || !s) return;
  var uid = UI.addFinding(r.sec, fid);
  if (!uid) return;
  var ss = st().sections[r.sec], fi = ss && ss.findings.filter(function (x) { return x.uid === uid; })[0];
  if (fi) {
    var fl = (def.fields || []).filter(function (f) { return (f.type === 'loc' || f.type === 'locs') && f.id !== 'hasta'; });
    var f = fl.filter(function (x) { return /^locs?$/.test(x.id); })[0] || fl[0], val = '';
    if (f) {
      var ch = M.locChoices(f, s) || [];
      for (var i = 0; i < r.pref.length && !val; i++) if (ch.indexOf(r.pref[i]) >= 0) val = r.pref[i];
      if (!val && r.id !== 'recto' && r.id !== 'ileon') val = ch.filter(function (c) { return r.re.test(M.norm(c)) || r.re.test(String(c).toLowerCase()); })[0] || '';
      if (val) {
        if (f.type === 'locs') fi.v[f.id] = [val]; else fi.v[f.id] = val;
        M.renderAll();
      }
    }
    var warn = false;
    if (!f) {
      // sin campo de ubicación: usar la distribución/extensión equivalente; si no hay, avisar que la ubicación no se tomó del mapa
      var ro = regOpt(def, r);
      if (ro) { fi.v[ro.f.id] = ro.val; val = (ro.f.label || '') + ': ' + ro.val; M.renderAll(); }
      else if ((def.fields || []).some(function (x) { return REGFLD.indexOf(x.id) >= 0; }) || ['bulbo', 'd2', 'cuerpo', 'fondo', 'angulo', 'eso_sup', 'eso_med'].indexOf(r.id) >= 0 || (r.id !== DEFREG[r.sec] && ALL.filter(function (x) { return x.sec === r.sec; }).length > 1)) warn = true;
    }
    var sec = document.getElementById('sec-' + r.sec); if (sec) sec.classList.remove('collapsed');
    M.flashFind(uid, true);
    if (val) M.toast('+ ' + def.label + ' · ' + val);
    else if (warn) M.toast('+ ' + def.label + ': este hallazgo no toma la ubicación del mapa (' + r.s + '); revísala en la tarjeta', 4500);
  }
}

// mapa grande (tablet): ⤢
function openBig() {
  closeAll();
  var ov = document.createElement('div'); ov.className = 'ov mapov';
  ov.innerHTML = '<div class="mbig" role="dialog" aria-label="Mapa anatómico"><div class="mbh"><b>Mapa anatómico</b><span class="mtip">Toca un segmento para agregar un hallazgo</span><span class="mleg"><i class="lf"></i>Con hallazgos<i class="lm"></i>N.º en el informe</span><button type="button" class="mpx" title="Cerrar (Esc)" aria-label="Cerrar">×</button></div><div class="mbb"></div></div>';
  document.body.appendChild(ov);
  var big = ov.querySelector('.mbig'), body = ov.querySelector('.mbb');
  var draw = function () { body.innerHTML = mapHTML(true); };
  draw(); big._draw = draw;
  wire(big, true);
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) { e.preventDefault(); ov.remove(); } });
  ov.querySelector('.mpx').onclick = function () { ov.remove(); };
}

// ---------- reemplazo del mapa de la barra lateral ----------
function upgrade() {
  var rail = document.getElementById('rail'); if (!rail || !rail.offsetParent) return; // riel oculto (teléfono/tablet): no dibujar el mapa
  var old = rail.querySelector('.amapbox:not(.mapa)');
  if (!old) return;
  var box = document.createElement('div'); box.className = 'amapbox mapa';
  box.innerHTML = '<div class="mmaps">' + mapHTML() + '</div><div class="mfoot"><span class="mtip">Clic en un segmento</span><button type="button" class="mbigb" title="Agrandar el mapa" aria-label="Agrandar el mapa">⤢</button></div>';
  old.replaceWith(box);
  wire(box, false);
  box.querySelector('.mbigb').addEventListener('click', function (e) { e.stopPropagation(); openBig(); });
  var bg = document.querySelector('.ov.mapov .mbig'); if (bg && bg._draw) bg._draw();
}
var railObs = new MutationObserver(function () { upgrade(); });
function startRail() { var rail = document.getElementById('rail'); if (!rail) return setTimeout(startRail, 50); railObs.observe(rail, { childList: true }); upgrade(); }
startRail();
window.addEventListener('resize', function () { upgrade(); }); // el riel puede aparecer al agrandar la ventana
// botón "Mapa" en la barra superior: solo se ve (CSS) cuando el mapa del riel está oculto (notebook 1366x768, tablet)
function mapBtn() {
  var tb = document.querySelector('.top .tb'); if (!tb || tb.querySelector('.mapbtn')) return;
  var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost mapbtn'; b.title = 'Mapa anatómico: toca un segmento para agregar un hallazgo'; b.setAttribute('aria-label', 'Mapa anatómico');
  b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg><span class="mapx">Mapa</span>';
  b.addEventListener('click', function () { openBig(); });
  var f = tb.querySelector('.fotbtn'), nu = null; Array.prototype.forEach.call(tb.children, function (c) { if (/^Nuevo informe/.test(c.title || '')) nu = c; });
  var ref = f || nu; tb.insertBefore(b, ref ? ref.nextSibling : tb.firstChild);
}
(function startBtn() { var t = document.querySelector('.top'); if (!t) return setTimeout(startBtn, 50); mapBtn(); try { new MutationObserver(mapBtn).observe(t, { childList: true, subtree: true }); } catch (e) { } })();

// ---------- hoja: clic en una frase → su hallazgo ----------
var HL = window.CSS && CSS.highlights && typeof window.Highlight === 'function';
function findText(fi) {
  if (fi.ot != null) return String(fi.ot).replace(/\(#\d+\)/g, fi._tag || '');
  return fi._at || '';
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
function preview(kind, list, nrm) {
  var by = {}; (list || []).forEach(function (x) { (by[x.sec] = by[x.sec] || []).push({ uid: x.uid, fid: x.fid, v: x.v || {}, _tag: x.n ? '(#' + x.n + ')' : '', _fresh: x.fresh, reg: x.reg, label: x.label }); });
  SRC = function (sid) { return by[sid]; }; SRC.nrm = nrm || {};
  try { return svgFor(kind, true); } finally { SRC = null; }
}
UI.mapaFeature = { regions: ALL, openBig: openBig, segments: segments, preview: preview };
