// «El primer minuto» (features/primer.js): traer un informe ya escrito, antes o después de la clave. Todo inventado.
var path = require('path'), KP = 'endoinforme.v1.primerEx';
var CA = 'COLONOSCOPIA\nPaciente: Persona Ejemplo Inventada   RUT: 11.111.111-1   Fecha: 02/03/2024\nIndicación: rectorragia de 2 meses\nBajo sedación con propofol 120 mg se introduce el endoscopio hasta el sigmoides, donde a 25 cm del margen anal se observa una lesión neoplásica ulcerada y estenosante que ocupa toda la circunferencia y no permite el paso. Se toman 8 biopsias. Se tatúa distal a la lesión. Preparación deficiente.\nCONCLUSIONES: Neoplasia de sigmoides estenosante.\nDr. Persona Ejemplo';
// el mismo, sin decir dónde está la lesión: se pregunta
var CQ = CA.replace(', donde a 25 cm del margen anal se observa', '. Se observa');
var ED = 'ENDOSCOPIA DIGESTIVA ALTA\nPremedicación: lidocaína spray, midazolam 3 mg\nEsófago: mucosa normal. Esofagitis erosiva grado B de Los Angeles.\nEstómago: lago mucoso claro. En cara anterior de antro úlcera de 8 mm Forrest III.\nDuodeno: bulbo y segunda porción normales.\nTest de ureasa: positivo';
var lee = function (t, x) { return t.st(function (x) { var p = EndoPrimer._t, R = p.pone(p.lee(x)); return { ex: R.ex, borra: R.P.borrados, ver: R.resto.map(function (y) { return (y.mal ? '!' : '') + y.t + (y.sug ? ' → ' + y.sug.r.label : ''); }), tx: EndoUI.toText(), v: EndoUI.state().sections }; }, x); };
// responde lo que falte eligiendo la segunda opción (o un número), como quien contesta rápido
var responde = async function (p, tope) {
  for (var n = 0; n < (tope || 16); n++) {
    var q = p.locator('.prq:not(.prfin)'); if (!(await q.count())) return n;
    if (await p.locator('.prdu').count()) { await p.locator('.prdu .btn').first().click(); await p.waitForTimeout(250); continue; }
    var F = q.locator('.prr'), k = await F.count(); for (var i = 0; i < k; i++) { var c = F.nth(i).locator('.chip'), m = await c.count(); if (m) await c.nth(Math.min(1, m - 1)).click({ timeout: 1500 }).catch(function () { }); else if (await F.nth(i).locator('input').count()) await F.nth(i).locator('input').first().fill('8'); }
    await p.waitForTimeout(120); var L = q.locator('.btn.primary:not([disabled])'); if (await L.count()) await L.first().click().catch(function () { }); await p.waitForTimeout(480);
  } return -1;
};
var PRUEBA = '4826';
var LLAVE = { salt: 'ab', hash: require('crypto').createHash('sha256').update('endoinforme|ab|' + PRUEBA).digest('hex') }; // clave inventada: la de verdad no está aquí
module.exports = [
  { n: 410, nombre: 'Traer mi informe: borra nombre, RUT y firma; el cáncer no se esconde nunca, se pregunta primero y la conclusión no queda normal', run: async function (t) {
    var p = t.page, r = await lee(t, CA); t.exam = 'colono';
    t.ok(r.ex === 'colono' && r.borra >= 1 && !/Persona|11\.111|02\/03/.test(r.tx), 'identificación: ' + r.borra); t.ok(r.v.col_datos.v.propo === 120 && r.v.col_datos.v.premed.join() === 'Propofol', 'propofol y su dosis: ' + r.v.col_datos.v.propo);
    t.must(/Indicación: .*[Rr]ectorragia de 2 meses/, 'la indicación', r.tx); t.must(/INCOMPLETA, HASTA COLON SIGMOIDES/, 'examen incompleto', r.tx);
    t.ok(r.ver.length === 1 && /Preparación deficiente$/.test(r.ver[0]) && !/anestesi/i.test(r.tx), 'pregunta de más: ' + r.ver.join(' | ')); t.must(/En colon sigmoides, a 25cm del margen anal, se observa lesión de aspecto neoplásico, ulcerada, que compromete la totalidad de la circunferencia[^]*no permite el paso/, 'la neoplasia con lo que se dijo', r.tx); t.must(/Frasco 1: Colon sigmoides, 8 muestras/, 'su frasco', r.tx); t.must(/TATUADA/, 'el tatuaje', r.tx);
    // sin decir en qué segmento está, se pregunta antes que nada
    r = await lee(t, CQ); t.ok(r.ver.length === 3 && /^!.*lesión neoplásica.*→ Neoplasia/.test(r.ver[0]) && /tatúa distal a la lesión$/.test(r.ver[1]) && /Preparación deficiente$/.test(r.ver[2]), 'no pregunta por la neoplasia: ' + r.ver.join(' | '));
    await t.st(function (x) { EndoPrimer.abre(x); }, CQ); await p.locator('.prim .btn.primary').first().click(); await p.locator('.prdu').waitFor({ timeout: 8000 });
    t.ok(/Falta/.test(await p.locator('.prpc b').last().textContent()) && /neoplasia/i.test(await p.locator('.prdu .btn.primary').textContent()) && /lesión neoplásica/.test(await p.locator('.prdu blockquote').textContent()), 'la primera pregunta no es el hallazgo');
    t.ok(await p.locator('.prfin').count() === 0, 'dice terminado con un hallazgo pendiente'); await p.locator('.prdu .btn.primary').click(); await p.waitForTimeout(400);
    var x = await t.st(function () { return EndoUI.toText(); }); t.must(/lesión de aspecto neoplásico, ulcerada/, 'neoplasia en el cuerpo', x); t.must(/COLON:[^]*lesión de aspecto neoplásico[^]*RECTO Y CANAL ANAL:/, 'la neoplasia en colon', x); t.mustNot(/SIN HALLAZGOS PATOL/, 'conclusión normal', x);
    t.ok(await responde(p) >= 0, 'las preguntas no se acaban: ' + await p.locator('.prde').innerText()); await p.locator('.prfin .btn.primary').click({ timeout: 2000 }); await p.waitForTimeout(300); t.ok(await p.locator('.prim').count() === 0, 'no vuelve al informe');
  } },
  { n: 411, nombre: 'Traer mi informe: EDA completa, con dosis, pared anterior del antro, y sin inventar nada en un informe normal', run: async function (t) {
    var r = await lee(t, ED); t.ok(r.ex === 'eda' && !r.ver.length, 'quedó algo sin usar: ' + r.ver.join(' | ')); t.ok(r.v.eda_datos.v.midazolam_mg === 3 && r.v.eda_datos.v.sedacion.join() === 'lidocaina,midazolam', 'sedación');
    t.must(/pared anterior del antro/, 'sitio de la úlcera', r.tx); t.must(/GRADO B DE LOS ÁNGELES/, 'esofagitis', r.tx); t.must(/UREASA: SÍ \(POSITIVO\)|UREASA POSITIVO/, 'ureasa', r.tx);
    r = await lee(t, 'Colonoscopia: Se avanza hasta el ciego y se explora el íleon terminal, de aspecto normal. Buena preparación. La mucosa del colon es de aspecto normal. No se observan pólipos ni otras lesiones. Recto y canal anal sin alteraciones.\nConclusión: Colonoscopia normal.');
    t.ok(!r.ver.length, 'un informe normal deja dudas: ' + r.ver.join(' | ')); t.must(/COLONOSCOPIA SIN HALLAZGOS PATOLÓGICOS/, 'normal', r.tx);
    r = await lee(t, 'COLONOSCOPIA. Antecedente de hemicolectomía derecha. Se llega a anastomosis ileocólica de aspecto normal. Pólipo de 4 mm en descendente resecado con pinza y un clip. Resto sin lesiones.'); t.exam = 'colono';
    t.must(/Se progresa hasta la anastomosis ileocólica/, 'alcance operado', r.tx); t.mustNot(/válvula ileocecal y orificio/, 'ciego en un operado', r.tx); t.must(/clip/, 'el clip', r.tx); t.must(/Indicación: .*hemicolectomía derecha/, 'esconde la cirugía', r.tx);
    // lo que concluyó y no está en el cuerpo se pregunta
    r = await lee(t, 'COLONOSCOPIA. Se avanza hasta ciego. Mucosa normal.\nCONCLUSIÓN: Angiodisplasia de ciego.'); t.ok(r.ver.some(function (y) { return /^!Angiodisplasia de ciego/.test(y); }), 'calla lo que dice la conclusión: ' + r.ver.join(' | '));
  } },
  { n: 412, nombre: 'Primer minuto: en un equipo nuevo se abre solo, se prueba sin clave, y copiar pide la clave; al entrar el informe está ahí', locked: true, run: async function (t) {
    var p = t.page; t.exam = 'colono'; await p.locator('.prim').waitFor({ timeout: 6000 }); t.ok(await p.locator('.nubov').count() === 0, 'se cruza con «¿Ya tienes tu cuenta?»');
    await p.locator('.prac .btn', { hasText: 'Prueba con este' }).click(); await p.locator('.prsh').waitFor({ timeout: 8000 }); await p.waitForTimeout(900);
    var pq = await p.locator('.prq').first().innerText(); t.ok(/Boston/.test(pq) && /«preparación regular»/.test(pq), 'no pregunta el Boston citando su texto: ' + pq);
    t.ok(await responde(p) >= 0, 'las preguntas no se acaban'); t.ok(/al día en/.test(await p.locator('.prfin h2').textContent()), 'no termina');
    // con la app cerrada no se puede copiar ni imprimir
    var c = await t.st(async function () { var n = 0; navigator.clipboard.writeText = function () { n++; return Promise.resolve(); }; navigator.clipboard.write = navigator.clipboard.writeText; document.execCommand = function () { n++; return true; }; window.print = function () { n++; }; var e = function (k) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: 'Key' + k.toUpperCase(), ctrlKey: true, bubbles: true, cancelable: true })); }; e('Enter'); e('p'); e('s'); await new Promise(function (r) { setTimeout(r, 700); }); return n; }); t.ok(c === 0, 'copió o imprimió sin clave');
    await p.locator('.prfin .btn.primary', { hasText: 'Copiar' }).click(); t.ok(/Entra para copiarlo/.test(await p.locator('.prfin h2').textContent()) && /endoinforme\.soporte@gmail\.com/.test(await p.locator('.prde').textContent()), 'no lleva a la clave');
    var antes = await t.st(function () { return EndoUI.toText(); }); await p.locator('.prfin .btn', { hasText: 'clave de instalación' }).click(); t.ok(await p.locator('.prim').count() === 0 && await p.locator('.acclk').count() === 1, 'no queda la pantalla de la clave');
    await t.st(function (k) { localStorage.setItem('endoinforme.v1.acceso', JSON.stringify(k)); }, LLAVE); for (var d of PRUEBA) await p.keyboard.press(d); await p.waitForTimeout(150); if (await p.locator('.acclk').count()) await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
    t.ok(await p.locator('.acclk').count() === 0, 'la clave de prueba no abrió'); t.ok(await t.st(function () { return EndoUI.toText(); }) === antes, 'el informe no llegó igual'); t.ok(await t.st(function (k) { return sessionStorage.getItem(k); }, KP) === null, 'el informe de la prueba quedó guardado');
    t.ok(!(await t.st(function () { return EndoAcceso.primera(); })), 'seguiría abriéndose solo'); t.ok(await p.locator('#home').isVisible().catch(function () { return false; }) === false, 'quedó tapado por el Inicio');
  } },
  { n: 413, nombre: 'Primer minuto: teclear la clave salta la prueba sin perder el número, y salir de la prueba no deja nada', locked: true, run: async function (t) {
    var p = t.page; await p.locator('.prim').waitFor({ timeout: 6000 }); await p.locator('.prin h1').click(); await p.keyboard.press('7'); await p.waitForTimeout(150);
    t.ok(await p.locator('.prim').count() === 0 && await p.locator('.acclk .accdots i.on').count() === 1, 'el número se perdió'); await p.keyboard.press('Backspace');
    await p.locator('.accfoot .acclink', { hasText: 'Probar con un informe' }).click(); await p.locator('.prta').fill('Nota: mañana reunión de equipo a las 8. Comprar café.'); await p.locator('.prac .btn.primary').click(); await p.waitForTimeout(500); t.ok(/No reconocí/.test(await p.locator('.prms').textContent()), 'acepta cualquier cosa');
    await p.locator('.prta').fill('COLONOSCOPIA. Pólipo de 77 mm en descendente resecado con pinza.'); await p.locator('.prac .btn.primary').click(); await p.locator('.prsh').waitFor({ timeout: 8000 }); await p.waitForTimeout(800);
    await p.locator('.prot', { hasText: 'Probar con otro' }).click(); await p.waitForTimeout(500); t.ok(!/77/.test(await t.st(function () { return JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + JSON.stringify(EndoUI.state()); })), 'queda el informe de la prueba');
    await p.locator('.prhd .prlk', { hasText: 'Tengo la clave' }).click(); await p.waitForTimeout(150); t.ok(await p.locator('.acclk').isVisible() && await p.locator('.prim').count() === 0, 'no muestra la clave');
  } },
  { n: 414, nombre: 'Traer mi informe desde Plantillas: el informe en curso queda estacionado, y lo no respondido entra tal cual con su conclusión', run: async function (t) {
    var p = t.page; t.exam = 'colono'; await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro' });
    await p.locator('.top .btn[title="Plantillas"], .btn[aria-label^="Plant"]').first().click(); await p.locator('.prtpl').click(); await p.locator('.prta').fill(CQ); await p.locator('.prac .btn.primary').click(); await p.locator('.prdu').waitFor({ timeout: 8000 });
    t.ok(await t.st(function () { return EndoUI.est.lista().length; }) === 1, 'el informe en curso no quedó estacionado'); await p.locator('.prx').click(); await p.waitForTimeout(500);
    var x = await t.st(function () { return EndoUI.toText(); }); t.must(/salvo lo que se describe a continuación\. .*lesión neoplásica ulcerada y estenosante/, 'la frase en el cuerpo', x); t.must(/CONCLUSIÓN:[\s\S]*LESIÓN NEOPLÁSICA ULCERADA/, 'la frase en la conclusión', x); t.mustNot(/SIN HALLAZGOS PATOL|No se observan lesiones/, 'se contradice', x);
    await t.st(function () { var s = EndoUI.state().sections.colon; s.nHall = false; EndoUI.rapido.renderAll(); }); x = await t.st(function () { return EndoUI.toText(); }); t.mustNot(/CONCLUSIÓN:[\s\S]*LESIÓN NEOPLÁSICA/, 'no se puede quitar de la conclusión', x);
    // el estacionado vuelve entero
    await t.st(function () { EndoUI.est.retoma(EndoUI.est.lista()[0].s._rid); }); await p.waitForTimeout(400); t.ok(await t.st(function () { return EndoUI.state().exam === 'eda' && EndoUI.state().sections.estomago.findings.length === 1; }), 'el estacionado no volvió'); t.exam = 'eda';
  } },
  { n: 415, nombre: 'Traer mi informe desde Word: lee el archivo en el equipo y sigue igual', run: async function (t) {
    var p = t.page; await t.st(function () { EndoPrimer.abre(); }); await p.setInputFiles('.prim input[type=file]', path.join(__dirname, '..', 'formatos', 'plantillas', 'informe-inventado.docx')).catch(function () { }); await p.locator('.prsh').waitFor({ timeout: 12000 }).catch(function () { }); t.ok(await p.locator('.prsh').count() === 1, 'no leyó el Word: ' + (await p.locator('.prms').textContent().catch(function () { return ''; })));
    t.exam = await t.st(function () { return EndoUI.state().exam; });
  } }
];
