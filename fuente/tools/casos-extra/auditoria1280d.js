// Fallas de la tercera ronda de auditoría de la v1.2.80 (textos y nombres inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); }, NADA = /x{9}/;
// Dictar examen: [examen, frase, lo que tiene que decir la hoja o la tarjeta, lo que la hoja no puede decir]
var DIC = [
  ['eda', 'Esófago y estómago normales. No se explora duodeno.', /no se eval[úu]a el duodeno|duodeno no evaluado/i, /bulbo y segunda porci[óo]n de aspecto normal/i],
  ['eda', 'Estómago y duodeno no se exploraron', /no se explora el est[óo]mago/i, /mucosa de fondo|bulbo y segunda porci[óo]n de aspecto normal/i],
  ['eda', 'No se explora fondo gástrico', /fondo/i, /mucosa de fondo, cuerpo/i],
  ['eda', 'Ni estómago ni duodeno fueron evaluados.', /no se explora el est[óo]mago/i, /bulbo y segunda porci[óo]n de aspecto normal/i],
  ['eda', 'Úlcera de 10 mm en antro Forrest Ib. Se inyecta adrenalina 8 cc y 2 clips', /8 ?ml/i, /úlcera[^.]*8 ?mm/i],
  ['eda', 'Úlcera duodenal con adrenalina 1:10.000 10 cc y sonda bipolar', /1:10[. ]?000/, NADA],
  ['eda', 'Úlcera antral de 8 mm con sangrado activo.', /Forrest/i, /Forrest I[ab]\b/],
  ['eda', 'Úlcera antral de 8 mm con sangrado activo en napa.', /Forrest Ib/, /Forrest Ia/],
  ['eda', 'Úlcera antral de 8 mm sin sangrado activo.', /8mm/, /Forrest I[ab]\b/],
  ['eda', '2 úlceras en antro, una prepilórica de 12 mm Forrest IIa y otra en cara posterior de 5 mm Forrest III', /12mm[^]*5mm|5mm[^]*12mm/, NADA],
  ['eda', 'Várices esofágicas pequeñas, sin puntos rojos.', /sin signos rojos|sin puntos rojos/i, NADA],
  ['eda', 'Várices esofágicas grandes.', /v[áa]rices/i, /signos rojos|puntos rojos/i],
  ['eda', 'Esofagitis eosinofílica con anillos, surcos y exudados, sin estenosis.', /anillos/i, /EREFS: E\d R\d/i],
  ['eda', 'Esofagitis eosinofílica EREFS 1 1 0 1 0.', /E1 R1 Ex0 F1 S0/i, NADA],
  ['eda', 'Restos alimentarios que no limitan la evaluación.', /aliment/i, /que limita|EXAMEN INCOMPLETO/i],
  ['eda', 'GAVE con argón 40 watts', /40 ?W/i, NADA],
  ['eda', 'Bx de antro (4) y cuerpo x3.', /Antro, 4 muestras[^]*Cuerpo, 3 muestras/, NADA],
  ['eda', 'Bx antro #4.', /Antro, 4 muestras/, NADA],
  ['colono', 'No se visualiza el ciego por restos fecales', /incomplet/i, /hasta ciego/i],
  ['colono', 'Se llega a ciego. No se logra intubar válvula ileocecal', /hasta ciego/i, /[íi]leon[^.]*normal/i],
  ['colono', 'Se llega a ciego. Retrovisión no tolerada', /hasta ciego/i, /y en retrovisi[óo]n/i],
  ['colono', 'Colonoscopia corta hasta ángulo esplénico sin preparación.', /ángulo espl[ée]nico[^]*sin preparaci[óo]n|sin preparaci[óo]n[^]*ángulo espl[ée]nico/i, /hasta ciego|Boston \d/i],
  ['colono', 'COLONOSCOPIA SIN PREPARACION HASTA SIGMOIDES.', /hasta colon sigmoides/i, /hasta ciego|Boston \d/i],
  ['colono', 'Se avanza hasta 35 cm del margen anal.', /hasta los 35cm del margen anal/i, /hasta ciego|neopla|[íi]leon explorado/i],
  ['colono', 'Rectosigmoidoscopia hasta 40 cm.', /hasta los 40cm/i, /hasta ciego/i],
  ['colono', 'A 28 cm neoplasia estenosante que impide el paso.', /28 ?cm/i, /neoplasia[^.]*de 28 ?cm|hasta ciego/i],
  ['colono', 'Pólipos: ciego 3 mm pinza, transverso 8 mm asa fría.', /ciego se observa p[óo]lipo de 3mm[^.]*\. Se realiza resecci[óo]n con pinza[^]*transverso se observa p[óo]lipo de 8mm[^.]*\. Se realiza polipectom[íi]a[^.]*asa fr[íi]a/i, /m[úu]ltiples/i],
  ['colono', 'Pólipos:\n1) ciego 3 mm pinza\n2) descendente 10 mm asa caliente + clip\n3) recto 5 mm asa fría no recuperado', /3mm[^]*10mm[^]*asa caliente[^]*5mm[^]*no se recupera/i, /m[úu]ltiples/i],
  ['colono', '3 pólipos: el primero en ciego de 4 mm, el segundo en transverso de 7 mm y el tercero en recto de 3 mm', /4mm[^]*7mm[^]*3mm/, NADA],
  ['colono', 'Pólipo de 4 mm en ciego. Pólipo de 7 mm en transverso. El primero con asa fría y el segundo con pinza.', /4mm[^]*7mm/, /asa fr[íi]a|pinza/i],
  ['colono', 'Tres pólipos en sigmoides de 3 a 5 mm resecados con asa fría y pinza.', /m[áa]s de una t[ée]cnica/i, NADA],
  ['colono', 'Pólipos en ciego 4 mm, transverso 6 mm y sigmoides 8 mm, resecados con pinza, asa fría y asa caliente', /4mm[^]*6mm[^]*8mm/, NADA],
  ['colono', 'Pólipo de 5 mm en ciego. Resto del colon, recto y canal anal normal', /5mm/, NADA],
  ['colono', 'Divertículos en sigmoides sin inflamación.', /divert[íi]culos/i, /con signos inflamatorios/i],
  ['colono', 'LST granular de 30 mm en ciego.', /30mm/, /sin signos de invasi[óo]n/i]
];
// Traer mi informe: [texto, lo que tiene que decir la hoja o lo que se pregunta, lo que la hoja no puede decir]
var LEE = [
  ['COLONOSCOPIA\nNo se visualiza el ciego por restos fecales. Colon izquierdo normal. Recto normal.', /incomplet/i, /hasta ciego/i],
  ['COLONOSCOPIA\nHasta ciego. Retroflexión no realizada por ampolla rectal pequeña. Colon y recto normales. Boston 9.', /ampolla/i, /y en retrovisi[óo]n/i],
  ['COLONOSCOPIA\nHemicolectomía derecha previa. Se llega a anastomosis ileocólica, sin recidiva. Íleon normal. Recto normal.', /anastomosis ileoc[óo]lica/i, /hasta ciego/i],
  ['EDA\nSedación con propofol sin anestesiólogo. Esófago, estómago y duodeno normales.', /propofol/i, /por anestesi[óo]logo/i],
  ['COLONOSCOPIA\nHasta 28 cm. Recto normal. A 28 cm neoplasia estenosante que impide el paso.', /28 ?cm/i, /hasta ciego/i],
  ['EDA\nEsófago y estómago normales. Duodeno: atrofia vellositaria. Bx bulbo x2 y D2 x4.', /Bulbo duodenal, 2 muestras[^]*Segunda porci[óo]n duodenal, 4 muestras/i, /Bulbo y segunda porci[óo]n de aspecto normal/i],
  ['EDA\nGastropatía atrófica. Frasco 1 antro e incisura, frasco 2 cuerpo.', /Frasco 1: [^\n]*antro[^\n]*\n[^]*Frasco 2: Cuerpo/i, NADA],
  ['EDA\nEsófago, estómago y duodeno normales. TU: (-)', /UREASA: S[ÍI] \(NEGATIVO\)/i, NADA],
  ['Cuerpo: ok\nAntro: ok\nBulbo: ok\nTest ureasa (+++)\nEDA', /UREASA: S[ÍI] \(POSITIVO\)/i, NADA],
  ['COLONOSCOPIA\nHasta ciego. Pólipo 4 mm en ascendente 0-Is, AF. Pólipo de 12 mm en sigmoides 0-Ip, AC. Boston 9.', /asa fr[íi]a[^]*asa caliente/i, NADA],
  ['Colonoscopia. Se alcanza ciego. Pólipo en ciego 3 mm pinza. Pólipo en transverso 8 mm asa fria. Pólipo en recto de 5 mm, asa fría, no recuperado.', /ciego se observa p[óo]lipo de 3mm[^]*transverso se observa p[óo]lipo de 8mm[^]*recto se observa p[óo]lipo de 5mm[^]*no se recupera/i, NADA],
  ['Colonoscopia completa. Se observan 3 pólipos:\n- Colon ascendente, 4 mm, sésil, resecado con asa fría\n- Sigmoides, 12 mm, pediculado, asa caliente\n- Recto, 3 mm, pinza\nHemorroides internas grado II.', /4mm[^]*12mm[^]*3mm[^]*pinza[^]*hemorroides/i, /m[úu]ltiples/i],
  ['EDA\nEsófago con surcos longitudinales, sugerente de esofagitis eosinofílica. Estómago y duodeno normales.', /surcos/i, /EREFS: E\d/i],
  ['EDA\nEsófago con várices. Estómago y duodeno normales. Conclusión: várices esofágicas F1 sin signos rojos.', /F1|peque[ñn]as/i, NADA],
  ['EDA por disfagia. Esófago con anillos moderados, surcos leves. EREFS E1 R2 E1 F1 S0. Bx distal x4, proximal x4. Estómago y duodeno normal', /Es[óo]fago distal, 4 muestras[^]*Es[óo]fago proximal, 4 muestras/i, NADA],
  ['EDA. Barrett C4M6. Bx Seattle cada 2 cm: frasco 1 a 30 cm, frasco 2 a 32 cm, frasco 3 a 34 cm.', /a 30cm[^]*a 32cm[^]*a 34cm[^]*Seattle/i, NADA],
  ['EDA. Gastrectomía subtotal Billroth II. Esófago normal. Bx de boca anastomótica #4.', /Boca anastom[óo]tica, 4 muestras/i, /Centrado, redondo y permeable/i],
  ['COLONOSCOPIA SIN PREPARACION HASTA SIGMOIDES. MAYO 3. BX PARA CMV X6.', /CMV/i, /hasta ciego|Boston \d/i],
  ['Colonoscopia hasta ciego. Lesión verrucosa de 1 cm en canal anal, bx. Fístula anal con orificio externo a las 7.', /f[íi]stula[^]*7/i, NADA],
  ['EDA. Estómago: no hay úlceras pero sí erosiones planas en antro (3).', /\(3\)|3 erosiones/i, NADA],
  ['EDA: Divertículo de Zenker de 4 cm. Septotomía con SB knife y 2 clips en el fondo. Estómago y duodeno no se exploraron.', /Septotom[íi]a con SB knife y 2 clips/i, /ESTÓMAGO:[^]*septotom[íi]a/i],
  ['EDA normal. Bx de antro #4, cuerpo #2.', /Antro, 4 muestras[^]*Cuerpo[^\n]*, 2 muestras/i, /midazolam|Hill|Kimura/i],
  ['EDA\nIndicación: Hb 6,8. Embarazo de 20 semanas\nEsófago, estómago y duodeno normales.', /Hb 6,8/i, NADA]
];
module.exports = [
  { n: 436, nombre: 'Dictar examen: lo que halló la tercera ronda (órganos no explorados, exámenes que no llegan a ciego, varios pólipos en una frase, cifras y sangrado)', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoUI.rapido.newReport(x[0]); var b = EndoUI.toText(), R = EndoUI.dictexamen.parse(x[1]), I = R.items; var c = {}; I.forEach(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; }); EndoUI.dictexamen.apply(I.filter(function (i) { return !i.low && i.kind !== 'cmd'; }), c); EndoUI.mapa.renderAll(); var y = EndoUI.toText().split('\nRECOMENDACIONES')[0]; return { q: I.map(function (i) { return i.status + ' ' + i.src + ' ' + (i.guess || []).join('; '); }).join(' ¦ '), x: y, igual: y === b.split('\nRECOMENDACIONES')[0] }; }); }, DIC.map(function (l) { return [l[0], l[1]]; }));
    r.forEach(function (o, i) { var l = DIC[i], n = '«' + l[1].replace(/\n/g, ' ').slice(0, 110) + '»: '; t.ok(l[2].test(o.x + '\n' + o.q), n + 'falta ' + l[2] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[3].test(o.x), n + 'sobra ' + l[3] + ' → ' + (o.x.match(l[3]) || [''])[0]); t.ok(!/undefined|null|NaN|\[object/.test(o.x), n + 'texto roto'); });
  } },
  { n: 437, nombre: 'Traer mi informe: lo que halló la tercera ronda (colon operado, frascos por sitio, técnicas de cada pólipo, «EDA normal») queda en la hoja o se pregunta', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var s = EndoUI.toText().split('\nRECOMENDACIONES')[0]; p.cierra(); return { q: q, s: s }; }); }, LEE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = LEE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 110) + '»: '; t.ok(l[1].test(o.s + '\n' + o.q), n + 'falta ' + l[1] + ' · {' + o.q + '} · ' + o.s.slice(0, 1200)); t.ok(!l[2].test(o.s), n + 'sobra ' + l[2] + ' → ' + (o.s.match(l[2]) || [''])[0]); t.ok(!/undefined|null|NaN|\[object/.test(o.s), n + 'texto roto'); });
  } }
];
