// Editor de fotos: foto sintética de «torre» (fondo negro, datos ficticios a la izquierda e imagen redonda a la derecha)
var pon = function (t, n) {
  return t.st(async function (n) {
    var fs = []; for (var i = 0; i < n; i++) {
      var c = document.createElement('canvas'); c.width = 1280; c.height = 720; var x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1280, 720);
      x.fillStyle = '#fff'; x.font = '22px sans-serif'; x.fillText('PACIENTE DE PRUEBA', 30, 90); var g = x.createRadialGradient(850, 360, 20, 850, 360, 340); g.addColorStop(0, '#301410'); g.addColorStop(1, '#9a5040'); x.fillStyle = g; x.beginPath(); x.arc(850, 360, 330, 0, 7); x.fill();
      x.fillStyle = '#c03030'; x.fillRect(800, 300, 100, 100); var b = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', .95); }); fs.push(new File([b], 'IMG' + i + '.jpg', { type: 'image/jpeg' }));
    }
    var L = await EndoUI.fotos.importFiles(fs); return L.map(function (p) { return p.id; });
  }, n);
};
var lista = async function (t, n) { await t.page.waitForTimeout(450); await t.page.waitForFunction(function (n) { var p = EndoUI.fotos.ed.list()[0]; return p.v >= n && !p.wait; }, n, { timeout: 15000 }); };
var P = function (t, i) { return t.st(function (i) { var p = EndoUI.fotos.ed.list()[i]; return { w: p.w, h: p.h, inf: p.inf, big: !!p.big, cap: p.cap || '', ed: p.ed ? JSON.parse(JSON.stringify(p.ed)) : null }; }, i); };
var abre = async function (t, i) { await t.st(function (i) { EndoUI.fotoed.open(EndoUI.fotos.ed.list()[i].id); }, i || 0); await t.page.waitForTimeout(500); };
var arrastra = async function (t, a) { var r = await t.page.locator('.feds').boundingBox(), m = t.page.mouse; await m.move(r.x + a[0] * r.width, r.y + a[1] * r.height); await m.down(); await m.move(r.x + a[2] * r.width, r.y + a[3] * r.height, { steps: 5 }); await m.up(); await t.page.waitForTimeout(150); };
// color promedio de un sector de la foto que va al informe (fracciones de la imagen)
var color = function (t, i, x, y, w, h) { return t.st(async function (a) { var p = EndoUI.fotos.ed.list()[a[0]], im = new Image(); im.src = p.url; await im.decode(); var c = document.createElement('canvas'); c.width = im.width; c.height = im.height; var g = c.getContext('2d'); g.drawImage(im, 0, 0); var d = g.getImageData(a[1] * c.width | 0, a[2] * c.height | 0, Math.max(1, a[3] * c.width | 0), Math.max(1, a[4] * c.height | 0)).data, m = 0, s = 0; for (var k = 0; k < d.length; k += 4) { m = Math.max(m, d[k + 1]); s += d[k]; } return { max: m, r: s / d.length * 4 }; }, [i, x, y, w, h]); };
module.exports = [
  { n: 210, nombre: 'Editor de fotos: «Preparar todas» saca el texto de la torre sin tocar el original, y se deshace', run: async function (t) {
    var p = t.page; await t.normal('colono'); await pon(t, 2); await t.st(function () { EndoUI.fotos.open(); }); var a = await P(t, 0); t.ok(!a.ed && a.w > a.h * 1.6, 'foto inicial: ' + JSON.stringify(a));
    await p.locator('.foprep').click(); await p.waitForFunction(function () { return EndoUI.fotos.ed.list().every(function (x) { return x.ed && x.ed.c; }); }, null, { timeout: 15000 }); await p.waitForTimeout(400);
    var b = await P(t, 0); t.ok(b.ed.c.x > .3 && b.w < b.h * 1.3, 'el recorte dejó el texto: ' + JSON.stringify(b)); await p.locator('.toast .tbtn').click(); await p.waitForFunction(function () { return EndoUI.fotos.ed.list()[0].v >= 3; }, null, { timeout: 15000 }); var c = await P(t, 0); t.ok(!c.ed && c.w === a.w, 'deshacer no devuelve la original');
  } },
  { n: 211, nombre: 'Editor de fotos: ocultar datos los borra de la foto del informe, aunque se parta desde fuera de la imagen; Ctrl+Z y Ctrl+Y', run: async function (t) {
    var p = t.page; await t.normal('colono'); await pon(t, 1); t.ok((await color(t, 0, .02, .08, .2, .06)).max > 150, 'la prueba no tiene texto'); await abre(t); await p.keyboard.press('h'); await arrastra(t, [.005, .02, .3, .4]); t.ok(await p.locator('.fotosblk figure').count() === 0, 'mientras se tapa, el informe no debe mostrar la foto sin tapar'); await lista(t, 2); await p.waitForTimeout(100); t.ok(await p.locator('.fotosblk figure').count() === 1, 'la foto tapada no volvió al informe');
    t.ok((await P(t, 0)).ed.ann[0].t === 'hide' && (await color(t, 0, .02, .08, .2, .06)).max < 25, 'el dato sigue visible'); await p.keyboard.press('Control+z'); await lista(t, 3); t.ok((await color(t, 0, .02, .08, .2, .06)).max > 150, 'Ctrl+Z no lo devuelve');
    await p.keyboard.press('Control+y'); await lista(t, 4); t.ok((await color(t, 0, .02, .08, .2, .06)).max < 25, 'Ctrl+Y no lo rehace');
  } },
  { n: 212, nombre: 'Editor de fotos: medir con referencia lleva el tamaño al hallazgo y al texto', run: async function (t) {
    var p = t.page; await t.normal('colono'); await t.add('colon', 'col_polipo', {}); await pon(t, 1); await t.st(function () { var f = EndoUI.state().sections.colon.findings[0], x = EndoUI.fotos.ed.list()[0]; x.uid = f.uid; }); await abre(t); await p.keyboard.press('m');
    await arrastra(t, [.6, .7, .7, .7]); await p.locator('.fedmm').fill('5'); await p.keyboard.press('Enter'); await arrastra(t, [.5, .5, .7, .5]); await p.locator('.fedw').first().click(); await p.waitForTimeout(400); await t.text(); t.must(/pólipo[^.]*\b(9|10|11)mm/i);
  } },
  { n: 213, nombre: 'Editor de fotos: descripción y «Destacada» al primer clic, y así llegan al informe', run: async function (t) {
    var p = t.page; await t.normal('eda'); await pon(t, 2); await abre(t); await p.keyboard.press('i'); await p.locator('.fedin').fill('antes de la biopsia'); await p.locator('.fedseg button', { hasText: 'Destacada' }).click(); await p.waitForFunction(function () { return EndoUI.fotos.ed.list()[0].v >= 2; }, null, { timeout: 15000 }); var a = await P(t, 0);
    t.ok(a.big && a.cap === 'antes de la biopsia', 'se perdió el clic: ' + JSON.stringify(a)); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    t.ok(await p.locator('.fed').count() === 0 && await p.locator('.fotosblk figure.big').count() === 1 && /antes de la biopsia/.test(await p.locator('.fotosblk').first().textContent()), 'no llegó al informe');
  } },
  { n: 214, nombre: 'Editor de fotos: un realce de color se declara en la leyenda; la luz sola no', run: async function (t) {
    await t.normal('eda'); await pon(t, 1); var r = await t.st(async function () { var F = EndoUI.fotos, M = EndoUI.fotomotor, p = F.ed.list()[0], o = []; for (var a of [{ exp: 20 }, { vas: 50 }]) { p.ed = Object.assign(M.blank(), { adj: a }); await F.ed.derive(p); o.push(F.ed.caption(p, true)); } return o; });
    t.ok(!/realce/.test(r[0]) && /realce digital/.test(r[1]), 'leyendas: ' + JSON.stringify(r));
  } },
  { n: 215, nombre: 'Editor de fotos: lámina A/B, y «Nuevo» borra todo y cierra el editor', run: async function (t) {
    var p = t.page; await t.normal('eda'); await pon(t, 2); await t.st(function () { return EndoUI.fotoed.montage(EndoUI.fotos.ed.list().slice()); }); await p.waitForTimeout(800); var L = await t.st(function () { return EndoUI.fotos.ed.list().map(function (x) { return [x.inf, x.w > x.h]; }); }); t.ok(L.length === 3 && L.filter(function (x) { return x[0]; }).length === 1, 'lámina: ' + JSON.stringify(L));
    await abre(t); await t.st(function () { EndoUI.fotos.clear(); }); await p.waitForTimeout(300); t.ok(await p.locator('.fed').count() === 0 && await t.st(function () { return EndoUI.fotos.count(); }) === 0, 'quedaron fotos o el editor abierto');
    t.ok(!(await t.st(function () { return Object.keys(localStorage).some(function (k) { return /data:image/.test(localStorage[k]); }); })), 'una foto quedó guardada en el computador');
  } },
  { n: 216, nombre: 'Editor de fotos: la miniatura de la torre abre el editor y F8 sigue tomando fotos', run: async function (t) {
    var p = t.page; await p.evaluate(function () { var c = document.createElement('canvas'); c.width = 640; c.height = 360; var x = c.getContext('2d'), n = 0; setInterval(function () { x.fillStyle = '#c0685c'; x.fillRect(0, 0, 640, 360); x.fillStyle = '#711'; x.fillRect(n++ % 500, 100, 90, 90); }, 40); navigator.mediaDevices.getDisplayMedia = function () { return Promise.resolve(c.captureStream(25)); }; });
    await t.normal('colono'); await t.st(function () { EndoUI.sala.open(); }); await p.locator('.sanone .btn', { hasText: 'Usar una ventana' }).click(); await p.waitForTimeout(900); await p.keyboard.press('F8'); await p.waitForTimeout(700);
    await p.locator('figure[data-id]').first().click(); await p.waitForTimeout(500); t.ok(await t.st(function () { return EndoUI.fotoed.isOpen(); }), 'la miniatura no abre el editor'); await p.keyboard.press('F8'); await p.waitForTimeout(700); t.ok(await t.st(function () { return EndoUI.fotos.count(); }) === 2 && await p.locator('.fedf button').count() === 2, 'F8 no tomó la segunda foto');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); t.ok(await p.locator('.sala').count() === 1 && !(await t.st(function () { return EndoUI.fotoed.isOpen(); })), 'Escape debe cerrar solo el editor'); await t.st(function () { EndoUI.sala.close(); });
  } },
  { n: 217, nombre: 'Editor de fotos a la vista: desde el Inicio, sin fotos, pide una y se abre solo al agregarla', run: async function (t) {
    var p = t.page; await p.locator('#home .hcard[data-home="colono"] .fohm').click(); await p.waitForSelector('.fotov .foempty.want'); t.ok(/Agrega una foto para editarla/.test(await p.locator('.foempty b').textContent()), 'sin aviso');
    await pon(t, 2); await p.waitForTimeout(500); var r = await t.st(function () { return [EndoUI.state().exam, EndoUI.fotoed.isOpen(), !!document.querySelector('.fotov:not(.out)')]; }); t.ok(r[0] === 'colono' && r[1] && !r[2], 'no abrió el editor: ' + r);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); t.ok(/2 fotos/.test(await p.locator('#ed .fotbar').textContent()), 'la franja no cuenta las fotos');
    await p.locator('.fotbar .fbed').click(); await p.waitForTimeout(300); t.ok(await t.st(function () { return EndoUI.fotoed.isOpen(); }), 'la franja no abre el editor');
  } },
  { n: 218, nombre: 'Editor de fotos a la vista en teléfono; agregar fotos por la galería no lo abre solo', run: async function (t) {
    var p = t.page; await p.setViewportSize({ width: 390, height: 844 }); await t.normal('eda'); t.ok(await p.locator('.fotbar').count() === 0, 'la franja aparece sin fotos'); await t.st(function () { EndoUI.fotos.edit(); }); await p.waitForSelector('.foempty.want'); await t.st(function () { EndoUI.fotos.close(); }); await p.waitForTimeout(300); await t.st(function () { EndoUI.fotos.open(); }); t.ok(await p.locator('.foempty.want').count() === 0, 'el aviso quedó pegado');
    await pon(t, 1); await p.waitForTimeout(400); t.ok(!(await t.st(function () { return EndoUI.fotoed.isOpen(); })), 'se abrió sin pedirlo'); await t.st(function () { EndoUI.fotos.close(); }); await p.waitForTimeout(300);
    var b = await p.locator('.fotbar .fbed').boundingBox(); t.ok(b && b.x >= 0 && b.x + b.width <= 390 && b.height >= 38, 'botón fuera de la pantalla: ' + JSON.stringify(b));
    await p.locator('.fotbar .fbed').click(); await p.waitForTimeout(300); t.ok(await t.st(function () { return EndoUI.fotoed.isOpen(); }), 'la franja no abre el editor'); t.ok(!/Editar fotos|Fotos del examen/.test(await t.st(function () { return EndoUI.toText(); })), 'la franja salió en el informe');
  } }
];
