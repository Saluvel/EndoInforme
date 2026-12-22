// «Informar en el mapa»: tocar el lugar, elegir el hallazgo y afinarlo sin salir del mapa; mapa impreso opcional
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
    t.ok(await p.locator('.mapblk').count() === 0, 'el mapa no debe imprimirse por defecto');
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
  { n: 142, nombre: 'Mapa impreso opcional: numerado, recordado, no entra al texto y se va al apagarlo', run: async function (t) {
    var p = t.page; await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 6 }); var antes = await t.text();
    await p.locator('.mbigb').click(); await p.locator('.mwsw input').check(); await p.waitForTimeout(150);
    t.ok(await p.locator('#paper .mapblk .mapl > div').count() === 1, 'sin mapa en la hoja'); t.ok((await t.text()) === antes, 'el mapa cambió el texto del informe');
    await p.locator('.mwsw input').uncheck(); await p.waitForTimeout(150); t.ok(await p.locator('.mapblk').count() === 0, 'no se apaga');
  } }
];
