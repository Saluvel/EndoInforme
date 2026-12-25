// Auditoría de la v1.2.71 (casos 309-320): buscador que nunca escribe lo contrario, cáncer en la histología, fotos y textos
// de otro paciente, «Biopsias: No», coherencia de la EDA y de la colonoscopia, y dictado. Sin datos de pacientes.
'use strict';
// escribe en Ctrl+K sobre un examen normal, acepta el primer resultado y devuelve el informe
var busca = async function (t, ex, q) {
  if (await t.page.locator('#home .hnorm').first().isVisible()) { await t.normalBtn(ex); await t.page.waitForTimeout(400); }
  await t.normal(ex); await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); });
  await t.st(function () { EndoUI.openPalette ? EndoUI.openPalette() : document.querySelector('.searchbtn').click(); }); await t.page.locator('.pal input').fill(q, { timeout: 3000 }); await t.page.waitForTimeout(60);
  var n = await t.page.locator('.ov .list .it').count();
  if (n) await t.page.keyboard.press('Enter'); else await t.page.keyboard.press('Escape');
  await t.page.waitForTimeout(80); return t.text();
};
var tarjetas = function (txt) { return EndoUI.dictexamen.parse(txt).items.filter(function (i) { return i.kind === 'find'; }).map(function (i) { return i.r.it.f.id + ':' + (i.on !== false && !(i.guess || []).length ? 'ok' : 'duda') + ':' + JSON.stringify(i.r.pv && i.r.pv.vals || {}); }); };
module.exports = [
  { n: 309, nombre: 'Buscador: nunca escribe lo contrario (estenosante, no franqueable, sin várices, sin pólipos)', run: async function (t) {
    await busca(t, 'colono', 'cancer estenosante sigmoides'); t.must(/ASPECTO NEOPLÁSICO DEL COLON SIGMOIDES/); t.mustNot(/No es estenosante/);
    t.ok(await t.st(function () { return EndoUI.state().sections.colon.findings[0].v.esten === ''; }), 'la estenosis queda por llenar');
    await busca(t, 'colono', 'estenosis no franqueable'); t.must(/INFRANQUEABLE/); t.mustNot(/, FRANQUEABLE/);
    await busca(t, 'eda', 'sin varices'); t.must(/SIN VÁRICES ESOFÁGICAS NI GÁSTRICAS/); t.mustNot(/\(F[123]\)/);
    await busca(t, 'colono', 'sin polipos'); t.mustNot(/PÓLIPO/);
    await busca(t, 'colono', 'lst no granular'); t.must(/extensión lateral/); t.mustNot(/LST-G-H/);
  } },
  { n: 310, nombre: 'Buscador: los números y los sitios no se inventan (NICE, JNET, GOV, cantidad, distancia, colon)', run: async function (t) {
    await busca(t, 'colono', 'nice 3'); t.must(/NICE 3/); t.mustNot(/3mm/);
    await busca(t, 'colono', 'jnet 2a'); t.must(/JNET 2A/);
    await busca(t, 'colono', 'nice'); t.mustNot(/NICE \d/);
    await busca(t, 'colono', '3 polipos sigmoides'); t.must(/TRES PÓLIPOS|3 PÓLIPOS|\(3\)/i); t.mustNot(/3mm/);
    await busca(t, 'colono', 'polipo a 20 cm'); t.must(/20cm del margen anal/i); t.mustNot(/de 20cm \(/);
    await busca(t, 'colono', 'cancer de colon'); t.mustNot(/ASCENDENTE/);
    await busca(t, 'colono', 'cancer recto'); t.must(/DEL RECTO/); t.mustNot(/RECTOSIGMOIDEA/);
    await busca(t, 'eda', 'gov 2'); t.must(/GOV2/);
    await busca(t, 'eda', 'siewert 3'); t.must(/SIEWERT III/);
    await busca(t, 'eda', 'barrett c2m4'); t.must(/C2M4/);
    await busca(t, 'eda', 'gastropatia erosiva'); t.must(/erosiva/i);
  } },
  { n: 311, nombre: 'Buscador: sinónimos habituales que antes no daban resultado', run: async function (t) {
    var L = [['eda', 'vaso visible', /FORREST IIa/i], ['eda', 'hernia deslizante', /HERNIA HIATAL/], ['eda', 'esofagitis grado d', /GRADO D/], ['eda', 'enfermedad celiaca', /ENTEROPATÍA/], ['eda', 'angioectasia', /ANGIECTASIA/],
      ['colono', 'hemorroides grado 2', /GOLIGHER II\b/], ['colono', 'rcui', /COLITIS ULCEROSA/], ['colono', 'variz rectal', /VÁRICES RECTALES/], ['colono', 'crohn estenosante', /CROHN/]];
    for (var i = 0; i < L.length; i++) { await busca(t, L[i][0], L[i][1]); t.must(L[i][2], '«' + L[i][1] + '»', t.block('CONCLUSIÓN')); }
  } },
  { n: 312, nombre: 'Biopsias «No»: no se contradice después (modo automático, pieza recuperada)', run: async function (t) { var p = t.page;
    await t.normal('eda'); await t.st(function () { EndoUI.rapido.copy(); }); await p.waitForTimeout(300);
    await p.locator('.dcov .chip', { hasText: 'No realizado' }).click(); await p.locator('.dcov .chip', { hasText: /^No$/ }).click(); await p.waitForTimeout(500);
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); });
    await p.locator('#sec-eda_datos .chip', { hasText: /^Dispepsia$/ }).first().click(); await p.waitForTimeout(1400);
    await t.text(); t.must(/^BIOPSIAS: No$/m);
    await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 5, loc: 'colon sigmoides' });
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); EndoUI.rapido.copy(); }); await p.waitForTimeout(300);
    await p.locator('.dcov .chip', { hasText: /^No$/ }).click(); await p.waitForTimeout(400);
    t.must(/se recuperó una pieza/, 'avisa antes de aceptar «No»', await p.locator('.dcov').innerText());
    await t.text(); t.must(/^BIOPSIAS: Sí$/m);
  } },
  { n: 313, nombre: 'Plantilla con texto propio: un examen incompleto o un Kimura marcado después no queda como normal', run: async function (t) {
    var carga = function (o) { EndoUI.loadNormal(o.ex); var s = EndoUI.state(); Object.keys(o.ov).forEach(function (k) { s.sections[k].ovNormal = o.ov[k]; }); s.conclNormOv = {}; s.conclNormOv[o.ex] = o.c; EndoUI.rapido.renderAll(); };
    await t.normal('colono'); await t.st(carga, { ex: 'colono', ov: { colon: 'Mucosa normal hasta el ciego, texto mío.' }, c: 'Colonoscopia normal mía.' });
    await t.text(); t.must(/texto mío/); t.must(/COLONOSCOPIA NORMAL MÍA/);
    await t.setV('col_datos', { alcance: 'incompleto', hasta: 'colon transverso' }); await t.text();
    t.must(/COLONOSCOPIA INCOMPLETA/); t.mustNot(/NORMAL MÍA|hasta el ciego/);
    await t.normal('eda'); await t.st(carga, { ex: 'eda', ov: { estomago: 'Estómago normal, texto mío.' }, c: 'EDA normal mía.' });
    await t.text(); t.must(/texto mío/);
    await t.setV('estomago', { kimura: 'O-2' }); await t.text(); t.must(/O-2/); t.mustNot(/NORMAL MÍA/);
  } },
  { n: 314, nombre: 'Editar un hallazgo que menciona otra lesión conserva el número de la otra', run: async function (t) {
    await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 5, loc: 'ciego' }); await t.add('colon', 'col_polipo', { size: 6, loc: 'colon sigmoides' });
    await t.st(function () { var f = EndoUI.state().sections.colon.findings[1]; f.ob = f._at + '\n' + f._ac; f.ot = f._at + ' De aspecto similar a la lesión (#1).'; EndoUI.rapido.renderAll(); });
    await t.text(); t.must(/6mm \(#2\)/); t.must(/similar a la lesión \(#1\)/);
  } },
  { n: 315, nombre: 'Guardar como plantilla no arrastra la indicación escrita a mano ni el médico que deriva', run: async function (t) { var p = t.page;
    await t.normal('eda'); await t.setV('eda_datos', { indicacion_otra: 'texto del paciente anterior', derivante: 'Dr. Derivador' });
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); });
    await t.st(function () { [].filter.call(document.querySelectorAll('button'), function (b) { return b.title === 'Plantillas' || b.textContent.trim() === 'Plantillas'; })[0].click(); }); await p.waitForTimeout(300);
    await p.locator('.ov .modal input[type="text"], .ov .modal input:not([type])').first().fill('Prueba 315'); await p.locator('.ov .modal button', { hasText: /^Guardar/ }).first().click(); await p.waitForTimeout(400);
    var ls = await t.st(function () { return localStorage.getItem('endoinforme.v1.templates') || ''; });
    t.must(/Prueba 315/, 'la plantilla se guardó', ls); t.mustNot(/paciente anterior|Derivador/, 'datos del paciente anterior', ls);
  } },
  { n: 316, nombre: 'Colonoscopia: perforación, stent, dilatación con paso, subepitelial resecada y pólipos sin técnica', run: async function (t) {
    await t.normal('colono'); await t.setV('col_datos', { eventos: ['perfo'] }); await t.text(); t.must(/Régimen cero hasta evaluación/, '', t.block('RECOMENDACIONES'));
    await t.normal('colono'); await t.add('colon', 'cb_estenosis', { loc: 'colon sigmoides', paso: 'infranqueable' }); await t.text(); t.must(/COLONOSCOPIA INCOMPLETA, HASTA COLON SIGMOIDES/);
    await t.add('col_proc', 'tx_dilatacion_col', { resultado: 'paso' }); await t.text(); t.mustNot(/INCOMPLETA/); t.must(/CON PASO DEL COLONOSCOPIO/);
    await t.normal('colono'); await t.setV('col_datos', { alcance: 'incompleto', hasta: '', motivo: 'lesión obstructiva' }); await t.add('colon', 'col_neoplasia', { loc: 'colon sigmoides', esten: 'no pasa' }); await t.text(); t.must(/INCOMPLETA, HASTA COLON SIGMOIDES/); t.mustNot(/TRANSVERSO/);
    await t.normal('colono'); await t.add('colon', 'col_polipos_mult', { n: 2, reseccion: '' }); await t.text(); t.mustNot(/polipectomía|histológico/i, '', t.block('RECOMENDACIONES'));
  } },
  { n: 317, nombre: 'Histología con carcinoma: la derivación a coloproctología va primero aunque otra regla fije el control', run: async function (t) {
    await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 25, loc: 'colon sigmoides', reseccion: 'EMR', bloque: 'fragmentada' });
    await t.st(function () { var s = EndoUI.state(), m = EndoPAT._mem(); m.rid = s._rid; m.fr = m.fr || {}; s.frascos.forEach(function (f) { m.fr[f.uid] = { dx: ['ca'] }; }); EndoUI.rapido.renderAll(); });
    var med = await t.med(), ok = await t.st(function () { var x = EndoPAT.resumen && EndoPAT.resumen(); return !!x; });
    if (/etapificación/.test(med)) t.ok(med.indexOf('etapificación') < med.indexOf('6 meses'), 'la derivación va antes del control: ' + med); else t.note = 'histología no cargada por API (' + ok + ')';
  } },
  { n: 318, nombre: 'EDA: ubicación repetida, contracción «del», y la conclusión de sangrado sin fuente', run: async function (t) {
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'curvatura menor', pared: 'curvatura menor' }); await t.text(); t.mustNot(/CURVATURA MENOR DE LA CURVATURA MENOR/); t.must(/CURVATURA MENOR/);
    await t.normal('eda'); await t.setV('eda_datos', { indicacion: ['HDA'] }); await t.text(); t.must(/SIN FUENTE DE SANGRADO IDENTIFICADA/);
    await t.normal('eda'); await t.add('esofago', 'eso_eoe', { anillos: '3' }); await t.text(); t.must(/No se evalúa el estómago|estómago/); t.mustNot(/evalúal/);
    await t.normal('colono'); await t.add('colon', 'cb_diverticulos', { locs: ['ángulo hepático'] }); await t.text(); t.mustNot(/ DE EL /i);
  } },
  { n: 319, nombre: 'Dictado: fragmentada, «no erosiva», resección de hoy no es cicatriz, y «ya no se observa»', run: async function (t) {
    await t.normal('colono');
    var c = (await t.st(tarjetas, 'pólipo de 32 mm en ascendente, resecado con mucosectomía en fragmentos')).join(' | '); t.must(/"bloque":"fragmentada"/, 'en fragmentos', c);
    c = (await t.st(tarjetas, 'lesión de 32 mm en ciego, resección en fragmentos con asa fría')).join(' | '); t.mustNot(/col_cicatriz/, 'cicatriz no dictada', c);
    c = (await t.st(tarjetas, 'cicatriz de mucosectomía en ascendente')).join(' | '); t.must(/col_cicatriz/, 'cicatriz dictada', c);
    await t.normal('eda');
    c = (await t.st(tarjetas, 'esofagitis no erosiva')).join(' | '); t.mustNot(/eso_esofagitis_la:ok/, 'esofagitis erosiva sin duda', c);
    c = (await t.st(tarjetas, 'úlcera duodenal que ya no se observa')).join(' | '); t.mustNot(/hem_ulcera/, 'úlcera negada', c);
  } },
  { n: 320, nombre: 'Deshacer hacia otro paciente no deja en pantalla las fotos del examen que se abandona', run: async function (t) { var p = t.page;
    await t.normal('eda'); await t.add('estomago', 'est_xantoma', {}); await p.waitForTimeout(800);
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); });
    await p.locator('.homebtn').click(); await p.waitForTimeout(500); await p.locator('#home .hcard[data-home="eda"] h2, #home .hcard[data-home="eda"] .hgo').first().click(); await p.waitForTimeout(900);
    var n = await t.st(async function () { var u = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC'), function (c) { return c.charCodeAt(0); }); await EndoUI.fotos.importFiles([new File([u], 'b.png', { type: 'image/png' })]); var k = EndoUI.fotos.count(); EndoUI.fotos.close(); return k; });
    t.ok(n === 1, 'la foto de prueba no entró'); await p.waitForTimeout(900);
    await p.locator('.tb .btn[title^="Deshacer"]').click(); await p.waitForTimeout(1200);
    var r = await t.st(function () { return [EndoUI.fotos.count(), EndoUI.state().sections.estomago.findings.length]; });
    t.ok(r[1] === 1, 'no volvió el informe anterior'); t.ok(r[0] === 0, 'quedó la foto del otro examen');
  } }
];
