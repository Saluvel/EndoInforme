// Quinta ronda de auditoría de la v1.2.80 (textos inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); }, NADA = /x{9}/;
// Dictar examen: [examen, frase, lo que tiene que decir la hoja o la tarjeta, lo que la hoja no puede decir]
var DIC = [
  ['eda', 'pólipo de 5 mm en cuerpo, no se biopsia', /BIOPSIAS: No/, /se toman biopsias/i],
  ['eda', 'úlcera de antro de 6 mm Forrest III, no se biopsia', /BIOPSIAS: No/, /se toman biopsias/i],
  ['colono', 'Colitis ulcerosa Mayo 1 hasta sigmoides, recto normal', /CON RECTO RESPETADO/, /compromete el recto/i],
  ['colono', 'colitis isquémica en descendente con recto respetado', /colitis isqu[ée]mica[^]*Mucosa rectal de aspecto normal/i, NADA],
  ['eda', 'Bypass gástrico en Y de Roux, anastomosis de 6 mm que no permite el paso', /ESTENOSIS DE ANASTOMOSIS GASTROYEYUNAL \(6mm\)/, /permeable, de/i],
  ['eda', 'Vólvulo gástrico organoaxial. Duodeno normal.', /DUODENO:\n[^\n]*aspecto normal/i, /no se eval[úu]a el duodeno/i],
  ['colono', 'Colitis ulcerosa hasta 40 cm, Mayo 2, resto normal hasta ciego', /40cm/, /E3/],
  ['eda', 'úlcera en bulbo de ocho milímetros segunda porción normal', /[úu]lcera[^\n]*8mm[^\n]*bulbo|bulbo[^\n]*[úu]lcera[^\n]*8mm/i, /[ÚU]LCERA[^\n]*SEGUNDA PORCI[ÓO]N/],
  ['colono', 'angiodisplasia en ciego de 5 mm ascendente normal', /ciego/i, /ANGIO[^\n]*ASCENDENTE/],
  ['eda', 'mucosa gástrica ectópica en esófago proximal', /HETEROTOPIA DE MUCOSA G[ÁA]STRICA EN ES[ÓO]FAGO/, /EST[ÓO]MAGO:\n[^\n]*ect[óo]pic/i],
  ['colono', 'Pólipo de 5 mm en ciego, pólipo de 4 mm en transverso, pólipo de 6 mm en sigmoides, todos resecados con asa fría', /(?:\(#\d\)\. Se realiza polipectom[íi]a[^.]*con asa fr[íi]a\.[^#]*){3}/, NADA],
  ['eda', 'úlcera en antro de 8 mm, se toman seis biopsias, duodeno normal', /6 muestras/, NADA],
  ['colono', 'colitis ulcerosa extensa mayo dos uceis cuatro', /UCEIS[^\n]*4/i, NADA],
  ['colono', 'crohn ileal con ses cd de seis', /SES-CD[^\n]*6/i, NADA],
  ['colono', 'poliposis con más de cien pólipos en todo el colon', /m[áa]s de 100/i, /100mm/],
  ['colono', 'Angiectasias múltiples en ciego', /m[úu]ltiples angi/i, /m[áa]s de 10/i],
  ['eda', 'acalasia se dilata con balón de treinta milímetros', /bal[óo]n[^\n]*30mm/i, /calibre estimado de 30mm/i],
  ['colono', 'dos pólipos sésiles de 4 y 5 mm en transverso, ambos resecados con asa fría', /ASA FR[ÍI]A/, NADA],
  ['colono', 'Hasta transverso por dolor.', /INCOMPLETA, HASTA COLON TRANSVERSO/, NADA],
  ['eda', 'gastritis antral cuerpo normal duodeno normal', /antro/i, /erosi/i],
  ['eda', 'Estómago con escasos restos hemáticos', /escasa cantidad de restos hem[áa]ticos/i, NADA],
  ['eda', 'Esófago con restos de sangre digerida', /No queda en el texto: «sangre digerida»/, /sangre fresca/i],
  ['eda', 'Várices esofágicas grandes con signos rojos, sin sangrado activo ligadura con 6 bandas', /LIGADURA EL[ÁA]STICA \(6 BANDAS\)/, NADA],
  ['colono', 'pólipo cero dos a de doce milímetros en sigmoides', /0-IIa[^\n]*12mm/, /\b0mm/],
  ['colono', 'pólipo plano elevado de 8 mm en transverso', /0-IIa[^\n]*8mm[^]*TRANSVERSO/, NADA],
  ['colono', 'lesión plana elevada con depresión central 0-IIa+IIc de 20 mm en ascendente', /0-IIa\+IIc[^\n]*20mm[^]*ASCENDENTE/, NADA],
  ['colono', 'Pólipo 0-IIa de 12 mm en descendente, mucosectomía en bloque, dos clips', /EMR\) en bloque[^\n]*2 clips/, NADA],
  ['eda', 'úlcera de 15 mm en curvatura menor, tercio medio del cuerpo, con vaso visible no sangrante', /15mm EN CURVATURA MENOR DEL CUERPO G[ÁA]STRICO, FORREST IIa/, /[ÚU]LCERA[^\n]*\n[^\n]*[ÚU]LCERA/],
  ['eda', 'erosiones en antro y cuerpo, sin sangrado', /erosiones[^\n]*(?:antro[^\n]*cuerpo|cuerpo[^\n]*antro)/i, /cuerpo extra[ñn]o/i],
  // segunda vuelta: lo que apareció al repasar con informes nuevos
  ['colono', 'preparación boston 2 2 3, examen hasta ángulo esplénico', /INCOMPLETA, HASTA [ÁA]NGULO ESPL[ÉE]NICO/, NADA],
  ['colono', 'boston 2 2 3, se llega a sigmoides por dolor', /INCOMPLETA, HASTA COLON SIGMOIDES/, NADA],
  ['eda', 'biopsias por cuatro de segunda porción y por uno de bulbo', /Frasco 1: Segunda porci[óo]n[^\n]*4 muestras[^]*Frasco 2: Bulbo[^\n]*1 muestra/, NADA],
  ['eda', 'biopsias gástricas por cinco, dos de antro, una de incisura y dos de cuerpo', /Antro[^\n]*2 muestras[^]*Incisura[^\n]*1 muestra[^]*Cuerpo[^\n]*2 muestras/, /Frasco 4/],
  ['colono', 'biopsias de ascendente por dos, transverso por dos y recto por dos', /Ascendente[^\n]*2 muestras[^]*Transverso[^\n]*2 muestras[^]*Recto[^\n]*2 muestras/, /Frasco 4/],
  ['eda', 'duodeno normal, biopsias por sospecha de celiaca', /warn biopsias por sospecha de celiaca/, /Frasco 1: Por sospecha/],
  ['colono', 'anastomosis ileotransversa permeable, sin lesiones', /ANASTOMOSIS ILEOC[ÓO]LICA PERMEABLE, DE ASPECTO NORMAL/, /hasta ciego/i],
  ['colono', 'hemicolectomía derecha previa con anastomosis indemne', /Paso del equipo no dictado/, NADA],
  ['colono', 'anastomosis colorrectal a 10 cm del margen anal, permeable, de aspecto normal', /A 10cm del margen anal se identifica anastomosis colorrectal permeable/, NADA],
  ['colono', 'lst granular mixta de 40 mm en ciego que compromete el orificio apendicular', /40[^]*orificio apendicular/, NADA],
  ['eda', 'anillo de schatzki dilatado con savary hasta 15 mm', /15mm/, /calibre estimado de 15mm/i],
  ['colono', 'cáncer de recto a 6 cm del margen anal, ocupa la mitad de la circunferencia', /6cm/, /circunferencial|100%/i],
  ['colono', 'colitis ulcerosa izquierda mayo dos con recto comprometido', /E2/, /hasta recto superior/i],
  ['eda', 'barrett C2M4, se biopsia según seattle', /C2M4[^]*Seattle/i, /Frasco 1: Seg[úu]n seattle/i],
  ['eda', 'hernia hiatal de tres centímetros con cameron', /cameron/i, NADA],
  ['colono', 'a los 15 cm del margen anal, pólipo de 4 mm', /15cm[^\n]*4mm|4mm[^\n]*15cm/, NADA],
  ['eda', 'bezoar en fondo gástrico', /bezoar/i, /divert[íi]culo/i],
  ['eda', 'acalasia con esófago dilatado', /acalasia/i, /post.?miotom/i],
  // sexta ronda
  ['eda', '3 cordones varicosos grandes con puntos rojos en tercio distal', /tercio inferior[^\n]*3 cordones/i, /ses[ií][óo]n/i],
  ['eda', 'várices esofágicas grandes en los tres tercios', /v[áa]rices esof[áa]gicas grandes[^\n]*tres tercios/i, /sesi[óo]n/i],
  ['eda', 'várices esofágicas pequeñas, tercera sesión de ligadura con 3 bandas', /sesi[óo]n n° 3/i, NADA],
  ['eda', 'pólipo sésil en antro (3)', /cantidad o son mil[ií]metros/, /3mm/],
  ['colono', 'no hay divertículos pero sí angiectasias en ciego (3)', /tres angiectasias/i, /divert[ií]culos en/i],
  ['colono', 'Pólipos en sigmoides (3), resecados con asa fría', /tres|3 p[óo]lipos/i, /3mm/],
  ['colono', 'Pólipo de 12 mm en sigmoides, asa caliente, clip x2', /2 (?:hemo)?clips|dos (?:hemo)?clips/i, /1 (?:hemo)?clip\b|un (?:hemo)?clip\b/i],
  ['colono', 'Divertículos de sigmoides a ascendente', /sigmoides[^\n]*(?:descendente|transverso)|(?:descendente|transverso)[^\n]*sigmoides/i, NADA],
  ['colono', 'divertículos en sigmoides, hasta ciego', /hasta ciego/i, /divert[ií]culos en[^\n.]*ciego/i],
  ['colono', 'restos hemáticos en colon izquierdo', /hem[áa]tic/i, NADA],
];
// Traer mi informe: [texto, lo que tiene que quedar en la hoja o entre lo que pregunta, lo que la hoja no puede decir]
var TRAE = [
  ['EDA. Pólipo de 5 mm en cuerpo, no se biopsia. Esófago y duodeno normales.', /BIOPSIAS: No/, /se toman biopsias/i],
  ['Colonoscopia. Colitis isquémica en descendente. Recto normal. Se llega a ciego.', /Mucosa rectal de aspecto normal/i, /recto comprometido|COLON DESCENDENTE Y RECTO/i],
  ['EDA. Estomago: bypass en Y de Roux, reservorio de 5 cm, anastomosis gastroyeyunal de 12 mm con úlcera marginal de 8 mm. Asa alimentaria normal.', /reservorio g[áa]strico de aprox\. 5cm[^]*[ÚU]LCERA MARGINAL DE 8mm/i, /anastomosis[^.\n]*(?:de|\()\s*5cm|no permite el paso/i],
  ['Colonoscopia. Colitis ulcerosa hasta 40 cm, Mayo 2, resto normal hasta ciego.', /40 ?cm/, /E3|PANCOLITIS/i],
  ['EDA. Esófago: ectopia gástrica en tercio superior. Estómago normal. Duodeno normal.', /HETEROTOPIA DE MUCOSA G[ÁA]STRICA EN ES[ÓO]FAGO/, /EST[ÓO]MAGO:\n[^\n]*ect[óo]p/i],
  ['Colonoscopia. Hasta íleon terminal. Colon normal. Recto normal. Bx íleon x5.', /Frasco 1: [ÍI]leon[^\n]*5 muestras/i, /Frasco 1: Recto/i],
  ['EDA. Esófago, estómago y duodeno normales. Bx esófago x4.', /Frasco 1: Es[óo]fago[^\n]*4 muestras/i, /Frasco 1: Duodeno/i],
  ['EDA. Úlcera en antro de 8 mm Forrest III. 6 biopsias. Duodeno normal.', /BIOPSIAS: S[íi][^]*6 muestras/, /BIOPSIAS: No/],
  ['Colonoscopia. Pólipo de 5 mm en ciego, pólipo de 4 mm en transverso, pólipo de 6 mm en sigmoides, todos con asa fría. Se llega a ciego.', /(?:\(#\d\)\. Se realiza polipectom[íi]a[^.]*con asa fr[íi]a\.[^#]*){3}/, NADA],
  ['EDA: normal. COLONOSCOPIA: divertículos en sigmoides, pólipo de 5 mm en recto, asa fría.', /COLON:\n[^]*divert[íi]culos/i, /DUODENO:\n[^\n]*(?:divert|p[óo]lipo)/i],
  ['COLONOSCOPIA sin sedación hasta sigmoides por mala tolerancia. Sin hallazgos.', /INCOMPLETA, HASTA COLON SIGMOIDES/, /HASTA CIEGO/],
  ['Colonoscopia. Hasta ciego. Se resecan 4 pólipos: 2 en transverso de 4 y 5 mm, 1 en descendente de 6 mm y 1 en recto de 8 mm, todos con asa fría.', /4[^]*5mm[^]*6mm[^]*8mm|pregunta: [^\n]*4 p[óo]lipos/i, NADA],
  ['Colonoscopia. Biopsias: colon derecho 3, colon izquierdo 3. Se llega a ciego. Mucosa normal.', /Frasco 1: Colon derecho[^\n]*3 muestras[^]*Frasco 2: Colon izquierdo[^\n]*3 muestras/i, NADA],
  ['Colonoscopia. Hasta ciego. Lesión subepitelial de 10 mm en recto, sugerente de TNE.', /TNE|neuroendocrino/i, NADA],
  ['EDA. Várices fúndicas GOV2, se inyecta 1 ml de cianoacrilato. Ligadura de várices esofágicas con 7 bandas.', /GOV2[^]*|pregunta: [^\n]*GOV2/i, /V[ÁA]RICES ESOF[ÁA]GICAS[^\n]*GOV2/i],
  ['EDA\nPac. josefina tapia lorca, 54 años, dispepsia\nEsófago, estómago y duodeno normales.', /dispepsia/i, /josefina|tapia|lorca/i],
  ['EDA. Necrosis esofágica, esófago negro en tercio distal. Estómago normal.', /ESOFAGITIS NECROTIZANTE AGUDA/, /CONCLUSI[ÓO]N:[^]*(?:ES[ÓO]FAGO NEGRO[^]*){2}/],
  ['COLONOSCOPIA. Se llega a ciego. Pancolitis ulcerosa Mayo 2, UCEIS 5.', /MONTREAL E3[^]*pregunta: [^\n]*UCEIS 5/, /SIN HALLAZGOS|Mucosa rectal de aspecto normal/i],
  ['EDA. Esófago con restos de sangre digerida. Estómago y duodeno normales.', /RESTOS HEM[ÁA]TICOS EN ES[ÓO]FAGO[^]*pregunta: [^\n]*digerida/, /sangre fresca|L[ÍI]MITES NORMALES/i],
  ['COLONOSCOPIA. Se llega a ciego. Pólipos en ciego (3 mm), transverso (5 mm) y sigmoides (9 mm), todos resecados con asa fría.', /TRES P[ÓO]LIPOS DE 3 A 9mm[^]*pregunta: $/, NADA],
  ['EDA\nEsófago, estómago y duodeno normales.\nBiopsias según protocolo de Sydney (5 muestras).', /Frasco 1: Protocolo Sydney[^\n]*5 muestras/, /Frasco 2|por confirmar/],
  ['EDA\nEsófago: sin alteraciones\nEstómago: sin alteraciones\nDuodeno: sin alteraciones\nBiopsias: antro 2, cuerpo 2 (OLGA)', /Frasco 1: Antro, 2 muestras[^]*Frasco 2: Cuerpo g[áa]strico, 2 muestras/, NADA],
  ['Colonoscopía hasta ciego. Lesión excrecente ulcerada de 4 cm en ciego, friable, se toman 8 biopsias. Resto sin lesiones.', /Frasco 1: Ciego, 8 muestras[^]*pregunta: [^\n]*excrecente/, NADA],
  ['EDA de urgencia por melena. Se observa úlcera de 15 mm en curvatura menor, tercio medio del cuerpo, con vaso visible no sangrante (Forrest IIa). Se inyectan 8 ml de adrenalina 1:10.000 y se colocan 2 hemoclips con hemostasia. Bulbo normal.', /FORREST IIa\. HEMOSTASIA ENDOSC[ÓO]PICA CON ADRENALINA Y 2 HEMOCLIPS[^]*pregunta: (?:tercio medio del cuerpo)?$/, /[ÚU]LCERA G[ÁA]STRICA[^]*[ÚU]LCERA G[ÁA]STRICA/],
  ['Colonoscopia. Anastomosis ileocólica permeable sin recidiva.', /sin recidiva/i, /hasta ciego/i],
  ['Colonoscopia. Se llega a ciego. Anastomosis colorrectal a 10 cm del margen anal, permeable, de aspecto normal.', /A 10cm del margen anal se identifica anastomosis colorrectal permeable, de aspecto normal/, /SIN HALLAZGOS PATOL/],
  ['Colonoscopia. Se llega a ciego e íleon. Mucosa normal. Se toman biopsias de colon derecho por 4 y recto por 2.', /Colon derecho, 4 muestras[^]*Recto[^\n]*2 muestras/, /Frasco 3/],
  // sexta ronda
  ['COLONOSCOPIA\nIndicación: control de pólipos, Eduvigis Tranamil 74a\nHasta ciego. Boston 9. Colon y recto normales.', /Boston 3\+3\+3 = 9/, /Eduvigis|Tranamil|74|Indicaci[óo]n:[^\n]*Hasta ciego/i],
  ['EDA\nEstómago: no hay úlceras pero sí erosiones planas en antro (3).', /pregunta:[^\n]*3 erosiones/i, /3 [úu]lceras/i],
  ['EDA\nÚlcera de 1 cm en antro. Pólipo de 4 mm en fondo. Biopsias de la úlcera x6', /Frasco 1:[^\n]*antro[^\n]*6 muestras/i, /Frasco 1:[^\n]*fondo[^\n]*6 muestras/i],
  ['Colonoscopia\nNeoplasia estenosante de recto a 6 cm del margen anal. Pólipo de 5 mm en ascendente resecado con asa fría. Biopsias de la neoplasia x8.', /Frasco \d:[^\n]*(?:recto|neoplasia)[^\n]*8 muestras/i, /Frasco \d:[^\n]*ascendente[^\n]*8 muestras/i],
  ['EDA\nGastrectomía subtotal. Biopsias de muñón x3 y de boca anastomótica x2', /mu[ñn][óo]n[^\n]*3 muestras[^]*anastom[^\n]*2 muestras/i, NADA],
  ['Colonoscopia\nColon normal. Biopsias: ciego x2, sigma x2', /Ciego, 2 muestras[^]*sigmoides, 2 muestras/i, NADA],
  ['EDA\nEsófago normal. Bx esófago distal x2, medio x2, proximal x2', /distal, 2 muestras[^]*medio, 2 muestras[^]*proximal, 2 muestras/i, NADA],
  ['EDA\nBarrett C1M3. Mucosa de aspecto fúndico en bulbo. Se toman biopsias de bulbo x2', /Bulbo(?: duodenal)?, 2 muestras[^]*pregunta:[^\n]*f[úu]ndico/i, /Fondo[^\n]*2 muestras/i],
  ['EDA a las 12 horas de ingesta de soda cáustica\nEsófago, estómago y duodeno normales.', /Indicaci[óo]n: A las 12 horas de ingesta de soda c[áa]ustica/i, NADA],
  ['EDA sin sedación, embarazo 24 semanas\nEsófago, estómago y duodeno normales.', /Sin sedaci[óo]n[^]*pregunta:[^\n]*embarazo 24 semanas/i, NADA],
  ['EDA Josefina Tapia melena\nEsófago, estómago y duodeno normales.', /melena/i, /Josefina|Tapia/i],
  ['Colonoscopia paciente anticoagulado con rivaroxabán\nHasta ciego. Colon normal.', /pregunta:[^\n]*rivaroxab[áa]n/i, NADA],
  ['EDA\nEsófago: tres cordones varicosos grandes en tercio inferior, con puntos rojos.\nEstómago: normal.\nDuodeno: normal.', /de 3 cordones varicosos[^]*pregunta: $/i, NADA],
  ['Colonoscopia\nPólipo plano de 12 mm en colon transverso, se eleva con suero y se reseca con asa fría en bloque. No se recupera.', /no se (?:logra )?recuper/i, NADA],
];
var PARSE = function (L) { return L.map(function (x) { EndoUI.rapido.newReport(x[0]); var I = EndoUI.dictexamen.parse(x[1]).items, c = {}; I.forEach(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; }); EndoUI.dictexamen.apply(I.filter(function (i) { return !i.low && i.kind !== 'cmd'; }), c); EndoUI.mapa.renderAll(); return { q: I.map(function (i) { return (i.kind === 'bad' ? 'bad' : i.status) + ' ' + i.src + ' ' + (i.guess || []).join('; '); }).join(' ¦ '), x: EndoUI.toText().split('\nRECOMENDACIONES')[0] }; }); };
var CLIC = function (t, re) { return t.page.evaluate(function (re) { var r = new RegExp(re), b = [].filter.call(document.querySelectorAll('.sala button'), function (b) { return b.getClientRects().length && r.test(b.textContent); })[0]; if (b) b.click(); return !!b; }, re); };
var SALA = async function (t, segs, bot) { var p = t.page; await t.st(function () { EndoUI.sala.open(); }); await p.waitForTimeout(350); for (var i = 0; i < segs.length; i++) await p.evaluate(function (s) { EndoUI.sala.go(s); }, segs[i]); await CLIC(t, 'Terminar'); await p.waitForTimeout(200); var r = await t.st(function () { var d = document.querySelector('.sadone'); return d ? d.innerText.replace(/\n+/g, ' | ') : ''; }); if (bot) { t.ok(await CLIC(t, bot), 'no está «' + bot + '»: ' + r); await p.waitForTimeout(150); } await CLIC(t, 'Revisar el informe'); await p.waitForTimeout(250); await t.st(function () { if (EndoUI.sala.close) EndoUI.sala.close(); EndoUI.mapa.renderAll(); }); return r; };
var EDA = ['eso_sup', 'eso_med', 'eso_inf', 'ueg', 'fondo', 'cuerpo', 'angulo', 'antro', 'piloro', 'bulbo', 'd2'];
var FRASCOS = function () { return EndoUI.toText().match(/^Frasco.*$/gm) || []; };
// Escribe en la nota del estómago de una página
var NOTA = async function (p, x) { await p.evaluate(function (x) { var e = document.querySelector('#sec-estomago textarea.note'); e.focus(); e.value = (e.value ? e.value + ' ' : '') + x; e.dispatchEvent(new Event('input', { bubbles: true })); e.blur(); }, x); await p.waitForTimeout(600); };
module.exports = [
  { n: 458, nombre: 'Dictar examen: «no se biopsia», recto respetado, límite en cm, «todos con asa fría» en una lista y los puntajes en palabras quedan como se dijeron', run: async function (t) {
    await SININTRO(t); var r = await t.st(PARSE, DIC.map(function (l) { return [l[0], l[1]]; }));
    r.forEach(function (o, i) { var l = DIC[i], n = '«' + l[1] + '»: '; t.ok(l[2].test(o.x + '\n' + o.q), n + 'falta ' + l[2] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[3].test(o.x), n + 'sobra ' + l[3] + ' → ' + (o.x.match(l[3]) || [''])[0]); });
  } },
  { n: 459, nombre: 'Traer mi informe: biopsias en su frasco, anastomosis y reservorio sin cruzarse, dos exámenes en un renglón y ningún nombre', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var s = EndoUI.toText().split('\nRECOMENDACIONES')[0]; p.cierra(); return { q: q, s: s }; }); }, TRAE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = TRAE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 70) + '»: '; t.ok(l[1].test(o.s + '\npregunta: ' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.s.slice(0, 900)); t.ok(!l[2].test(o.s), n + 'sobra ' + l[2] + ' → ' + (o.s.match(l[2]) || [''])[0]); });
  } },
  { n: 460, nombre: 'Dos ventanas con el mismo informe: aunque una lo haya copiado o empezado otro, lo escrito en cada una se conserva', run: async function (t) {
    await SININTRO(t); var p = t.page; await t.st(function () { EndoUI.rapido.newReport('eda'); }); await NOTA(p, 'BASE.'); var q = await t.context.newPage(); await q.goto(p.url()); await q.waitForTimeout(700); await q.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { });
    await q.evaluate(function () { var b = [].filter.call(document.querySelectorAll('#home button, #home .hcont'), function (b) { return /Continuar/i.test(b.textContent); })[0]; if (b) b.click(); }); await q.waitForTimeout(500);
    t.must(/BASE/, 'la segunda ventana no sigue el informe', await q.evaluate(function () { return EndoUI.toText(); })); await NOTA(p, 'NW1.');
    await t.st(function () { window.print = function () { }; window.dispatchEvent(new Event('beforeprint')); }); await p.waitForTimeout(400); await t.st(function () { EndoUI.rapido.newReport('colono'); }); await p.waitForTimeout(700);
    await NOTA(q, 'NW2.'); await q.evaluate(function () { EndoUI.rapido.newReport('colono'); }); await q.waitForTimeout(900);
    var m = await q.evaluate(function () { return EndoUI.est.lista().map(function (x) { return x.s.sections.estomago ? x.s.sections.estomago.note : ''; }).join(' ¦ '); }); t.must(/NW2/, 'se perdió lo de la segunda ventana', m); await q.close();
  } },
  { n: 461, nombre: 'Dos hallazgos iguales en el mismo sitio dejan un frasco, que no se duplica ni desaparece al volver a la hoja; las biopsias no se apagan por decir que no se exploró el íleon', run: async function (t) {
    await SININTRO(t); await t.normal('eda'); await t.add('estomago', 'x_pseudomelanosis', {}).catch(function () { });
    var r = await t.st(function () { var out = []; ['eso_eoe', 'eso_viral'].forEach(function (id) { EndoUI.rapido.newReport('eda'); var f = EndoUI.mapa.findingsFor('esofago').filter(function (x) { return x.id === id; })[0], bx = f.fields.filter(function (x) { return /^(bx|biop|biopsias|biopsia)$/.test(x.id); })[0], v = bx.type === 'bool' ? true : ((bx.options || []).map(function (o) { return typeof o === 'object' ? o.v : o; }).filter(function (v) { return /tomad|s[ií]|^bx/i.test(String(v)); })[0] || true); [0, 1].forEach(function () { EndoUI.addFinding('esofago', id, true, true); var F = EndoUI.state().sections.esofago.findings; F[F.length - 1].v[bx.id] = v; }); EndoUI.mapa.renderAll(); var a = (EndoUI.toText().match(/^Frasco.*$/gm) || []); EndoUI.hoja.refresh(); EndoUI.hoja.refresh(); var b = (EndoUI.toText().match(/^Frasco.*$/gm) || []); out.push([id, a, b]); }); return out; });
    r.forEach(function (x) { var u = x[2].map(function (l) { return l.replace(/^Frasco \d+: /, ''); }); t.ok(x[2].length > 0, x[0] + ': los frascos desaparecen: ' + JSON.stringify(x)); t.ok(u.length === u.filter(function (l, i) { return u.indexOf(l) === i; }).length, x[0] + ': frasco repetido: ' + JSON.stringify(x)); t.ok(JSON.stringify(x[1]) === JSON.stringify(x[2]), x[0] + ': cambia sola: ' + JSON.stringify(x)); });
  } },
  { n: 462, nombre: 'Ctrl+Z tras tocar Boston, EGGIM o el nombre de una plantilla deshace eso y no el hallazgo de antes', run: async function (t) {
    await SININTRO(t); var p = t.page; await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6 }); await t.st(function () { document.activeElement && document.activeElement.blur(); }); await p.waitForTimeout(150);
    await t.st(function () { var b = [].filter.call(document.querySelectorAll('#sec-col_datos .bv'), function (b) { return /^2/.test(b.textContent); })[0]; b.scrollIntoView(); b.click(); }); await p.waitForTimeout(200);
    var v = function () { return t.st(function () { var s = EndoUI.state().sections; return [s.colon.findings.length, s.col_datos.v.bost_d, s.col_datos.v.bost_t, s.col_datos.v.bost_i].join('/'); }); }, a = await v(); t.must(/^1\/.*2/, 'Boston no quedó', a); await p.keyboard.press('Control+z'); await p.waitForTimeout(250); var b = await v(); t.must(/^1\//, 'Ctrl+Z se llevó el pólipo', b); t.ok(a !== b, 'Ctrl+Z no deshizo Boston: ' + b);
  } },
  { n: 463, nombre: 'Modo sala: «No los exploré» en duodeno vuelve si se quita la úlcera puesta por error; la papila y el divertículo cuentan como segunda porción', run: async function (t) {
    await SININTRO(t); await t.normal('eda'); await SALA(t, EDA.filter(function (s) { return !/bulbo|d2/.test(s); }), 'No los exploré'); t.must(/no se eval[úu]a el duodeno/i, 'no queda dicho', await t.text());
    var u = await t.st(function () { EndoUI.addFinding('duodeno', 'hem_ulcera', true, true); EndoUI.mapa.renderAll(); var F = EndoUI.state().sections.duodeno.findings; F[F.length - 1].v.loc = 'bulbo'; EndoUI.mapa.renderAll(); return EndoUI.toText(); }); t.ok(!/no se eval[úu]a el duodeno/i.test(u), 'con la úlcera sigue «No se evalúa»');
    await t.st(function () { var F = EndoUI.state().sections.duodeno.findings; F.splice(0, F.length); EndoUI.mapa.renderAll(); }); t.must(/no se eval[úu]a el duodeno/i, 'al quitarla no vuelve', await t.text());
  } },
  { n: 464, nombre: 'Ajustes abiertos desde Inicio: Esc los cierra aunque el foco siga atrás, y el tabulador no sale a la portada', run: async function (t) {
    await SININTRO(t); var p = t.page; await t.st(function () { EndoUI.showHome && EndoUI.showHome(); }); await p.waitForTimeout(250);
    var ab = await t.st(function () { var b = [].filter.call(document.querySelectorAll('#home button, #home a'), function (b) { return /Ajustes/i.test((b.title || '') + b.textContent + (b.getAttribute('aria-label') || '')); })[0]; if (b) b.click(); return !!b; }); t.ok(ab, 'no está Ajustes en Inicio'); await p.waitForTimeout(350);
    var hay = function () { return t.st(function () { return [].filter.call(document.querySelectorAll('.ov'), function (o) { return o.id !== 'home' && o.getClientRects().length; }).length; }); }; t.ok(await hay() > 0, 'no abre Ajustes');
    for (var i = 0; i < 6; i++) { await p.keyboard.press('Tab'); t.ok(await t.st(function () { var a = document.activeElement; return !(a.closest && a.closest('#home')); }), 'el tabulador sale a la portada (' + i + ')'); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); t.ok(await hay() === 0, 'Esc no cierra Ajustes');
  } }
];
