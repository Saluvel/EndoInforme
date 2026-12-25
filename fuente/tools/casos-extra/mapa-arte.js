// Mapa con relieve: tres estilos por usuario, lesiones dibujadas según lo informado, y el informe impreso
var listo = function (t) { return t.page.waitForFunction(function () { return EndoArte.listo(); }, null, { timeout: 25000 }); };
module.exports = [
  { n: 290, nombre: 'Mapa con relieve: la lesión se dibuja según París y tamaño; lo que no tiene forma propia queda solo con su número', run: async function (t) {
    var p = t.page, L = function (f, v) { return t.st(function (a) { var l = EndoArte.lesiones(a[0] === 'hem_ulcera' || /^(hem_var|est_|les_)/.test(a[0]) ? 'eda' : 'colono', a[0], a[1], /^(hem_|est_|les_)/.test(a[0]) ? 70 : 29, 90); return l.map(function (x) { return x.t + x.mm; }).join(); }, [f, v]); };
    t.ok(await L('col_polipo', { paris: '0-Ip', size: 12 }) === 'pediculado12', 'Ip'); t.ok(await L('col_polipo', { paris: '0-IIa', size: '8' }) === 'plano8', 'IIa'); t.ok(await L('col_polipo', { paris: '0-Is', size: 6 }) === 'sesil6', 'Is');
    t.ok(await L('cb_colitis', {}) === '' && await L('est_gastropatia', { tipo: 'eritematosa' }) === '' && await L('hem_varices_eso', { estado: 'erradicadas' }) === '' && await L('no_existe', {}) === '', 'dibuja una lesión que no se informó');
    t.ok((await L('les_polipo_gastrico', { n: '3', size: 5 })).split(',').length === 3, 'tres pólipos');
    // cualquier punto o valor raro: la lesión cae dentro del órgano y nada falla
    var mal = await t.st(function () { var F = EndoUI.mapa.FIND, m = []; EndoUI.mapaFeature.regions.forEach(function (r, i) { var k = i < 11 ? 'eda' : 'colono', x = k === 'eda' ? 130 - r.m[0] : r.m[0]; Object.keys(F).forEach(function (f) { [{}, { size: 'x', n: '', paris: null }, { size: 300, ext: 99 }].forEach(function (v) { EndoArte.lesiones(k, f, v, x + 9, r.m[1]).forEach(function (l) { if (l.t !== 'varices' && !(EndoArte.sd(k, l.x, l.y) > 0)) m.push(r.id + ':' + f); if (!(l.mm > 0 && l.mm <= 70)) m.push('mm ' + f); }); }); }); }); return m.slice(0, 5); });
    t.ok(!mal.length, 'lesiones fuera del órgano: ' + mal.join());
    await t.st(function () { EndoArte.elegir('relieve'); }); await t.normal('colono'); await t.add('colon', 'col_polipo', { size: 8, paris: '0-Is' }); await listo(t);
    t.ok(await p.locator('#paper .mapblk .o-arte image').count() === 2 && await p.locator('#paper .mapblk .o-3d').count() === 0, 'el informe no trae el dibujo nuevo con su lesión');
    await t.st(function () { EndoUI.mapaFeature.openBig(); }); await p.locator('.mwr').first().click(); await listo(t); var im = await p.locator('.mwork .o-arte image').nth(1).getAttribute('width');
    await p.locator('.mwf .numrow .chip', { hasText: /^20$/ }).click(); await listo(t); t.ok(+(await p.locator('.mwork .o-arte image').nth(1).getAttribute('width')) > +im, 'al cambiar el tamaño no cambia la lesión');
    await p.locator('.mzoom').click(); await listo(t); t.ok(await p.locator('.mwork svg.zm .o-det').count() === 1, 'no acerca'); await p.locator('.mzoom').click(); await p.waitForTimeout(100); t.ok(await p.locator('.mwork svg.zm').count() === 0, 'no vuelve al órgano completo');
    // la Película usa el dibujo simple (lo convierte en imagen)
    t.ok(await t.st(function () { return !/<image/.test(EndoUI.mapaFeature.preview('eda', [], {}, { all: true, clasico: true, fig: { lab: function () { return ''; } } })); }), 'la Película quedó con imágenes');
  } },
  { n: 291, nombre: 'Estilo del mapa en Ajustes: Clásico de entrada, cada usuario el suyo, pantalla e informe', run: async function (t) {
    var p = t.page, es = function () { return t.st(function () { return (document.querySelector('#paper .mapblk svg').getAttribute('class').match(/relieve|atlas|cristal/) || ['clasico'])[0]; }); };
    var med = function (a) { return t.st(function (a) { localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: a, list: [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }] })); EndoUI.gustos.usuario(); }, a); };
    await med('a'); await t.normal('eda'); t.ok(await es() === 'clasico' && await p.locator('#paper .mapblk .o-3d').count() === 1, 'Clásico no viene de entrada');
    await t.st(function () { EndoUI.openSettings('inf'); }); t.ok(await p.locator('.mest [role=radio]').count() === 4 && await p.locator('.mest [aria-checked=true]').getAttribute('data-e') === 'clasico', 'faltan los cuatro estilos');
    await p.locator('.mest [data-e=relieve]').click(); await p.waitForTimeout(100); t.ok(await es() === 'relieve', 'Relieve no se puede elegir');
    await p.locator('.mest [data-e=atlas]').click(); await p.waitForTimeout(100); t.ok(await es() === 'atlas', 'el informe no cambia'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100); t.ok(await es() === 'cristal' && await p.locator('.mest [aria-checked=true]').getAttribute('data-e') === 'cristal', 'flechas');
    await listo(t); t.ok(await p.locator('.mestv image').count() >= 6, 'las muestras no se dibujan');
    await t.st(function () { Array.prototype.forEach.call(document.querySelectorAll('.ov'), function (x) { x.remove(); }); });
    await med('b'); await t.normal('eda'); t.ok(await es() === 'clasico', 'el estilo de un usuario pasó a otro'); await med('a'); await t.normal('eda'); t.ok(await es() === 'cristal', 'no recuerda el estilo del usuario');
    await t.st(function () { EndoUI.hoja.settings().mapaEstilo = 'raro'; EndoUI.mapa.renderAll(); }); t.ok(await es() === 'clasico', 'un valor desconocido no vuelve a Clásico');
  } }
];
