// Lo que apareció al repasar la tercera ronda de la v1.2.80 (textos y nombres inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); }, NADA = /x{9}/;
// Dictar examen: [examen, frase, lo que tiene que decir la hoja o la tarjeta, lo que la hoja no puede decir]
var DIC = [
  ['colono', 'Pólipo de 6 mm en ciego. Resección con asa fría.', /ciego se observa p[óo]lipo de 6mm[^]*asa fr[íi]a/i, /cicatriz/i],
  ['colono', 'Pólipo de 6 mm en ciego. Se reseca con asa fría. Se recupera.', /asa fr[íi]a[^]*Se recupera/i, /cicatriz/i],
  ['colono', 'Pólipo de 6 mm en ciego, asa fría. No se logra recuperar la pieza.', /no se recupera/i, NADA],
  ['colono', 'Pólipo de 6 mm en ciego. Pólipo de 4 mm en transverso. Se resecan con asa fría.', /RESECADOS CON ASA FR[ÍI]A/i, NADA],
  ['colono', 'Pólipo pediculado de 20 mm en sigmoides con asa caliente. Se instalan 2 clips.', /2 ?(?:hemo)?clips/i, NADA],
  ['colono', 'Dos pólipos en sigmoides, uno de 4 mm y otro de 7 mm, ambos resecados con asa fría.', /4mm[^]*7mm|4 [ya] 7mm/i, NADA],
  ['colono', 'Pólipo de 8 mm en ciego. NO SE RESECA.', /no se reseca|sin resecar/i, /polipectom[íi]a/i],
  ['colono', 'BBPS 3+3+3', /3\+3\+3 = 9/, NADA],
  ['colono', 'BBPS 8', /bad BBPS 8|bad Boston 8/, /= 8/],
  ['colono', 'Colonoscopia hasta ángulo esplénico, donde se decide detener', /ángulo espl[ée]nico/i, /hasta ciego/i],
  ['colono', 'Colonoscopia a ciego', /hasta ciego/i, NADA],
  ['colono', 'Sedación con propofol sin anestesiólogo', /bad Sedaci[óo]n/i, /por anestesi[óo]logo/i],
  ['colono', 'Ileítis. SES-CD 9', /bad SES-CD 9/, NADA],
  ['colono', 'Neoplasia estenosante en sigmoides que impide el paso', /impide|no (?:se )?(?:permite|logra)|infranqueable/i, /hasta ciego/i],
  ['eda', 'Duodeno normal, papila no visualizada', /bad .*papila no visualizada/i, NADA],
  ['eda', 'TU: (-)', /UREASA: S[ÍI] \(NEGATIVO\)/i, NADA],
  ['eda', 'TRU (+)', /UREASA: S[ÍI] \(POSITIVO\)/i, NADA],
  ['eda', 'LZ 38', /l[íi]nea Z (?:regular )?a 38cm/i, NADA],
  ['eda', 'VE F1 RC(-)', /v[áa]rices[^]*sin signos rojos/i, NADA],
  ['eda', 'Se realiza EDA hasta D2', /segunda porci[óo]n|2ª porci[óo]n/i, /AINEs/],
  ['eda', 'Úlcera de 6 mm en antro. Sin sangrado activo', /bad Sin sangrado activo/i, /Forrest I[ab]\b/],
  ['eda', 'Cardias incompetente', /bad Cardias incompetente/i, /neoplasia/i],
  ['eda', 'Oxígeno 5 L/min', /bad Ox[íi]geno/i, NADA]
];
// Lo que se dice y ya está en la hoja, o no es del informe, no pide nada: [examen, frase]
var CALLA = [['colono', 'COLONOSCOPIA'], ['colono', 'No se observan otras lesiones'], ['colono', 'Sigmoides normal. No se observan otras lesiones en el resto del colon'], ['eda', 'EDA control post ligadura'], ['colono', 'Colonoscopia por anemia'], ['eda', 'Esóf s/l. Estómago s/l. Duodeno s/l'], ['eda', 'Estómago normal, cardias competente'], ['colono', 'Resto normal']];
// Traer mi informe: ningún nombre queda ni se pregunta (inventados)
var NOM = [
  ['EDA\nDr. Fidelmo Rojas / Enf. Clodomira Muñoz\nEsófago con várices con manchas rojas, medianas. Estómago y duodeno normales.', /Fidelmo|Clodomira|Mu[ñn]oz|Dr\. ?Rojas/i, /v[áa]rices[^]*rojas/i],
  ['COLONOSCOPIA\nPaciente: Rosalba Flores Blanco. RUT 7.654.321-K\nHasta ciego. Manchas rojas en recto. Boston 9. Se explica a Rosalba.', /Rosalba|Flores|Blanco|7\.654/i, /manchas rojas/i],
  ['EDA DE EDUVIGIS PEREDA SOTO, 56 AÑOS. ESOFAGO CON VARICES GRANDES CON MANCHAS ROJAS. ESTOMAGO Y DUODENO NORMALES.', /EDUVIGIS|PEREDA|SOTO/i, /v[áa]rices/i],
  ['Informe EDA paciente eduvigis tranamil huenchul 45 años. esofago normal. estomago normal. duodeno normal.', /eduvigis|tranamil|huenchul/i, /ES[ÓO]FAGO/],
  ['EDA. Esófago, estómago y duodeno normales. Atte. Fidelmo Ancapichún Pineda, Gastroenterólogo.', /Fidelmo|Ancapich|Pineda/i, /ES[ÓO]FAGO/],
  ['COLONOSCOPIA\nPACIENTE: MARIA INVENTADA FALSA\nRUT: 9.876.543-2 EDAD: 67\nSE LLEGA A CIEGO. COLON Y RECTO NORMALES.', /MARIA|INVENTADA|FALSA/i, /hasta ciego/i]
];
var PARSE = function (L) { return L.map(function (x) { EndoUI.rapido.newReport(x[0]); var I = EndoUI.dictexamen.parse(x[1]).items, c = {}; I.forEach(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; }); EndoUI.dictexamen.apply(I.filter(function (i) { return !i.low && i.kind !== 'cmd'; }), c); EndoUI.mapa.renderAll(); return { q: I.map(function (i) { return (i.kind === 'bad' ? 'bad' : i.status) + ' ' + i.src + ' ' + (i.guess || []).join('; '); }).join(' ¦ '), b: I.filter(function (i) { return i.kind === 'bad'; }).map(function (i) { return i.src; }), x: EndoUI.toText().split('\nRECOMENDACIONES')[0] }; }); };
module.exports = [
  { n: 446, nombre: 'Dictar examen: ninguna frase clínica se calla (Boston sin segmentos, siglas, «no se reseca», «se resecan», clips, papila no vista): queda en la hoja o como «no lo entendí»', run: async function (t) {
    await SININTRO(t); var r = await t.st(PARSE, DIC.map(function (l) { return [l[0], l[1]]; }));
    r.forEach(function (o, i) { var l = DIC[i], n = '«' + l[1] + '»: '; t.ok(l[2].test(o.x + '\n' + o.q), n + 'falta ' + l[2] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[3].test(o.x), n + 'sobra ' + l[3] + ' → ' + (o.x.match(l[3]) || [''])[0]); t.ok(!/undefined|null|NaN|\[object/.test(o.x), n + 'texto roto'); });
  } },
  { n: 447, nombre: 'Dictar examen: lo normal, los títulos y el motivo del examen no piden nada', run: async function (t) {
    await SININTRO(t); var r = await t.st(PARSE, CALLA); r.forEach(function (o, i) { t.ok(!o.b.length, '«' + CALLA[i][1] + '» pregunta: ' + o.b.join(' ¦ ')); });
  } },
  { n: 448, nombre: 'Traer mi informe: ningún nombre del paciente ni del equipo queda en la hoja ni en lo que se pregunta, y «manchas rojas» no se toma por un nombre', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); R.resto.filter(function (y) { return y.mal; }).forEach(function (y) { p.nota(y); }); EndoUI.mapa.renderAll(); var s = EndoUI.toText(); p.cierra(); return { q: q, s: s, e: JSON.stringify(EndoUI.state()) }; }); }, NOM.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = NOM[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 60) + '»: ', todo = o.s + '\n' + o.q + '\n' + o.e; t.ok(!l[1].test(todo), n + 'queda «' + (todo.match(l[1]) || [''])[0] + '»'); t.ok(l[2].test(o.s + '\n' + o.q), n + 'falta ' + l[2] + ' · ' + o.s.slice(0, 700)); });
  } },
  { n: 449, nombre: 'Traer mi informe y dictar leen las siglas igual (una sola tabla)', run: async function (t) {
    await SININTRO(t); var r = await t.st(function () { var L = ['TU: (-)', 'LZ 38', 'VE F1 RC(-)', 'LEB #6', 'BBPS 3+3+3', 'Esófago s/l', 'HH 3 cm', 'Bx. antro x2'], s = EndoUI.dictexamen.siglas; return L.map(function (x) { return [x, s(x), s(s(x))]; }); });
    r.forEach(function (x) { t.ok(x[1] !== x[0], '«' + x[0] + '» no se escribe completa'); t.ok(x[2] === x[1], '«' + x[0] + '» cambia si se lee dos veces: ' + x[1] + ' → ' + x[2]); });
  } },
  { n: 450, nombre: 'Informe vivo en tablet: la × cierra y los hallazgos se tocan; las ventanas de siempre no sueltan el foco', run: async function (t) {
    await SININTRO(t); var p = t.page, vp = p.viewportSize(), T = [[430, 860], [768, 1024], [1024, 768]];
    for (var i = 0; i < T.length; i++) {
      await p.setViewportSize({ width: T[i][0], height: T[i][1] }); await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro' });
      await t.st(function () { EndoVivo.ver(EndoVivo.codigo().d); }); await p.waitForTimeout(500);
      var c = await t.st(function () { var arriba = function (e) { if (!e) return 'no está'; e.scrollIntoView({ block: 'nearest' }); var r = e.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return z && (e === z || e.contains(z)) ? '' : 'tapado por ' + (z ? z.tagName + '.' + (z.getAttribute('class') || '') : 'nada'); }, V = document.querySelector('.vivo'), x = [].filter.call(V.querySelectorAll('button'), function (b) { return /cerrar/i.test(b.getAttribute('aria-label') || '') || b.textContent.trim() === '×'; })[0], L = [].filter.call(V.querySelectorAll('.vivls button, .vivl button, li button'), function (b) { return b.getClientRects().length; })[0]; return { x: arriba(x), l: L ? arriba(L) : '' }; });
      t.ok(!c.x, T[i].join('×') + ': la × está ' + c.x); t.ok(!c.l, T[i].join('×') + ': el hallazgo está ' + c.l); await t.st(function () { EndoVivo.cerrar(); });
    }
    await p.setViewportSize({ width: 1366, height: 768 }); await t.normal('eda'); var V = { Ajustes: 'EndoUI.openSettings()', 'la paleta': 'K', 'Modo sala': "EndoUI.sala.open('eda')" };
    for (var k in V) { if (V[k] === 'K') await p.keyboard.press('Control+k'); else await p.evaluate(V[k]); await p.waitForTimeout(500); var mal = ''; for (i = 0; i < 36 && !mal; i++) { await p.keyboard.press('Tab'); var d = await t.st(function () { var a = document.activeElement; return [].some.call(document.querySelectorAll('[role=dialog],.ov,.pal,.sala'), function (e) { return e.getClientRects().length && e.contains(a); }) ? '' : a.tagName + ' «' + a.textContent.trim().slice(0, 20) + '»'; }); if (d) mal = 'Tab ' + (i + 1) + ' → ' + d; } t.ok(!mal, k + ' suelta el foco: ' + mal); for (i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(120); } await t.st(function () { [].forEach.call(document.querySelectorAll('.ov'), function (e) { e.remove(); }); }); }
    await p.setViewportSize(vp || { width: 1280, height: 800 });
  } },
  { n: 451, nombre: 'Lo dictado o pegado se lee siempre igual: lo que el usuario más usa no cambia dónde queda un hallazgo', run: async function (t) {
    await SININTRO(t); var lee = function () { return t.st(function () { EndoUI.rapido.newReport('colono'); var I = EndoUI.dictexamen.parse('Colonoscopia hasta ciego. Colitis ulcerosa extensa. Gastropatía. Pólipo de 5 mm.').items; return I.map(function (i) { return i.kind + ':' + i.sec + ':' + (i.r && i.r.it && i.r.it.f ? i.r.it.s.id + '/' + i.r.it.f.id : ''); }).join(' '); }); };
    var a = await lee(); await t.st(function () { for (var i = 0; i < 12; i++) { EndoUI.addFinding('recto', 'eii_cu', true); EndoUI.addFinding('recto', 'col_polipo', true); } }); await t.st(function () { EndoUI.rapido.newReport('eda'); EndoUI.dictexamen.parse('Esófago normal.'); }); var b = await lee(); t.ok(a === b, 'cambia: ' + a + ' → ' + b); t.must(/colon\/eii_cu/, 'la colitis extensa no queda en el colon', b);
  } }
];
