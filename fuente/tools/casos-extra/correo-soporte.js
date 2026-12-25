// Caso 347: «Reportar un problema» llega al correo de soporte. Sin datos reales de pacientes.
var fs = require('fs'), path = require('path');
module.exports = [
  { n: 347, nombre: 'Reportar un problema: el correo sale dirigido a soporte, la dirección está a la vista y se puede copiar', run: async function (t) {
    var p = t.page, C = 'endoinforme.soporte@gmail.com'; await t.normal('eda');
    await t.st(function () {
      window.__url = ''; window.__cop = '';
      HTMLAnchorElement.prototype.click = function () { window.__url = this.href; };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (x) { window.__cop = x; return Promise.resolve(); } } });
      EndoReporte.open();
    });
    await p.waitForSelector('.repbox'); t.ok(await p.locator('.repcorreo').isVisible() && await p.locator('.repcorreo').innerText() === C, 'la dirección no está a la vista');
    await p.locator('.repbox textarea[data-k="que"]').fill('No pude quitar un frasco & quedó repetido');
    await p.locator('.repmail').click(); var u = await t.st(function () { return window.__url; });
    t.ok(u.indexOf('mailto:' + C + '?subject=') === 0, 'destinatario: ' + u.slice(0, 80));
    t.must(/No pude quitar un frasco & quedó repetido/, 'cuerpo del correo', new URL(u).searchParams.get('body'));
    // la app de escritorio filtra los enlaces en main.rs: su lista debe tener la misma dirección y aceptar todos los caracteres
    var rs = path.join(__dirname, '..', '..', '..', 'desktop', 'src-tauri', 'src', 'main.rs');
    if (fs.existsSync(rs)) t.ok(fs.readFileSync(rs, 'utf8').indexOf('url.starts_with("mailto:' + C + '?")') > 0, 'main.rs no acepta el correo de soporte');
    t.ok(/^[A-Za-z0-9\-._~:/?#@!$&()*+,;=%]+$/.test(u) && u.length < 8000, 'el escritorio rechazaría el enlace');
    await p.locator('.repcd').click(); t.ok(await t.st(function () { return window.__cop; }) === C, 'Copiar dirección');
    await p.locator('.repcopy').click(); var c = await t.st(function () { return window.__cop; }); t.must(/QUÉ PASÓ:\nNo pude quitar/, 'Copiar reporte', c);
    await p.keyboard.press('Escape'); t.ok(await p.locator('.repbox').count() === 0, 'Escape');
  } }
];
