// Propuestas de la v1.2.80 (fotos con hilo, entre dos, etc.)
var FOTOS = function (t, n) { // fotos sintéticas, sin datos de nadie
  return t.st(async function (n) {
    var fs = []; for (var i = 0; i < n; i++) { var c = document.createElement('canvas'); c.width = 640; c.height = 480; var x = c.getContext('2d'); x.fillStyle = 'hsl(' + i * 22 + ' 60% 45%)'; x.fillRect(0, 0, 640, 480); fs.push(new File([await new Promise(function (r) { c.toBlob(r, 'image/jpeg', .9); })], 'IMG' + String(i).padStart(2, '0') + '.jpg', { type: 'image/jpeg' })); }
    await EndoUI.fotos.importFiles(fs, { open: false }); return EndoUI.fotos.count();
  }, n);
};
var ORGANO = async function (t) { await t.st(function () { EndoUI.fotos.open(); }); await t.page.waitForTimeout(350); await t.page.locator('.fovs button[data-v="1"]').click(); await t.page.waitForTimeout(500); };
var ZONA = async function (t, s) { var b = await t.page.locator('.hlz[data-s="' + s + '"]').boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
var SITIOS = function (t) { return t.st(function () { return EndoUI.fotos.ed.list().map(function (p) { return p.site + (p.fuid ? '*' : ''); }).join(); }); };
module.exports = [
  { n: 401, nombre: 'Fotos con hilo: arrastrar al cuerpo etiqueta, une y pasa a la foto siguiente; sobre la úlcera queda vinculada; el recuento dice lo que falta', run: async function (t) {
    var p = t.page, m = p.mouse; await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro' }); t.ok(await FOTOS(t, 5) === 5, 'no entraron las fotos'); await ORGANO(t);
    t.ok(await p.locator('.hlti').count() === 5 && await p.locator('.hlp').count() === 0, 'la bandeja no parte con las 5'); var a = await p.locator('.hlti').first().boundingBox(), z = await ZONA(t, 'cuerpo');
    await m.move(a.x + 20, a.y + 20); await m.down(); await m.move(a.x + 30, a.y - 40, { steps: 3 }); await m.move(z[0], z[1], { steps: 6 }); t.ok(/Cuerpo/.test(await p.locator('.hlgh b').textContent()), 'no dice dónde va a caer'); await m.up(); await p.waitForTimeout(700);
    t.ok(await SITIOS(t) === 'cuerpo,,,,' && await p.locator('.hle .hlt').count() === 1 && await p.locator('.hlc[data-c="cuerpo"].on').count() === 1, 'no quedó en el cuerpo, con hilo y color: ' + await SITIOS(t));
    var u = await p.locator('.hlmk circle').boundingBox(); await m.click(u.x + u.width / 2, u.y + u.height / 2); await p.waitForTimeout(700); t.ok(await SITIOS(t) === 'cuerpo,antro*,,,' && await p.locator('.hle .hlt.am').count() === 1, 'no quedó unida a la úlcera: ' + await SITIOS(t));
    t.ok(/^2 de 9 reparos con foto\. Faltan /.test(await p.locator('.hlcn').textContent()), await p.locator('.hlcn').textContent());
    await p.locator('.hlp').first().hover(); await p.locator('.hlp .hlx').first().click(); await p.waitForTimeout(650); t.ok(await p.locator('.hlti').count() === 4, 'la × no la devuelve a la bandeja');
  } },
  { n: 402, nombre: 'Fotos con hilo: la lámina va al informe con órgano, fotos y leyenda sin números; las que no tienen lugar siguen en cuadrícula, y se puede volver a la cuadrícula', run: async function (t) {
    var p = t.page; await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon transverso', size: '8' }); await FOTOS(t, 4); await ORGANO(t);
    for (var s of ['sigma', 'recto', 'ciego']) { var z = await ZONA(t, s); await p.mouse.click(z[0], z[1]); await p.waitForTimeout(620); }
    t.ok(await p.locator('.fotosblk .hlm .hlf').count() === 3 && await p.locator('.fotosblk .fogr figure').count() === 1, 'lámina de 3 y 1 en cuadrícula: ' + await p.locator('.fotosblk .hlm .hlf').count());
    t.ok(!/\d/.test(await p.locator('.fotosblk .hlm').textContent()) && /Colon sigmoides/.test(await p.locator('.fotosblk .hlm').textContent()), 'leyenda: ' + await p.locator('.fotosblk .hlm').textContent());
    await p.locator('.foseg button[data-n="3"]').click(); await p.waitForTimeout(200); t.ok(await p.locator('.fotosblk .hlm').count() === 0 && await p.locator('.fotosblk .fogr figure').count() === 4, 'no volvió a la cuadrícula');
    var c = await t.st(function () { return EndoUI.hilos.lienzo(EndoUI.fotos.ed.list(), 900).then(function (r) { return [r.c.width, r.c.height > 400, r.resto.length]; }); }); t.ok(c[0] === 900 && c[1] && c[2] === 1, 'lienzo para otro programa: ' + c);
  } },
];
