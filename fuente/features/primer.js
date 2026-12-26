/* ===== primer.js — «El primer minuto» (v1.2.80) =====
   Un colega pega un informe suyo de siempre y lo ve al día: ordenado, con su mapa y con lo que falta preguntado de a una cosa.
   En un equipo recién instalado se puede hacer antes de la clave (EndoAcceso.PRUEBA); copiar, imprimir o entrar a la app la
   sigue pidiendo. Después queda en Plantillas y en el buscador como «Traer mi informe».
   Todo se lee en el equipo. Nombre, RUT, fechas y firma se borran ANTES de leer (EndoPegar.limpiar) y no se muestran ni guardan.
   Solo entra lo que se entendió con seguridad (lo mismo que «Dictar examen» marca en verde). Lo demás queda a la vista en
   «No lo puse en el informe», con la opción de agregarlo tal cual. La conclusión la arma la app: la del texto no se copia. */
var U = window.EndoUI, A = window.EndoAcceso, EP = window.EndoPegar; if (!U || !A || !EP || !U.dictexamen || !U.campo || !U.hoja) return;
var K1 = 'endoinforme.v1.primer', KP = 'endoinforme.v1.primerEx', KD = 'endoinforme.v1.draft', DX = U.dictexamen, OV = null, D = null, MIO = '';
var EJ = 'Se introduce colonoscopio hasta el ciego. Preparación regular. En colon ascendente se observa pólipo de 6 mm que se reseca con asa fría. Divertículos en sigmoides. Resto de la mucosa sin alteraciones. En recto, hemorroides internas grado II.\n\nCONCLUSIÓN: Pólipo de colon ascendente. Diverticulosis de sigmoides. Hemorroides internas.';
function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
function btn(c, x, f) { var b = mk('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
function nrm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function quieto() { return !!(U.mov && U.mov.quieto()); }
function toast(m, ms) { try { U.rapido.toast(m, ms); } catch (e) { } }
function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
function abrazada() { return document.documentElement.classList.contains('acc-locked') && !!document.querySelector('.acclock'); } // app cerrada con clave

// ---------- 1) el texto: fuera los datos del paciente, y aparte la conclusión ----------
var IDEN = /^\s*(nombres?|apellidos?|paciente|rut|r\.u\.t\.?|run|dni|c[eé]dula|edad|sexo|fecha|hora|ficha|n[°º.]|n[uú]mero de|previsi[oó]n|procedencia|servicio|sala|domicilio|direcci[oó]n|tel[eé]fono|m[eé]dico|endoscopista|tratante|solicitante|derivad[oa] por|asistente|arsenaler[ao]|enfermer[ao]|tens)\b[^:\n]{0,40}:/i;
var TITU = /^\s*(informe( de)?\s+)?((video)?(colonoscop[ií]a|endoscop[ií]a|esofagogastroduodenoscop[ií]a|gastroscop[ií]a|rectosigmoidoscop[ií]a)|eda|edb)\b[^.:]{0,50}[.:]?\s*$/i;
var CONC = /(^|\n|[.;]\s+)((?:conclusi[oó]n(?:es)?|impresi[oó]n(?: (?:diagn[oó]stica|endosc[oó]pica))?|diagn[oó]sticos?(?: (?:endosc[oó]picos?|finale?s?))?|juicio(?: cl[ií]nico| diagn[oó]stico)?|i\.?d\.?g\.?|idx|dg|dx)\s*[:\n.])/i;
var SIGUE = /\n\s*(recomendaciones|indicaciones|sugerencias|biopsias?|procedimientos?|test de ureasa|ureasa|es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon|frascos?)\b[^\n:]{0,30}:/i;
function prepara(raw) {
  var C = EP.limpiar(raw), q = C.q, n = q.ruts + q.fichas + q.nombres + q.fechas + q.correos, L = EP.espacios(C.texto).split('\n').filter(function (l) { var f = IDEN.test(l) || (EP.FIRMA.test(l.trim()) && l.length < 90); if (f) n++; return !f; });
  var t = L.join('\n').replace(/\b(?:el |la )?paciente[\s,]*(?=[,.])[,.\s]*/gi, '').replace(/,\s*\./g, '.').replace(/____/g, '…').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(), m = CONC.exec(t), co = null;
  if (m) { var a = m.index + m[1].length, z = t.slice(a), s = SIGUE.exec(z); co = [a, s ? a + s.index : t.length]; }
  return { t: t, co: co, borrados: n };
}
// palabras con su lugar en el texto
function palabras(t) { var o = [], re = /[a-záéíóúüñ]+|\d+(?:[.,]\d+)?/gi, m; while ((m = re.exec(t))) o.push({ i: m.index, f: m.index + m[0].length, w: nrm(m[0]).replace(',', '.') }); return o; }
// de qué palabras del texto salió esto: la ventana que más se le parece, desde donde quedó la anterior
function ubica(W, src, desde) {
  var S = palabras(src).map(function (x) { return x.w; }), mejor = null; if (!S.length) return null;
  for (var v = 0; v < 2 && !mejor; v++) for (var i = v ? 0 : desde; i < W.length; i++) {
    if (S.indexOf(W[i].w) < 0 || S.indexOf(W[i].w) > 2) continue; var k = 0, u = i, n = 0;
    for (var j = i; j < W.length && j < i + S.length + 4 && k < S.length; j++) { var p = S.indexOf(W[j].w, k); if (p >= 0 && p - k < 4) { n++; k = p + 1; u = j; } }
    if (n >= Math.max(1, S.length * .6) && (!mejor || n - (u - i) * .1 > mejor.s)) mejor = { a: i, z: u, s: n - (u - i) * .1 };
  }
  return mejor;
}
var DROGA = '(?:midazolam|fentanil[oa]?|fentanyl|propofol|lidoca[ií]na|xiloca[ií]na|ketamina|dexmedetomidina|dormicum)(?:\\s+(?:en\\s+)?(?:spray|gel|t[oó]pica|far[ií]ngea|ev|iv|endovenos[oa]))*(?:\\s*\\d+(?:[.,]\\d+)?\\s*(?:mg|mcg|ug|[µμ]g|gamm?as|ml|cc)\\b)?(?:\\s+(?:ev|iv|endovenos[oa])\\b)?';
var BAJO = new RegExp('(?:,\\s*)?\\b(?:bajo|con|previa) (?:sedaci[oó]n|sedoanalgesia|anestesia)(?: (?:general|consciente|profunda|moderada|superficial|endovenosa|ev|iv))*(?:,? (?:con|a base de) ' + DROGA + '(?:(?:,| y| e| m[aá]s|\\s*\\+) ' + DROGA + ')*)?\\s*,?', 'gi');
// «hasta el sigmoides, donde a 25 cm se observa…»: son dos frases, y la segunda ocurre en ese sitio
var DONDE = /(\bhasta (?:el |la |los )?([a-záéíóúñ]+(?: (?:hep[aá]tico|espl[eé]nico|terminal|gastroesof[aá]gica|duodenal|g[aá]strico))?)),? (?:en )?(?:donde|lugar en (?:el )?que) /gi;
var VACIAS = /^(de|del|la|las|los|el|en|con|sin|que|se|y|e|o|u|a|al|un|una|unos|unas|por|para|su|sus|lo|es|son|como|no|ni|mas|hasta|desde|esta|este|muy|asi|resto|observa|observan|aprecia|aprecian|evidencia|identifica|realiza|realizan|toma|toman|introduce|avanza|progresa|paciente|examen|mucosa|aspecto|normal|normales|tipo|nivel|cara|hallazgos?|lesiones|informe|endoscop[a-z]*|colonoscop[a-z]*|eda|previa?|bajo|sedacion|premedicacion|consentimiento|informado|equipo|procedimiento|alteraciones|particularidades|patologic[ao]s|significativ[ao]s|caracteristicas|limites|demas|conservad[ao]s?|indemne|restante|donde|sitio|lugar)$/;
// qué examen es: lo que dice el título; si no hay, las secciones que trae; si tampoco, de qué órganos habla
function examen(cuerpo, Q) {
  var c = 0, e = 0; cuerpo.split('\n').forEach(function (l) { var m = /^\s*(?:informe(?: de)?\s+)?((?:v[ií]deo)?(?:ileo)?colonoscop|rectosigmoidoscop|edb\b|(?:v[ií]deo)?endoscop|esofagogastro|gastroscop|eda\b)/i.exec(l); if (!m || !(TITU.test(l) || /^[^.:\n]{3,60}[.:]/.test(l))) return; if (/colono|sigmoido|edb/i.test(m[1]) || /baja/i.test(l.slice(0, 60))) c = 1; else e = 1; if (/\by\b.{0,20}colonoscop/i.test(l.slice(0, 90))) c = 1; });
  if (c || e) return c && e ? 'ambos' : c ? 'colono' : 'eda'; if (Q.order.length) return Q.exam || 'eda';
  var n = nrm(cuerpo), k = function (re) { return (n.match(re) || []).length; }; return k(/\b(colon|sigmoides|ciego|cecal|ileon|ileocecal|recto|rectal|boston|ascendente|transverso|descendente|hemorroid|diverticul)/g) > k(/\b(esofag|estomag|gastri|gastro|duoden|antro|antral|piloro|bulbo|cardias|fundus|hiatal|hill|incisura)/g) ? 'colono' : 'eda';
}
function lee(raw) {
  var P = prepara(raw), t = P.t, cuerpo = P.co ? t.slice(0, P.co[0]) + t.slice(P.co[0], P.co[1]).replace(/[^\n]/g, ' ') + t.slice(P.co[1]) : t;
  if (P.co && !cuerpo.trim()) { cuerpo = t.replace(CONC, function (m, a, b) { return a + b.replace(/./g, ' '); }); P.co = null; }
  var W = palabras(t), Q = EP.parse(EP.espacios(cuerpo)), ex = examen(cuerpo, Q); if (!Q.sed) Q.sed = (cuerpo.match(/[^.\n]*\b(?:midazolam|fentan[iy]l|propofol|lidoca[ií]na|xiloca[ií]na|dormicum|sin sedaci[oó]n)[^.\n]*/i) || [''])[0].trim();
  // el título del informe («COLONOSCOPIA») solo dice qué examen es
  var ind = (cuerpo.match(/^\s*(?:indicaci[oó]n|motivo)(?: del (?:examen|procedimiento|estudio)| de (?:consulta|derivaci[oó]n))?\s*:[ \t]*(\S.*?)[ \t.]*$/im) || [])[1] || '';
  var limpio = cuerpo.split('\n').map(function (l) { return TITU.test(l) || /^\s*(?:indicaci[oó]n|motivo)\b[^:\n]{0,30}:/i.test(l) ? '' : l.replace(/^\s*(?:v[ií]deo)?(?:colonoscop[ií]a|endoscop[ií]a(?: digestiva alta)?|eda)(?: total| completa)?\s*[:.]\s*/i, ''); }).join('\n').replace(BAJO, ' ').replace(DONDE, '$1. En $2 ').replace(/(leng[uü]etas?[^.\n]*?)\b(praga c)/gi, function (m, a, b) { return /barrett/i.test(a) ? m : a + 'Barrett ' + b; }).replace(/^\s*(premedicaci[oó]n|sedaci[oó]n|sedoanalgesia)\s*:.*$/gim, '').replace(/…/g, ' ').replace(/(?:mucosa|zonas?|parches?)( de mucosa)?( antral| corporal| g[aá]strica| del antro| de antro)? (eritematosa|congestiva|erosiva)s?/gi, function (m, a, b, c) { return 'gastropatía' + (b || '') + ' ' + c.toLowerCase(); });
  return { P: P, t: t, W: W, Q: Q, ex: ex, limpio: limpio, ind: ind };
}

// ---------- 2) al informe ----------
function pone(R) {
  var antes = U.state()._rid; U.rapido.newReport(R.ex); if (MIO && MIO === antes && U.est) U.est.descarta(antes); // el que esta misma pantalla armó antes no queda estacionado
  var st = U.state(), its = DX.parse(R.limpio).items, prev = {}, luz = [], desde = 0; MIO = st._rid;
  Object.keys(st.sections).forEach(function (k) { (st.sections[k].findings || []).forEach(function (f) { prev[f.uid] = 1; }); });
  var va = function (it) { return it.kind !== 'concl' && it.kind !== 'cmd' && it.kind !== 'neg' && it.status === 'ok' && !it.low; };
  DX.apply(its.filter(va), {});
  // sedación y preparación: lo que nombró su texto reemplaza a lo que la app supone
  var dx = R.ex === 'colono' ? 'col_datos' : 'eda_datos', V = st.sections[dx] && st.sections[dx].v, sv = R.Q.sed ? EP.sedVals(R.Q.sed, R.ex === 'colono' ? 'colono' : 'eda') : [];
  if (V && sv.length) { V[dx === 'col_datos' ? 'premed' : 'sedacion'] = sv; [['midazolam', 'mg', 'midaz', 'midazolam_mg'], ['fentan[iy]lo?', 'mcg|ug|[µμ]g|gamm?as', 'fenta', 'fentanilo_ug'], ['propofol', 'mg', 'propo', 'propofol_mg']].forEach(function (d) { var m = new RegExp(d[0] + '\\s*(?:ev|iv|endovenoso)?\\s*:?\\s*(\\d+(?:[.,]\\d+)?)\\s*(?:' + d[1] + ')\\b', 'i').exec(R.Q.sed); if (m) V[dx === 'col_datos' ? d[2] : d[3]] = +m[1].replace(',', '.'); }); }
  var U0 = {}; Object.keys(st.sections).forEach(function (k) { U0[k] = (st.sections[k].findings || []).filter(function (f) { return !prev[f.uid]; }); });
  its.forEach(function (it) {
    var u = ubica(R.W, it.src, desde), si = va(it), x = { it: it, a: u ? u.a : -1, z: u ? u.z : -1, si: si, sec: it.sec || '' }; if (u) desde = u.z + 1; else if (it.kind === 'concl') return;
    if (si && it.kind === 'find' && it.r && it.r.it.f) { var L = U0[it.r.it.s.id] || [], i = 0; while (i < L.length && L[i].fid !== it.r.it.f.id) i++; if (i < L.length) { x.uid = L[i].uid; x.sec = it.r.it.s.id; L.splice(i, 1); } else x.act = 1; }
    luz.push(x);
  });
  if (sv.length) { // solo las palabras de la sedación y sus dosis, nunca la frase entera donde vienen
    var us = ubica(R.W, R.Q.sed.replace(/\d+([.,]\d+)?\s*(mg|mcg|ug|ml|cc)?/gi, ' '), 0), W = R.W, si = {}, pri = 1, i;
    if (us) { for (i = us.a; i <= us.z; i++) if (SEDW.test(W[i].w)) si[i] = 1; for (i = us.a; i <= Math.min(us.z + 2, W.length - 1); i++) if (/^\d/.test(W[i].w) && si[i - 1] && W[i + 1] && /^(mg|mcg|ug|g|gamm?as|ml|cc)$/.test(W[i + 1].w)) si[i] = si[i + 1] = 1; else if (/^(y|e|con|mas|de|en)$/.test(W[i].w) && si[i - 1] && W[i + 1] && SEDW.test(W[i + 1].w)) si[i] = 1;
      for (i = us.a; i <= us.z + 2; i++) if (si[i]) { var a = i; while (si[i + 1]) i++; luz.push({ a: a, z: i, si: true, sec: dx, it: { kind: 'act', src: R.Q.sed }, mas: !pri }); pri = 0; } }
  }
  if (R.ind && V) { var fo = dx === 'col_datos' ? 'indic_txt' : 'indicacion_otra', fm = dx === 'col_datos' ? 'indic' : 'indicacion', o = ((U.ctx.SEC[dx].fields.filter(function (f) { return f.id === fm; })[0] || {}).options || []).filter(function (o) { return nrm(o.v) === nrm(R.ind) || nrm(o.label) === nrm(R.ind); })[0], ui = ubica(R.W, 'indicacion ' + R.ind, 0) || ubica(R.W, R.ind, 0); if (o) V[fm] = [o.v]; else V[fo] = R.ind; if (ui) luz.push({ a: ui.a, z: ui.z, si: true, sec: dx, it: { kind: 'act', src: R.ind } }); }
  R.luz = luz.sort(function (a, b) { return a.a - b.a; }); R.boston = its.filter(function (i) { return i.prepw; })[0];
  R.resto = resto(R); concilia(R); U.mapa.renderAll(); return R;
}
// lo que no se usó: las palabras que ninguna parte del informe recogió
function resto(R) {
  var W = R.W, c = [], o = [], t = R.t, co = R.P.co; R.luz.forEach(function (x) { if (x.si && x.a >= 0) for (var i = x.a; i <= x.z; i++) c[i] = 1; });
  var titulo = {}; t.split('\n').reduce(function (p, l) { if (TITU.test(l)) titulo[p] = p + l.length; return p + l.length + 1; }, 0);
  var fuera = function (w) { if (co && w.i >= co[0] && w.i < co[1]) return true; return Object.keys(titulo).some(function (a) { return w.i >= +a && w.i < titulo[a]; }); };
  for (var i = 0; i < W.length; i++) {
    if (c[i] || fuera(W[i])) continue; var a = i, z = i; while (z + 1 < W.length && !c[z + 1] && !fuera(W[z + 1]) && !/[.;\n]/.test(t.slice(W[z].f, W[z + 1].i))) z++;
    i = z; var pes = 0; for (var j = a; j <= z; j++) if (/^\d/.test(W[j].w) || !VACIAS.test(W[j].w)) pes++;
    while (a < z && /^(y|e|o|de|del|la|el|los|las|que|se|con|en|a|al)$/.test(W[a].w) && !/^(en|con)$/.test(W[a].w)) a++; if (!pes || sitio(R, a, z) || comun(R, t.slice(W[a].i, W[z].f))) continue; if (/^\d/.test(W[a].w) && a > 0 && !/[.;\n]/.test(t.slice(W[a - 1].f, W[a].i))) a--;
    var tx = t.slice(W[a].i, W[z].f).replace(/\s+/g, ' ').trim().replace(/^(es[oó]fago|est[oó]mago|duodeno|colon|recto|[ií]leon)\s*:\s*/i, ''), sug = null, sec = ''; if (EP.esTitulo && EP.esTitulo(tx)) continue;
    R.luz.forEach(function (x) { if (x.a >= 0 && x.a <= z) sec = x.sec || sec; if (!x.si && x.a >= 0 && x.a <= z && x.z >= a && x.it.status === 'warn' && x.it.named && !x.it.low && x.it.r) sug = x.it; });
    if (sug && o.some(function (y) { return y.sug === sug; })) sug = null; // la misma tarjeta se pregunta una vez
    o.push({ a: a, z: z, t: tx, sec: sec, sug: sug, mal: !!sug || (EP.anormal(tx.replace(/\b(?:distal(?:mente)?|proximal(?:mente)?|adyacente|junto|vecin[oa]|frente|marcando|marca) (?:a |de )?la(?:s)? lesi[oó]n(?:es)?/gi, ' ')).length > 0 && !pegada(R, a, z)) || SERIO.test(nrm(tx)) });
  }
  return o;
}
var SERIO = /colectomi|gastrectomi|bypass|\bmanga\b|billroth|\broux\b|anastomosis|funduplicatura|colostomi|ileostomi|reservorio|hartmann|protesis|\bstent|cuerpos? extran|perforaci|\bno (se )?(logra|alcanza|progresa|avanza|intuba|llega|explora|permite|franquea|evalua)|incomplet|infranqueable/;
// «Mucosa de antro con atrofia, Kimura C2»: el trozo suelto dice lo mismo que el hallazgo de su misma frase
function pegada(R, a, z) {
  var W = R.W, w = W.slice(a, z + 1).map(function (x) { return x.w; }).filter(function (x) { return x.length > 4 && EP.anormal(x).length; });
  return R.luz.some(function (y) { if (!y.si || y.a < 0) return false; var i = y.a > z ? z : y.z, j = y.a > z ? y.a : a; if (j < i || j - i > 2 || /[.;\n]/.test(R.t.slice(W[i].f, W[j].i))) return false; var d = nrm((y.it.label || '') + ' ' + (y.it.r ? y.it.r.label : '') + ' ' + y.it.src); return w.length && w.every(function (x) { return d.indexOf(x.slice(0, 5)) >= 0; }); });
}
// su conclusión contra el informe: lo anormal que concluyó y no aparece en ninguna parte se pregunta, nunca se calla
function concilia(R) {
  var W = R.W, inf = nrm(U.toText()).replace(/,/g, '.'), dice = function (n) { return new RegExp('(^|[^\\d.])' + String(n).replace('.', '\\.') + '(?![\\d]|\\.\\d)').test(inf); };
  R.luz.forEach(function (x) { // una medida de su texto que quedó marcada como leída y no llegó a la hoja: a la vista
    if (!x.si || x.a < 0 || x.it.kind !== 'find') return; for (var i = x.a; i < x.z; i++) { var n = +W[i].w, u = W[i + 1].w; if (!(n > 0) || !/^(mm|cm)$/.test(u) || dice(n) || dice(u === 'mm' ? n / 10 : n * 10)) continue; var d = i; while (d > x.a && i - d < 4 && !/[.;,\n]/.test(R.t.slice(W[d - 1].f, W[d].i))) d--; R.resto.push({ a: i, z: i + 1, t: R.t.slice(W[d].i, W[i + 1].f).replace(/\s+/g, ' '), sec: x.sec, sug: null, mal: false }); }
  });
  if (!R.P.co) return; var rep = nrm(U.toText()) + ' ' + nrm(R.resto.filter(function (x) { return x.mal; }).map(function (x) { return x.t; }).join(' ')), raiz = function (w) { return w.slice(0, 5); };
  R.t.slice(R.P.co[0], R.P.co[1]).replace(CONC, '$1').split(/\n+|\.\s+/).map(function (l) { return l.replace(/^\s*(\d+[.)-]+|[-•*·])\s*/, '').replace(/[.\s]+$/, '').trim(); }).filter(function (l) { return l && EP.anormal(l).length; }).forEach(function (l) {
    var w = palabras(l).map(function (x) { return x.w; }).filter(function (x) { return x.length > 4 && !VACIAS.test(x) && !ANAT.test(x); }); if (!w.length || w.some(function (x) { return rep.indexOf(raiz(x)) >= 0; })) return;
    var it = []; try { it = DX.parse(l).items.filter(function (i) { return i.kind === 'find' && i.named && !i.low && i.r && i.r.it.f; }); } catch (e) { } R.resto.push({ a: -1, z: -1, t: l, sec: it[0] ? it[0].r.it.s.id : '', sug: it[0] || null, mal: true, co: 1 });
  });
}
// frase de mucosa normal en sitios que la app ya describe, o «buena preparación» cuando también dio el Boston
var ANAT = /^(esofago|estomago|duodeno|colon|ileon|terminal|recto|ciego|bulbo|duodenal|segunda|porcion|antro|cuerpo|fondo|piloro|valvula|ileocecal|orificio|apendicular|union|escamocolumnar|gastroesofagica|esofagogastrica|cardias|incisura|angulo|ascendente|transverso|descendente|sigmoides|tercios?|superior|medio|inferior|gastrica|esofagica|colonica|rectal|buena|adecuada|excelente|preparacion|habituales|habitual|permeable|centrado|vascular|patron|pliegues|calibre|distensibilidad|bulbo|d1|d2|canal|anal|explora|recorre|visualiza|revisa|introduce|colonoscopio|endoscopio|gastroscopio|completa|total)$/;
function comun(R, tx) {
  tx = tx.replace(/\bd ?[12]\b/gi, 'duodeno');
  var w = palabras(tx).map(function (x) { return x.w; }), n = nrm(tx); if (EP.anormal(tx).length || /\bno (se )?(explora|alcanza|logra|visualiza|intuba|avanza|progresa|llega|evalua|consigue|permite|puede|pudo)/.test(n)) return false;
  if (/^(no|sin)\b/.test(n) && w.every(function (x) { return VACIAS.test(x) || ANAT.test(x) || NEGO.test(x); })) return true; // «No se observan pólipos ni otras lesiones»
  if (w.some(function (x) { return !VACIAS.test(x) && !ANAT.test(x); })) return false;
  return /preparacion/.test(n) ? !!R.boston || R.luz.some(function (x) { return x.si && x.it.scale === 'boston'; }) : /\b(normal(es)?|sin (alteraciones|lesiones|hallazgos|particularidades)|habitual(es)?|conservad[ao]s?|permeable)\b/.test(n);
}
var NEGO = /^(otr[ao]s?|lesion|polipos?|ulceras?|erosion(es)?|masas?|tumores|estenosis|sangrado|activo|varices|elevadas|deprimidas|divertic[a-z]*|angiodisplasias?|angiectasias?|hemorroides|fisuras?|signos|inflamacion|estigmas?|reciente|contenido|hematico)$/;
var SEDW = /^(midazolam|fentanil[oa]?|fentanyl|propofol|lidocaina|xilocaina|ketamina|dexmedetomidina|dormicum|simeticona|sedacion|sedoanalgesia|premedicacion|anestesia|anestesista|anestesiologo|spray|gel|topica|faringea|ev|iv|endovenos[oa]|consciente|profunda|bajo|sin)$/;
// «En colon» suelto delante de «ascendente, pólipo…»: ese sitio ya está en el hallazgo que sigue en la misma frase
function sitio(R, a, z) {
  var W = R.W, y = R.luz.filter(function (x) { return x.si && x.a > z && x.a <= z + 2 && !/[.;\n]/.test(R.t.slice(W[z].f, W[x.a].i)); })[0]; if (!y) return false;
  var S = U.ctx.SEC[y.sec], v = nrm((S ? S.title + ' ' : '') + (y.it.r && y.it.r.pv ? JSON.stringify(y.it.r.pv.vals || {}) : '')); for (var i = a; i <= z; i++) if (!VACIAS.test(W[i].w) && v.indexOf(W[i].w) < 0) return false; y.a = a; return true;
}
function nota(x) { // tal cual, al final de su sección
  var st = U.state(), eda = st.exam !== 'colono', s = st.sections[x.sec], k = s && 'note' in s || s && s.findings ? x.sec : eda ? 'estomago' : 'colon'; s = st.sections[k]; if (!s) return;
  U.mapa.snapshot(); var t = x.t.charAt(0).toUpperCase() + x.t.slice(1).replace(/[.\s]*$/, '') + '.'; s.note = (s.note ? s.note.replace(/\s*$/, '') + ' ' : '') + t; if (x.mal) s.nHall = true; U.mapa.renderAll();
}

// ---------- 3) la pantalla ----------
function cierra() { if (!OV) return; var o = OV; OV = null; clearInterval(o.rel); document.removeEventListener('keydown', o.key, true); if (o.det) o.det.inert = false; document.documentElement.classList.remove('prim-on'); o.el.remove(); }
function teclas(e) {
  if (!OV || document.querySelector('.nubov')) return; var t = e.target, dentro = OV.el.contains(t), esc = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '');
  if (!dentro || e.ctrlKey || e.metaKey) e.stopPropagation();
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!OV.locked) sale(); else if (D) inicio(); return; }
  if (e.key === 'Tab') { var Q = [].filter.call(OV.el.querySelectorAll('button,textarea,input,select,summary,a[href],[tabindex="0"]'), function (x) { return !x.disabled && x.getClientRects().length; }), qi = Q.indexOf(document.activeElement); if (Q.length && (e.shiftKey ? qi <= 0 : qi === Q.length - 1 || qi < 0)) { e.preventDefault(); e.stopPropagation(); Q[e.shiftKey ? Q.length - 1 : 0].focus(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && OV.lee) { e.preventDefault(); OV.lee(); return; }
  if (OV.locked && !D && !esc && /^[0-9]$/.test(e.key)) { var k = e.key; e.preventDefault(); e.stopPropagation(); clave(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); }
}
function abre(txt) {
  cierra(); D = null; var lk = abrazada(), el = mk('div', 'prim'); el.setAttribute('data-libre', ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Traer mi informe');
  OV = { el: el, locked: lk, key: teclas, det: document.querySelector('.acclock:not(.nubov)') }; if (OV.det) OV.det.inert = true; if (lk) el.classList.add('prcer');
  document.addEventListener('keydown', teclas, true); document.documentElement.classList.add('prim-on'); document.body.appendChild(el); inicio(txt);
}
function cabeza(sub) {
  var h = mk('header', 'prhd'), l = mk('div', 'prlg'); l.innerHTML = U.logo ? '<i>' + U.logo(20) + '</i>' : ''; l.appendChild(mk('b', null, 'EndoInforme')); h.appendChild(l);
  var n = mk('nav'); if (OV.locked) { if (window.EndoNube && EndoNube.hay && EndoNube.hay()) n.appendChild(btn('prlk', 'Ya tengo cuenta', function () { cuenta(); })); n.appendChild(btn('prlk', 'Tengo la clave', clave)); }
  else { var x = btn('prx', '×', sale); x.setAttribute('aria-label', 'Cerrar'); n.appendChild(x); } h.appendChild(n); void sub; return h;
}
function clave() { cierra(); } // detrás está la pantalla de la clave
function cuenta() { cierra(); EndoNube.entra(function () { abre(); }); }
function inicio(txt) {
  if (D && D.R) deja(); D = null; var el = OV.el; el.innerHTML = ''; el.className = 'prim' + (OV.locked ? ' prcer' : ''); el.appendChild(cabeza());
  var b = mk('main', 'prin'), ta = mk('textarea', 'prta'), msg = mk('p', 'prms'), ar = mk('input'); msg.setAttribute('role', 'alert');
  b.appendChild(mk('h1', null, 'Pega un informe tuyo')); b.appendChild(mk('p', 'prsu', 'Tal como lo escribes siempre. En un minuto lo ves al día: ordenado, con su mapa y con lo que falta.'));
  ta.placeholder = 'Pega aquí el texto de una EDA o una colonoscopia'; ta.setAttribute('aria-label', 'Texto de tu informe'); ta.spellcheck = false; ta.value = typeof txt === 'string' ? txt : ''; b.appendChild(ta);
  var f = mk('div', 'prac'), ok = btn('btn primary', 'Leer mi informe', function () { OV.lee(); }), arB = btn('btn', 'Elegir Word o PDF', function () { ar.click(); }), ej = btn('btn ghost', 'Prueba con este', function () { ta.value = EJ; mira(); OV.lee(); });
  ar.type = 'file'; ar.accept = EP.ACEPTA; ar.hidden = true; f.appendChild(ok); if (window.EndoLeer) f.appendChild(arB); f.appendChild(ej); b.appendChild(f); b.appendChild(ar); b.appendChild(msg);
  b.appendChild(mk('p', 'prpr', 'Se lee aquí mismo, sin internet. No hace falta el nombre ni el RUT: si vienen, se borran antes de leer y no se guardan.'));
  var mira = function () { ok.disabled = ta.value.trim().length < 12; msg.textContent = ''; }; ta.addEventListener('input', mira); mira();
  var trae = function (fl) { if (!fl) return; msg.textContent = 'Leyendo ' + fl.name + '…'; window.EndoLeer.leer(fl).then(function (r) { if (!OV) return; ta.value = r.texto || ''; mira(); if (!ok.disabled) OV.lee(); else msg.textContent = 'No encontré texto en ese archivo.'; }, function (e) { msg.textContent = e && e.claro ? e.message : 'No pude leer ese archivo. Copia el texto y pégalo aquí.'; }); };
  ar.addEventListener('change', function () { trae(ar.files[0]); ar.value = ''; });
  b.addEventListener('dragover', function (e) { e.preventDefault(); b.classList.add('sobre'); }); b.addEventListener('dragleave', function () { b.classList.remove('sobre'); }); b.addEventListener('drop', function (e) { e.preventDefault(); b.classList.remove('sobre'); if (e.dataTransfer.files[0] && window.EndoLeer) trae(e.dataTransfer.files[0]); });
  OV.lee = function () { if (ok.disabled) return; var R; try { R = pone(lee(ta.value)); } catch (e) { console.error('primer', e); msg.textContent = 'No pude leer ese texto. Prueba con otro informe.'; return; }
    if (!R.luz.some(function (x) { return x.si; })) { deja(); msg.textContent = 'No reconocí un informe de EDA o colonoscopia en ese texto.'; return; } OV.lee = null; D = { R: R, t0: Date.now(), salta: {}, n0: 0, tx: ta.value }; leyendo(); };
  el.appendChild(b); if (window.innerWidth > 820) setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) { } }, 40);
}
// el informe de siempre, con lo que se entendió marcado
function documento(R) {
  var d = mk('div', 'prdoc'), t = R.t, W = R.W, m = [], i; R.luz.forEach(function (x, n) { if (x.si && x.a >= 0) m.push([W[x.a].i, W[x.z].f, 'e', n]); }); R.resto.forEach(function (x, n) { if (x.a >= 0) m.push([W[x.a].i, W[x.z].f, 'n', n]); }); if (R.P.co) m.push([R.P.co[0], R.P.co[1], 'c', 0]);
  m.sort(function (a, b) { return a[0] - b[0]; }); var p = 0; for (i = 0; i < m.length; i++) { if (m[i][0] < p) { if (m[i][1] <= p) continue; m[i][0] = p; } if (m[i][0] > p) d.appendChild(document.createTextNode(t.slice(p, m[i][0]))); var s = mk('span', 'pr' + m[i][2], t.slice(m[i][0], m[i][1])); s._n = m[i][3]; d.appendChild(s); p = m[i][1]; }
  d.appendChild(document.createTextNode(t.slice(p))); return d;
}
function leyendo() {
  var el = OV.el, R = D.R; el.innerHTML = ''; el.appendChild(cabeza()); el.classList.add('prsle');
  var b = mk('main', 'prlee'), h = mk('div', 'prhoja'), d = documento(R), z = mk('i', 'prhaz'); h.appendChild(d); h.appendChild(z); b.appendChild(h); el.appendChild(b); el.scrollTop = 0; D.doc = d;
  if (quieto() || !d.animate) { [].forEach.call(d.children, function (s) { s.classList.add('si'); }); resultado(false); return; }
  var H = Math.min(h.offsetHeight, window.innerHeight - h.getBoundingClientRect().top), ms = Math.max(700, Math.min(1250, H * 3.2)), T = h.getBoundingClientRect().top, yo = OV;
  z.animate([{ transform: 'translateY(-40px)', opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .92 }, { transform: 'translateY(' + H + 'px)', opacity: 0 }], { duration: ms, easing: 'linear', fill: 'both' });
  [].forEach.call(d.children, function (s) { var r = s.getBoundingClientRect(); setTimeout(function () { s.classList.add('si'); }, Math.max(0, Math.min(1, (r.bottom - T) / H)) * ms); });
  setTimeout(function () { if (OV === yo && D && D.R === R) resultado(true); }, ms + 260);
}
// copia de la hoja de verdad, sin sus botones. Los ids se cambian para que los dibujos no dependan de la hoja tapada
function hoja() {
  var o = document.getElementById('paper'), s = mk('div', 'sheet prsh'), p = mk('div', 'paper'); p.innerHTML = o.innerHTML.replace(/\bid="([^"]+)"/g, 'id="pr_$1"').replace(/url\((&quot;|["']?)#/g, 'url($1#pr_').replace(/((?:xlink:)?href)="#/g, '$1="#pr_');
  [].forEach.call(p.querySelectorAll('.medrec,.vivblk,button,.sig,.mrbar'), function (x) { x.remove(); });
  [].forEach.call(p.querySelectorAll('[role],[tabindex],[title],[contenteditable],[style*="cursor"]'), function (x) { ['tabindex', 'title', 'contenteditable'].concat(x.tagName === 'svg' ? [] : 'role').forEach(function (a) { x.removeAttribute(a); }); x.style.cursor = ''; });
  s.appendChild(p); return s;
}
function resultado(vuela) {
  var el = OV.el, R = D.R, de = []; if (vuela) [].forEach.call(D.doc.querySelectorAll('.pre'), function (s) { var x = R.luz[s._n], r = s.getClientRects()[0]; if (!r || r.bottom < 0 || r.top > window.innerHeight || de.length > 6 || x.it.kind === 'normal') return; de.push({ x: x, r: r, t: s.textContent.length > 46 ? s.textContent.slice(0, 44) + '…' : s.textContent }); });
  el.innerHTML = ''; el.classList.remove('prsle'); el.classList.add('prsre'); el.appendChild(cabeza()); var b = mk('main', 'prre'), iz = mk('div', 'priz'), de2 = mk('aside', 'prde'); D.iz = iz; D.pan = de2; b.appendChild(iz); b.appendChild(de2); el.appendChild(b);
  D.ent = R.luz.filter(function (x) { return x.si && !x.mas; }).length; pintaHoja(); D.n0 = cola().length + malos().length; panel(); if (!vuela) return;
  iz.firstChild.classList.add('entra'); de.forEach(function (o, i) {
    var q = (o.x.uid && iz.querySelector('[data-h*="|' + o.x.uid + '|"]')) || iz.querySelector('p[data-s="' + o.x.sec + '"]') || iz.querySelector('.hdr'), r = q && q.getClientRects()[0]; if (!r) return; var y = Math.min(r.top, window.innerHeight - 40), v = mk('div', 'prvu', o.t); el.appendChild(v);
    var a = 'translate(' + o.r.left + 'px,' + o.r.top + 'px)', z = 'translate(' + r.left + 'px,' + y + 'px)';
    v.animate([{ transform: a, opacity: 0 }, { transform: a, opacity: 1, offset: .12 }, { transform: z, opacity: 1, offset: .84 }, { transform: z, opacity: 0 }], { duration: 720, delay: i * 85, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'both' }).onfinish = function () { v.remove(); if (q.classList) { q.classList.add('prn'); } };
  });
}
function pintaHoja(x) {
  var iz = D.iz, y = iz.scrollTop; iz.innerHTML = ''; iz.appendChild(hoja()); iz.scrollTop = y; if (!x) return;
  var L = iz.querySelectorAll('[data-h="' + x.sec + '|' + (x.uid || '') + '|' + x.fid + '"]'); [].forEach.call(L, function (e) { e.classList.add('prn'); }); var e = L[0]; if (e) { var r = e.getBoundingClientRect(), c = iz.getBoundingClientRect(); if (r.top < c.top + 20 || r.bottom > c.bottom - 30) iz.scrollTo({ top: iz.scrollTop + r.top - c.top - c.height / 3, behavior: quieto() ? 'auto' : 'smooth' }); }
}

// ---------- 4) lo que falta, de a una cosa ----------
function kx(x) { return x.sec + '|' + (x.uid || '') + '|' + x.fid; }
function campoDe(x) { var s = U.ctx.SEC[x.sec], ss = U.state().sections[x.sec]; if (!s || !ss) return null; var fi = x.uid ? (ss.findings || []).filter(function (f) { return f.uid === x.uid; })[0] : null; if (x.uid && !fi) return null; var f = ((fi ? U.ctx.FIND[fi.fid] : s).fields || []).filter(function (y) { return y.id === x.fid; })[0]; return f && !f.spawn && /^(chips|loc|locs|multi|select|num|size|text)$/.test(f.type || 'text') ? { f: f, fi: fi, v: fi ? fi.v : ss.v } : null; }
function malos() { return D.R.resto.filter(function (x) { return x.mal && !x.ya && !x.fuera; }); }
function cola() { return U.hoja.faltan().L.filter(function (x) { return campoDe(x); }); }
function anillo(n, t) { var d = mk('div', 'pran'); d.innerHTML = '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18.500"/><circle cx="22" cy="22" r="18.500" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' + (100 - 100 * n / Math.max(1, t)) + '"/></svg>'; d.appendChild(mk('b', t > 9 ? 'lg' : null, n + '/' + t)); if (n >= t) d.classList.add('ok'); return d; }
function panel() {
  var p = D.pan, L = cola(), F = L.filter(function (x) { return !D.salta[kx(x)]; }), x = F.filter(function (y) { return y.bost && D.R.boston; })[0] || F[0], /* primero lo que su texto dejó a medias */ M = malos(), falt = L.length + M.length; p.innerHTML = ''; D.n0 = Math.max(D.n0, falt); var tot = D.ent + D.n0;
  var h = mk('div', 'prpc'); h.appendChild(anillo(tot - falt, tot)); var tx = mk('div'); tx.appendChild(mk('b', null, falt ? (falt === 1 ? 'Falta 1 dato' : 'Faltan ' + falt + ' datos') : 'No falta nada')); tx.appendChild(mk('span', null, D.ent === 1 ? 'Leí 1 dato de tu texto' : 'Leí ' + D.ent + ' datos de tu texto')); h.appendChild(tx); p.appendChild(h);
  if (M.length) duda(p, M[0]); else if (x) pregunta(p, x, F.length); else fin(p, falt); if (R0().resto.length) sobra(p); if (D.R.P.borrados) p.appendChild(mk('p', 'prno', 'Borré ' + pl(D.R.P.borrados, 'dato', 'datos') + ' de identificación (nombre, RUT, fecha o firma).'));
  var v = btn('prlk prot', OV.locked ? 'Probar con otro informe' : 'Traer otro informe', function () { inicio(''); }); p.appendChild(v);
}
function R0() { return D.R; }
function nomb(s) { return 'es ' + s.r.label.replace(/\s*\(.*?\)/g, '').toLowerCase(); }
function acepta(x) { var c = {}; c[x.sug.key] = { on: true }; DX.apply([x.sug], c); }
// un hallazgo de su texto que no se entendió del todo: se resuelve antes que nada, para que el informe nunca salga normal por omisión
function duda(p, x) {
  var q = mk('section', 'prq prdu'); q.setAttribute('aria-live', 'polite'); q.appendChild(mk('h2', null, x.sug ? '¿Lo entendí bien?' : 'Esto no lo entendí')); q.appendChild(mk('p', 'prqs', x.co ? 'Está en tu conclusión y no lo encontré en el texto:' : 'Tu texto dice:')); q.appendChild(mk('blockquote', null, x.t));
  var ac = mk('div', 'prqa'); if (x.sug) ac.appendChild(btn('btn primary', 'Sí, ' + nomb(x.sug), function () { acepta(x); listoEse(x); })); ac.appendChild(btn('btn' + (x.sug ? '' : ' primary'), 'Agregar tal cual', function () { nota(x); listoEse(x); })); ac.appendChild(btn('prlk', 'No va', function () { x.fuera = 1; panel(); })); q.appendChild(ac); p.appendChild(q);
}
function pregunta(p, x) {
  var c = campoDe(x), q = mk('section', 'prq'), voz = U.preguntan && U.preguntan.voz(x) || x.label; q.setAttribute('aria-live', 'polite'); q.appendChild(mk('h2', null, x.bost ? 'Escala de Boston' : voz)); q.appendChild(mk('p', 'prqs', x.bost && D.R.boston ? 'Escribiste «' + D.R.boston.src.replace(/^.*?(preparaci[oó]n[^,.;]*).*$/i, '$1').trim().toLowerCase() + '»' : 'No venía en tu texto'));
  var hechas = {}, fids = x.bost ? ['bost_d', 'bost_t', 'bost_i'].filter(function (id) { var f = U.ctx.SEC[x.sec].fields.filter(function (y) { return y.id === id; })[0]; return f && U.campo.ver(f, c.v, U.campo.ctx(U.ctx.SEC[x.sec])); }) : [x.fid], lento = !x.bost && !/^(chips|loc|select)$/.test(c.f.type || 'text'), hay = function (id) { var z = c.v[id]; return z !== undefined && z !== null && z !== '' && !(Array.isArray(z) && !z.length); }, yo = D, t = 0;
  var sig = function () { clearTimeout(t); if (D === yo && OV) panel(); }, listo = btn('btn primary', 'Listo', sig);
  fids.forEach(function (id) {
    var r = mk('div', 'prr'), host = mk('div', 'prv'); if (x.bost) r.appendChild(mk('span', null, { bost_d: 'Derecho', bost_t: 'Transverso', bost_i: 'Izquierdo' }[id])); r.appendChild(host); q.appendChild(r);
    U.campo.un(host, x.sec, c.fi, id, function () { hechas[id] = 1; U.hoja.refresh(); pintaHoja({ sec: x.sec, uid: x.uid, fid: id }); if (lento) { listo.disabled = !hay(id); return; } if (fids.every(hay)) { clearTimeout(t); t = setTimeout(sig, quieto() ? 0 : 380); } });
  });
  var ac = mk('div', 'prqa'); if (lento) { listo.disabled = true; ac.appendChild(listo); } ac.appendChild(btn('prlk', 'Saltar', function () { D.salta[kx(x)] = 1; panel(); })); q.appendChild(ac); p.appendChild(q);
}
function dura() { var s = Math.round((Date.now() - D.t0) / 1000); return s < 60 ? s + ' segundos' : Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + ' minutos'; }
function fin(p, falt) {
  var q = mk('section', 'prq prfin'); if (!D.dur) D.dur = dura(); q.appendChild(mk('h2', null, OV.locked ? 'Tu primer informe, al día en ' + D.dur : 'Tu informe, al día')); if (falt) q.appendChild(mk('p', 'prqs', 'Lo que saltaste queda marcado «por llenar».'));
  var ac = mk('div', 'prqa'); if (OV.locked) ac.appendChild(btn('btn primary', 'Copiar informe', puerta)); else { ac.appendChild(btn('btn primary', 'Seguir en el informe', sale)); } q.appendChild(ac); p.appendChild(q);
}
function sobra(p) {
  var L = D.R.resto.filter(function (x) { return !x.ya && (!x.mal || x.fuera); }), d = mk('details', 'prso'); if (!L.length) return; d.open = !!D.soOpen || L.length < 4 && window.innerWidth > 820; d.addEventListener('toggle', function () { D.soOpen = d.open; }); d.appendChild(mk('summary', null, 'No lo puse en el informe (' + L.length + ')'));
  L.forEach(function (x) { var r = mk('div', 'prsr'); r.appendChild(mk('q', null, x.t)); var a = mk('div'); if (x.sug) a.appendChild(btn('prlk', nomb(x.sug).replace('es ', 'Es '), function () { acepta(x); listoEse(x); })); a.appendChild(btn('prlk', 'Agregar tal cual', function () { nota(x); listoEse(x); })); r.appendChild(a); d.appendChild(r); }); p.appendChild(d);
}
function listoEse(x) { x.ya = 1; if (!x.mal || x.fuera) D.soOpen = true; U.hoja.refresh(); pintaHoja(); panel(); }

// ---------- 5) para copiar, la clave ----------
function puerta() {
  var p = D.pan; p.innerHTML = ''; var q = mk('section', 'prq prfin'); q.appendChild(mk('h2', null, 'Entra para copiarlo')); q.appendChild(mk('p', 'prqs', 'Copiar, imprimir y guardar piden tu clave. Tu informe te espera: al entrar aparece tal como lo dejaste.'));
  var ac = mk('div', 'prqa'), nb = window.EndoNube && EndoNube.hay && EndoNube.hay(); if (nb) ac.appendChild(btn('btn primary', 'Entrar con mi cuenta', function () { guarda(); var el = OV.el; el.hidden = true; EndoNube.entra(function () { el.hidden = false; }); }));
  ac.appendChild(btn('btn' + (nb ? '' : ' primary'), 'Tengo la clave de instalación', function () { guarda(); cierra(); })); q.appendChild(ac); p.appendChild(q); var m = mk('p', 'prno', '¿No tienes clave? Pídela a quien te mostró EndoInforme o escribe a '), a = mk('a', null, 'endoinforme.soporte@gmail.com'); a.href = 'mailto:endoinforme.soporte@gmail.com?subject=' + encodeURIComponent('Quiero usar EndoInforme'); m.appendChild(a); m.appendChild(document.createTextNode('.')); p.appendChild(m);
  p.appendChild(btn('prlk prot', 'Volver', panel));
}
// el informe de la prueba espera en esta pestaña (sin datos del paciente) hasta que se entre; con la cuenta la página se recarga
function guarda() { try { sessionStorage.setItem(KP, JSON.stringify({ t: Date.now(), s: U.state() })); } catch (e) { } }
function pend() { try { var x = JSON.parse(sessionStorage.getItem(KP) || 'null'); return x && x.s && Date.now() - x.t < 36e5 ? x : null; } catch (e) { return null; } }
function deja() { // salir de la prueba sin quedarse con ella
  if (!OV || !OV.locked || !MIO || U.state()._rid !== MIO) return; U.rapido.newReport(U.state().exam); if (U.est) U.est.descarta(MIO); MIO = ''; try { localStorage.removeItem(KD); localStorage.removeItem(KD + 'T'); sessionStorage.removeItem(KP); } catch (e) { } U.showHome();
}
function sale() { var h = !!(D && D.R), M = h ? malos() : []; M.forEach(nota); cierra(); // lo que quedó sin responder entra tal cual: su informe no pierde un hallazgo por cerrar
  D = null; if (h) { U.mapa.renderAll(); try { U.mapa.mview('pv'); } catch (e) { } toast(M.length ? 'Dejé ' + pl(M.length, 'frase tuya', 'frases tuyas') + ' tal cual en el informe. Revísalo antes de copiar' : 'Tu informe quedó aquí, listo para revisar', M.length ? 5000 : 3000); } }
// al desbloquear: ¿había un informe de prueba esperando?
function trae() {
  try { localStorage.setItem(K1, '1'); } catch (e) { } cierra(); D = null; var x = pend(); try { sessionStorage.removeItem(KP); } catch (e) { } if (!x) return false;
  if (U.state()._rid !== x.s._rid) U.loadState(x.s); U.hideHome(); U.mapa.renderAll(); U.primer.hecho = true; setTimeout(function () { toast('Aquí está tu informe. Revísalo y cópialo', 4200); }, 700); return true;
}
// la cuenta recarga la página: el borrador se deja puesto antes de que la app arranque
var ESP = pend(); if (ESP && !document.querySelector('.acclock')) { try { localStorage.setItem(KD, JSON.stringify(ESP.s)); localStorage.setItem(KD + 'T', String(Date.now())); } catch (e) { } setTimeout(function () { trae(); }, 350); }
window.EndoPrimer = U.primer = { abre: abre, trae: trae, hecho: false, activo: function () { return !!OV; }, _t: { prepara: prepara, lee: lee, pone: pone, EJ: EJ, dato: function () { return D; } } };

// ---------- entradas ----------
function boton(antes) { // en Plantillas (core.js)
  var b = btn('prtpl', '', function () { if (antes) antes(); abre(); }); b.appendChild(mk('b', null, 'Traer mi informe')); b.appendChild(mk('span', null, 'Pega un informe tuyo ya escrito y queda aquí, ordenado y con su mapa')); return b;
}
U.primer.boton = boton;
(function () { // equipo sin usuarios: la entrada queda bajo la clave; la primera vez, además, se abre sola
  var pf = A.PRUEBA && A.mode() === 'none' && document.querySelector('.acclock.acclk .accfoot'); if (!pf) return;
  pf.appendChild(btn('acclink', 'Probar con un informe', function () { abre(); })); if (A.primera()) abre();
})();
