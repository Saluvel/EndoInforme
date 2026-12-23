// Bloque de firma del informe (Lucho): el nombre va una sola vez, el espacio queda en blanco hasta cargar la firma digital
// y se toca para agregarla o cambiarla. Rango n 220-221. Nombres ficticios.
'use strict';
var PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
async function conPerfiles(t, list) {
  await t.page.evaluate(function (l) { localStorage.setItem('endoinforme.v1.medicos', JSON.stringify({ active: l[0].id, list: l })); }, list);
  await t.page.reload(); await t.page.waitForTimeout(700);
  await t.normal('eda'); await t.page.waitForTimeout(300);
}
function bloque(t) {
  return t.page.evaluate(function () {
    var s = document.querySelector('.sheet .paper .sig'), g = s.querySelector('.sgimg');
    return { txt: s.innerText, img: !!g.querySelector('img'), alto: g.getBoundingClientRect().height, sw: !!s.querySelector('.sigsw'), rot: g.getAttribute('aria-label') };
  });
}
module.exports = [
  {
    n: 220, nombre: 'Firma: el nombre sale una vez, espacio en blanco sin firma, y tocarlo abre Ajustes en la firma', run: async function (t) {
      await conPerfiles(t, [{ id: 'a', nombre: 'Dra. Prueba Uno', esp: 'Gastroenterología', reg: '', firma: '' }, { id: 'b', nombre: 'Dr. Prueba Dos', esp: '', reg: '', firma: '' }]);
      var b = await bloque(t);
      t.ok(b.txt.split('Prueba Uno').length === 2, 'el nombre aparece una sola vez: ' + b.txt);
      t.mustNot(/Firma:|Editar|Agregar|Prueba Dos/, 'línea «Firma: … Editar»', b.txt);
      t.ok(!b.sw && !b.img && b.alto >= 50, 'espacio en blanco sobre la raya');
      await t.page.locator('.sheet .paper .sig .sgimg').first().click(); await t.page.waitForTimeout(700);
      t.ok(await t.page.locator('.modal .perffirma').isVisible(), 'se abre la firma en Ajustes');
    }
  },
  {
    n: 221, nombre: 'Firma cargada: ocupa el espacio, y el texto copiado no trae el bloque', run: async function (t) {
      await conPerfiles(t, [{ id: 'a', nombre: 'Dra. Prueba Uno', esp: 'Gastroenterología', reg: '', firma: PNG }]);
      var b = await bloque(t);
      t.ok(b.img && b.rot === 'Cambiar la firma', 'imagen de la firma en el espacio');
      t.mustNot(/Firma:|Editar/, 'línea «Firma: … Editar»', b.txt);
      await t.page.emulateMedia({ media: 'print' });
      t.ok(await t.page.evaluate(function () { var g = document.querySelector('.paper .sig .sgimg'); return getComputedStyle(g).backgroundColor === 'rgba(0, 0, 0, 0)' && !!g.querySelector('img'); }), 'impresión: solo la firma');
      await t.page.emulateMedia({ media: 'screen' });
      t.mustNot(/Cambiar la firma|Agregar tu firma/, 'rótulo en el texto', await t.text());
    }
  }
];
