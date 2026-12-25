// Mejoras elegidas por Lucho («Las cinco primeras»): coherencia antes de copiar, biopsia pólipo por pólipo,
// «No lo dijiste» en el dictado, buscador que perdona errores y «Sin resultados» con salida.
async function limpia(t, ex) { await t.normal(ex); await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(900); }
async function busca(t, q) { var p = t.page; if (!await p.locator('.pal').count()) { await p.keyboard.press('Control+k'); await p.waitForSelector('.pal'); } await p.locator('.pal input').fill(q); await p.waitForTimeout(60); return (await p.locator('.pal .list').innerText()).replace(/\s+/g, ' '); }
var CO = function (t) { return t.st(function () { return EndoCoherencia.items().map(function (x) { return x.t; }).join(' | '); }); };
module.exports = [
  { n: 330, nombre: '«No calza» antes de copiar: pólipo más allá de lo alcanzado, con enlace; se avisa una vez y vuelve si cambia', run: async function (t) {
    var p = t.page; await limpia(t, 'colono'); await t.st(function () { var s = EndoUI.state(), v = s.sections.col_datos.v; v.alcance = 'incompleto'; v.hasta = 'colon sigmoides'; v.motivo = 'angulación fija'; s._qc = { 'dc|bx': 1 }; });
    await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 4 }); t.ok(!await CO(t), 'avisa por un pólipo en el segmento alcanzado: ' + await CO(t));
    await t.add('colon', 'col_polipo', { loc: 'colon ascendente', size: 4 }); t.must(/^Pólipo en colon ascendente, pero el examen llegó hasta el colon sigmoides$/, 'pólipo no alcanzado', await CO(t));
    await t.st(function () { EndoUI.hoja.copy(); }); await p.waitForSelector('.guardov .coh'); await p.locator('.guardov .coh a').first().click(); t.ok(await p.locator('.guardov').count() === 0, 'el enlace no lleva al dato');
    await t.st(function () { EndoUI.state()._qc['dc|bx'] = 1; EndoUI.hoja.copy(); }); await p.waitForSelector('.guardov .coh'); await p.locator('.guardov .btn.primary').click(); await p.waitForTimeout(150);
    await t.st(function () { EndoUI.hoja.copy(); }); await p.waitForTimeout(150); t.ok(await p.locator('.guardov .coh').count() === 0, 'repite un aviso ya visto');
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); EndoUI.state().sections.col_datos.v.hasta = 'recto'; EndoUI.hoja.copy(); }); await p.waitForTimeout(150); t.ok(await p.locator('.guardov .coh').count() === 1, 'no avisa de nuevo al cambiar el dato');
  } },
  { n: 331, nombre: '«No calza»: Barrett C5M2, esófago infranqueable con hallazgos gástricos, solo bulbo, ileoscopia «No», gastrectomía y LST de 6mm', run: async function (t) {
    await t.normal('eda'); await t.add('esofago', 'eso_barrett', { c: 5, m: 2 }); t.must(/C de 5cm y M de 2cm.*C5M5/, 'Praga', await CO(t)); await t.st(function () { EndoUI.state().sections.esofago.findings[0].v.m = 6; }); t.ok(!await CO(t), 'C5M6 es válido');
    await t.normal('eda'); await t.add('esofago', 'eso_estenosis', { paso: 'no' }); await t.add('estomago', 'est_gastropatia', {}); await t.st(function () { EndoUI.state().sections.eda_proc.v.ureasa = 'neg'; }); t.must(/Gastropatía, pero el equipo no pasó.*ureasa con resultado/, 'esófago', await CO(t));
    await t.add('eda_proc', 'tx_dilatacion', { resultado: 'paso' }); t.ok(!await CO(t), 'dilatada con paso: sí se llegó al estómago');
    await t.normal('eda'); await t.st(function () { EndoUI.state().sections.duodeno.v.alcance = 'bulbo'; }); await t.add('duodeno', 'hem_ulcera', { loc: 'segunda porción' }); t.must(/segunda porción, pero el examen llegó solo hasta el bulbo/, 'bulbo', await CO(t));
    await t.normal('eda'); await t.add('estomago', 'est_billroth', {}); await t.st(function () { var s = EndoUI.state(); s.bxOn = true; s.frascos = [{ uid: 'z', sitio: 'antro', n: 2 }, { uid: 'y', sitio: 'cuerpo gástrico', n: 2 }]; }); t.must(/^Frasco de antro, pero hay una gastrectomía subtotal$/, 'antro ausente', await CO(t));
    await t.normal('colono'); await t.st(function () { EndoUI.state().sections.col_datos.v.ileo = 'No'; }); await t.add('ileon', 'eii_ileitis', {}); t.must(/ileoscopia está en «No»/, 'íleon', await CO(t));
    await t.normal('colono'); await t.add('colon', 'col_lst', { size: 6, loc: 'ciego' }); t.must(/LST de 6mm/, 'LST', await CO(t));
  } },
  { n: 332, nombre: '«No calza» no aparece en ninguna de las plantillas de fábrica', run: async function (t) {
    await t.normal('eda'); t.ok(!(await t.st(function () { return EndoApp._R.presets.map(function (x) { EndoUI.loadState(x.state); var i = EndoCoherencia.items(); return i.length ? x.id + ': ' + i[0].t : ''; }).filter(Boolean).join(' | '); })), 'aviso falso');
  } },
  { n: 333, nombre: 'Biopsia pólipo por pólipo: dos hiperplásicos y un adenoma; el control espera a que estén los tres y cuenta un solo adenoma', run: async function (t) {
    var p = t.page; await limpia(t, 'colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', n: 3, size: 4, reseccion: 'asa fría' }); await t.st(function () { EndoUI.state().bxOn = true; EndoUI.rapido.renderAll(); EndoPAT.resultado(); }); await p.waitForSelector('.appz');
    await p.locator('.appz').click(); t.ok(await p.locator('.appzr').count() === 3, 'tres pólipos'); var c = function (i, x) { return p.locator('.appzr').nth(i).locator('.apchip', { hasText: x }).click(); };
    await c(0, 'Hiperplásico'); await c(1, 'Hiperplásico'); await p.waitForTimeout(200); t.ok(await t.st(function () { return EndoPAT.summary(); }) === null && await p.locator('.apfr.done').count() === 0, 'con uno sin marcar el control no es definitivo'); t.must(/Falta 1 pólipo/, 'dice cuántos faltan', await p.locator('.appzl').innerText());
    await c(2, 'Adenoma tubular'); await p.waitForTimeout(200); var x = await p.locator('.apprev').innerText(); t.must(/2 pólipos hiperplásicos; adenoma tubular/, 'desglose', x); t.must(/7 a 10 años \(1 adenoma/, 'cuenta un adenoma, no tres', x);
    t.must(/Uno de los pólipos que le sacamos era un adenoma/, 'carta', await t.st(function () { return EndoPAT.plain().txt.join(' '); })); t.ok(await t.st(function () { return EndoUI.state()._adenoHist; }) === 'Sí', 'tasa de detección');
    await p.locator('.appzr input').nth(2).fill('12'); await p.waitForTimeout(200); t.must(/3 años \(adenoma ≥ 10 mm/, 'el tamaño de ese pólipo cambia el control', await p.locator('.apprev').innerText());
    await p.locator('.appz').click(); t.ok(await p.locator('.appzr').count() === 0 && await t.st(function () { return EndoPAT.summary(); }) === null, 'volver a un solo resultado');
  } },
  { n: 334, nombre: '«No lo dijiste»: el dictado marca en ámbar lo que la app puso por defecto; un clic lo quita del informe', run: async function (t) {
    var p = t.page; await limpia(t, 'colono'); await t.st(function () { EndoUI.dictexamen.open('pólipo sésil de 6 mm en sigmoides resecado con asa fría en bloque\npólipo de 25 mm en ciego resecado con mucosectomía'); }); await p.waitForSelector('.dx-ndc');
    var A = p.locator('.dx-c.k-find').nth(0), B = p.locator('.dx-c.k-find').nth(1); t.ok(!/bloque/i.test((await A.locator('.dx-ndc').allTextContents()).join()), 'dijo «en bloque» y lo marca'); t.must(/En bloque/, 'no marca «en bloque»', (await B.locator('.dx-ndc').allTextContents()).join());
    await B.locator('.dx-ndc', { hasText: 'bloque' }).click(); await p.waitForTimeout(80); t.ok(await B.locator('.dx-ndc.off').count() === 1 && await B.locator('input').isChecked(), 'quitar'); await p.locator('.dx-apply').click(); await p.waitForTimeout(300);
    var x = await t.text(); t.must(/polipectomía en bloque con asa fría/, 'lo dicho sigue', x); t.must(/mucosectomía \(EMR\), previa/, 'sin «en bloque»', x); t.mustNot(/\(EMR\) en bloque/, 'no dicho', x);
  } },
  { n: 335, nombre: 'Dictado: una frase que termina en «grado A» no se traga el hallazgo siguiente, ni dos hallazgos seguidos se funden', run: async function (t) {
    await t.normal('eda'); var f = function (x) { return t.st(function (x) { return EndoUI.dictexamen.parse(x).items.map(function (i) { return i.r && i.r.it.f ? i.r.it.f.id : i.kind; }).join(); }, x); };
    t.ok(await f('esofagitis grado A\nbarrett C2 M4') === 'eso_esofagitis_la,eso_barrett', 'Barrett perdido'); t.ok(await f('estenosis esofágica distal\nanillo de schatzki') === 'eso_estenosis,eso_schatzki', 'estenosis perdida'); t.ok(await f('gastropatía\nerosiva') === 'est_gastropatia', 'una frase cortada sigue unida');
  } },
  { n: 336, nombre: 'Buscador: «ulsera», «varises», «angiectacia» preguntan «¿Quisiste decir…?»; Enter busca, no agrega', run: async function (t) {
    var p = t.page; await limpia(t, 'eda'); var P = [['ulsera', /decir…\? úlcera Úlcera péptica/i], ['varises', /decir…\? várices Várices esofágicas/i], ['angiectacia', /decir…\? angiectasia /i], ['gastropatia herosiva', /decir…\? gastropatia erosiva /i], ['ulsera antro 8', /decir…\? úlcera antro 8 /i]];
    for (var x of P) t.must(x[1], x[0], await busca(t, x[0])); t.mustNot(/quisiste/i, 'lo bien escrito no pregunta', await busca(t, 'úlcera')); t.must(/C2M4/, 'barret con una t', await busca(t, 'barret c2 m4'));
    await busca(t, 'ulsera'); await p.keyboard.press('Enter'); await p.waitForTimeout(80); t.ok(await p.locator('.pal input').inputValue() === 'úlcera' && /Úlcera péptica/.test(await p.locator('.pal .it.sel').innerText()), 'Enter busca'); t.ok(await t.st(function () { return EndoUI.state().sections.estomago.findings.length; }) === 0, 'agregó sin preguntar');
  } },
  { n: 337, nombre: '«Sin resultados»: lo escrito va como texto libre a la sección nombrada y, si se pide, a la conclusión', run: async function (t) {
    var p = t.page; await limpia(t, 'eda'); t.must(/texto libre En Estómago/i, 'primero la sección nombrada', await busca(t, 'placa pigmentada rara en antro')); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    t.ok(await t.st(function () { return EndoUI.state().sections.estomago.note; }) === 'Placa pigmentada rara en antro.', 'nota'); t.must(/Placa pigmentada rara en antro\./, 'informe', await t.text()); t.mustNot(/PLACA PIGMENTADA/, 'no va sola a la conclusión', await t.text());
    await p.locator('#toast .tbtn').click(); await p.waitForTimeout(100); t.must(/PLACA PIGMENTADA RARA EN ANTRO/, 'conclusión', await t.text()); await p.keyboard.press('Control+z'); await p.waitForTimeout(100); t.mustNot(/PLACA PIGMENTADA/, 'Ctrl+Z', await t.text());
  } }
];
