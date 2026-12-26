/* ===== coherencia.js — «No calza»: contradicciones del propio informe, avisadas una vez antes de copiar o imprimir =====
   Solo reglas que no admiten las dos cosas a la vez (un pólipo más allá de donde llegó el equipo, Barrett C mayor que M).
   No cambia el informe: dice qué no calza y lleva al dato. El alcance sale de la misma regla que usa el texto (EndoAlcance).
   items() → [{ k: clave estable, t: frase, uid | sec + fid: a dónde ir }]. Lo muestra openPre (core.js). */
var U = window.EndoUI; if (!U || !U.state) return;
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function has(x) { return x != null && x !== ''; }
function arr(x) { return Array.isArray(x) ? x : has(x) ? [x] : []; }
function num(x) { return parseFloat(String(x == null ? '' : x).replace(',', '.')); }
function cm(x) { return String(x).replace('.', ',') + 'cm'; }
var HASTA = ['recto', 'colon sigmoides', 'colon descendente', 'ángulo esplénico', 'colon transverso', 'ángulo hepático', 'colon ascendente', 'ciego'];
var ART = { recto: 'el recto', ciego: 'el ciego' };
function el(x) { return ART[x] || (/^(válvula|unión|segunda|tercera|papila|rodilla)/.test(x) ? 'la ' : 'el ') + x; }
// distancia al ano: 0 recto … 7 ciego, 8 íleon; -1 si no se sabe
function posCol(t) {
  t = norm(t);
  if (/neoileon|anastomosis/.test(t)) return -1;
  if (/\bvalvula\b|ciego|cecal|apendic/.test(t)) return 7;
  if (/ileon|ileal/.test(t)) return 8;
  if (/ascendente/.test(t)) return 6;
  if (/hepatico/.test(t)) return 5;
  if (/transverso/.test(t)) return 4;
  if (/esplenico/.test(t)) return 3;
  if (/descendente/.test(t)) return 2;
  if (/rectosigm/.test(t)) return 0;
  if (/sigm/.test(t)) return 1;
  if (/recto|rectal|anal|pectinea/.test(t)) return 0;
  return -1;
}
function finds(S, k) { return ((S[k] && S[k].findings) || []).filter(function (f) { return f && f.fid; }); }
function lab(f) { return String(((U.ctx.FIND || {})[f.fid] || {}).label || f.fid).replace(/\s*([(·:]| \/ ).*$/, ''); }
function locs(f) { var v = f.v || {}; return arr(v.loc).concat(arr(v.locs), f.fid === 'eii_cu' ? arr(v.hasta) : []).filter(function (x) { return typeof x === 'string' && x; }); }
function frascos(s) { // con sitio y sin hallazgo de origen (si lo tiene, ya avisa el hallazgo)
  if (s.bxOn === false) return [];
  return (s.frascos || []).filter(function (f) { return f && has(f.sitio) && !f.src; });
}

function colono(s, S, vals, out) {
  var H = vals.col_datos || {}, A = window.EndoAlcance || {}, C = finds(S, 'colon'), I = finds(S, 'ileon');
  if (!A.colono || C.some(function (f) { return f.fid === 'cb_colostomia'; })) return; // por la ostomía el recorrido es al revés
  var sc = A.colono(H, { sections: S, values: vals, exam: 'colono' }), al = sc.alcance, top = 8, lleg = '';
  if (al === 'incompleto') { top = HASTA.indexOf(sc.hasta); if (top < 0) return; lleg = 'el examen llegó hasta ' + el(sc.hasta); }
  else if (al === 'muñón') { top = 0; lleg = 'solo se exploró el muñón rectal'; }
  else if (al === 'reservorio') { top = 0; lleg = 'el examen es de un reservorio (sin colon)'; }
  else if (al === 'anastomosis') { var ir = (sc.anast || H.anast_tipo) === 'ileorrectal'; top = ir ? 0 : 6; lleg = 'el examen llegó a una anastomosis ' + (ir ? 'ileorrectal' : 'ileocólica'); }
  else if (H.ileo === 'No') { top = 7; lleg = 'la ileoscopia está en «No»'; }
  else return;
  var sinIleon = al === 'incompleto' || al === 'muñón' || al === 'ciego';
  var lejos = function (t) { var p = posCol(t); return p > top && (p < 8 || sinIleon); };
  ['colon', 'recto', 'col_proc', 'ileon'].forEach(function (k) {
    finds(S, k).forEach(function (f) {
      var L = locs(f), x = L.filter(lejos)[0];
      if (!x && k === 'ileon' && !L.length && sinIleon && /^eii_|ileitis/.test(f.fid)) x = 'íleon terminal';
      if (x) out.push({ k: 'alc:' + f.uid + ':' + x + ':' + top, t: lab(f) + ' en ' + x + ', pero ' + lleg, uid: f.uid });
    });
  });
  frascos(s).forEach(function (f) { if (f.ex !== 'eda' && lejos(f.sitio)) out.push({ k: 'fr:' + f.uid + ':' + f.sitio + ':' + top, t: 'Frasco de ' + f.sitio + ', pero ' + lleg, id: 'sec-frascos' }); });
}

var EST = /antr|incisur|angul|cuerpo|fondo|sydney|estomago|gastric|pilor|curvatura/, DUO = /duoden|bulbo|yeyun|papila/, LEJ = /segunda|tercera|papila|2ª|3ª/;
function eda(s, S, vals, out) {
  var A = window.EndoAlcance || {}, r = A.eda ? A.eda({ sections: S, values: vals, exam: 'eda' }) : null, E = finds(S, 'estomago'), D = finds(S, 'duodeno'), Pi = finds(S, 'piloro');
  var tot = E.some(function (f) { return f.fid === 'est_gastrectomia_total'; }), sub = E.some(function (f) { return f.fid === 'est_billroth'; });
  var add = function (f, donde, por) { out.push({ k: 'alc:' + f.uid + ':' + por, t: lab(f) + (donde ? ' en ' + donde : '') + ', pero ' + por, uid: f.uid }); };
  var fr = function (re, por, no) { frascos(s).forEach(function (f) { var t = norm(f.sitio); if (f.ex !== 'colono' && re.test(t) && !(no && no.test(t))) out.push({ k: 'fr:' + f.uid + ':' + f.sitio + ':' + por, t: 'Frasco de ' + f.sitio + ', pero ' + por, id: 'sec-frascos' }); }); };
  var sinD = /^(duo_limitacion|duo_estenosis)$/, noE = /esofag|cardias|union/;
  if (r && r.seg === 'esofago') {
    var por = 'el equipo no pasó más allá del esófago';
    E.concat(Pi, D).forEach(function (f) { if (!sinD.test(f.fid) && !/billroth|bypass|manga|gastrectomia/.test(f.fid)) add(f, locs(f)[0] || '', por); });
    fr(new RegExp(EST.source + '|' + DUO.source), por, noE);
    var u = (vals.eda_proc || {}).ureasa; if (u === 'pos' || u === 'neg') out.push({ k: 'ure:' + u, t: 'Test de ureasa con resultado, pero ' + por, sec: 'eda_proc', fid: 'ureasa' });
  } else if (r && r.seg === 'estomago') {
    D.forEach(function (f) { if (!sinD.test(f.fid)) add(f, locs(f)[0] || 'duodeno', 'el equipo no llegó al duodeno'); });
    fr(DUO, 'el equipo no llegó al duodeno');
  } else {
    var lim = D.concat(Pi).filter(function (f) { return f.fid === 'duo_limitacion'; })[0];
    var h = r && r.seg === 'bulbo' ? 'bulbo' : lim ? (lim.v || {}).hasta : (vals.duodeno || {}).alcance === 'bulbo' ? 'bulbo' : '';
    if (lim && !has((lim.v || {}).hasta) && !r) { D.forEach(function (f) { if (f.fid !== 'duo_limitacion' && f.fid !== 'hem_riesgo') add(f, locs(f)[0] || '', 'el informe dice que no se evaluó el duodeno'); }); fr(DUO, 'el informe dice que no se evaluó el duodeno'); }
    var PAP = /^(?:duo_papil|les_spigelman$)/, peri = function (f) { return PAP.test(f.fid) || f.fid === 'duo_diverticulo' && (f.v || {}).tipo !== 'bulbo'; }; // la papila está en la segunda porción
    if (h === 'bulbo' || h === 'rodilla') {
      var pq = 'el examen llegó solo hasta ' + (h === 'bulbo' ? 'el bulbo' : 'la rodilla duodenal');
      D.forEach(function (f) { var x = sinD.test(f.fid) ? '' : locs(f).filter(function (l) { return LEJ.test(l) || (h === 'bulbo' && /rodilla/.test(l)); })[0]; if (x || !sinD.test(f.fid) && peri(f)) add(f, x || '', pq); });
      fr(LEJ, pq, /esofag|gastr|antr|cuerpo/);
    }
  }
  if (tot || sub) {
    var falta = tot ? /antr|incisur|angul|cuerpo|fondo|pilor|sydney/ : /antr|incisur|angul|pilor/, op = tot ? 'hay una gastrectomía total' : 'hay una gastrectomía subtotal';
    E.concat(Pi).forEach(function (f) { var x = locs(f).filter(function (l) { return falta.test(norm(l)); })[0]; if (x) add(f, x, op); });
    fr(falta, op, /esofag|anastomosis/);
  }
  finds(S, 'esofago').forEach(function (f) {
    var v = f.v || {}; if (f.fid !== 'eso_barrett') return;
    var c = num(v.c), m = num(v.m), g = num(v.pliegues), i = num(v.islotes_cm);
    if (c > m) out.push({ k: 'praga:' + f.uid + ':' + c + ':' + m, t: 'Barrett con C de ' + cm(c) + ' y M de ' + cm(m) + ': M nunca es menor que C, y el informe diría C' + String(c).replace('.', ',') + 'M' + String(c).replace('.', ','), uid: f.uid });
    if (v.islotes && i > g) out.push({ k: 'islote:' + f.uid + ':' + i + ':' + g, t: 'Barrett con islote a ' + cm(i) + ', más abajo que el fin de los pliegues (' + cm(g) + ')', uid: f.uid });
  });
}

function items() {
  var s = U.state(), out = [], S = s && s.sections, vals = {}; if (!S) return out;
  Object.keys(S).forEach(function (k) { vals[k] = S[k].v || {}; });
  try { if (s.exam !== 'colono') eda(s, S, vals, out); if (s.exam !== 'eda') colono(s, S, vals, out); } catch (e) { console.error('coherencia', e); }
  ['colon', 'recto'].forEach(function (k) { if (s.exam !== 'eda') finds(S, k).forEach(function (f) { var z = num((f.v || {}).size); if (f.fid === 'col_lst' && z > 0 && z < 10) out.push({ k: 'lst:' + f.uid + ':' + z, t: 'LST de ' + String(z).replace('.', ',') + 'mm: por definición mide 10mm o más', uid: f.uid }); }); });
  var vis = {}; return out.filter(function (x) { if (vis[x.k]) return false; vis[x.k] = 1; return true; });
}
window.EndoCoherencia = { items: items };
