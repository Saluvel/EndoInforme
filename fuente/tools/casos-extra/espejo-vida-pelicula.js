// Espejo diagnóstico, Línea de vida y Película del paciente. n 230-240. Pacientes inventados.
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
var P8 = { loc: 'colon ascendente', size: 8 }, P4 = { loc: 'colon sigmoides', size: 4, nice: '1', conf: 'alta' };
var hoy = function (menos) { var d = new Date(Date.now() - menos * 864e5); return ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); };
var marca = async function (t, id, i, txt) { await t.st(function (id) { EndoPend.close(); EndoPend.openResult(id); }, id); await t.page.locator('.apfr').nth(i).locator('button', { hasText: txt }).first().click(); await t.page.waitForTimeout(250); };
var cerrar = async function (t) { await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(120); await t.st(function () { EndoPend.close(); }); };
var esp = function (t) { return t.st(function () { return Object.keys(EndoPrevio.data().esp || {}).map(function (k) { return EndoPrevio.data().esp[k]; }); }); };
module.exports = [
  { n: 230, nombre: 'Espejo: la impresión óptica se compara con la histología y se muestra bajo el frasco', run: async function (t) {
    var p = t.page; await usuario(t); var id = await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(20), [Object.assign({ nice: '2', jnet: '2A' }, P8), P4]);
    t.ok(!/Seguridad|espejo|confianza/i.test(await t.text()), 'la seguridad no debe ir al informe');
    await marca(t, id, 0, 'Adenoma tubular'); t.ok(/NICE 2 · JNET 2A.*Coincide/.test(await p.locator('.apfr').nth(0).locator('.esln').textContent()), 'línea 1');
    await p.locator('.apfr').nth(1).locator('button', { hasText: 'Adenoma tubular' }).click(); await p.waitForTimeout(250); t.ok(/NICE 1.*No coincide/.test(await p.locator('.apfr').nth(1).locator('.esln').textContent()), 'línea 2');
    var L = await esp(t); t.ok(L.length === 2 && L[0].o === 'ad' && L[0].h === 'ad' && L[1].o === 'hp' && L[1].h === 'ad' && L[1].c === 'alta' && L[1].rs === 1 && L[1].mm === 4, JSON.stringify(L)); t.ok(!/Ejemplo|11\.111/.test(JSON.stringify(L)), 'el espejo no guarda datos del paciente');
    await cerrar(t); await t.st(function () { EndoEspejo.open(); }); var x = await p.locator('.esov').textContent(); t.ok(/50 %/.test(x) && /1 de 2 pólipos/.test(x), 'panel: ' + x.slice(0, 300));
    await t.st(function () { EndoPrevio.lock(); }); t.ok(await p.locator('.vtov').count() === 0, 'al bloquear se cierra');
    t.ok(await t.st(function () { return Object.keys(localStorage).every(function (k) { return !/NICE 1/.test(localStorage[k]) || !/adenoma tubular/.test(localStorage[k]); }); }), 'legible en el equipo');
  } },
  { n: 231, nombre: 'Espejo: corregir el NICE después de la biopsia no cambia la impresión; desmarcar el resultado lo saca de la cuenta', run: async function (t) {
    await usuario(t); var id = await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(5), [Object.assign({}, P4)]); await marca(t, id, 0, 'Adenoma tubular'); await cerrar(t);
    await t.st(function () { EndoUI.state().sections.colon.findings[0].v.nice = '2'; EndoUI.rapido.renderAll(); }); await copia(t); await marca(t, id, 0, 'Túbulo-velloso');
    var L = await esp(t); t.ok(L.length === 1 && L[0].o === 'hp' && /velloso/.test(L[0].d), 'congelada: ' + JSON.stringify(L));
    await t.page.locator('.apfr button', { hasText: 'Túbulo-velloso' }).click(); await t.page.waitForTimeout(250); L = await esp(t); t.ok(!L[0].h, 'desmarcado: ' + JSON.stringify(L));
  } },
  { n: 232, nombre: 'Espejo: no cuenta frascos con varias lesiones ni pólipos sin NICE/JNET; cuentas y norma SODA', run: async function (t) {
    await usuario(t); var id = await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(5), [P8, Object.assign({ nice: '2', n: 3 }, P8)]); await marca(t, id, 0, 'Adenoma tubular'); await t.page.locator('.apfr').nth(1).locator('button', { hasText: 'Adenoma tubular' }).click(); await t.page.waitForTimeout(250);
    t.ok((await esp(t)).length === 0 && await t.page.locator('.esln').count() === 0, 'no debían contar');
    var r = await t.st(function () { var E = EndoEspejo, f = function (o, h, c, mm, rs) { return { t: 'pol', o: o, h: h, c: c, mm: mm, rs: rs }; }, R = E.resumen([f('ad', 'ad', 'alta', 3, 1), f('hp', 'ssl', 'alta', 5, 0), f('hp', 'hp', 'alta', 2, 1), f('ad', 'hp', 'baja', 3, 1), f('ad', 'ad', 'alta', 6, 1), f('ad', 'ad', '', 4, 0)]); return { rd: [R.rd.n, R.rd.se.k, R.rd.se.n, R.rd.es.k, R.rd.es.n], rs: R.rs.n, sin: R.sinConf, ok: R.ok, j: [E.juicio(E.wilson(20, 20), .8)[0], E.juicio(E.wilson(4, 4), .8)[0], E.juicio(E.wilson(5, 20), .8)[0], E.juicio(null, .8)[0]], w: E.wilson(8, 10) }; });
    t.ok(JSON.stringify(r.rd) === '[3,1,2,1,1]' && r.rs === 2 && r.sin === 1 && r.ok === 4, JSON.stringify(r)); t.ok(r.j.join() === 'ok,na,bad,na', 'juicio: ' + r.j); t.ok(Math.abs(r.w.lo - .4902) < .001 && Math.abs(r.w.hi - .9433) < .001, 'Wilson: ' + JSON.stringify(r.w));
  } },
  { n: 233, nombre: 'Espejo: estómago (Kimura-Takemoto y EGGIM contra atrofia y metaplasia)', run: async function (t) {
    await usuario(t); await t.normal('eda'); await t.setV('estomago', { kimura: 'C-2', eggim_on: true, eg_ame: '0', eg_ama: '0', eg_inc: '0', eg_cme: '0', eg_cma: '0' });
    await t.st(function () { var s = EndoUI.state(); s.bxOn = true; s.frascos.length = 0; s.frascos.push({ uid: 'fz1', sitio: 'antro y cuerpo (Sydney)', n: 5 }); EndoUI.rapido.renderAll(); }); await paciente(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(3)); await copia(t); var id = await t.st(function () { return EndoUI.state()._rid; });
    await marca(t, id, 0, 'Atrofia'); await t.page.locator('.apfr button', { hasText: 'Metaplasia' }).first().click(); await t.page.waitForTimeout(250); var L = await esp(t), at = L.filter(function (x) { return x.t === 'at'; })[0], mi = L.filter(function (x) { return x.t === 'mi'; })[0];
    t.ok(at && at.o === 'si' && at.h === 'si' && mi && mi.o === 'no' && mi.h === 'si', JSON.stringify(L));
  } },
  { n: 234, nombre: 'Línea de vida: recorre los exámenes del mismo RUT, marca lo nuevo y lo no descrito, sin tocar el informe', run: async function (t) {
    var p = t.page; await usuario(t); await colono(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(0), [P8, P4]); await colono(t, 'Ejemplo Otro Prueba', '22.222.222-2', hoy(0), [P8]);
    await t.st(function () { var d = EndoPrevio.data(); d.pts['111111111'].e[0].f = '2024-03-02'; });
    await t.normal('colono'); await t.add('colon', 'col_polipo', P4); await t.add('colon', 'cb_diverticulos', {}); await paciente(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(0)); await p.waitForSelector('.xplv'); var a = await t.text(); await p.click('.xplv'); await p.waitForSelector('.lvov .lvm svg');
    var x = await p.locator('.lvd').textContent(); t.ok(await p.locator('.lvf button').count() === 2 && /en curso/.test(x) && await p.locator('.lvh em').count() === 1 && /no se describe en este/.test(x) && /ascendente/.test(await p.locator('.lvno').textContent()), 'hoy: ' + x);
    t.ok(!/Otro|22\.222/.test(await p.locator('.lvov').textContent()), 'mezcló pacientes'); await t.st(function () { EndoLinea.ir(0); }); t.ok(/02-03-2024/.test(await p.locator('.lvd').textContent()) && await p.locator('.lvm .mmk').count() === 2, 'primer examen');
    await p.keyboard.press('Escape'); t.ok(await t.text() === a, 'cambió el informe');
  } },
  { n: 235, nombre: 'Línea de vida: ve una EDA anterior con una colonoscopia en pantalla; examen antiguo sin mapa lo dice', run: async function (t) {
    var p = t.page; await usuario(t); await t.normal('colono'); await paciente(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(0));
    await t.st(function () { EndoPrevio.data().pts['111111111'] = { n: 'x', r: '11.111.111-1', e: [{ id: 'v1', f: '2023-01-10', x: 'eda', c: ['Previa.'], m: { barrett: { c: 1, m: 2 }, kimura: 'C-1' } }, { id: 'v2', f: '2024-01-10', x: 'eda', c: [], m: { barrett: { c: 1, m: 3 }, kimura: 'C-2' }, h: [{ s: 'esofago', d: 'eso_barrett', r: 'eso_inf', t: 'Esófago de Barrett Praga C1M3' }] }] }; EndoLinea.open(); });
    t.ok(await p.locator('.lvm .mreg').count() === 11 && await p.locator('.lvb path').count() > 0 && await p.locator('.lvk path').count() > 0 && await p.locator('.lvc').count() === 2, 'mapa EDA'); await t.st(function () { EndoLinea.ir(0); }); t.ok(/antes de existir la Línea de vida/.test(await p.locator('.lvd').textContent()) && await p.locator('.lvh em').count() === 0, 'examen antiguo');
  } },
  { n: 236, nombre: 'Línea de vida: las fotos no se guardan salvo que se active; quedan cifradas y se borran al apagarlo', run: async function (t) {
    var p = t.page; await usuario(t); var pon = function () { return t.st(function () { var c = document.createElement('canvas'); c.width = 900; c.height = 700; c.getContext('2d').fillRect(0, 0, 400, 400); return EndoUI.fotos.ed.addCanvas(c, { name: 'x.png' }).then(function (q) { q.site = 'sigma'; return 1; }); }); };
    var claves = function () { return t.st(function () { return new Promise(function (ok) { var r = indexedDB.open('endoinforme-linea', 1); r.onupgradeneeded = function () { r.result.createObjectStore('f'); }; r.onsuccess = function () { var q = r.result.transaction('f').objectStore('f').getAll(); q.onsuccess = function () { r.result.close(); ok(q.result.map(function (o) { return Object.keys(o).sort().join() + (/^\/9j/.test(o.ct) ? ' JPEG' : ''); })); }; }; }); }); };
    await t.normal('colono'); await pon(); await paciente(t, 'Ejemplo Uno Prueba', '11.111.111-1', hoy(0)); await copia(t); await p.waitForTimeout(300); t.ok((await claves()).length === 0, 'guardó fotos sin permiso');
    await t.st(function () { return EndoLinea.setFotos(true); }); await copia(t); await p.waitForTimeout(600); var K = await claves(); t.ok(K.length === 1 && K[0] === 'ct,iv', 'cifradas: ' + K);
    var r = await t.st(function () { var e = EndoPrevio.data().pts['111111111'].e[0]; return EndoLinea.foto(e.id, 0).then(function (b) { return createImageBitmap(b); }).then(function (i) { return [e.fo.length, e.fo[0].s, Math.max(i.width, i.height)]; }); }); t.ok(r[0] === 1 && r[1] === 'sigma' && r[2] === 560, 'foto: ' + r);
    await t.st(function () { return EndoLinea.setFotos(false); }); t.ok((await claves()).length === 0 && await t.st(function () { return !EndoPrevio.data().pts['111111111'].e[0].fo; }), 'no se borraron');
  } },
  { n: 237, nombre: 'Película: palabras simples, en el orden del recorrido, sin jerga y sin tocar el informe', run: async function (t) {
    await t.normal('ambos'); await t.add('esofago', 'eso_hernia_hiatal', {}); await t.add('colon', 'col_polipo', { loc: 'colon ascendente', size: 8 }); await t.add('colon', 'cb_diverticulos', { locs: ['colon sigmoides'] }); var a = await t.text();
    var G = await t.st(function () { return EndoPelicula.guion(''); }), T = G.E.map(function (e) { return e.tit + ': ' + e.txt; }).join('\n'), i = function (x) { return T.indexOf(x); };
    t.ok(i('Hernia hiatal') < i('Divertículos') && i('Divertículos') < i('pólipo de 8mm') && i('Cuándo volver') > i('Se tomaron muestras') && i('pólipo de 8mm') > 0, 'orden:\n' + T); t.ok(/depende del resultado de las muestras/.test(T) && !/NICE|París|Boston|undefined|NaN|null/.test(T) && !G.av.length, T);
    await t.st(function () { EndoPelicula.open(); }); await t.page.waitForFunction('EndoPelicula.act() && EndoPelicula.act().st.listo'); t.ok(await t.page.locator('.plesc').count() === G.E.length, 'escenas');
    var q = await t.st(function () { var A = EndoPelicula.act(), c = document.querySelector('.plcv').getContext('2d'), n = 0; A.ir(A.st.T[1].a + 4); var d = c.getImageData(100, 60, 520, 700).data; for (var k = 0; k < d.length; k += 16) if (d[k] > 190 && d[k + 2] < 170) n++; return n; }); t.ok(q > 3000, 'el mapa no se dibujó: ' + q); await t.page.keyboard.press('Escape'); t.ok(await t.text() === a, 'cambió el informe');
  } },
  { n: 238, nombre: 'Película: nunca anuncia un cáncer; apaga la escena, avisa al médico y no da falsa tranquilidad', run: async function (t) {
    await t.normal('colono'); await t.add('colon', 'col_neoplasia', {}); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 9, nice: '3' });
    var G = await t.st(function () { return EndoPelicula.guion(''); }), on = G.E.filter(function (e) { return !e.off; }).map(function (e) { return e.tit + ' ' + e.txt; }).join('\n'); t.ok(G.av.length === 2 && G.E.filter(function (e) { return e.off; }).length === 2 && !/c[áa]ncer|neoplas|tumor|se vio bien/i.test(on) && /no incluye todo lo que se vio/.test(on), on);
    await t.normal('colono'); await t.setV('col_datos', { alcance: 'incompleto', hasta: 'colon descendente' }); G = await t.st(function () { return EndoPelicula.guion(''); }); on = G.E.map(function (e) { return e.txt; }).join(' '); t.ok(/no se llegó/.test(on) && !/No se vieron alteraciones/.test(on) && G.E[1].b < .7, 'incompleta: ' + on);
  } },
  { n: 239, nombre: 'Película: se guarda como video sin violar la CSP; el nombre solo sale si se marca', run: async function (t) {
    var p = t.page; await t.normal('eda'); await paciente(t, 'Ejemplito Prueba', '11.111.111-1', hoy(0)); await t.st(function () { EndoPelicula.open(); }); await p.waitForFunction('EndoPelicula.act() && EndoPelicula.act().st.listo'); t.ok(!/Ejemplito/.test(await p.locator('.plesc input.pltit').first().inputValue()), 'nombre sin permiso');
    await p.check('.plnom input'); t.ok(/^Ejemplito, su endoscopia/.test(await p.locator('.plesc input.pltit').first().inputValue()), 'nombre'); var C = p.locator('.plesc > input'), n = await C.count(); for (var i = 1; i < n; i++) await C.nth(i).uncheck();
    var d = p.waitForEvent('download', { timeout: 40000 }); await p.click('.plsave'); var f = await d; t.ok(/^Mi examen\.(mp4|webm)$/.test(f.suggestedFilename()), f.suggestedFilename()); var r = await t.st(function () { return EndoPelicula._ult; }); t.ok(r.bytes > 20000, 'video vacío: ' + JSON.stringify(r));
  } },
  { n: 240, nombre: 'Inicio: Espejo y Línea de vida se encuentran sin usuario y abren un ejemplo inventado', run: async function (t) {
    var p = t.page; for (var a of [['.eshome', '.esov'], ['.lvhome', '.lvov']]) { await p.waitForSelector('#home ' + a[0]); t.ok(await p.locator('#home ' + a[0]).count() === 1 && /ver un ejemplo/.test(await p.locator(a[0]).textContent()), 'botón ' + a[0]); await p.click('#home ' + a[0]); await p.waitForSelector(a[1]); t.ok(/inventado/.test(await p.locator(a[1]).textContent()), 'ejemplo ' + a[1]); await p.keyboard.press('Escape'); await p.waitForTimeout(200); t.ok(await p.locator(a[1]).count() === 0, 'Esc ' + a[1]); }
  } }
];

module.exports.usuario = usuario; module.exports.copia = copia; // las usan otros archivos de casos
