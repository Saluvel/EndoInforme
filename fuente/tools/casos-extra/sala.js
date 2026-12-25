// Modo sala, torre en vivo y carpeta vigilada (con una torre y una carpeta simuladas)
var torre = function () {
  var c = document.createElement('canvas'); c.width = 640; c.height = 360; var x = c.getContext('2d'), n = 0; window._quieta = false; window._negra = false;
  setInterval(function () {
    if (window._negra) { x.fillStyle = '#000'; x.fillRect(0, 0, 640, 360); return; }
    if (window._quieta) { x.fillStyle = '#d77'; x.fillRect(0, 0, 1, 1); return; }
    n++; x.fillStyle = '#c0685c'; x.fillRect(0, 0, 640, 360); for (var i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#eab' : '#711'; x.beginPath(); x.arc(320 + 250 * Math.sin(n * .1 + i), 180 + 130 * Math.cos(n * .08 + i * 2), 50, 0, 7); x.fill(); }
  }, 40);
  var md = navigator.mediaDevices; window._cam = [];
  var dar = function () { var s = c.captureStream(25); window._cam.push(s); return Promise.resolve(s); };
  md.getUserMedia = dar; md.getDisplayMedia = function () { window._ventana = 1; return dar(); };
  md.enumerateDevices = function () { return Promise.resolve([{ kind: 'videoinput', deviceId: 'a', label: 'USB Video HDMI' }]); };
};
var tocar = async function (t, reg) {
  var c = await t.page.evaluate(function (a) { var s = document.querySelector('.mwork svg [data-reg="' + a[0] + '"]').closest('svg'), q = s.createSVGPoint(); m = EndoUI.mapaFeature.donde(a[0]); q.x = m[0]; q.y = m[1]; var z = q.matrixTransform(s.getScreenCTM()); return [z.x, z.y]; }, [reg]);
  await t.page.mouse.click(c[0], c[1]); await t.page.waitForTimeout(150);
};
var ret = function (t) { return t.st(function () { var r = EndoUI.state()._ret || {}; return !!r.t0; }); };
module.exports = [
  { n: 160, nombre: 'Modo sala: retiro que se pausa solo con terapéutica, resumen y salida sin perder el informe', run: async function (t) {
    var p = t.page; await p.locator('#home .hcard[data-home="colono"] .sahm').click(); await p.waitForTimeout(300); t.exam = 'colono';
    t.ok(await p.locator('.sala').count() === 1 && !(await p.locator('#home:not(.out)').count()), 'no abre Modo sala desde el Inicio');
    t.ok(!(await ret(t)), 'el retiro no debe partir solo'); await p.locator('.sarb').click(); t.ok(await ret(t), '«Llegué al ciego» no inicia el retiro');
    await tocar(t, 'sigma'); await p.locator('.mwi', { hasText: /divert/i }).first().click(); await p.waitForTimeout(100);
    t.ok(await ret(t), 'un hallazgo sin terapéutica no debe pausar el retiro'); await p.locator('.mwft .btn').click();
    await tocar(t, 'asc'); await p.locator('.mwi', { hasText: /^Pólipo(?!s)/ }).first().click(); await p.waitForTimeout(100);
    t.ok(!(await ret(t)), 'la polipectomía debe pausar el retiro'); await p.locator('.mwft .btn').click(); await p.waitForTimeout(100); t.ok(await ret(t), 'el retiro no sigue al volver');
    await p.locator('.mwr').first().click(); await p.waitForTimeout(100); t.ok(await ret(t), 'reabrir un hallazgo no debe pausar'); await p.locator('.mwback').click();
    await t.st(function () { EndoUI.state()._ret.acc += 450000; }); await p.locator('.sahd .primary').click(); await p.waitForTimeout(150);
    t.ok(/7,5 min/.test(await p.locator('.sadc').textContent()) && await p.locator('.sams').count() === 1, 'resumen sin retiro o sin lo que falta');
    await p.locator('.sams').click(); t.ok(await p.locator('.mwp').getAttribute('data-v') === 'edit', '«Falta» no abre el hallazgo'); await p.locator('.mwf .numrow .chip', { hasText: /^5$/ }).click();
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    t.ok(await p.locator('.sala').count() === 0 && await t.st(function () { return document.documentElement.getAttribute('data-theme') === 'light'; }), 'al salir no vuelve el tema claro');
    await t.text(); t.must(/Tiempo de retiro: 7,5min/); t.must(/colon ascendente[^.]*5mm/); t.must(/DIVERTICULOSIS/);
  } },
  { n: 161, nombre: 'Modo sala con torre: F8 rotula la foto, foto al congelar una sola vez, aviso de imagen negra y video apagado al salir', run: async function (t) {
    var p = t.page; await p.evaluate(torre); await t.normal('colono'); await t.st(function () { EndoUI.sala.open(); });
    await p.locator('.sanone .btn', { hasText: 'Usar una ventana' }).click(); await p.waitForTimeout(900);
    t.ok(await t.st(function () { return window._ventana === 1; }), 'no pide la ventana'); await p.locator('.sasg[data-s="hep"]').click(); await p.keyboard.press('F8'); await p.waitForTimeout(400);
    await p.locator('.sasg[data-s="asc"]').click(); await p.locator('.trfz input').check(); await p.waitForTimeout(1500); await t.st(function () { window._quieta = true; }); await p.waitForTimeout(3000);
    t.ok(await t.st(function () { return EndoUI.fotos.count(); }) === 2, 'congelar debe dar exactamente una foto: ' + await t.st(function () { return EndoUI.fotos.count(); }));
    var ph = await t.st(function () { return document.querySelector('.fotosblk').innerText; }); t.ok(/Ángulo hepático/.test(ph) && /ascendente/i.test(ph), 'fotos sin su segmento: ' + ph);
    await t.st(function () { window._negra = true; }); await p.waitForTimeout(3900); t.ok(await p.locator('.trwarn').isVisible(), 'sin aviso de imagen negra');
    await t.st(function () { EndoUI.sala.close(); }); t.ok(await t.st(function () { return !EndoUI.torre.isOpen() && window._cam.every(function (s) { return s.getTracks().every(function (k) { return k.readyState === 'ended'; }); }); }), 'el video sigue encendido al salir');
  } },
  { n: 162, nombre: 'Carpeta vigilada: solo entra lo nuevo y completo, no lo que ya estaba, y se pausa con «Nuevo informe»', run: async function (t) {
    var p = t.page; await p.addInitScript(function () {
      var jpg = function (nom, edad) { var c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0, 0, 20, 30); var b = atob(c.toDataURL('image/jpeg').split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new File([a], nom, { type: 'image/jpeg', lastModified: Date.now() - (edad || 0) }); };
      var D = window._dir = {}; window._pon = function (n, e) { D[n] = jpg(n, e); };
      window.showDirectoryPicker = function () { return Promise.resolve({ name: 'Torre', kind: 'directory', values: async function* () { for (var k of Object.keys(D)) yield { name: k, kind: 'file', getFile: (function (k) { return function () { return Promise.resolve(D[k]); }; })(k) }; } }); };
    });
    await p.reload(); await p.waitForTimeout(500); await t.normal('eda'); var n = function () { return t.st(function () { return EndoUI.fotos.count(); }); };
    await t.st(function () { window._pon('vieja.jpg', 86400000); EndoUI.fotos.open(); }); await p.locator('.fotov .foeact .cvbtn').click(); await p.waitForTimeout(200);
    t.ok(await t.st(function () { return EndoUI.carpeta.state().on; }), 'no quedó vigilando'); await t.st(function () { return EndoUI.carpeta.scan(); }); t.ok(await n() === 0, 'entró una foto que ya estaba');
    await t.st(function () { window._pon('IMG1.jpg'); window._dir['leeme.txt'] = new File(['x'], 'leeme.txt'); }); await t.st(function () { return EndoUI.carpeta.scan(); }); t.ok(await n() === 0, 'entró antes de terminar de copiarse');
    await t.st(function () { return EndoUI.carpeta.scan(); }); await p.waitForTimeout(400); t.ok(await n() === 1, 'no entró la foto nueva: ' + await n());
    await t.st(function () { return EndoUI.carpeta.scan(); }); await p.waitForTimeout(200); t.ok(await n() === 1, 'la foto entró dos veces');
    // DICOM exportado por un PACS: nombre = UID (sin .dcm) y paciente ficticio en la cabecera, que no debe llegar a la app
    await t.st(function () {
      var o = []; for (var i = 0; i < 128; i++) o.push(0); 'DICM'.split('').forEach(function (c) { o.push(c.charCodeAt(0)); });
      var el = function (g, e, vr, v) { if (typeof v === 'string') { if (v.length % 2) v += vr === 'UI' ? '\0' : ' '; v = v.split('').map(function (c) { return c.charCodeAt(0); }); } var n = v.length; o.push(g & 255, g >> 8, e & 255, e >> 8, vr.charCodeAt(0), vr.charCodeAt(1)); if (vr === 'OB') o.push(0, 0, n & 255, n >> 8, 0, 0); else o.push(n & 255, n >> 8); v.forEach(function (b) { o.push(b); }); };
      var us = function (n) { return [n & 255, n >> 8]; }, px = []; for (i = 0; i < 40 * 30; i++) px.push(200, 90, 80);
      el(2, 16, 'UI', '1.2.840.10008.1.2.1'); el(16, 16, 'PN', 'FICTICIO^PACIENTE'); el(16, 32, 'LO', 'ID-INVENTADO');
      el(40, 2, 'US', us(3)); el(40, 4, 'CS', 'RGB'); el(40, 6, 'US', us(0)); el(40, 16, 'US', us(30)); el(40, 17, 'US', us(40)); el(40, 256, 'US', us(8)); el(40, 257, 'US', us(8)); el(40, 259, 'US', us(0)); el(0x7FE0, 16, 'OB', px);
      window._dir['1.2.840.99999.1.7'] = new File([new Uint8Array(o)], '1.2.840.99999.1.7'); return EndoUI.carpeta.scan();
    });
    await t.st(function () { return EndoUI.carpeta.scan(); }); await p.waitForTimeout(500); t.ok(await n() === 2, 'no entró el DICOM con nombre de PACS: ' + await n());
    t.ok(!/FICTICIO|ID-INVENTADO/.test(await t.st(function () { return document.documentElement.outerHTML + JSON.stringify(localStorage); })), 'el nombre del DICOM llegó a la app');
    await t.st(function () { document.dispatchEvent(new CustomEvent('endo:newreport')); }); t.ok(!(await t.st(function () { return EndoUI.carpeta.state().on; })), 'la carpeta debe pausarse al cambiar de paciente');
  } },
  { n: 163, nombre: 'Torre en una ventana: la app recuerda la vía y la próxima vez pide la ventana, no la cámara', run: async function (t) {
    var p = t.page; await p.addInitScript(function () {
      var st = function (k) { return function () { window['_' + k] = (window['_' + k] || 0) + 1; var c = document.createElement('canvas'); c.width = 320; c.height = 180; var x = c.getContext('2d'); setInterval(function () { x.fillStyle = 'hsl(' + (Date.now() / 20 % 360) + ',50%,50%)'; x.fillRect(0, 0, 320, 180); }, 50); return Promise.resolve(c.captureStream(20)); }; };
      navigator.mediaDevices.getUserMedia = st('cam'); navigator.mediaDevices.getDisplayMedia = st('win');
    });
    await p.reload(); await p.waitForTimeout(500); await t.normal('colono'); await t.st(function () { EndoUI.sala.open(); });
    await p.locator('.sanone .btn', { hasText: 'ventana' }).click(); await p.waitForTimeout(500);
    for (var w of [[860, 900], [1024, 640], [1093, 560], [1366, 700]]) { // la app de Windows abre desde 1024 px, y con escala de 125-150 % queda aún menos
      await p.setViewportSize({ width: w[0], height: w[1] }); await p.waitForTimeout(150);
      var c = await t.st(function () { var b = function (s) { return document.querySelector(s).getBoundingClientRect(); }, v = b('.trstage'), l = b('.salive'), r = b('.saright'); return [v.height > 90, l.bottom <= r.top + 1 || l.right <= r.left + 1]; });
      t.ok(c[0] && c[1], 'a ' + w.join('x') + ' el video queda sin alto o el mapa lo tapa: ' + c);
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await t.st(function () { EndoUI.sala.close(); }); await p.waitForTimeout(200); await t.st(function () { EndoUI.sala.open(); }); await p.waitForTimeout(500);
    var r = await t.st(function () { return [window._win || 0, window._cam || 0, EndoUI.torre.isOpen()]; });
    t.ok(r[0] === 2 && r[1] === 0 && r[2], 'debe volver a pedir la ventana y no abrir la cámara: ' + r);
  } }
];
