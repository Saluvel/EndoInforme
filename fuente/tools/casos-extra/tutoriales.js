// «Ver cómo funciona» (features/tutoriales.js): cada ejemplo corre la app de verdad en un marco aislado. Aquí se corren todos, así
// que si una función cambia y su ejemplo deja de ser cierto, falla.
var FINAL = { // lo que tiene que decir el informe del ejemplo al terminar
  lapiz: /cara posterior del bulbo/, hoja: /0-IIa de 14mm/, trazo: /Forrest/, boton: /ndicación: Dispepsia/, mesa: /pólipo .*de 5mm/, tablero: /1[2-6]mm EN COLON SIGMOIDES \(#3\)/, borde: /C2M5/,
  hilos: /úlcera/i, entredos: /0-Is\b/, lugares: /TRANSVERSO Y SIGMOIDES/, sala: /3 ?ml[\s\S]*2 hemoclips|2 hemoclips[\s\S]*3 ?ml/i, preguntan: /\d+cm del margen anal/i, corrigen: /0-IIa/, vivo: /18mm/, primer: /pólipo/i, luz: /C2M4/
};
var SOLO = async function (p) { await p.evaluate(function () { try { EndoUI.hideHome(); } catch (e) { } var i = document.getElementById('intro'); if (i) i.remove(); }); };
var corre = async function (t, L) {
  var p = t.page, antes, mal = []; t.exam = 'colono'; await SOLO(p); await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'ciego', size: 7 }); antes = await t.text(); await p.waitForTimeout(1200); // deja guardar el borrador
  var ls = function () { return p.evaluate(function () { return JSON.stringify(Object.keys(localStorage).filter(function (k) { return k !== 'endoinforme.v1.tutor'; }).sort().map(function (k) { return k + ' = ' + localStorage[k]; })); }); }, l0 = await ls();
  await p.evaluate(function () { window._tm = []; window.addEventListener('message', function (e) { if (e.data && e.data.endodemo) window._tm.push(e.data); }); EndoUI.tutor._v = 6; });
  for (var i = 0; i < L.length; i++) {
    await p.evaluate(function (id) { window._tm = []; EndoUI.tutor.abre(id); }, L[i]);
    var r = await p.waitForFunction(function () { return window._tm.filter(function (m) { return m.fin || m.mal; })[0]; }, null, { timeout: 60000 }).then(function (h) { return h.jsonValue(); }, function () { return { mal: 'no terminó' }; });
    var f = p.frames().filter(function (x) { return x !== p.mainFrame(); })[0], tx = f ? await f.evaluate(function () { return EndoUI.toText(); }) : ''; if (r.mal || !FINAL[L[i]].test(tx)) mal.push(L[i] + ': ' + (r.mal || 'el informe del ejemplo no dice ' + FINAL[L[i]]) + ' · ' + tx.slice(-300));
  }
  t.ok(!mal.length, mal.join(' // ')); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  t.ok(await p.evaluate(function () { return !document.querySelector('.tutov,iframe'); }), 'Esc cierra y no queda el marco'); t.ok(await t.text() === antes, 'el informe de quien mira cambió'); var l1 = await ls(); if (l1 !== l0) { var A0 = JSON.parse(l0); t.ok(false, 'lo guardado de quien mira cambió: ' + JSON.parse(l1).filter(function (x) { return A0.indexOf(x) < 0; }).join(' | ').slice(0, 600)); }
};
module.exports = [
  { n: 424, nombre: 'Ver cómo funciona: los ejemplos 1 a 8 llegan al final con el informe que prometen y no tocan el informe de quien mira', run: async function (t) { await corre(t, ['lapiz', 'hoja', 'trazo', 'boton', 'mesa', 'tablero', 'borde', 'hilos']); } },
  { n: 425, nombre: 'Ver cómo funciona: los ejemplos 9 a 16 llegan al final con el informe que prometen y no tocan el informe de quien mira', run: async function (t) { await corre(t, ['entredos', 'lugares', 'sala', 'preguntan', 'corrigen', 'vivo', 'primer', 'luz']); } },
  { n: 426, nombre: 'Ver cómo funciona: está en cada función, sus teclas no actúan detrás, paso a paso con movimiento mínimo y pasos escritos si el marco no abre', run: async function (t) {
    var p = t.page; t.exam = 'colono'; await SOLO(p); await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'ciego', size: 7 });
    // desde el tablero: 1 y Suprimir no llegan al tablero; Esc cierra solo el ejemplo y el foco vuelve al botón
    await p.evaluate(function () { EndoUI.tablero.abre('colon', 'col_polipo'); }); var a = await t.text(); await p.click('.tbh .tutb'); await p.waitForSelector('.tutov iframe'); t.ok(await p.evaluate(function () { return document.querySelector('.tutcab h3').textContent === 'Tablero de pólipos'; }), 'abre su ejemplo');
    for (var k of ['2', 'Delete', 'Control+z', 'Control+k', 'Escape']) await p.keyboard.press(k); await p.waitForTimeout(150);
    var r = await p.evaluate(function () { return [!!document.querySelector('.tutov'), EndoUI.tablero.abierto(), document.activeElement.classList.contains('tutb'), !!document.querySelector('.scpop,.pal')]; }); t.ok(!r[0] && r[1] && r[2] && !r[3], 'teclas: ' + JSON.stringify(r)); t.ok(await t.text() === a, 'una tecla cambió el informe detrás'); await p.keyboard.press('Escape');
    // la galería de fotos escucha en window: tampoco se cierra
    await p.evaluate(async function () { var c = document.createElement('canvas'); c.width = c.height = 60; var b = await new Promise(function (z) { c.toBlob(z, 'image/jpeg'); }); await EndoUI.fotos.importFiles([new File([b], 'a.jpg', { type: 'image/jpeg' })], { open: false }); EndoUI.fotos.open(); }); await p.click('.fovs button[data-v="1"]'); await p.click('.hltu'); await p.waitForSelector('.tutov'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    t.ok(await p.evaluate(function () { return !!document.querySelector('.fotov') && !document.querySelector('.tutov'); }), 'Esc cerró la galería'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    // movimiento mínimo: espera a que toquen «Empezar» y «Siguiente»
    await p.evaluate(function () { EndoUI.gustos.poner('mov', 'min'); EndoUI.tutor.abre('hoja'); }); var b = p.locator('.tutpie .btn.primary'); await p.waitForFunction(function () { var b = document.querySelector('.tutpie .primary'); return b && b.textContent === 'Empezar' && !b.disabled; }, null, { timeout: 20000 });
    await p.waitForTimeout(900); t.ok(await p.evaluate(function () { return !document.querySelector('.tutps li.es,.tutps li.ya'); }), 'partió solo'); await b.click(); await p.waitForFunction(function () { return document.querySelector('.tutpie .primary').textContent === 'Siguiente' && !document.querySelector('.tutpie .primary').disabled; }, null, { timeout: 15000 });
    t.ok(await p.evaluate(function () { return document.querySelector('.tutps li.es').getAttribute('data-n') === '1'; }), 'paso 1'); await p.keyboard.press('Escape'); await p.evaluate(function () { EndoUI.gustos.poner('mov', undefined); });
    // el marco no abre: quedan los pasos escritos
    await p.evaluate(function () { var c = window.ENDO_CUERPO; window.ENDO_CUERPO = '<script>window.parent.postMessage({endodemo:"hoja",mal:"x"},"*")<' + '/script>'; EndoUI.tutor.abre('hoja'); window.ENDO_CUERPO = c; var o = EndoUI.tutor._x(); o.oye({ source: document.querySelector('.tutov iframe').contentWindow, data: { endodemo: 'hoja', mal: 'x' } }); });
    t.ok(await p.evaluate(function () { return !document.querySelector('.tutov iframe') && /pasos están escritos/.test(document.querySelector('.tutpre').textContent) && document.querySelectorAll('.tutps li').length === 3 && !document.querySelector('.tutpie .primary').getClientRects().length; }), 'sin marco'); await p.keyboard.press('Escape');
    // la lista: en el buscador, en el inicio y en Ajustes
    await p.evaluate(function () { EndoUI.tutor.abre(); }); t.ok(await p.evaluate(function () { return document.querySelectorAll('.tutli li').length === 16; }), 'lista'); await p.keyboard.press('Escape');
    await p.evaluate(function () { EndoUI.openSettings('eq'); }); await p.waitForTimeout(200); t.ok(await p.evaluate(function () { return !!document.querySelector('.tutset .btn'); }), 'Ajustes'); await p.evaluate(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); EndoUI.showHome(); }); await p.waitForTimeout(300); t.ok(await p.evaluate(function () { return !!document.querySelector('#home .tuthome'); }), 'inicio');
  } },
  { n: 427, nombre: 'En el teléfono, «Entre dos» y «En el mapa» vuelven al mismo punto de la tarjeta donde se abrieron', run: async function (t) {
    var p = t.page; await p.setViewportSize({ width: 390, height: 844 }); t.exam = 'colono'; await SOLO(p); await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'ciego', size: 8, paris: '0-Is' });
    var y = await p.evaluate(function () { EndoUI.mapa.mview('ed'); [].forEach.call(document.querySelectorAll('.sec'), function (s) { s.classList.remove('collapsed'); }); var e = [].filter.call(document.querySelectorAll('.scl'), function (x) { return x.getClientRects().length && /Par/.test(x.textContent); })[0]; e.scrollIntoView({ block: 'center' }); var y = window.scrollY; e.click(); return y; });
    t.ok(y > 200, 'la tarjeta estaba abajo: ' + y); await p.waitForSelector('.edov'); await p.click('.edov .tbh .btn'); await p.waitForTimeout(150); var z = await p.evaluate(function () { return [window.scrollY, document.body.classList.contains('m-ed')]; }); t.ok(z[1] && Math.abs(z[0] - y) < 4, 'volvió a ' + z + ' y estaba en ' + y);
  } }
];
