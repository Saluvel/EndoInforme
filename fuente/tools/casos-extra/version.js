// Copia suelta del .html: no puede actualizarse sola; debe decirlo y ofrecer la versión web (features/versionweb.js).
async function conSitio(t, build, version) {
  await t.page.route('https://saluvel.github.io/EndoInforme/version.json*', function (r) {
    return build ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ version: version, build: build }) }) : r.abort();
  });
  await t.st(function () { return EndoUI.versionWeb.revisar(); });
}
async function ajustes(t) {
  await t.st(function () { EndoUI.openSettings(); }); await t.page.waitForTimeout(400);
  return t.st(function () { var s = document.querySelector('.ov .modal .verweb'), a = s && s.querySelector('[data-verweb]'); return { txt: s ? s.textContent : '', href: a && a.style.display !== 'none' ? a.href : '', act: !!(s && s.querySelector('[data-verup]')) }; });
}
module.exports = [
  { n: 200, nombre: 'Copia suelta con versión nueva: avisa en el inicio y Ajustes ofrece abrir la web (sin «Actualizar ahora»)', run: async function (t) {
    await conSitio(t, '999912312359', '9.9.9');
    var p = await t.st(function () { var b = document.querySelector('#home .updpill.web'); return b ? b.textContent : ''; });
    t.ok(p === 'Abrir la 9.9.9', 'aviso del inicio: «' + p + '»');
    var a = await ajustes(t);
    t.ok(/9\.9\.9/.test(a.txt) && /no se actualiza solo/.test(a.txt), 'texto de Ajustes: ' + a.txt);
    t.ok(/saluvel\.github\.io\/EndoInforme\/$/.test(a.href), 'enlace a la web: ' + a.href);
    t.ok(!a.act, 'ofrece «Actualizar ahora» en un archivo suelto');
  } },
  { n: 201, nombre: 'Copia suelta al día o sin poder revisar: sin aviso en el inicio; si no pudo revisar, igual ofrece la web', run: async function (t) {
    await conSitio(t, '200001010000', '0.0.1');
    t.ok(!(await t.st(function () { return !!document.querySelector('#home .updpill.web'); })), 'avisa sin haber versión nueva');
    var a = await ajustes(t);
    t.ok(/está al día/.test(a.txt) && !a.href, 'al día: ' + a.txt);
    await t.page.unroute('https://saluvel.github.io/EndoInforme/version.json*');
    await conSitio(t, null);
    a = await t.st(function () { var s = document.querySelector('.ov .modal .verweb'), l = s.querySelector('[data-verweb]'); return { txt: s.textContent, href: l.style.display !== 'none' ? l.href : '' }; });
    t.ok(/No se pudo revisar/.test(a.txt) && a.href, 'sin revisar: ' + a.txt);
  } }
];
