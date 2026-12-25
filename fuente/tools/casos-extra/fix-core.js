// Casos de regresión de la comisión fix-core (v1.2.47): n 35-44
'use strict';
function frascosOf(txt) { return String(txt).split('\n').filter(function (l) { return /^Frasco \d+:/.test(l); }); }
module.exports = [
  { n: 35, nombre: 'Un pólipo = un frasco: «Enviar a frasco» + pieza recuperada; quitar (✕) y cambiar de examen no lo resucita (CORE-1/2)', run: async function (t) {
    await t.normal('colono');
    var u = await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 8, reseccion: 'asa fría', recup: 'no' });
    await t.page.locator('#f-' + u + ' button[title*="frasco" i]').first().click(); await t.page.waitForTimeout(150);
    await t.setF('colon', 'col_polipo', { recup: 'sí' });
    var x = await t.text();
    t.ok(frascosOf(x).length === 1, 'un solo frasco para el pólipo: ' + JSON.stringify(frascosOf(x)));
    // quitar el frasco y volver de EDA: no reaparece
    await t.page.locator('#sec-frascos button[title="Quitar frasco"]').first().click(); await t.page.waitForTimeout(500);
    await t.page.locator('.seg button[data-ex="eda"]').click(); await t.page.waitForTimeout(150);
    await t.page.locator('.seg button[data-ex="colono"]').click(); await t.page.waitForTimeout(150);
    x = await t.text();
    t.ok(frascosOf(x).length === 0, 'el frasco quitado no vuelve al cambiar de examen: ' + JSON.stringify(frascosOf(x)));
  } },
  { n: 36, nombre: 'EDA + colono: frascos en el orden (#n) del recorrido (COLON-4)', run: async function (t) {
    await t.normal('ambos');
    var ed = await t.st(function () { return EndoApp._R.findings.filter(function (f) { return f.numbered && f.where.indexOf('estomago') >= 0; })[0].id; });
    await t.add('estomago', ed, {});
    await t.add('colon', 'col_polipo', { loc: 'ciego', size: 5, reseccion: 'asa fría', recup: 'sí' });
    await t.add('colon', 'col_polipo', { loc: 'colon transverso', size: 5, reseccion: 'asa fría', recup: 'sí' });
    await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 5, reseccion: 'asa fría', recup: 'sí' });
    var F = frascosOf(await t.text()).filter(function (l) { return /Pólipo/.test(l); });
    var tags = F.map(function (l) { return (l.match(/#(\d+)/) || [])[1]; });
    t.ok(F.length === 3 && tags.join() === tags.slice().sort().join(), 'frascos de pólipos en orden (#n): ' + JSON.stringify(F));
  } },
  { n: 37, nombre: 'Plantilla importada con valor fuera de opciones: se descarta (CORE-5, sin XSS)', run: async function (t) {
    await t.normal('colono');
    var r = await t.st(function () {
      var st = JSON.parse(JSON.stringify(EndoUI.state()));
      st.sections.colon.findings = [{ fid: 'eii_cu', v: { mayo: '<img src=x onerror=window.__x=1>', hasta: 'recto' } }];
      EndoUI.rapido.snapshot(); EndoUI.loadState(st, 'importada');
      var fi = EndoUI.state().sections.colon.findings[0]; return fi ? fi.v.mayo : 'sin hallazgo';
    });
    await t.page.waitForTimeout(200);
    t.ok(r === '', 'Mayo inválido descartado (' + r + ')');
    t.ok(!(await t.st(function () { return window.__x; })), 'no se ejecutó script');
    t.mustNot(/onerror|<img/i, 'HTML en el texto', await t.text());
  } },
  { n: 38, nombre: 'Número negativo o absurdo escrito a mano no pasa al informe (CORE-8)', run: async function (t) {
    await t.normal('colono');
    var inp = t.page.locator('#sec-col_datos .fld[data-f="retiro"] input').first();
    await inp.fill('-8'); await t.page.waitForTimeout(300);
    t.mustNot(/Tiempo de retiro: -8/, 'retiro negativo', await t.text());
    t.ok(await inp.evaluate(function (e) { return e.classList.contains('bad'); }), 'campo marcado fuera de rango');
    await inp.fill('9'); await t.page.waitForTimeout(300);
    t.must(/Tiempo de retiro: 9\s?min/, 'retiro válido', await t.text());
  } },
  { n: 39, nombre: 'Panel EII: un clic en SES-CD no crea íleon ni lesiones de fábrica (EII-1); plantilla CU sin frascos fijos (EII-2)', run: async function (t) {
    await t.normal('colono');
    await t.setV('col_datos', { indic: ['Control de enfermedad inflamatoria intestinal'], eii_tipo: 'cd' });
    var b = t.page.locator('.eiipanel .sest button.sc[title^="C. izquierdo · tamaño de úlceras: 2"]').first(); // hoja SES-CD (v1.2.50)
    if (await b.count()) { var d = t.page.locator('.eiipanel details').first(); await b.scrollIntoViewIfNeeded().catch(function () {}); if (!(await b.isVisible())) await t.page.locator('.eiipanel summary').first().click(); await b.click(); await t.page.waitForTimeout(250); }
    else t.fail('UI: no está la tabla SES-CD del panel');
    var x = await t.text();
    t.mustNot(/íleon \d|skip lesions|L3/, 'íleon o lesiones de fábrica', x);
    // la tarjeta de Crohn trae la misma hoja: marcar en ella actualiza el informe (v1.2.50)
    var cb = t.page.locator('.find .sesbox button.sc[title^="C. izquierdo · superficie ulcerada: 1"]').first();
    if (t.ok(await cb.count(), 'UI: hoja SES-CD en la tarjeta de Crohn')) { await cb.click(); await t.page.waitForTimeout(250); t.must(/colon izquierdo \d+ \([^)]*superficie ulcerada <10%/, 'valor marcado en la hoja de la tarjeta', await t.text()); }
    // CU: eliminar el hallazgo se lleva los frascos
    await t.st(function () { EndoUI.showHome(); }); await t.plantilla(/Colitis ulcerosa/);
    t.ok(frascosOf(await t.text()).length >= 4, 'plantilla CU con biopsias escalonadas');
    await t.st(function () { var ss = EndoUI.state().sections.colon; ss.findings = ss.findings.filter(function (f) { return f.fid !== 'eii_cu'; }); EndoUI.rapido.renderAll(); });
    await t.page.waitForTimeout(150);
    t.ok(frascosOf(await t.text()).length === 0, 'sin CU no quedan frascos de la plantilla');
  } },
  { n: 40, nombre: 'Buscador: «kimura c2», «ureasa negativo», «boston 3 2 3», «retiro 8» (UX-5)', run: async function (t) {
    var Q = [['eda', 'kimura c2', function (s) { return s.estomago.v.kimura === 'C-2'; }], ['eda', 'ureasa negativo', function (s) { return s.eda_proc.v.ureasa === 'neg'; }],
      ['colono', 'boston 3 2 3', function (s) { return [s.col_datos.v.bost_d, s.col_datos.v.bost_t, s.col_datos.v.bost_i].join('') === '323'; }], ['colono', 'retiro 8', function (s) { return Number(s.col_datos.v.retiro) === 8; }]];
    for (var i = 0; i < Q.length; i++) {
      await t.normal(Q[i][0]);
      await t.page.waitForTimeout(300); await t.page.locator('.searchbtn').first().click(); await t.page.waitForTimeout(200);
      await t.page.keyboard.type(Q[i][1]); await t.page.waitForTimeout(250);
      var top = await t.page.locator('.pal .it.sel').innerText().catch(function () { return '(sin buscador)'; });
      await t.page.keyboard.press('Enter'); await t.page.waitForTimeout(250);
      var ok = await t.st('(' + Q[i][2].toString() + ')(EndoUI.state().sections)');
      t.ok(ok, 'búsqueda «' + Q[i][1] + '» no aplicó el valor (primero: ' + top.replace(/\n+/g, ' | ').slice(0, 80) + ')');
    }
    await t.normal('eda');
    await t.page.waitForTimeout(300); await t.page.locator('.searchbtn').first().click(); await t.page.waitForTimeout(200);
    await t.page.keyboard.type('hernia 4 cm'); await t.page.waitForTimeout(250);
    t.must(/Hernia hiatal/, 'hallazgo con valor sigue primero', await t.page.locator('.pal .it.sel').innerText());
    await t.page.keyboard.press('Escape');
  } },
  { n: 41, nombre: 'Inicio: escribir «2» al renombrar plantilla no inicia otro examen; Ctrl+Z en edición de plantilla no trae al paciente (CORE-3/4)', run: async function (t) {
    await t.normal('eda');
    await t.add('estomago', 'est_gastropatia', {});
    await t.st(function () { EndoUI.state().sections.esofago.note = 'NOTA REAL'; EndoUI.rapido.renderAll(); EndoUI.showHome(); });
    await t.page.waitForTimeout(250);
    await t.page.locator('#home .hqe').first().click(); await t.page.locator('.hqmenu button', { hasText: 'Cambiar el nombre' }).click(); await t.page.waitForTimeout(150);
    await t.page.keyboard.type(' 2'); await t.page.waitForTimeout(250);
    var st = await t.st(function () { return { home: !!document.getElementById('home'), exam: EndoUI.state().exam }; });
    t.ok(st.home && st.exam === 'eda', 'la tecla «2» en el campo no cambió de informe: ' + JSON.stringify(st));
    await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(250);
    await t.page.locator('#home .hqe').first().click(); await t.page.locator('.hqmenu button', { hasText: 'Editar plantilla' }).click(); await t.page.waitForTimeout(300);
    await t.page.locator('#tplbar .tplt').click(); await t.page.keyboard.press('Control+z'); await t.page.waitForTimeout(200);
    var note = await t.st(function () { return EndoUI.state().sections.esofago.note; });
    t.ok(note !== 'NOTA REAL', 'Ctrl+Z en la edición de plantilla trajo el informe del paciente');
    await t.page.locator('#tplbar button', { hasText: 'Cancelar' }).click(); await t.page.waitForTimeout(200);
    t.ok((await t.st(function () { return EndoUI.state().sections.esofago.note; })) === 'NOTA REAL', 'al cancelar vuelve el informe en curso');
  } },
  { n: 42, nombre: 'Hoja para el médico en EDA + colono con rótulo de cada examen; título impreso aunque se apague en lo copiado (IMP-1/2)', run: async function (t) {
    await t.normal('ambos');
    await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6, reseccion: 'asa fría', recup: 'sí' });
    var mr = await t.st(function () { var m = document.querySelector('#paper .medrec .cc'); return m ? m.innerText : ''; });
    t.must(/ENDOSCOPIA DIGESTIVA ALTA:[\s\S]*COLONOSCOPIA:/, 'rótulos de examen en la hoja del médico', mr);
    var n = await t.st(function () { return document.querySelectorAll('#paper h1').length; });
    t.ok(n >= 2, 'títulos de examen en la hoja impresa (' + n + ')');
  } },
  { n: 43, nombre: '«Continuar informe en curso» también sin hallazgos si hay algo escrito (CORE-6)', run: async function (t) {
    await t.normal('eda');
    await t.setV('eda_datos', { indicacion: ['dispepsia'] });
    await t.st(function () { EndoUI.state().sections.esofago.note = 'texto propio'; EndoUI.rapido.renderAll(); });
    await t.page.waitForTimeout(400);
    await t.st(function () { window.dispatchEvent(new Event('pagehide')); });
    await t.page.reload(); await t.page.waitForTimeout(700);
    t.ok(await t.page.locator('#home .hcont').count() === 1, 'aparece «Continuar informe en curso»');
  } },
  { n: 44, nombre: 'Doble clic en ✕ de un pólipo borra uno solo; «EDA + colonoscopia normales» trae Boston (CORE-9, UX-4)', run: async function (t) {
    await t.normal('colono');
    await t.add('colon', 'col_polipo', { loc: 'ciego', size: 5 }); await t.add('colon', 'col_polipo', { loc: 'recto', size: 5 });
    await t.page.locator('#sec-colon .find button[title="Eliminar"]').first().dblclick(); await t.page.waitForTimeout(250);
    t.ok((await t.st(function () { return EndoUI.state().sections.colon.findings.length; })) === 1, 'doble clic borró dos pólipos');
    await t.st(function () { EndoUI.showHome(); }); await t.page.waitForTimeout(250);
    await t.normalBtn('ambos'); t.exam = 'ambos';
    t.must(/Boston 3\+3\+3 = 9/, 'Boston en EDA + colono normales', await t.text());
  } }
];
