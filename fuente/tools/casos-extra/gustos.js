// La app recuerda las preferencias de cada usuario (EndoUI.gustos en core.js)
var users = function (t, act) { return t.page.addInitScript(function (a) { if (!localStorage.getItem('endoinforme.v1.medicos')) localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: a, list: [{ id: 'a', nombre: 'Dra. Uno' }, { id: 'b', nombre: 'Dr. Dos' }] })); }, act); };
var ir = async function (t, id) { await t.st(function (id) { EndoPerfil.setActive(id); }, id); await t.page.waitForTimeout(80); };
var pie = function (t, id) { return t.page.locator('#sec-' + id + ' .hd .tgl'); };
var on = function (t, id) { return t.st(function (id) { return EndoUI.state().sections[id].on; }, id); };
module.exports = [
  { n: 280, nombre: 'Gustos: quitar las indicaciones al alta y la hoja del médico se recuerda, también en plantillas, solo para ese usuario', run: async function (t) {
    var p = t.page; await users(t, 'a'); await p.reload(); await p.waitForTimeout(500);
    await t.normal('eda'); await t.text(); t.must(/^RECOMENDACIONES POST-ENDOSCOPIA:/m, 'indicaciones al alta por defecto');
    await pie(t, 'alta').click(); await pie(t, 'recmed').click(); await p.waitForTimeout(80);
    t.ok(/Lo recuerdo/.test(await p.locator('#toast').textContent()), 'no avisa que lo recuerda');
    await t.normal('eda'); await t.text(); t.mustNot(/^RECOMENDACIONES POST/m, 'indicaciones al alta que el usuario quitó'); t.ok(await on(t, 'recmed') === false, 'vuelve la hoja del médico');
    await t.st(function () { EndoUI.loadState({ exam: 'eda', sections: { alta: { on: true, v: {} } } }, 'x'); }); t.ok(await on(t, 'alta') === false, 'la plantilla pasa por encima del gusto');
    await ir(t, 'b'); await t.normal('eda'); t.ok(await on(t, 'alta') === true && await on(t, 'recmed') === true, 'el gusto de un usuario afectó a otro');
    await ir(t, 'a'); await t.normal('colono'); t.ok(await on(t, 'alta') === false, 'al volver no se respeta lo suyo');
    await p.reload(); await p.waitForTimeout(500); await t.normal('eda'); t.ok(await on(t, 'alta') === false, 'se pierde al cerrar la app');
    await pie(t, 'alta').click(); await t.normal('eda'); t.ok(await on(t, 'alta') === true, 'volver a ponerlas no se recuerda');
  } },
  { n: 281, nombre: 'Gustos: «Solo en este» no cambia los próximos informes (alta y mapa)', run: async function (t) {
    var p = t.page, mapa = function () { return p.locator('#paper .mapblk .mapd svg').count(); };
    await t.normal('eda'); await pie(t, 'alta').click(); await p.locator('#toast .tbtn').click();
    t.ok(await on(t, 'alta') === false, 'este informe debía seguir sin alta'); await t.normal('eda'); t.ok(await on(t, 'alta') === true, '«Solo en este» cambió el siguiente (alta)');
    await p.locator('#paper .mapsw').click(); await p.locator('#toast .tbtn').click(); await p.waitForTimeout(80);
    t.ok(await mapa() === 0, 'este informe debía seguir sin mapa'); await t.add('estomago', 'est_xantoma'); t.ok(await mapa() === 0, 'el mapa volvió solo');
    await t.normal('eda'); t.ok(await mapa() === 1, '«Solo en este» cambió el siguiente (mapa)');
  } },
  { n: 282, nombre: 'Gustos: formato, unidades, Sydney y esquema de fármacos van por usuario; un usuario nuevo parte de cero; los hallazgos no se tocan', run: async function (t) {
    var p = t.page, S = function () { return t.st(function () { var s = JSON.parse(localStorage.getItem('endoinforme.v1.settings')); s.esq = localStorage.getItem('endoinforme.v1.prefs'); s.att = document.documentElement.getAttribute('data-theme'); return s; }); };
    // equipo antiguo: ajustes compartidos y mapa quitado por un usuario (clave de la rama anterior)
    await p.addInitScript(function () { if (localStorage.getItem('zz')) return; localStorage.setItem('zz', '1'); localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: 'a', list: [{ id: 'a', nombre: 'Dra. Uno' }, { id: 'b', nombre: 'Dr. Dos' }] })); localStorage.setItem('endoinforme.v1.settings', JSON.stringify({ _recMig: 1, inst: 'Clínica X', sydney: '2', conclNum: true, theme: 'dark' })); localStorage.setItem('endoinforme.v1.prefs', JSON.stringify({ eda_datos: { midazolam: 3 } })); localStorage.setItem('endoinforme.v1.sinMapa', JSON.stringify({ 'u:b': 1 })); });
    await p.evaluate(function () { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(500);
    var a = await S(); t.ok(a.sydney === '2' && a.conclNum === true && a.att === 'dark' && a.mapa === undefined, 'la usuaria activa perdió sus ajustes');
    await t.normal('eda'); await t.add('estomago', 'est_xantoma'); var tx = await t.text();
    await ir(t, 'b'); var b = await S(); t.ok(b.sydney === '2' && b.conclNum === true && b.mapa === false && /midazolam/.test(b.esq), 'el otro usuario no heredó lo que ya usaba el equipo');
    await t.st(function () { var s = EndoUI.hoja.settings(); s.sydney = '5'; s.conclNum = false; s.theme = ''; s.units = { len: 'cm' }; localStorage.setItem('endoinforme.v1.settings', JSON.stringify(s)); localStorage.setItem('endoinforme.v1.prefs', '{}'); });
    await ir(t, 'a'); a = await S(); t.ok(a.sydney === '2' && a.conclNum === true && a.att === 'dark' && !a.units && /midazolam/.test(a.esq) && a.inst === 'Clínica X', 'lo del usuario b se mezcló con lo de a');
    t.ok((await t.text()).replace(/Dra?\. \w+/g, '') === tx.replace(/Dra?\. \w+/g, ''), 'cambiar de usuario alteró el informe en curso');
    await ir(t, 'b'); b = await S(); t.ok(b.sydney === '5' && b.att === 'light' && b.units.len === 'cm' && b.esq === '{}', 'b no recupera lo suyo');
    // usuario nuevo
    await t.st(function () { EndoPerfil.addUser(); }); await p.locator('.usrbox [data-k="nombre"]').fill('Dra. Tres'); await p.locator('.usrbox [data-ok]').click(); await p.waitForTimeout(150);
    var c = await S(); t.ok(!c.sydney && !c.units && c.mapa === undefined && c.titles === true && c.altaDefault === true && c.esq === '{}' && c.inst === 'Clínica X', 'el usuario nuevo heredó gustos ajenos');
  } },
  { n: 283, nombre: 'Gustos: lista en Ajustes para ver y olvidar; crear el primer perfil conserva lo elegido; en una plantilla no se aprende', run: async function (t) {
    var p = t.page; await t.normal('eda'); await p.locator('#paper .mapsw').click(); await pie(t, 'alta').click();
    await t.st(function () { EndoPerfil.addUser(); }); await p.locator('.usrbox [data-k="nombre"]').fill('Dra. Uno'); await p.locator('.usrbox [data-ok]').click(); await p.waitForTimeout(400);
    await t.st(function () { document.querySelectorAll('.accov, .acclock').forEach(function (x) { x.remove(); }); EndoUI.openSettings('usr'); }); await p.waitForTimeout(100);
    t.ok(await p.locator('.gusi').count() === 2, 'la lista no muestra las dos cosas quitadas: ' + await p.locator('.gus').innerText());
    await t.st(function () { document.querySelector('.gusi button').click(); }); await p.waitForTimeout(80);
    t.ok(await p.locator('.gusi').count() === 1 && await p.locator('#paper .mapblk .mapd svg').count() === 1, 'olvidar no devuelve el mapa');
    await t.st(function () { document.querySelector('.gusi button').click(); }); t.ok(await p.locator('.gusi').count() === 0, 'olvidar no vacía la lista');
    t.ok(await t.st(function () { return EndoUI.hoja.settings().altaDefault; }) === true, 'olvidar no devuelve las indicaciones');
    // plantillas: editarla no enseña nada, y con el gusto apagado se ve y se guarda como estaba
    await t.st(function () { document.querySelector('.ov').remove(); localStorage.setItem('endoinforme.v1.templates', JSON.stringify([{ id: 'z', name: 'Con alta', exam: 'eda', state: { exam: 'eda', sections: { alta: { on: true, v: {} } } } }])); });
    var cl = async function (id) { await pie(t, id).dispatchEvent('click'); await p.waitForTimeout(60); };
    await cl('alta'); if (await on(t, 'alta')) await cl('alta');
    var edit = async function () { await t.st(function () { EndoUI.showHome(); }); await p.waitForTimeout(150); await p.locator('#home .hq').filter({ has: p.locator('.hqb', { hasText: 'Con alta' }) }).first().evaluate(function (h) { var b = [].filter.call(h.querySelectorAll('.hqb'), function (x) { return /Con alta/.test(x.textContent); })[0]; b.parentNode.querySelector('.hqe').click(); document.querySelector('.hqmenu button').click(); }); await p.waitForTimeout(300); };
    await edit(); t.ok(await on(t, 'alta') === true, 'al editar la plantilla se perdieron sus indicaciones');
    await p.locator('#tplbar button', { hasText: 'Guardar plantilla' }).dispatchEvent('click'); await p.waitForTimeout(200);
    t.ok(await t.st(function () { return JSON.parse(localStorage.getItem('endoinforme.v1.templates'))[0].state.sections.alta.on; }) === true, 'la plantilla se guardó sin sus indicaciones');
    await edit(); await cl('recmed'); await p.waitForTimeout(80); t.ok(await t.st(function () { return EndoUI.gustos.on('medDefault'); }), 'aprendió un gusto al editar una plantilla');
  } }
];
