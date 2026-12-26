// Regresiones de la auditoría de la v1.2.62 (dictado, examen anterior, retiro, Modo sala, carpeta, mapa y redacción). n 180-187. Sin datos de pacientes.
function dicta(L) { // [examen, frase] → { q, st, txt } de lo que se aplicaría
  return L.map(function (x) {
    EndoUI.loadNormal(x[0]); var m = EndoUI.dictexamen.parse(x[1]);
    return m.items.map(function (i) { return i.status + (i.low ? '~' : '') + ':' + ((i.r && i.r.label) || i.label || '') + ':' + JSON.stringify((i.r && i.r.pv && i.r.pv.vals) || {}); }).join(' || ');
  });
}
module.exports = [
  { n: 180, nombre: 'Dictado: distancias, sitios y diagnósticos que antes se aplicaban mal sin avisar', run: async function (t) {
    var r = await t.st(dicta, [['colono', 'pólipo a 10 cm del margen anal de 6 mm'], ['eda', 'úlcera esofágica a 35 cm'], ['eda', 'pólipo duodenal de 5 mm'], ['colono', 'masa en ciego de 4 cm'], ['colono', 'hemorroides externas trombosadas'], ['eda', 'nódulo en antro de 1 centímetro'], ['colono', 'preparación mala'], ['colono', 'lesión rara en sigmoides']]);
    t.ok(!/canal anal|múltiples/i.test(r[0]) && /6/.test(r[0]), 'pólipo a 10 cm: ' + r[0]);
    t.ok(!/"(size|tam)":"?35/.test(r[1]), 'la distancia quedó como tamaño: ' + r[1]);
    t.ok(!/^ok:[^|]*spigelman/i.test(r[2]), 'un pólipo duodenal no es Spigelman: ' + r[2]);
    t.ok(!/abdominal/i.test(r[3]), 'masa en ciego: ' + r[3]);
    t.ok(!/^ok:[^|]*internas/i.test(r[4]), 'externas como internas: ' + r[4]);
    t.ok(!/^ok:[^|]*brunner/i.test(r[5]), 'nódulo antral como Brunner: ' + r[5]);
    t.ok(/Boston por llenar/.test(r[6]), 'preparación mala: Boston por llenar (v1.2.79): ' + r[6]);
    t.ok(/^bad/.test(r[7]), 'lo no entendido debe verse: ' + r[7]);
  } },
  { n: 181, nombre: 'Informe anterior pegado: Boston total, mes de mayo, fecha de nacimiento y Praga con decimales', run: async function (t) {
    var P = await t.st(function () { return ['Curvatura mayor, 3 erosiones planas', 'EDA del 3 de mayo de 2025. Praga C1M3', 'Preparación Boston 2-3-3 = 8', 'Boston 3+3+3 = 9 puntos', 'Boston: 8', 'Boston derecho 2, transverso 3, izquierdo 3', 'Boston 2 en colon derecho', 'Fecha de nacimiento: 01-02-1950. Fecha: 12-03-2024. EDA. Kimura C-2', 'Barrett Praga C1,5M3', 'RCU subscore de Mayo: 1', 'Rutgeerts i2b', 'Mayo endoscópico 2'].map(function (x) { return EndoPrevio.parse(x); }); });
    t.ok(P[0].m.mayo == null, '«mayor, 3» leído como Mayo 3'); t.ok(P[1].m.mayo == null && P[1].f === '2025-05-03' && P[1].m.barrett.m === 3, 'fecha larga: ' + JSON.stringify(P[1]));
    t.ok(P[2].m.boston === 8 && P[3].m.boston === 9 && P[4].m.boston === 8 && P[5].m.boston === 8 && P[6].m.boston == null, 'Boston: ' + JSON.stringify(P.slice(2, 7).map(function (x) { return x.m.boston; })));
    t.ok(P[7].f === '2024-03-12', 'tomó la fecha de nacimiento: ' + P[7].f); t.ok(P[8].m.barrett && P[8].m.barrett.c === 1.5, 'Praga C1,5');
    t.ok(P[9].m.mayo === '1' && P[10].m.rut === 'i2b' && P[11].m.mayo === '2', 'Mayo / Rutgeerts: ' + JSON.stringify(P.slice(9)));
    await t.normal('eda'); await t.add('esofago', 'hem_varices_eso', { tam: '' });
    await t.st(function () { EndoPrevio.pastePanel(); var a = document.querySelector('.xpta'); a.value = 'EDA. Várices esofágicas medianas. Kimura C-1'; a.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.xpov .primary').click(); });
    await t.page.waitForTimeout(400); var b = await t.st(function () { var x = document.querySelector('.xpbar'); return x ? x.textContent : ''; });
    t.ok(/sin fecha/.test(b) && !/sin várices/.test(b) && !/ del [:(]/.test(b), 'barra: ' + b);
  } },
  { n: 182, nombre: 'Retiro: Ctrl+Z no borra el cronómetro y, tras «Terminar», lo devuelve en pausa', run: async function (t) {
    var r = await t.st(function () {
      var o = [], U = EndoUI; U.loadNormal('colono'); U.addFinding('colon', 'col_polipo', true); U.retiro.start(); U.state()._ret.t0 -= 300000;
      U.addFinding('colon', 'col_polipo', true); U.mapa.undo(); o.push(U.retiro.ms(), !!U.state()._ret.t0); U.state()._ret.t0 -= 180000; U.retiro.stop(); o.push(U.state().sections.col_datos.v.retiro, U.retiro.ms());
      U.mapa.undo(); o.push(U.retiro.ms(), U.state()._ret.t0); U.state()._ret.t0 = Date.now() - 9 * 3600e3; o.push(U.retiro.ms()); return o;
    });
    t.ok(r[0] >= 300000 && r[1], 'deshacer un hallazgo borró el tiempo: ' + r); t.ok(r[2] === 8 && r[3] === 0, 'terminar: ' + r);
    t.ok(r[4] >= 480000 && r[4] < 490000 && r[5] === 0, 'deshacer «Terminar» no devuelve el tiempo: ' + r); t.ok(r[6] < 490000, 'un borrador viejo sigue sumando: ' + r);
  } },
  { n: 183, nombre: 'Modo sala: «Volver a la sala» deja el retiro en pausa y se puede seguir; al salir sin seguir no queda reloj suelto', run: async function (t) {
    var p = t.page; await t.normal('colono'); await t.st(function () { EndoUI.sala.open(); EndoUI.retiro.start(); EndoUI.state()._ret.t0 -= 420000; });
    var fin = function () { return p.locator('.sala .btn', { hasText: /^Terminar/ }).first().click(); }, vol = function () { return p.locator('.saft .btn', { hasText: 'Volver a la sala' }).click(); };
    await fin(); await vol(); t.ok(await p.locator('.sala .btn', { hasText: /^Seguir$/ }).count() === 1, 'no ofrece seguir el retiro');
    await t.st(function () { EndoUI.sala.close(); }); var a = await t.st(function () { return [EndoUI.retiro.ms(), EndoUI.state().sections.col_datos.v.retiro]; }); t.ok(a[0] === 0 && a[1] === 7, 'al salir: ' + a);
    await t.normal('colono'); await t.st(function () { EndoUI.sala.open(); EndoUI.retiro.start(); EndoUI.state()._ret.t0 -= 420000; }); await fin(); await vol();
    await p.locator('.sala .btn', { hasText: /^Seguir$/ }).click(); await t.st(function () { EndoUI.state()._ret.t0 -= 120000; }); await fin();
    t.ok(await t.st(function () { return EndoUI.state().sections.col_datos.v.retiro; }) === 9, 'no sumó el tramo siguiente');
  } },
  { n: 184, nombre: 'Mapa: «Igual al anterior» no copia la distancia ni la pared del hallazgo anterior', run: async function (t) {
    var r = await t.st(function () {
      var F = EndoUI.mapa.FIND, mal = [];
      Object.keys(F).forEach(function (id) { var v = {}; (F[id].fields || []).forEach(function (f) { v[f.id] = f.type === 'num' ? 7 : 'x'; }); var o = EndoUI.mapaFeature.sinSitio(F[id], v); if (v.cm && /arcada|margen/.test(JSON.stringify(F[id].fields)) && o.cm === 7 && !/Diámetro|Tamaño|Longitud/i.test(JSON.stringify(F[id].fields.filter(function (f) { return f.id === 'cm'; })))) mal.push(id); if (v.pared && o.pared) mal.push(id); if (v.size && o.size !== v.size) mal.push(id); });
      return mal;
    });
    t.ok(!r.length, 'copian el sitio o pierden el tamaño: ' + r.join(', '));
  } },
  { n: 185, nombre: 'Carpeta vigilada: entrar a Modo sala con la vigilancia andando no pierde la foto recién llegada', run: async function (t) {
    var p = t.page; await p.addInitScript(function () {
      var D = window._dir = {}; window._pon = function (n) { var c = document.createElement('canvas'); c.width = 40; c.height = 30; var b = atob(c.toDataURL('image/jpeg').split(',')[1]), a = new Uint8Array(b.length); for (var i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); D[n] = new File([a], n, { type: 'image/jpeg' }); };
      window.showDirectoryPicker = function () { return Promise.resolve({ name: 'Torre', kind: 'directory', values: async function* () { for (var k of Object.keys(D)) yield { name: k, kind: 'file', getFile: (function (k) { return function () { return Promise.resolve(D[k]); }; })(k) }; } }); };
    });
    await p.reload(); await p.waitForTimeout(500); await t.normal('eda'); await t.st(function () { return EndoUI.carpeta.pick(); });
    await t.st(function () { window._pon('A.jpg'); return EndoUI.carpeta.start(false); }); await t.st(function () { return EndoUI.carpeta.scan(); }); await t.st(function () { return EndoUI.carpeta.scan(); }); await p.waitForTimeout(400);
    t.ok(await t.st(function () { return EndoUI.fotos.count(); }) === 1, 'se perdió la foto');
  } },
  { n: 186, nombre: 'Redacción: «y» → «e» ante sonido i, sin tocar IIa, Is, hiato ni números romanos', run: async function (t) {
    var r = await t.st(function () { return ['antro y incisura', 'ANTRO Y INCISURA', 'ciego y íleon', 'edema y hiperplasia', '0-IIa y IIc', 'París Ip y Is', 'grado I y II', 'esófago y hiato', 'uno o otro', 'muy inflamada', 'antro y cuerpo', 'Forrest III y IV'].map(EndoUI.mapa.tight); });
    t.ok(r.join('|') === 'antro e incisura|ANTRO E INCISURA|ciego e íleon|edema e hiperplasia|0-IIa y IIc|París Ip y Is|grado I y II|esófago y hiato|uno u otro|muy inflamada|antro y cuerpo|Forrest III y IV', r.join('|'));
  } },
  { n: 187, nombre: 'Redacción: concordancia en toxina botulínica sin dosis y en «la mayor»', run: async function (t) {
    await t.normal('eda'); await t.st(function () { EndoUI.addFinding('eda_proc', 'tx_botox', true); });
    var r = await t.st(function () { var f = EndoUI.state().sections.eda_proc.findings[0]; if (!f) return 'diluidas toxina botulínica tipo A diluidas'; f.v.u = ''; EndoUI.rapido.renderAll(); return EndoUI.toText(); });
    t.ok(!/toxina botulínica tipo A (diluidas|distribuidas)/.test(r), 'plural sin unidades'); t.ok(!/lesiones[^.]*el mayor/.test(r), 'el mayor');
  } }
];
