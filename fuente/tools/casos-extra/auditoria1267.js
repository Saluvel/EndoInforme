// Auditoría de la v1.2.67 (casos 250-259): lo que la película le cuenta al paciente, el resultado de biopsia escrito a
// mano, la fecha en el historial y el guardado con dos ventanas abiertas.
'use strict';
var sha = function (x) { return require('crypto').createHash('sha256').update(x).digest('hex'); };
async function usuario(t) {
  await t.st(function (h) {
    localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: 'u190', list: [{ id: 'u190', nombre: 'Dra. Prueba Demo', esp: 'Gastroenterología' }] }));
    localStorage.setItem('endoinforme.v1.claves', JSON.stringify({ u190: { s: 'aa', h: h, rs: 'b', rh: h } }));
  }, sha('endoinforme|aa|4821'));
  await t.page.reload(); await t.page.waitForTimeout(500);
  return t.st(function () { return EndoPrevio.enable('u190', '4821'); });
}
async function copia(p) {
  await p.locator('button:has-text("Copiar informe"):visible').first().click(); await p.waitForTimeout(200);
  var R = await p.locator('.dcov .dcrow').all();
  for (var i = 0; i < R.length; i++) await R[i].locator('.chip').filter({ hasText: /^Sí \(|^No$|No realizado/ }).first().click({ timeout: 3000 }).catch(function () {});
  await p.waitForTimeout(450);
  var g = p.locator('.ov .btn.primary').last(); if (await g.count()) await g.click({ timeout: 3000 }).catch(function () {});
  await p.waitForFunction(function () { return !document.querySelector('.dcov') && EndoPrevio.prevList && JSON.stringify(EndoPrevio.data().pts).indexOf(EndoUI.state()._rid) >= 0; }, null, { timeout: 8000 }); // copiado y guardado
  await p.waitForTimeout(200);
}
async function pac(p, n, r, f) { var L = [['Paciente', n], ['RUT / Ficha', r], ['Fecha', f]]; for (var i = 0; i < 3; i++) await p.locator('input[aria-label="' + L[i][0] + '"]').first().fill(L[i][1]); }
var film = function (t) { return t.st(function () { return EndoPelicula.guion('').E.map(function (e) { return (e.off ? '[NO] ' : '') + e.tit + ': ' + e.txt; }).join('\n'); }); };
var dmy = function (d) { return ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); };
var iso = function (d) { return dmy(d).split('-').reverse().join('-'); };
var frasco = function (t, sitio) { return t.st(function (x) { var s = EndoUI.state(); s.bxOn = true; s.frascos.length = 0; s.frascos.push({ uid: 'fz1', sitio: x, n: 6 }); EndoUI.rapido.renderAll(); }, sitio); };

var A = function (t) {
  return {
    has: function (x, s) { t.ok(x.indexOf(s) >= 0, 'falta «' + s + '» en: ' + x); },
    not: function (x, re, m) { t.ok(!re.test(x), (m || 'no debe decir') + ' ' + re + ': ' + x); },
    eq: function (x, y, m) { t.ok(x === y, (m || '') + ' esperaba ' + y + ', dio ' + x); }
  };
};
module.exports = [
  { n: 250, nombre: 'Película: si el equipo no avanzó, no dice que se vio lo que no se vio', run: async function (t) { var a = A(t);
    await t.normal('eda'); await t.add('esofago', 'eso_estenosis', { loc: 'tercio medio', paso: 'no' });
    var f = await film(t); a.has(f, 'no se pudo pasar hasta el estómago'); a.not(f, /se vio bien|No se vieron alteraciones/);
    await t.normal('eda'); await t.setV('piloro', { paso: 'no se franquea' });
    f = await film(t); a.has(f, 'no se pudo pasar al intestino delgado'); a.has(f, 'Lo que se alcanzó a ver: No se vieron alteraciones en el esófago y el estómago.');
    await t.normal('eda'); await t.setV('duodeno', { alcance: 'bulbo' });
    f = await film(t); a.has(f, 'solo la primera parte'); a.not(f, /alteraciones en[^\n]*duodeno/);
    await t.normal('eda'); f = await film(t); a.has(f, 'No se vieron alteraciones en el esófago, el estómago y el duodeno.');
  } },
  { n: 251, nombre: 'Película: muñón, reservorio, anastomosis, estenosis y mala preparación en la colonoscopia', run: async function (t) { var a = A(t);
    var ver = async function (v) { await t.normal('colono'); await t.setV('col_datos', v); return film(t); };
    var f = await ver({ alcance: 'muñón' }); a.has(f, 'revisó el recto'); a.not(f, /colon completo|ciego/);
    f = await ver({ alcance: 'reservorio' }); a.has(f, 'revisó el reservorio'); a.not(f, /colon completo|No se vieron alteraciones/);
    f = await ver({ alcance: 'anastomosis' }); a.has(f, 'unión con el intestino delgado'); a.not(f, /ciego/);
    f = await ver({ alcance: 'ciego', bost_d: '1', bost_t: '1', bost_i: '0' }); a.has(f, 'Quedaban restos'); a.not(f, /Todo se vio bien/);
    f = await ver({ alcance: 'ciego' }); a.has(f, 'colon completo'); a.has(f, 'Todo se vio bien');
    await t.normal('colono'); await t.add('colon', 'cb_estenosis', { loc: 'colon sigmoides', paso: 'infranqueable' });
    f = await film(t); a.has(f, 'no se llegó hasta el comienzo del colon'); a.not(f, /colon completo|No se vieron alteraciones/);
  } },
  { n: 252, nombre: 'Cáncer escrito a mano en el resultado: la película no lo anuncia y la lista lo marca', run: async function (t) { var a = A(t);
    await usuario(t); await t.normal('eda'); await t.add('estomago', 'hem_ulcera', {}); await frasco(t, 'úlcera de antro');
    await pac(t.page, 'Paciente Ficticio', '11.111.111-1', dmy(new Date())); await copia(t.page);
    await t.st(function () { EndoPend.close(); EndoPend.openResult(EndoUI.state()._rid); }); await t.page.waitForSelector('.apfr');
    var ta = t.page.locator('.apfr textarea').first(); await ta.fill('Adenocarcinoma gástrico poco diferenciado.'); await t.page.waitForTimeout(400);
    await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(300); await t.st(function () { EndoPend.close(); });
    a.eq(await t.st(function () { return EndoPend.list()[0].i.imp; }), true, 'resultado importante');
    var f = await film(t); a.not(f, /carcinoma|cáncer/i, 'la película no lo nombra'); a.has(f, 'Converse el resultado con su médico'); a.has(f, 'coordinará con usted los próximos pasos');
    await t.st(function () { EndoPend.close(); EndoPend.openResult(EndoUI.state()._rid); }); await t.page.waitForSelector('.apfr');
    await t.page.locator('.apfr textarea').first().fill('Mucosa antral sin atipias ni malignidad.'); await t.page.waitForTimeout(400); await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(300); await t.st(function () { EndoPend.close(); });
    a.eq(await t.st(function () { return EndoPend.list()[0].i.imp; }), false, 'resultado benigno');
    f = await film(t); a.has(f, 'Su médico se lo explicará.'); a.has(f, '[NO] El resultado de las muestras: Frasco 1');
  } },
  { n: 253, nombre: 'Reconoce malignidad en texto libre y respeta las negaciones', run: async function (t) { var a = A(t);
    var r = await t.st(function () {
      var si = ['Adenocarcinoma tubular', 'Negativo para H. pylori. Carcinoma de células en anillo de sello', 'Linfoma MALT', 'Displasia de alto grado', 'No se puede descartar carcinoma', 'Sin H. pylori, tumor neuroendocrino G1', 'Úlcera no cicatrizada infiltrada por carcinoma', 'Adenocarcinoma sin invasión linfovascular', 'Helicobacter pylori negativo adenocarcinoma', 'Sin Helicobacter pylori y adenocarcinoma'],
        no = ['Sin displasia ni malignidad', 'Negativo para neoplasia', 'Negativa a células neoplásicas malignas', 'No se observan células malignas', 'Gastritis crónica con metaplasia intestinal', 'Adenoma tubular con displasia de bajo grado', 'Ausencia de atipia', 'Cambios reactivos', ''];
      return [si.filter(function (x) { return !EndoPAT.alarma(x); }), no.filter(function (x) { return EndoPAT.alarma(x); })];
    });
    a.eq(JSON.stringify(r[0]), '[]', 'deben avisar'); a.eq(JSON.stringify(r[1]), '[]', 'no deben avisar');
  } },
  { n: 254, nombre: 'El historial guarda la fecha del examen, no la del día en que se copia', run: async function (t) { var a = A(t);
    await usuario(t); await t.normal('eda'); var d = new Date(Date.now() - 20 * 864e5), d2 = new Date(Date.now() - 25 * 864e5);
    var f = function () { return t.st(function () { return EndoPrevio.data().pts['111111111'].e.map(function (e) { return e.f; }).join(); }); };
    await pac(t.page, 'Paciente Ficticio', '11.111.111-1', dmy(d)); await copia(t.page); a.eq(await f(), iso(d));
    await pac(t.page, 'Paciente Ficticio', '11.111.111-1', dmy(d2)); await copia(t.page); a.eq(await f(), iso(d2), 'fecha corregida');
  } },
  { n: 255, nombre: 'Dos ventanas abiertas: ninguna borra los exámenes que guardó la otra', run: async function (t) { var a = A(t);
    await usuario(t); var abre = async function () {
      var p = await t.context.newPage(); await p.addInitScript(function () { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); });
      await p.goto(t.page.url()); await p.waitForTimeout(600); await p.evaluate(function () { return EndoPrevio.unlock('u190', '4821'); }); return p;
    };
    var p2 = await abre(), hoy = dmy(new Date());
    await t.normal('eda'); await pac(t.page, 'Ficticio Uno', '11.111.111-1', hoy); await copia(t.page);
    await p2.evaluate(function () { EndoUI.loadNormal('eda'); }); await p2.waitForTimeout(200); await pac(p2, 'Ficticio Dos', '22.222.222-2', hoy); await copia(p2);
    await t.st(function () { for (var i = 0; i < 6; i++) { EndoPrevio.data().cfg = { n: i }; EndoPrevio.persist(); } EndoPrevio._rekey('u190', '7777'); return EndoPrevio.persist(); });
    await t.page.waitForTimeout(900);
    var leer = function () { var d = EndoPrevio.data(); return Object.keys(d.pts).sort().join() + ' ' + (d.cfg && d.cfg.n); };
    a.eq(await t.st(leer), '111111111,222222222 5', 'primera ventana'); a.eq(await p2.evaluate(leer), '111111111,222222222 5', 'segunda ventana');
    await p2.evaluate(function () { EndoPrevio.lock(); }); // lo que quedó en el equipo, con la clave nueva
    a.eq(await p2.evaluate(function () { return EndoPrevio.open('u190', '4821'); }), false, 'la clave anterior ya no abre');
    a.eq(await p2.evaluate(function () { return EndoPrevio.open('u190', '7777'); }), true, 'la clave nueva abre'); a.eq(await p2.evaluate(leer), '111111111,222222222 5', 'guardado');
    await t.st(function () { EndoPrevio.disable('u190'); }); await p2.waitForTimeout(300);
    a.eq(await p2.evaluate(function () { return EndoPrevio.isOpen(); }), false, 'desactivar vale para las dos'); await p2.close();
  } },
  { n: 256, nombre: 'La carta y la película no dicen que se sacó un pólipo que solo se biopsió', run: async function (t) { var a = A(t);
    var carta = async function (man) {
      await t.normal('colono'); await t.add('colon', 'col_lst', { loc: 'colon ascendente', size: 25, manejo: man });
      return t.st(function () { var s = EndoUI.state(), u = s.sections.colon.findings[0].uid; s.bxOn = true; s.frascos.length = 0; s.frascos.push({ uid: 'fz1', src: u, sitio: 'lesión del colon ascendente', n: 2, ex: 'colono' }); EndoPAT._mem().fr.fz1 = { org: '', dx: ['at'], eos: '', les: '', txt: '' }; return EndoPAT.plain().txt.join(' '); });
    };
    var c = await carta('no'); a.not(c, /sacamos|retirarlo/); a.has(c, 'que le estudiamos era un adenoma');
    c = await carta('EMR'); a.has(c, 'que le sacamos era un adenoma'); a.has(c, 'fue muy bueno retirarlo');
  } },
  { n: 257, nombre: 'Película: várices gástricas tratadas, complicación, lugol y heterotopia', run: async function (t) { var a = A(t);
    await t.normal('eda'); await t.add('estomago', 'hem_varices_gas', { txg: ['ciano'] }); a.has(await film(t), 'se trataron durante el examen');
    await t.normal('eda'); await t.add('eda_proc', 'proc_complicacion', { tipo: 'perforacion' }); a.has(await film(t), 'Este video no incluye todo lo que se vio');
    await t.normal('eda'); await t.add('esofago', 'les_lugol_voiding', {}); a.has(await film(t), '[NO] Una zona que hay que estudiar');
    await t.normal('eda'); await t.add('esofago', 'eso_inlet_patch', {}); a.has(await film(t), 'En la parte alta del esófago');
  } },
  { n: 259, nombre: 'Bloquear y volver a entrar al tiro no pierde lo que se estaba guardando', run: async function (t) {
    var a = A(t); await usuario(t);
    var r = await t.st(function () {
      var d = EndoPrevio.data(); d.relleno = new Array(300000).join('x'); for (var i = 1; i <= 4; i++) { d.cfg = { n: i }; EndoPrevio.persist(); }
      EndoPrevio.lock(); return EndoPrevio.open('u190', '4821').then(function () { return EndoPrevio.data().cfg.n; });
    });
    a.eq(r, 4, 'lo último guardado');
  } },
  // DejaVu Sans: letra más ancha que la usual, como en CI o en un equipo sin Inter ni Segoe UI
  { n: 258, nombre: 'Barra superior: con usuario, el buscador se lee y ningún botón queda cortado entre 900 y 1920 px', run: async function (t) {
    var a = A(t); await usuario(t); await t.normal('eda'); await t.page.addStyleTag({ content: 'body *{font-family:"DejaVu Sans"!important;letter-spacing:.2px}' }); var W = [821, 900, 1001, 1181, 1280, 1366, 1401, 1440, 1481, 1536, 1601, 1900, 1901, 1920];
    for (var i = 0; i < W.length; i++) {
      await t.page.setViewportSize({ width: W[i], height: 768 }); await t.page.waitForTimeout(80);
      var r = await t.st(function () { return [document.documentElement.scrollWidth - innerWidth, Math.round(document.querySelector('.searchbtn').getBoundingClientRect().width)]; });
      a.eq(r[0] <= 0, true, W[i] + ' px se desborda'); a.eq(r[1] >= 120, true, W[i] + ' px, buscador de ' + r[1] + ' px');
    }
  } }
];
