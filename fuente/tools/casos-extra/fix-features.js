// Casos de regresión de la comisión fix-features (v1.2.47): pegar plantilla, dictado, privacidad (registro,
// borrador, reporte), fotos y mapa. Sin datos reales de pacientes.
module.exports = [
  { n: 45, nombre: 'Pegar mi plantilla: ángulos de colon van a COLON y «Preparación: ayuno» no vuelve colonoscopia una EDA (IMP-3, IMP-4)', run: async function (t) {
    var r = await t.st(function () {
      var a = EndoPegar.parse('COLON:\nCiego: normal.\nÁngulo hepático: sin lesiones.\nÁngulo esplénico: sin lesiones.\nTransverso: normal.\nRECTO: normal.\nCONCLUSIÓN: Colonoscopia normal.');
      var b = EndoPegar.parse('PREPARACIÓN: ayuno de 8 horas.\nESÓFAGO: normal.\nESTÓMAGO: normal.\nÁngulo: sin lesiones.\nDUODENO: normal.\nCONCLUSIÓN: EDA normal.');
      var c = EndoPegar.parse('PREPARACIÓN: polietilenglicol, Boston 9.\nCOLON: normal.\nCONCLUSIÓN: Colonoscopia normal.');
      return { a: a.exam, aEst: !!a.secs.estomago, aCol: (a.secs.colon || []).join(' '), b: b.exam, bEst: (b.secs.estomago || []).join(' '), c: c.exam };
    });
    t.ok(r.a === 'colono', 'plantilla de colon con ángulos quedó como ' + r.a);
    t.ok(!r.aEst, 'Ángulo hepático/esplénico se fue a ESTÓMAGO');
    t.ok(/hep[aá]tico/i.test(r.aCol) && /espl[eé]nico/i.test(r.aCol), 'COLON sin los ángulos: ' + r.aCol);
    t.ok(r.b === 'eda', 'EDA con «Preparación: ayuno» quedó como ' + r.b);
    t.ok(/[ÁA]ngulo/.test(r.bEst), 'el ángulo gástrico debe seguir en ESTÓMAGO');
    t.ok(r.c === 'colono', 'preparación con PEG/Boston debe marcar colonoscopia: ' + r.c);
  } },

  { n: 46, nombre: 'Dictado apagado por defecto; se activa en Ajustes con aviso y se recuerda (PRIVSEC-1)', run: async function (t) {
    await t.normal('eda');
    var p = t.page;
    t.ok((await p.locator('.dk-mic').count()) === 0, 'hay botones 🎤 sin haber activado el dictado');
    var hasSR = await t.st(function () { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); });
    await t.st(function () { EndoUI.openSettings('inf'); }); await p.waitForTimeout(250);
    var aj = await t.st(function () { var m = document.querySelector('.ov .modal'); return m ? m.innerText : ''; });
    t.ok(/dictado/i.test(aj), 'Ajustes no menciona el dictado');
    if (hasSR) {
      t.ok(/Google, Apple o Microsoft/.test(aj) && /No dictes nombres ni RUT/.test(aj), 'Ajustes sin el aviso de envío de audio');
      await p.locator('.dk-set input').check(); await p.waitForTimeout(250);
      var toast = await t.st(function () { return document.querySelector('#toast').textContent; });
      t.ok(/Google, Apple o Microsoft/.test(toast), 'sin aviso al activar: ' + toast);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      t.ok((await p.locator('.dk-mic').count()) > 0, 'activado pero sin botones 🎤');
      t.ok((await t.st(function () { return localStorage.getItem('endoinforme.v1.dictado'); })) === '1', 'la elección no se recuerda');
      await t.st(function () { EndoUI.dictado.setOn(false); }); await p.waitForTimeout(250);
      t.ok((await p.locator('.dk-mic').count()) === 0, 'apagado pero quedan botones 🎤');
      t.ok(!(await t.st(function () { return localStorage.getItem('endoinforme.v1.dictado'); })), 'apagado pero queda guardado como activo');
    }
  } },

  { n: 47, nombre: 'Privacidad: registro sin texto libre, CSV sin fórmulas, borrador vence a las 24 h, reporte limpia RUT/fechas/teléfonos (PRIVSEC-2, 3, 10, 11)', run: async function (t) {
    await t.normal('eda');
    await t.setV('eda_datos', { indicacion: ['HDA'], indicacion_otra: '=HYPERLINK("x") Sra. Prueba Ficticia RUT 11.111.111-1' });
    var r = await t.st(function () {
      window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint'));
      var L = JSON.parse(localStorage.getItem('endoinforme.v1.registro') || '[]'), last = L[L.length - 1] || {};
      return { indic: last.indic, raw: localStorage.getItem('endoinforme.v1.registro') };
    });
    t.ok(r.indic === 'HDA; Otra', 'indicación en el registro: «' + r.indic + '» (esperado «HDA; Otra»)');
    t.ok(!/Ficticia|11\.111/.test(r.raw), 'el registro guarda el texto libre de la indicación');
    // registros viejos con texto libre: se limpian (al abrir; aquí llamando a la misma función)
    var pg = await t.st(function () {
      var L = JSON.parse(localStorage.getItem('endoinforme.v1.registro') || '[]');
      L.push({ id: 'viejo1', fecha: '2026-01-01', examen: 'EDA', ex: ['eda'], endo: '+Dr. Prueba', indic: 'Dispepsia, Anemia; control de don Prueba Ficticia' });
      localStorage.setItem('endoinforme.v1.registro', JSON.stringify(L));
      var n = EndoCalidad.purge(), v = JSON.parse(localStorage.getItem('endoinforme.v1.registro')).filter(function (x) { return x.id === 'viejo1'; })[0];
      return { n: n, indic: v.indic };
    });
    t.ok(pg.indic === 'Dispepsia, Anemia; Otra', 'registro viejo no se limpió: «' + pg.indic + '»');
    // CSV: celdas que empiezan con = + - @ van neutralizadas
    var csv = await t.st(function () {
      var out = null, a = document.createElement('a'), oc = HTMLAnchorElement.prototype.click, ob = URL.createObjectURL;
      URL.createObjectURL = function (b) { out = b; return 'blob:x'; }; HTMLAnchorElement.prototype.click = function () { };
      try { EndoNumeros.ver('reg'); var b = Array.prototype.filter.call(document.querySelectorAll('.nmreg button'), function (x) { return /CSV|Exportar registro/i.test(x.textContent); })[0]; if (b) b.click(); } finally { URL.createObjectURL = ob; HTMLAnchorElement.prototype.click = oc; }
      var ov = document.querySelector('.ov'); if (ov) ov.remove();
      return out ? out.text() : null;
    });
    t.ok(csv != null, 'no se pudo exportar el CSV del registro');
    if (csv != null) { t.ok(/;'\+Dr\. Prueba/.test(csv), 'CSV sin neutralizar la fórmula del endoscopista'); t.ok(!/;\+Dr\. Prueba/.test(csv), 'CSV con celda que empieza con +'); }
    // borrador: con más de 24 h no se ofrece ni queda (antes 12 h; Lucho lo cambió a 24 h)
    await t.add('estomago', 'est_gph');
    await t.page.waitForTimeout(400);
    t.ok(!!(await t.st(function () { return localStorage.getItem('endoinforme.v1.draftT'); })), 'el borrador no guarda su hora');
    await t.st(function () { localStorage.setItem('endoinforme.v1.draftT', String(Date.now() - 25 * 3600e3)); });
    await t.page.reload(); await t.page.waitForTimeout(600);
    var nf = await t.st(function () { var s = EndoUI.state().sections, n = 0; Object.keys(s).forEach(function (k) { n += (s[k].findings || []).length; }); return n; });
    t.ok(nf === 0, 'borrador de más de 24 h se restauró (' + nf + ' hallazgos)');
    // reporte de problemas
    var rep = await t.st(function () { return EndoReporte.limpiar('Sra. Prueba Ficticia, ficha 1234567, nacida 03-04-1950, tel +56 9 1111 2222, RUT 11 111 111-1. Versión 1.2.47'); });
    t.ok(!/Prueba|1234567|1950|1111 2222|11 111 111/.test(rep), 'el reporte deja pasar datos: ' + rep);
    t.ok(/1\.2\.47/.test(rep), 'el reporte borró la versión: ' + rep);
  } },

  { n: 48, nombre: 'Fotos: pegar texto+imagen en un campo pega el texto; fecha EXIF distinta avisa; cambiar paciente avisa; botón Mapa (FOTOMAPA-2, 3, 8, 9)', run: async function (t) {
    await t.normal('eda');
    var p = t.page;
    var r = await t.st(function () {
      // PNG 1x1
      var b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var f = new File([u8], 'image.png', { type: 'image/png' }), dt = new DataTransfer(); dt.items.add(f); dt.setData('text/plain', 'hematemesis de 24 h');
      var inp = document.querySelector('#ed input[type=text], #ed textarea'); inp.focus();
      var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }); inp.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, n: EndoUI.fotos.count() };
    });
    t.ok(!r.prevented && r.n === 0, 'pegar texto+imagen en un campo importó una foto / bloqueó el texto');
    // foto con fecha EXIF de 2019 (JPEG mínimo con APP1 Exif DateTimeOriginal)
    var msg = await t.st(function () {
      var dt = '2019:03:05 10:00:00\0';
      var tiff = [0x4D, 0x4D, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x32, 0, 2, 0, 0, 0, dt.length, 0, 0, 0, 26, 0, 0, 0, 0];
      for (var i = 0; i < dt.length; i++) tiff.push(dt.charCodeAt(i));
      var app1 = [0x45, 0x78, 0x69, 0x66, 0, 0].concat(tiff), L = app1.length + 2;
      var b64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=';
      var bin = atob(b64), src = []; for (var j = 0; j < bin.length; j++) src.push(bin.charCodeAt(j));
      var out = [0xFF, 0xD8, 0xFF, 0xE1, L >> 8, L & 255].concat(app1, src.slice(2));
      var f = new File([new Uint8Array(out)], 'vieja.jpg', { type: 'image/jpeg' });
      var got = []; var o = EndoUI.rapido.toast; EndoUI.rapido.toast = function (m) { got.push(m); return o.apply(this, arguments); };
      return EndoUI.fotos.importFiles([f], { open: false }).then(function () { EndoUI.rapido.toast = o; return { got: got, n: EndoUI.fotos.count() }; });
    });
    if (msg.n) t.ok(msg.got.some(function (m) { return /05-03-2019.*distinta a la del examen/.test(m); }), 'sin aviso de fecha distinta: ' + JSON.stringify(msg.got));
    else t.fail('no entró la foto de prueba con EXIF: ' + JSON.stringify(msg.got));
    // cambiar a mano el nombre del paciente con fotos cargadas → aviso con «Quitar fotos»
    var nom = p.locator('#memb input[aria-label="Paciente"]');
    await nom.click(); await nom.fill('Paciente Uno'); await p.keyboard.press('Tab');
    await nom.click(); await nom.fill('Paciente Dos'); await p.keyboard.press('Tab'); await p.waitForTimeout(150);
    var tt = await t.st(function () { return document.querySelector('#toast').textContent; });
    if (msg.n) t.ok(/Cambiaste el paciente/.test(tt) && /Quitar fotos/.test(tt), 'sin aviso al cambiar de paciente con fotos: ' + tt);
    await t.st(function () { EndoUI.fotos.clear(true); });
    // botón Mapa: oculto con el mapa del riel visible (1280x900), visible en un notebook 1366x657
    t.ok(!(await p.locator('.top .tb .mapbtn').isVisible()), 'botón Mapa visible aunque el riel ya muestra el mapa');
    await p.setViewportSize({ width: 1366, height: 657 }); await p.waitForTimeout(200);
    t.ok(await p.locator('.top .tb .mapbtn').isVisible(), 'sin botón Mapa en 1366x657');
    await p.locator('.top .tb .mapbtn').click(); await p.waitForTimeout(200);
    t.ok((await p.locator('.ov.mapov').count()) === 1, 'el botón Mapa no abre el mapa grande');
  } }
];
