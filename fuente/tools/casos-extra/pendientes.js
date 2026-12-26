// Biopsias pendientes, bitácora y tiempo por informe. n 190-196. Pacientes inventados.
var sha = function (x) { return require('crypto').createHash('sha256').update(x).digest('hex'); };
async function usuario(t) { // usuario con clave 4821 e historial cifrado abierto
  await t.st(function (h) {
    localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: 'u190', list: [{ id: 'u190', nombre: 'Dra. Prueba Demo', esp: 'Gastroenterología' }] }));
    localStorage.setItem('endoinforme.v1.claves', JSON.stringify({ u190: { s: 'aa', h: h, rs: 'b', rh: h } }));
  }, sha('endoinforme|aa|4821'));
  await t.page.reload(); await t.page.waitForTimeout(500);
  return t.st(function () { return EndoPrevio.enable('u190', '4821'); });
}
async function copia(t) { // responde los avisos a medida que salen y espera a que el informe quede registrado (con esperas fijas, un equipo lento lo dejaba sin copiar)
  var p = t.page; await p.evaluate(function () { window._reg = 0; document.addEventListener('endo:registrado', function () { window._reg = 1; }, { once: true }); });
  await p.locator('.bsab:visible').first().click();
  for (var fin = Date.now() + 20000; !(await p.evaluate(function () { return window._reg; }));) {
    if (Date.now() > fin) throw new Error('el informe no se copió: ' + await p.evaluate(function () { var o = document.querySelector('.ov'); return o ? o.textContent.slice(0, 200) : 'sin aviso a la vista'; }));
    await p.evaluate(function () {
      var f = Array.prototype.filter.call(document.querySelectorAll('.dcov .dcrow:not(.dcf)'), function (r) { return !r.querySelector('.chip.on'); })[0];
      if (f) { var c = Array.prototype.filter.call(f.querySelectorAll('.chip'), function (x) { return /^Sí \(|^No$|No realizado/.test(x.textContent); })[0]; if (c) c.click(); return; }
      if (document.querySelector('.dcov') && !document.querySelector('.dcov .dcf')) return; // respondido: se cierra solo
      var g = document.querySelectorAll('.ov .btn.primary'); if (g.length) g[g.length - 1].click();
    });
    await p.waitForTimeout(100);
  }
  await p.waitForTimeout(300);
}
async function paciente(t, n, r, f) {
  var L = [['Paciente', n], ['RUT / Ficha', r], ['Fecha', f]]; for (var i = 0; i < 3; i++) await t.page.locator('input[aria-label="' + L[i][0] + '"]').first().fill(L[i][1]);
}
async function colono(t, n, r, f, fs) { await t.normal('colono'); for (var i = 0; i < fs.length; i++) await t.add('colon', 'col_polipo', fs[i]); await paciente(t, n, r, f); await copia(t); return t.st(function () { return EndoUI.state()._rid; }); }
var P8 = { loc: 'colon ascendente', size: 8 }, P12 = { loc: 'colon sigmoides', size: 12, reseccion: 'EMR' };
var hoy = function (menos) { var d = new Date(Date.now() - menos * 864e5); return ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); };
module.exports = [
  { n: 190, nombre: 'Biopsias pendientes: al copiar queda el examen cifrado (nada legible) y marca atraso', run: async function (t) {
    await usuario(t); await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(42), [P8, P12]); await colono(t, 'Ejemplo Dos Prueba', '22.222.222-2', hoy(3), [P8]);
    var r = await t.st(function () { return { n: EndoPend.list().map(function (x) { return [x.e.p.nombre, x.i.F.length, x.i.d, x.i.st]; }), c: EndoPend.counts(), fuga: Object.keys(localStorage).filter(function (k) { return /Ejemplo|11\.?111\.?111|22\.?222\.?222/.test(localStorage[k]); }), txt: EndoUI.toText() }; });
    t.ok(r.n.length === 2 && r.n[0][1] === 2 && r.n[0][2] === 42 && r.c.pend === 2 && r.c.late === 1, 'lista: ' + JSON.stringify(r)); t.ok(!r.fuga.length, 'datos legibles en ' + r.fuga);
    t.ok(!/pendiente|bitácora|tutor/i.test(r.txt), 'no debe aparecer en el informe');
    await colono(t, '', '', hoy(0), [P8]); t.ok(await t.st(function () { return EndoPend.list().length; }) === 2, 'sin nombre ni RUT no se guarda');
  } },
  { n: 191, nombre: 'Resultado de un examen guardado: control y carta de ESE paciente, sin tocar el informe en pantalla', run: async function (t) {
    var p = t.page; await usuario(t); await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(20), [P8, P12]); await colono(t, 'Ejemplo Dos Prueba', '22.222.222-2', hoy(3), [P8]);
    var a = await t.st(function () { return [EndoUI.toText(), JSON.stringify(EndoUI.state().sections)]; });
    await t.st(function () { EndoPend.open(); }); await p.locator('.bprow', { hasText: 'Ejemplo Uno' }).locator('.bpa .btn').first().click();
    var F = p.locator('.apfr'); t.ok(await F.count() === 2, 'frascos del otro examen'); t.ok(/Ejemplo Uno/.test(await p.locator('.apctxh').textContent()), 'encabezado del paciente');
    await F.nth(0).locator('button', { hasText: 'Adenoma tubular' }).click(); await F.nth(1).locator('button', { hasText: 'Túbulo-velloso' }).click();
    t.ok(/3 años/.test(await p.locator('.apprev').textContent()), 'control: ' + await p.locator('.apprev').textContent());
    await p.locator('.apbar button', { hasText: 'Carta' }).click(); var c = await p.locator('.apov').textContent(); t.ok(/Ejemplo Uno/.test(c) && !/Ejemplo Dos/.test(c) && /3 años/.test(c), 'carta: ' + c.slice(0, 300));
    var b = await t.st(function () { return [EndoUI.toText(), JSON.stringify(EndoUI.state().sections)]; }); t.ok(a[0] === b[0] && a[1] === b[1], 'cambió el informe en pantalla');
    await p.locator('.apbar button').last().click(); await p.waitForTimeout(150); t.ok(await p.locator('.bpov').count() === 1, 'vuelve a la lista');
    await p.locator('.bpov .calseg button').nth(1).click(); await p.locator('.bprow button', { hasText: 'Paciente avisado' }).click();
    var d = await t.st(function () { return EndoPend.counts(); }); t.ok(d.pend === 1 && d.res === 0, 'cerrada: ' + JSON.stringify(d));
    await t.st(function () { EndoPrevio.lock(); return EndoPrevio.open('u190', '4821'); }); // sobrevive al cierre
    t.ok(await t.st(function () { return EndoPend.list().filter(function (x) { return x.e.av && x.i.n === 2; }).length; }) === 1, 'el resultado no quedó guardado');
  } },
  { n: 192, nombre: 'Biopsias pendientes: al bloquear se cierra la lista y pide clave; las cerradas viejas se borran', run: async function (t) {
    var p = t.page; await usuario(t); var id = await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(20), [P8]); await colono(t, 'Ejemplo Dos Prueba', '22.222.222-2', hoy(3), [P8]);
    await t.st(function (id) { EndoPend.open(); EndoPend.close(); EndoPend.openResult(id); }, id); t.ok(await p.locator('.apov').count() === 1, 'resultado abierto');
    await t.st(function () { EndoPrevio.lock(); }); await p.waitForTimeout(100); t.ok(await p.locator('.apov,.bpov').count() === 0 && !/Ejemplo Uno/.test(await p.locator('body').textContent()), 'quedó un paciente a la vista al bloquear');
    await t.st(function () { EndoPend.open(); }); t.ok(await p.locator('.bpgate .xppin').count() === 1 && await p.locator('.bprow').count() === 0, 'no pide la clave');
    await p.fill('.bpgate .xppin', '4821'); await p.click('.bpgate .btn'); await p.waitForSelector('.bprow'); t.ok(await p.locator('.bprow').count() === 2, 'lista tras la clave');
    var n = await t.st(function (id) { var d = EndoPrevio.data(); d.bx[id].av = '2020-01-01'; return [EndoPend._purge(d), Object.keys(d.bx).length]; }, id); t.ok(n[0] && n[1] === 1, 'limpieza: ' + n);
  } },
  { n: 193, nombre: 'Biopsias pendientes: volver a copiar conserva el resultado; quitar los frascos la saca de la lista', run: async function (t) {
    await usuario(t); var id = await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(5), [P8]);
    await t.st(function (id) { EndoPend.openResult(id); }, id); await t.page.locator('.apfr button', { hasText: 'Adenoma tubular' }).first().click(); await t.page.keyboard.press('Escape');
    await t.page.waitForTimeout(200); await t.st(function () { EndoPend.close(); }); await copia(t); t.ok(await t.st(function () { return EndoPend.list()[0].i.n; }) === 1, 'perdió el resultado');
    await t.st(function () { EndoUI.state().bxOn = false; EndoUI.rapido.renderAll(); }); await copia(t); t.ok(await t.st(function () { return EndoPend.list().length; }) === 0, 'sigue en la lista sin frascos');
  } },
  { n: 194, nombre: 'Bitácora: clasifica los procedimientos por lo que se marcó, no por lo omitido', run: async function (t) {
    var r = await t.st(function () {
      var f = function (id, v) { return EndoBitacora.procs([{ fid: id, v: v }], 0).join(); };
      return [f('col_polipo', { reseccion: 'asa fría' }), f('col_polipo', { reseccion: 'no' }), f('col_polipo', { reseccion: 'UEMR' }), f('les_sup_gastrica', { tx: 'esd' }), f('les_sup_gastrica', { tx: 'bx' }), f('hem_ulcera', { tx: ['clip'] }), f('hem_ulcera', { tx: [] }),
        f('hem_varices_eso', { txv: ['ligadura'] }), f('hem_varices_eso', { txv: ['protesis'] }), f('eso_cuerpo_extrano', { manejo: 'no' }), f('x_ce_gastroduodenal', { extr: 'red' }), f('cb_cuerpo_extrano', { extr: 'no se extrae' }), f('tx_gep', {}), f('col_poliposis', { manejo: 'biopsias representativas' }), f('col_poliposis', { manejo: 'resección de los de mayor tamaño' }), f('tx_dilatacion', {})];
    });
    var e = ['polip', '', 'emr', 'esd', '', 'hemo', '', 'varices', 'varices,stent', '', 'ce', '', 'peg', '', 'polip', 'dil']; e.forEach(function (x, i) { t.ok(r[i] === x, i + ': ' + r[i] + ' ≠ ' + x); });
  } },
  { n: 195, nombre: 'Bitácora: rol y tutor se recuerdan, se corrigen, se exportan sin datos del paciente y no van al informe', run: async function (t) {
    var p = t.page; await usuario(t); t.ok(await p.locator('.btbar').count() === 0, 'apagada por defecto');
    await t.st(function () { EndoBitacora.open(); }); await p.click('.bton .btn'); await p.keyboard.press('Escape');
    await t.normal('colono'); await p.fill('.btbar .bttut', '=Dr. Tutor Demo'); await p.locator('.btbar .bttut').press('Enter'); await t.add('colon', 'col_polipo', P8); await paciente(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(1)); await copia(t);
    await t.normal('eda'); t.ok(await p.locator('.btbar .bttut').inputValue() === '=Dr. Tutor Demo', 'no recordó el tutor'); await p.locator('.btseg button', { hasText: 'Observador' }).click(); await copia(t);
    var r = await t.st(function () { var L = EndoBitacora.rows('all', ''); return { L: L.map(function (x) { return [x.rol, x.tutor, x.procTxt]; }), T: EndoBitacora.table(L), csv: EndoBitacora.csv(L), txt: EndoUI.toText(), q: EndoCalidadN() }; function EndoCalidadN() { return EndoUI.calidad && EndoUI.calidad.stats ? EndoUI.calidad.stats('all').n : null; } });
    t.ok(r.L[0][0] === 'sup' && r.L[1][0] === 'obs' && /Polipectomía/.test(r.L[0][2]), 'registro: ' + JSON.stringify(r.L)); t.ok(r.T[0].obs === 1 && r.T[1].sup === 1, 'tabla');
    t.ok(!/Ejemplo|11\.?111/.test(r.csv) && /'=Dr\. Tutor/.test(r.csv), 'CSV: ' + r.csv); t.ok(!/Tutor|Observador|Supervisado/.test(r.txt), 'salió en el informe');
    await t.st(function () { EndoBitacora.open(); }); await p.locator('.btr select').first().selectOption('solo'); var s = await t.st(function () { return EndoBitacora.rows('all', '').map(function (x) { return x.rol + '|' + x.tutor; }); }); t.ok(s[1] === 'solo|', 'corregir el rol: ' + s);
  } },
  { n: 196, nombre: 'Tiempo por informe: suma el trabajo activo, no las pausas largas ni el Modo sala', run: async function (t) {
    await t.normal('eda'); var r = await t.st(function () {
      var N = Date.now, x = N.call(Date), o = [], B = EndoBitacora, go = function (s) { x += s * 1000; B._tick(); o.push(Math.round(B._time().ms / 1000)); }; Date.now = function () { return x; };
      try { B._tick(); o.push(Math.round(B._time().ms / 1000)); go(30); go(50); go(600); go(20); var q = { id: EndoUI.state()._rid, nFr: 0 }; B.extend(q, []); o.push(q.tInf); EndoUI.sala.open(); go(30); EndoUI.sala.close(); go(5); q = { id: q.id }; B.extend(q, []); o.push(q.tInf === undefined && q.tSala === 1); } finally { Date.now = N; } return o;
    });
    t.ok(r[1] - r[0] === 30 && r[2] - r[1] === 50 && r[3] === r[2] && r[4] - r[3] === 20, 'activo: ' + r); t.ok(Math.abs(r[5] - r[4] / 60) < 0.06, 'minutos: ' + r); t.ok(r[6] === r[4] && r[8] === true, 'sala: ' + r);
  } }
];
