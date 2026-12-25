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
    var p = t.page, es = function () { return t.st(function () { return (document.querySelector('#paper .mapblk svg').getAttribute('class').match(/relieve|atlas|cristal|transparente/) || ['clasico'])[0]; }); };
    var med = function (a) { return t.st(function (a) { localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: a, list: [{ id: 'a', nombre: 'A' }, { id: 'b', nombre: 'B' }] })); EndoUI.gustos.usuario(); }, a); };
    await med('a'); await t.normal('eda'); t.ok(await es() === 'clasico' && await p.locator('#paper .mapblk .o-3d').count() === 1, 'Clásico no viene de entrada');
    await t.st(function () { EndoUI.openSettings('inf'); }); t.ok(await p.locator('.mest [role=radio]').count() === 5 && await p.locator('.mest [aria-checked=true]').getAttribute('data-e') === 'clasico', 'faltan los cinco estilos');
    await p.locator('.mest [data-e=transparente]').click(); await p.waitForTimeout(100); t.ok(await es() === 'transparente' && await p.locator('#paper .mapblk .o-arte image').count() === 1, 'Transparente no se puede elegir');
    await p.locator('.mest [data-e=clasico]').click(); await p.waitForTimeout(100); t.ok(await es() === 'clasico', 'no se puede volver a Clásico');
    await p.locator('.mest [data-e=relieve]').click(); await p.waitForTimeout(100); t.ok(await es() === 'relieve', 'Relieve no se puede elegir');
    await p.locator('.mest [data-e=atlas]').click(); await p.waitForTimeout(100); t.ok(await es() === 'atlas', 'el informe no cambia'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100); t.ok(await es() === 'cristal' && await p.locator('.mest [aria-checked=true]').getAttribute('data-e') === 'cristal', 'flechas');
    await listo(t); t.ok(await p.locator('.mestv image').count() >= 7, 'las muestras no se dibujan');
    await t.st(function () { Array.prototype.forEach.call(document.querySelectorAll('.ov'), function (x) { x.remove(); }); });
    await med('b'); await t.normal('eda'); t.ok(await es() === 'clasico', 'el estilo de un usuario pasó a otro'); await med('a'); await t.normal('eda'); t.ok(await es() === 'cristal', 'no recuerda el estilo del usuario');
    await t.st(function () { EndoUI.hoja.settings().mapaEstilo = 'raro'; EndoUI.mapa.renderAll(); }); t.ok(await es() === 'clasico', 'un valor desconocido no vuelve a Clásico');
  } },
  { n: 390, nombre: 'Mapa Transparente: el punto queda donde se tocó, la zona es la correcta y pasa bien a los otros estilos', run: async function (t) {
    var p = t.page; await p.keyboard.press('Shift'); await p.waitForTimeout(400); await t.st(function () { EndoArte.elegir('transparente'); }); await t.normal('ambos');
    // cada marca cae dentro de su órgano y de su zona, y la ida y vuelta con el dibujo de siempre no cambia de lugar
    var mal = await t.st(function () {
      var T = EndoMapa3D, m = [], s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), z = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.appendChild(z); document.body.appendChild(s);
      EndoUI.mapaFeature.regions.forEach(function (r, i) {
        var k = i < 11 ? 'eda' : 'colono', c = T.marca(r.id), q = s.createSVGPoint(); z.setAttribute('d', T.zona(r.id)); q.x = c[0]; q.y = c[1]; if (!z.isPointInFill(q)) m.push(r.id + ' marca fuera de su zona'); if (!(EndoArte.sd(k + '3', c[0], c[1]) > 1)) m.push(r.id + ' marca fuera del órgano');
        [[0, 0], [2, 1], [-2, 2]].forEach(function (d) { var a = T.a(r.id, c[0] + d[0], c[1] + d[1]), b = T.de(r.id, a[0], a[1]); if (Math.hypot(b[0] - c[0] - d[0], b[1] - c[1] - d[1]) > 1.6) m.push(r.id + ' ida y vuelta ' + b); if (!(EndoArte.sd(k, a[0], a[1]) > -1.5)) m.push(r.id + ' en el dibujo de siempre cae fuera: ' + a); });
        var v = T.de(r.id, k === 'eda' ? 130 - r.m[0] : r.m[0], r.m[1]); q.x = v[0]; q.y = v[1]; if (!z.isPointInFill(q)) m.push(r.id + ' un punto antiguo cae en otra zona: ' + v);
        Object.keys(EndoUI.mapa.FIND).forEach(function (f) { [{}, { size: 300, ext: 99 }].forEach(function (x) { EndoArte.lesiones(k + '3', f, x, c[0] + 9, c[1]).forEach(function (l) { if (l.t !== 'varices' && !(EndoArte.sd(k + '3', l.x, l.y) > 0)) m.push(r.id + ':' + f); }); }); });
      }); s.remove(); return m.slice(0, 8);
    }); t.ok(!mal.length, mal.join(' | '));
    // tocar un punto: se guarda exacto y la marca sale ahí mismo
    await t.normal('eda'); await t.st(function () { EndoUI.mapaFeature.openBig(); }); await p.waitForTimeout(400);
    var xy = await t.st(function () { var s = document.querySelector('.mwork svg'), q = s.createSVGPoint(); q.x = 98; q.y = 78; var z = q.matrixTransform(s.getScreenCTM()); return [z.x, z.y]; });
    await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(150); t.ok(/cuerpo/i.test(await p.locator('.mwt b').textContent()), 'no reconoce el cuerpo');
    await p.locator('.mps').fill('polipo'); await p.locator('.mps').press('Enter'); await p.waitForTimeout(200);
    var f = await t.st(function () { var x = EndoUI.state().sections.estomago.findings[0]; return x && x.mp; }); t.ok(f && f.r === 'cuerpo' && Math.abs(f.t[0] - 98) < .4 && Math.abs(f.t[1] - 78) < .4 && f.x > 18 && f.x < 62, 'punto mal guardado: ' + JSON.stringify(f));
    t.ok(await p.locator('.mwork .o-arte image').count() === 1 && await p.locator('.mwork .o-arte path').count() > 0, 'no se dibuja la lesión');
    // informe sobre blanco; pantalla sobre oscuro
    var im = await t.st(function () { return [document.querySelector('#paper .mapblk image').getAttribute('href'), document.querySelector('.mwork image').getAttribute('href')]; }); t.ok(im[0] !== im[1] && /^blob:/.test(im[0]), 'el informe no usa la versión sobre blanco');
    var ok = await t.st(function (u) { return Promise.all(u.map(function (x) { return new Promise(function (r) { var i = new Image(); i.onload = function () { r(i.naturalWidth > 500); }; i.onerror = function () { r(false); }; i.src = x; }); })); }, im); t.ok(ok.join() === 'true,true', 'las imágenes no cargan');
  } }
];
