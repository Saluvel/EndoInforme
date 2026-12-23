// «Informar en el mapa»: tocar el lugar, elegir el hallazgo y afinarlo sin salir del mapa; mapa fijo en el informe
var tap = async function (t, reg, dx, dy) {
  var c = await t.page.evaluate(function (a) {
    var s = document.querySelector('.mwork svg [data-reg="' + a[0] + '"]').closest('svg'), R = EndoUI.mapaFeature.regions.filter(function (x) { return x.id === a[0]; })[0];
    var eda = !document.querySelector('.mwork svg [data-reg="ciego"]') || s !== document.querySelector('.mwork svg [data-reg="ciego"]').closest('svg');
    var q = s.createSVGPoint(); q.x = (eda ? 130 - R.m[0] : R.m[0]) + (a[1] || 0); q.y = R.m[1] + (a[2] || 0); var z = q.matrixTransform(s.getScreenCTM()); return [z.x, z.y];
  }, [reg, dx, dy]);
  await t.page.mouse.click(c[0], c[1]); await t.page.waitForTimeout(150);
};
var pick = async function (t, re) { await t.page.locator('.mwi', { hasText: re }).first().click(); await t.page.waitForTimeout(150); };
var view = function (t) { return t.page.evaluate(function () { var p = document.querySelector('.mwp'); return p ? p.getAttribute('data-v') : ''; }); };
module.exports = [
  { n: 140, nombre: 'Informar en el mapa: punto tocado, «Igual al anterior» y varios pólipos sin salir', run: async function (t) {
    var p = t.page; await t.normal('colono');
    await p.locator('.mbigb').click(); t.ok(await view(t) === 'home', 'el mapa no abre en la lista');
    await tap(t, 'asc', 1, 8); await pick(t, /^Pólipo(?!s)/);
    t.ok(await view(t) === 'edit', 'elegir el hallazgo no abre sus campos');
    await p.locator('.mwf .numrow .chip', { hasText: /^5$/ }).click();
    await tap(t, 'transv'); await p.locator('.mwlike').click(); await p.waitForTimeout(150);
    var a = await t.st(function () { var f = EndoUI.state().sections.colon.findings; return { n: f.length, mp: f.map(function (x) { return x.mp && x.mp.r; }), uid: f.map(function (x) { return x.uid; }) }; });
    t.ok(a.n === 2 && a.mp.join() === 'asc,transv' && a.uid[0] !== a.uid[1], 'puntos u hallazgos mal guardados: ' + JSON.stringify(a));
    t.ok(await p.locator('.mapov .mmk').count() === 2, 'faltan marcadores');
    await p.keyboard.press('Escape'); t.ok(await view(t) === 'home' && await p.locator('.mwr').count() === 2, 'Esc no vuelve a la lista');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100); t.ok(await p.locator('.mapov').count() === 0, 'Esc en la lista no cierra');
    await t.text(); t.must(/colon ascendente[^.]*5mm \(#1\)/); t.must(/colon transverso[^.]*5mm \(#2\)/); t.must(/Frasco 2: Pólipo del colon transverso/);
    t.ok(await p.locator('#paper .mapblk .mapl > div').count() === 2, 'el informe no muestra los dos hallazgos en su mapa');
  } },
  { n: 141, nombre: 'Mapa: quitar y deshacer; el mapa chico abre en el segmento; Enter en el buscador', run: async function (t) {
    var p = t.page; await p.keyboard.press('Shift'); await p.waitForTimeout(400); // salta la animación de entrada, que se queda con la primera tecla
    await t.normal('eda');
    await p.locator('.amapbox .mreg[data-reg="antro"]').first().dispatchEvent('click'); await p.waitForTimeout(150);
    t.ok(await view(t) === 'pick' && /antro/i.test(await p.locator('.mwt b').textContent()), 'el mapa chico no abre en el segmento');
    await p.locator('.mps').fill('ulcera peptica'); await p.locator('.mps').press('Enter'); await p.waitForTimeout(150);
    t.ok(await view(t) === 'edit', 'Enter no agrega'); await t.text(); t.must(/antro[^.]*úlcera|úlcera[^.]*antro/i);
    await p.locator('.mwh .danger').click(); await p.waitForTimeout(100); await t.text(); t.mustNot(/ÚLCERA/, 'la úlcera quitada');
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); await t.text(); t.must(/ÚLCERA/, 'la úlcera recuperada con Ctrl+Z');
    t.ok(await p.locator('.mwr').count() === 1, 'deshacer no actualiza la lista del mapa');
  } },
  { n: 142, nombre: 'Mapa puesto en el informe (EDA, colonoscopia y ambos): sigue a los hallazgos, no entra al texto, y cada usuario lo quita o pone para sus informes', run: async function (t) {
    var p = t.page, n = function (s) { return p.locator('#paper .mapblk ' + s).count(); };
    for (var ex of ['eda', 'colono', 'ambos']) {
      await t.normal(ex); await p.waitForTimeout(100);
      t.ok(await n('.mapd svg') === (ex === 'ambos' ? 2 : 1) && await n('.mapl > div') === 0, ex + ': el informe normal no trae su mapa limpio');
    }
    await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 6 }); var tx = await t.text();
    t.ok(await n('.mapl > div') === 1 && await n('.mmk') === 1, 'el hallazgo no llegó al mapa'); t.ok(!/MAPA DE HALLAZGOS|Esquema de referencia/i.test(tx), 'el mapa entró al texto del informe');
    await t.st(function () { EndoUI.mapaFeature.openBig(); }); t.ok(await p.locator('.mapov input[type=checkbox]').count() === 0, 'sigue la casilla de imprimir');
    await p.locator('.mwr').first().click(); await p.locator('.mwh .danger').click(); await p.waitForTimeout(150);
    t.ok(await n('.mapl > div') === 0 && await n('.mapd svg') === 1, 'al quitar el hallazgo el mapa no se actualiza');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    // quitar y poner desde la vista previa: se recuerda por usuario; nada del botón se imprime
    var sw = p.locator('#paper .mapsw'), ver = async function (s) { await p.emulateMedia({ media: 'print' }); var v = await p.locator(s).first().isVisible(); await p.emulateMedia({ media: 'screen' }); return v; };
    t.ok(await ver('#paper .mapblk .mapd') && !(await ver('#paper .mapsw')), 'impreso: falta el mapa o sale el botón');
    await sw.click(); await p.waitForTimeout(100); t.ok(await n('svg') === 0 && !(await ver('#paper .mapblk')) && await p.locator('.mapov').count() === 0, 'el botón no quita el mapa'); t.ok(!/sin mapa/.test(await t.text()), 'el aviso entró al texto');
    await t.add('colon', 'col_polipo', { size: 4 }); t.ok(await n('svg') === 0, 'el mapa volvió solo al agregar un hallazgo');
    await sw.click(); await p.waitForTimeout(100); t.ok(await n('.mapl > div') === 1, 'no vuelve a ponerse al día');
    var med = function (a) { return t.st(function (a) { localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: a, list: [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }] })); EndoUI.gustos.usuario(); }, a); };
    await med('a'); await sw.click(); await t.normal('eda'); t.ok(await n('svg') === 0, 'no recuerda para el próximo informe que el usuario lo quitó');
    await med('b'); t.ok(await n('svg') === 1, 'lo que quitó un usuario afectó a otro'); await med('a'); t.ok(await n('svg') === 0, 'al volver el primer usuario no se respeta lo suyo');
    t.ok(await t.st(function () { return JSON.parse(localStorage.getItem('endoinforme.v1.settings')).mapa === false; }), 'no queda guardado en el equipo');
    await sw.click(); await t.normal('colono'); t.ok(await n('svg') === 1, '«Poner mapa» no vuelve para los próximos');
    // teléfono: la leyenda no se sale de la hoja y el nombre de cada hallazgo cabe en su botón
    await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 6 }); await p.setViewportSize({ width: 393, height: 760 }); await t.st(function () { EndoUI.mapa.mview('pv'); }); await p.waitForTimeout(100);
    t.ok(await t.st(function () { var b = document.querySelector('#paper .mapblk'); return b.offsetWidth > 0 && b.scrollWidth <= b.clientWidth + 1; }), 'en el teléfono la leyenda del mapa se sale de la hoja');
    await t.normal('eda');
    await t.st(function () { var F = EndoUI.mapaFeature; F.openBig({ reg: F.regions.filter(function (r) { return r.id === 'cuerpo'; })[0] }); }); await p.waitForTimeout(150);
    var mal = await t.st(function () { return Array.prototype.filter.call(document.querySelectorAll('.mwi'), function (b) { return b.scrollHeight > b.clientHeight + 1; }).map(function (b) { return b.textContent; }); });
    t.ok(await p.locator('.mwi').count() === 8 && !mal.length, 'texto fuera del botón: ' + mal.join(' | '));
  } }
];
