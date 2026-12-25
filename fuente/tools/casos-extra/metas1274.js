// Decisiones clínicas de Lucho (25-12-2026) y caja «Metas de calidad» con su literatura.
var lista = async function (t, ex) { await t.normal(ex); };
module.exports = [
  { n: 338, nombre: 'MAPS III: Kimura C-3 ya lleva EDA cada 3 años; C-2 no; mayor de 80 años sin síntomas, no', run: async function (t) {
    await lista(t, 'eda'); await t.setV('estomago', { kimura: 'C-3' }); await t.st(function () { EndoUI.rapido.addSydney('2'); }); var m = await t.med();
    t.must(/en 3 años[^\n]*Kimura-Takemoto C-3; MAPS III 2025/, 'C-3', m); t.must(/asintomáticas mayores de 80 años no corresponde/, 'nota de edad', m); t.mustNot(/MAPS II\b/, 'cita vieja', m);
    await t.page.locator('.memb input[aria-label="Edad"]').fill('84'); await t.page.locator('.memb input[aria-label="Edad"]').blur(); t.must(/mayor de 80 años: si está asintomático, no iniciar o suspender/, 'edad 84', await t.med());
    await t.page.locator('.memb input[aria-label="Edad"]').fill('60'); await t.page.locator('.memb input[aria-label="Edad"]').blur(); t.mustNot(/80 años/, 'edad 60', await t.med());
    await t.setV('estomago', { kimura: 'C-2' }); m = await t.med(); t.must(/sin indicación de vigilancia endoscópica rutinaria/, 'C-2', m); t.mustNot(/Intervalo provisorio/, 'C-2 sin intervalo', m);
  } },
  { n: 339, nombre: 'MAPS III: gastritis autoinmune cada 3 años; metaplasia limitada con antecedente familiar «puede considerarse»', run: async function (t) {
    await lista(t, 'eda'); await t.add('estomago', 'est_autoinmune', {}); t.must(/cada 3 años por gastritis atrófica autoinmune \(MAPS III 2025\)/, 'autoinmune', await t.med());
    await lista(t, 'eda'); await t.setV('estomago', { gim_riesgo: ['limitada', 'fam'] }); t.must(/puede considerarse EDA de alta calidad[^\n]*antecedente familiar[^\n]*MAPS III 2025 \/ AGA 2020/, 'riesgo', await t.med());
  } },
  { n: 340, nombre: 'Adenoma duodenal resecado: control a los 3 meses y al año; la papilectomía no lo hereda', run: async function (t) {
    await lista(t, 'eda'); await t.add('duodeno', 'les_adenoma_duodenal', { size: 15, tx: 'emr' }); t.must(/Lesión duodenal[^\n]*a los 3 meses[^\n]*al año de ese control[^\n]*ESGE 2021/, 'no ampular', await t.med());
    await lista(t, 'eda'); await t.add('duodeno', 'les_adenoma_duodenal', { tipo: 'amp', size: 15, tx: 'papil' }); t.mustNot(/a los 3 meses y, si no hay recurrencia/, 'ampular', await t.med());
  } },
  { n: 341, nombre: 'Poscáncer de colon con adenoma pequeño: calendario poscáncer, no 7 a 10 años; con adenoma grande, el plazo que ocurra antes', run: async function (t) {
    var P = async function (v, ind) { await lista(t, 'colono'); await t.setV('col_datos', { indic: [ind] }); await t.add('colon', 'col_polipo', Object.assign({ loc: 'colon sigmoides', reseccion: 'asa fría' }, v)); return t.med(); }, CA = 'Control post-cirugía colorrectal';
    var m = await P({ size: 5 }, CA); t.must(/post-resección de cáncer colorrectal según protocolo: al año[^\n]*no alargan ese plazo/, 'adenoma 5 mm', m); t.mustNot(/7 a 10 años|retorno a tamizaje/, 'intervalo largo', m);
    m = await P({ size: 12 }, CA); t.must(/en 3 años[^\n]*rige el plazo que ocurra antes/, 'adenoma 12 mm', m);
    t.must(/7 a 10 años/, 'sin cáncer, igual que siempre', await P({ size: 5 }, 'Tamizaje de cáncer colorrectal'));
  } },
  { n: 342, nombre: 'Várices GOV2 o IGV1 con signos rojos sin tratar: recomendación solo en la hoja del médico', run: async function (t) {
    var V = async function (v) { await lista(t, 'eda'); await t.add('estomago', 'hem_varices_gas', v); return t.med(); }, R = /signos rojos, sin tratamiento en este examen/;
    var m = await V({ sarin: 'GOV2', rojos: true }); t.must(/Várices gástricas GOV2 con signos rojos[^\n]*betabloqueo no selectivo[^\n]*cianoacrilato[^\n]*ESGE 2022 \/ AASLD 2024/, 'GOV2', m); t.mustNot(R, 'no va en el cuerpo', (await t.text()).split(/RECOMENDACIONES|HOJA/)[0]);
    t.mustNot(R, 'sin signos rojos', await V({ sarin: 'GOV2' })); t.mustNot(R, 'GOV1', await V({ sarin: 'GOV1', rojos: true })); t.mustNot(R, 'tratada', await V({ sarin: 'IGV1', rojos: true, txg: ['ciano'] })); t.mustNot(R, 'sangrando', await V({ sarin: 'IGV1', rojos: true, sangrado: 'jet' }));
    await V({ sarin: 'IGV1', rojos: true }); await t.setV('eda_datos', { indicacion: ['HDA'] }); t.must(/posible origen/, 'en hemorragia', await t.med());
  } },
  { n: 343, nombre: 'Bolo alimentario: avisa y recomienda histología de esófago; con el frasco puesto, deja de hacerlo', run: async function (t) {
    for (var f of [['esofago', 'eso_cuerpo_extrano'], ['eda_proc', 'tx_cuerpo_extrano']]) {
      await lista(t, 'eda'); await t.add(f[0], f[1], { tipo: 'bolo' }); t.must(/bolo alimentario sin biopsias de esófago[^\n]*esofagitis eosinofílica \(ESGE 2016\)/, f[1], await t.med());
      t.ok(/Falta por llenar[^\n]*Biopsias de esófago \(bolo alimentario\)/.test(await t.st(function () { return document.body.innerText; })), 'aviso en pantalla ' + f[1]); t.mustNot(/\(bolo alimentario\)/, 'el aviso no va al informe', await t.text());
      await t.st(function () { var s = EndoUI.state(); s.bxOn = true; s.frascos = [{ uid: 'e1', sitio: 'esófago distal y medio', n: 6 }]; EndoUI.rapido.renderAll(); }); t.mustNot(/bolo alimentario sin biopsias/, 'con frasco', await t.med());
    }
    await lista(t, 'eda'); await t.add('esofago', 'eso_cuerpo_extrano', { tipo: 'moneda' }); t.mustNot(/bolo alimentario/, 'moneda', await t.med());
  } },
  { n: 344, nombre: 'Tiempo de retiro sin calificativo; neoplasia de colon con la estenosis por llenar', run: async function (t) {
    await lista(t, 'colono'); for (var m of [5, 9]) { await t.setV('col_datos', { retiro: m }); await t.text(); t.must(new RegExp('Tiempo de retiro: ' + m + ' ?min\\.?\\s*(\\n|$)'), 'solo el tiempo'); t.mustNot(/adecuado, ≥|subóptimo/, 'calificativo'); }
    await t.add('colon', 'col_neoplasia', {}); var x = await t.text(); t.mustNot(/No es estenosante/, 'supuesto', x); t.ok(/¿permite el paso\?/.test(await t.st(function () { return document.body.innerText; })), 'pide el dato');
  } },
  { n: 345, nombre: '«Metas de calidad»: enlace en EDA, en colonoscopia y en los dos del combinado; cada cifra lleva a su referencia con DOI; no toca el informe', run: async function (t) {
    var p = t.page; await lista(t, 'eda'); var x = await t.text(); t.ok(await p.locator('.sec .metlink').count() === 1, 'un enlace en EDA'); await p.locator('#sec-eda_datos .metlink').click(); await p.waitForSelector('.metov'); t.must(/≥\s7\smin/, 'inspección', await p.locator('.metov').innerText());
    t.ok(await p.locator('.metlit a[href^="https://doi.org/10."]').count() === 4, 'DOI de EDA'); await p.locator('.metn', { hasText: '3' }).first().click(); t.ok(/MAPS III/.test(await p.locator('.metlit li.on').innerText()), 'la cifra lleva a su referencia'); await p.keyboard.press('Escape'); t.ok(await p.locator('.metov').count() === 0, 'Esc cierra'); t.ok(await t.text() === x, 'cambió el informe');
    await lista(t, 'colono'); await p.locator('#sec-col_datos .metlink').click(); var y = await p.locator('.metov').innerText(); t.must(/≥\s35\s%/, 'ADR', y); t.must(/≥\s6\s%/, 'serradas', y); t.must(/Promedio ≥\s8\smin/, 'retiro', y);
    t.ok(await t.st(function () { return ['eda', 'colono'].every(function (k) { var D = EndoMetas.data[k], u = {}; D.g.forEach(function (g) { g[1].forEach(function (m) { m[3].forEach(function (n) { u[n] = 1; }); if (!m[3].length) u.x = 1; }); }); return !u.x && Object.keys(u).length === D.lit.length && !u[D.lit.length + 1]; }); }), 'cifra sin fuente o fuente sin uso'); await p.keyboard.press('Escape');
    await lista(t, 'ambos'); t.ok(await p.locator('.sec .metlink').count() === 2, 'los dos en el combinado');
  } },
  { n: 346, nombre: 'Mis números: metas 2024 (ADR 35 %, serradas 6 %, retiro promedio 8 min) y la lesión serrada se registra', run: async function (t) {
    var p = t.page; await lista(t, 'colono'); await t.add('colon', 'col_polipo', { loc: 'colon ascendente', size: 6, ssl: true, reseccion: 'asa fría' });
    await t.st(function () { var L = []; for (var i = 0; i < 10; i++) L.push({ id: 'm' + i, fecha: new Date().toISOString().slice(0, 10), examen: 'Colonoscopia', ex: ['colono'], endo: 'Dra. Prueba', cecal: 'Sí', nPol: i < 3 ? 1 : 0, nRes: 0, adenoHist: i < 3 ? 'Sí' : 'No', serr: i < 1 ? 'Sí' : 'No', retiro: 7, bOk: 'Sí', bTot: 8 }); localStorage.setItem('endoinforme.v1.registro', JSON.stringify(L)); EndoCalidad.open(); });
    await p.waitForSelector('.calbox .kpi'); var k = function (id) { return p.locator('.kpi[data-kpi="' + id + '"]').innerText(); };
    t.must(/Cerca de la meta[\s\S]*Meta ≥\s35\s%/, 'ADR 30 %', await k('adr')); t.must(/En meta[\s\S]*Meta ≥\s6\s%/, 'serradas 10 %', await k('serr')); t.must(/Cerca de la meta[\s\S]*promedio ≥\s8\smin/, 'retiro 7', await k('retiro'));
    await p.locator('.calbox>.metlink').click(); t.ok(await p.locator('.metov').count() === 1, 'enlace a las metas');
  } }
];
