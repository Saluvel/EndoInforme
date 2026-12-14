// Casos de «Dictar examen» (features/dictexamen.js): lo dictado se interpreta en tarjetas y se aplica de una vez.
// Sin datos de pacientes. Se prueba con texto (el reconocimiento de voz no existe en el navegador de pruebas).
function aplica(txt) {
  var m = EndoUI.dictexamen.parse(txt), r = EndoUI.dictexamen.apply(m.items, {});
  return { n: r.n, kinds: m.items.map(function (it) { return it.status + ':' + it.kind; }), low: m.items.filter(function (it) { return it.low; }).length };
}
module.exports = [
  { n: 110, nombre: 'Dictar examen EDA: hallazgos con valores, campos (línea Z, Kimura, ureasa), Sydney, sección normal y lo no entendido sin aplicar', run: async function (t) {
    await t.normal('eda');
    var r = await t.st(aplica, 'Esófago: hernia hiatal de tres centímetros. Esofagitis grado B. Línea Z a 38 cm.\nEstómago: se observa eritema en antro, erosiones planas en antro. Kimura C2. Biopsias Sydney.\nDuodeno normal.\nTest de ureasa negativo.\nLesión rara blanquecina que parece algo');
    var x = await t.text();
    t.ok(/hernia hiatal por deslizamiento de 3cm/i.test(x), 'falta la hernia de 3cm');
    t.ok(/Los Ángeles B/.test(x), 'falta esofagitis LA B');
    t.ok(/gastropatía eritematosa/i.test(x) && /erosiones planas en el antro/i.test(x), 'eritema y erosiones del antro no se separaron por la coma');
    t.ok(/Kimura-Takemoto C-2/.test(x), 'falta Kimura C-2');
    t.ok(/TEST DE UREASA: SÍ \(NEGATIVO\)/.test(x), 'ureasa no quedó negativa');
    t.ok(/Protocolo Sydney/.test(x), 'faltan los frascos Sydney');
    t.ok(!/subepitelial/i.test(x), 'lo poco seguro («lesión rara…») se aplicó sin confirmar');
    t.ok(r.kinds.indexOf('ok:normal') >= 0, 'duodeno normal no se reconoció: ' + r.kinds.join(' '));
    t.ok(!/HISTOL|ADENOCARCINOMA|HELICOBACTER/.test(t.block('CONCLUSIÓN', x)), 'la conclusión afirma algo histológico');
  } },
  { n: 111, nombre: 'Dictar examen colonoscopia: Boston, pólipo con comas (sésil, asa fría, recuperado), recto, Goligher, retiro, borrar lo último', run: async function (t) {
    await t.normal('colono');
    await t.st(aplica, 'Boston 3 3 2. Íleon terminal normal. Colon: pólipo de 6 mm en sigmoides, sésil, resecado con asa fría, recuperado. Divertículos en sigmoides. Pólipo de 3 mm en ciego. Borrar lo último. Recto: hemorroides internas grado 2. Tiempo de retiro 8 minutos.');
    var x = await t.text();
    t.ok(/Boston 3\+3\+2 = 8/.test(x), 'Boston no quedó 3+3+2');
    t.ok(/colon sigmoides se observa pólipo sésil París 0-Is de 6mm/i.test(x), 'pólipo de sigmoides mal: ' + t.block('COLON', x));
    t.ok(/asa fría/.test(x) && /recupera la pieza/i.test(x), 'falta asa fría / pieza recuperada');
    t.ok(!/ciego se observa pólipo/i.test(x), '«borrar lo último» no quitó el pólipo de ciego');
    t.ok(/Goligher II/.test(x), 'hemorroides sin Goligher II');
    t.ok(/Tiempo de retiro: 8min/.test(x), 'falta tiempo de retiro');
  } }
];
