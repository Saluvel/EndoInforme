// Simplificaciones pedidas por Lucho (2026-12-24, «Todas las de la lista»): una puerta por función (casos 321-329)
'use strict';
var quieta = async function (t) { // la impresión se cuenta en vez de abrir el diálogo
  await t.st(function () { window.__imp = []; window.print = function () { window.__imp.push({ t: document.title, hoja: document.querySelectorAll('.sheet > .mradd').length, txt: (document.querySelector('.mradd') || {}).textContent || '', ids: document.querySelectorAll('.mradd [id="memb"]').length }); }; });
};
var responde = async function (t) { // ureasa «No realizado» y biopsias «No»
  var f = t.page.locator('.guardov .dcrow'), n = await f.count();
  for (var i = 0; i < n; i++) { var c = f.nth(i).locator('.chip').last(); await c.click(); if (!(await f.nth(i).locator('.chip.on').count())) await c.click(); }
  await t.page.waitForTimeout(80);
};
module.exports = [
  { n: 321, nombre: 'Panel del informe: Copiar, Imprimir o PDF y Más; lo demás, una sola vez dentro de Más', run: async function (t) {
    var p = t.page; await t.normal('eda');
    var b = await t.st(function () { return [].map.call(document.querySelectorAll('#pvbar > button, #pvbar > .pvmenu > button'), function (x) { return x.textContent.trim(); }); });
    t.ok(b.length === 3 && /Copiar informe/.test(b[0]) && b[1] === 'Imprimir o PDF' && /^Más/.test(b[2]), 'botones a la vista: ' + b.join(' | '));
    await p.locator('#pvbar .pvmore').click(); var m = await p.locator('#pvbar .pvlist button').allTextContents();
    t.ok(m.length === 5 && ['Revisar', 'Copiar cuerpo', 'Copiar conclusión', 'solo la hoja del médico', 'Película'].every(function (x) { return m.filter(function (y) { return y.indexOf(x) >= 0; }).length === 1; }), 'Más: ' + m.join(' | '));
    await p.locator('#pvbar .plbtn').click(); await p.waitForSelector('.plov'); await p.keyboard.press('Escape');
  } },
  { n: 322, nombre: 'Imprimir: la hoja para el médico es una casilla recordada, va aparte con el paciente y se retira al terminar', run: async function (t) {
    var p = t.page; await t.normal('eda'); await t.add('esofago', 'eso_barrett', { c: 2, m: 4 }); await quieta(t);
    await p.locator('#memb input').first().fill('Paciente de Prueba');
    await p.locator('#pvbar .pvact').click(); await p.waitForSelector('.guardov');
    t.ok(await p.locator('.guardov .hojack input').isChecked(), 'la casilla no viene marcada');
    t.ok(await p.locator('.guardov .btn.primary').isDisabled(), 'deja imprimir sin confirmar ureasa y biopsias');
    await responde(t); t.ok(await p.locator('.guardov').count() === 1, 'se cerró sin dejar ver la casilla');
    await p.locator('.guardov .btn.primary').click(); await p.waitForTimeout(200);
    var r = (await t.st(function () { return window.__imp; }))[0];
    t.ok(r && /^Informe EDA /.test(r.t), 'nombre sugerido del PDF: ' + (r && r.t)); t.ok(r && r.hoja === 1 && /RECOMENDACIONES PARA EL MÉDICO TRATANTE/i.test(r.txt) && r.ids === 0, 'la hoja no va en la impresión');
    t.ok(await t.st(function () { var i = document.querySelector('.mradd input'); return i && i.value === 'Paciente de Prueba'; }), 'la hoja va sin el nombre del paciente');
    await t.st(function () { window.dispatchEvent(new Event('afterprint')); }); t.ok(await p.locator('.mradd').count() === 0, 'la copia queda en la página');
    t.mustNot(/RECOMENDACIONES PARA EL MÉDICO/, 'la hoja no entra en el texto del informe', await t.text());
    await p.keyboard.press('Control+p'); await p.waitForSelector('.guardov .hojack'); await p.locator('.guardov .hojack input').uncheck(); await p.locator('.guardov .btn.primary').click(); await p.waitForTimeout(200);
    t.ok((await t.st(function () { return window.__imp; }))[1].hoja === 0, 'sin la casilla igual imprime la hoja');
    await p.keyboard.press('Control+p'); await p.waitForSelector('.guardov .hojack'); t.ok(!(await p.locator('.guardov .hojack input').isChecked()), 'no recuerda la preferencia'); await p.keyboard.press('Escape');
  } },
  { n: 323, nombre: 'Antes de copiar: ureasa, biopsias y lo que falta en una sola ventana; confirmada, no se repite', run: async function (t) {
    var p = t.page; await t.normal('eda'); await t.st(function () { EndoUI.rapido.copy(); }); await p.waitForSelector('.guardov');
    t.ok(await p.locator('.ov').count() === 1 && await p.locator('.guardov .dcrow:not(.dcf)').count() === 2 && await p.locator('.guardov .dcf').count() > 0 && /Faltan \d+ datos/.test(await p.locator('.guardov').innerText()), 'no está todo en una ventana');
    var b = p.locator('.guardov .btn.primary'); t.ok(await b.isDisabled(), 'deja copiar sin responder'); await p.keyboard.press('Enter'); t.ok(await p.locator('.guardov').count() === 1, 'Enter copió sin responder');
    await responde(t); t.ok(await p.locator('.ov').count() === 1 && !(await b.isDisabled()), 'al responder no queda lista'); await b.click(); await p.waitForTimeout(250);
    t.ok(await p.locator('.ov').count() === 0, 'apareció una segunda ventana'); await t.st(function () { EndoUI.rapido.copy(); }); await p.waitForTimeout(200); t.ok(await p.locator('.ov').count() === 0, 'vuelve a preguntar lo mismo');
    t.ok(await p.locator('text=Ver lista').count() === 0, 'sigue «Ver lista»');
  } },
  { n: 324, nombre: 'Fotos: la franja solo aparece con fotos; sin fotos queda la cámara de la barra', run: async function (t) {
    await t.normal('colono'); await t.page.waitForTimeout(150); t.ok(await t.page.locator('.fotbar').count() === 0, 'franja sin fotos'); t.ok(await t.page.locator('.top .fotbtn').isVisible(), 'sin acceso a las fotos');
  } },
  { n: 325, nombre: 'Un solo «Nuevo» en la barra; «Informe normal» se esconde con hallazgos', run: async function (t) {
    var p = t.page; await t.normal('eda'); await p.waitForTimeout(100);
    t.ok(await p.locator('.top button', { hasText: /^Nuevo$/ }).count() === 1 && await p.locator('.top button', { hasText: 'Inicio' }).count() === 0, 'botones Nuevo/Inicio repetidos');
    t.ok(await p.locator('.railnorm').count() === 1, 'sin hallazgos debe ofrecer el normal'); await t.add('estomago', 'est_gastropatia', {}); await p.waitForTimeout(150); t.ok(await p.locator('.railnorm').count() === 0, 'con hallazgos ofrece reemplazarlos por un normal');
    await t.st(function () { document.querySelectorAll('.ov').forEach(function (o) { o.remove(); }); }); await p.locator('.homebtn').click(); await p.waitForSelector('#home .pghome'); await p.waitForTimeout(200); t.ok(await p.locator('#home .pghome').count() === 1, '«Crear desde mi Word o PDF» debe estar una vez');
  } },
  { n: 326, nombre: 'Plantillas del Inicio: un botón «⋯» con Editar y Cambiar el nombre; Escape y clic afuera lo cierran', run: async function (t) {
    var p = t.page; await t.normal('eda'); await t.st(function () { EndoUI.showHome(); }); await p.waitForTimeout(400);
    t.ok(await t.st(function () { return [].every.call(document.querySelectorAll('#home .hqrow'), function (r) { return r.querySelectorAll('.hqe').length <= 1; }); }), 'más de un botón por plantilla');
    var b = p.locator('#home .hqe').first(); await b.click(); t.ok((await p.locator('.hqmenu button').allTextContents()).join('|') === 'Editar plantilla|Cambiar el nombre', 'menú');
    await p.keyboard.press('Escape'); t.ok(await p.locator('.hqmenu').count() === 0 && await p.locator('#home').count() === 1, 'Escape'); await b.click(); await b.click(); t.ok(await p.locator('.hqmenu').count() === 0, 'segundo clic no cierra');
    await b.click(); await p.locator('#home h1, #home h2').first().click(); t.ok(await p.locator('.hqmenu').count() === 0, 'clic afuera no cierra');
  } },
  { n: 327, nombre: 'Ajustes en cuatro pestañas: todo bloque está en una y solo una, y cada enlace abre la suya', run: async function (t) {
    var p = t.page; await t.normal('eda'); await t.st(function () { EndoUI.openSettings('usr'); }); await p.waitForTimeout(300);
    var r = await t.st(function () {
      var m = document.querySelector('.modal.ajg'), out = {}, sin = [];
      [].forEach.call(m.children, function (e) { var g = e.getAttribute('data-g'); if (!g && !/ajtabs|sub|row/.test(e.className) && e.tagName !== 'H2') sin.push(e.className); (out[g] = out[g] || []).push(e.className.split(' ')[0]); });
      return { out: out, sin: sin, ult: m.lastElementChild.textContent };
    });
    t.ok(!r.sin.length && r.ult === 'Listo', 'bloques sin grupo: ' + r.sin); t.ok(['perf', 'accset', 'gus'].every(function (c) { return r.out.usr.indexOf(c) >= 0; }) && ['calset', 'xpset'].every(function (c) { return r.out.num.indexOf(c) >= 0; }) && ['tgl', 'mest', 'fotset'].every(function (c) { return r.out.inf.indexOf(c) >= 0; }) && ['rspset', 'repset', 'creds'].every(function (c) { return r.out.eq.indexOf(c) >= 0; }), 'grupos: ' + JSON.stringify(r.out));
    for (var g of ['inf', 'num', 'eq', 'usr']) { await p.locator('.ajtabs button[data-t="' + g + '"]').click(); t.ok(await t.st(function (g) { return [].every.call(document.querySelectorAll('.modal.ajg > [data-g]'), function (e) { return !e.offsetHeight || e.getAttribute('data-g') === g; }); }, g), 'se ven bloques de otra pestaña en ' + g); }
    t.ok(await p.locator('.modal .perf').isVisible() && /Mi usuario/.test(await p.locator('.modal .perf').innerText()), 'Mi usuario'); await p.locator('.modal .row .btn', { hasText: 'Listo' }).click();
    await p.locator('#memb .mcfg').click(); await p.waitForTimeout(200); t.ok(await p.locator('.modal .logozone').isVisible(), 'el engranaje del membrete no abre el membrete'); await t.st(function () { document.querySelector('.ov').remove(); EndoUI.openSettings('num'); }); await p.waitForTimeout(200); t.ok(await p.locator('.modal .calset').isVisible(), 'num');
  } },
  { n: 328, nombre: 'Mis números: Calidad, Bitácora y Registro en pestañas; una entrada en el Inicio y otra en Ajustes', run: async function (t) {
    var p = t.page; await t.st(function () { localStorage.setItem('endoinforme.v1.registro', JSON.stringify([{ id: 'a', fecha: new Date().toISOString().slice(0, 10), examen: 'EDA', ex: ['eda'] }])); }); await t.normal('eda');
    await t.st(function () { EndoUI.showHome(); }); await p.waitForSelector('#home .nmhome'); t.ok(await p.locator('#home .calhome', { hasText: /Panel de calidad|Mi bitácora/ }).count() === 0, 'entradas repetidas');
    await p.locator('#home .nmhome').click(); await p.waitForSelector('.nmtabs'); await p.locator('.nmtabs button', { hasText: 'Bitácora' }).click(); await p.waitForSelector('.btbox .nmtabs'); await p.waitForTimeout(250); t.ok(await p.locator('.calov').count() === 1, 'quedan dos ventanas');
    await p.locator('.nmtabs button', { hasText: 'Registro' }).click(); await p.waitForSelector('.nmreg .regp'); t.ok(/1 procedimiento/.test(await p.locator('.nmreg .regp').innerText()) && await p.locator('.nmreg button', { hasText: 'Exportar a Excel' }).isEnabled(), 'registro');
    await p.keyboard.press('Escape'); t.ok(await p.locator('.calov').count() === 0 && await p.locator('#home').count() === 1, 'Escape'); await p.locator('#home .nmhome').click(); await p.waitForTimeout(150); t.ok(await p.locator('.nmreg').count() === 1, 'no recuerda la última vista');
  } },
  { n: 329, nombre: 'Dictado sin los motores a la vista; «Cambiar voz» los muestra. Cierre sin segundo texto libre, salvo que ya esté escrito', run: async function (t) {
    var p = t.page; await t.normal('eda'); await t.st(function () { window.SpeechRecognition || window.webkitSpeechRecognition; EndoUI.dictexamen.open(''); }); await p.waitForSelector('.dx-box');
    var sr = await t.st(function () { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }), v = p.locator('.dx-mot'); t.ok(await v.isVisible() === !sr, 'motores a la vista'); if (sr) { await p.locator('.dx-cv').click(); t.ok(await v.isVisible(), '«Cambiar voz» no los muestra'); }
    await p.locator('.dx-x').click(); await p.waitForTimeout(150);
    var n = function () { return t.st(function () { return document.querySelectorAll('#sec-alta textarea').length; }); }, a = await n(); await t.st(function () { EndoUI.state().sections.alta.note = 'Nota anterior'; EndoUI.rapido.renderAll(); });
    t.ok(await n() === a + 1, 'la nota escrita antes no se ve'); t.must(/Nota anterior/, 'la nota sigue en el informe', await t.text());
    t.ok(await p.locator('.repstat').count() === 0, '«Reportar un problema» sigue en el panel');
  } }
];
