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
  } },
  { n: 112, nombre: 'Dictar examen sin puntuación (como lo entrega el reconocedor de voz): corta por hallazgo, línea Z «de la arcada», sitio antes del pólipo, «resecado…» tras una pausa', run: async function (t) {
    await t.normal('colono');
    var r = await t.st(aplica, 'preparación boston tres tres dos íleon terminal normal colon en sigmoides pólipo de seis milímetros sésil resecado con asa fría recuperado divertículos en sigmoides pólipo pediculado de quince milímetros en transverso\nresecado con asa caliente recto hemorroides internas grado dos tiempo de retiro ocho minutos');
    var x = await t.text();
    t.ok(/Boston 3\+3\+2 = 8/.test(x), 'Boston sin puntuación');
    t.ok(/colon sigmoides se observa pólipo sésil París 0-Is de 6mm/i.test(x) && /colon sigmoides se observan escasos divertículos/i.test(x), 'sigmoides mal separado: ' + t.block('COLON', x));
    t.ok(/transverso se observa pólipo pediculado París 0-Ip de 15mm \(#2\)\. Se realiza polipectomía en bloque con asa caliente/i.test(x), '«resecado con asa caliente» tras la pausa no siguió al pólipo');
    t.ok(/Goligher II/.test(x) && /Tiempo de retiro: 8min/.test(x), 'recto o retiro');
    t.ok(r.kinds.every(function (k) { return /^ok:/.test(k); }), 'quedaron frases dudosas: ' + r.kinds.join(' '));
    await t.normal('eda');
    r = await t.st(aplica, 'esófago se observa una hernia hiatal por deslizamiento de tres centímetros esofagitis grado b línea z a treinta y ocho centímetros de la arcada estómago eritema en antro erosiones planas en antro kimura c dos se toman biopsias sydney píloro normal duodeno úlcera bulbar de ocho milímetros forrest tres test de ureasa negativo');
    x = await t.text();
    t.ok(/hernia hiatal por deslizamiento de 3cm/.test(x) && /Los Ángeles B/.test(x) && /Kimura-Takemoto C-2/.test(x) && /Forrest III/.test(x) && /SÍ \(NEGATIVO\)/.test(x) && /Protocolo Sydney/.test(x), 'EDA sin puntuación incompleta');
    t.ok(!/neoplasia/i.test(x), '«línea Z … de la arcada» se tomó como otro hallazgo');
    t.ok(r.kinds.every(function (k) { return /^ok:/.test(k); }), 'quedaron frases dudosas: ' + r.kinds.join(' '));
  } },
  { n: 113, nombre: 'Dictar examen: relato en cualquier orden, copiloto (lo que falta), «sin biopsias», lo aprendido y el mapa de lo dictado', run: async function (t) {
    await t.normal('colono');
    var c = await t.st(function (txt) {
      try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { }
      var D = EndoUI.dictexamen, m = D.parse(txt), cop = D.copilot(m).map(function (x) { return x.lvl + ':' + x.text; });
      var m2 = D.parse(txt + '. sin biopsias. tiempo de retiro 9 minutos'), cop2 = D.copilot(m2).filter(function (x) { return x.lvl === 'falta'; }).map(function (x) { return x.text; });
      var L = D.learn.get(); L.alias[D.learn.key('la cosa rara del recto')] = 'hemorroides internas goligher 3'; D.learn.set(L);
      var m3 = D.parse('la cosa rara del recto'), it3 = m3.items[0] || {};
      var r = D.apply(m2.items, {});
      D.open(''); var ta = document.querySelector('.dx-ta'); ta.value = txt; ta.dispatchEvent(new Event('input'));
      return { cop: cop, cop2: cop2, sec0: m.items.map(function (x) { return x.sec; }), l3: it3.learned + '|' + (it3.r && it3.r.label) + '|' + it3.status, bx: EndoUI.state().bxOn, n: r.n };
    }, 'recto hemorroides internas grado 2. volviendo al colon pólipo de 5 mm en ciego sésil. boston 3 3 3');
    t.ok(c.sec0.join(',') === 'recto,colon,col_datos', 'relato libre: secciones ' + c.sec0.join(','));
    t.ok(c.cop.some(function (x) { return /^falta:Tiempo de retiro/.test(x); }), 'copiloto no pidió el tiempo de retiro: ' + c.cop.join(' | '));
    t.ok(c.cop.some(function (x) { return /^falta:Biopsias/.test(x); }), 'copiloto no preguntó por biopsias: ' + c.cop.join(' | '));
    t.ok(!c.cop.some(function (x) { return /Boston/.test(x); }), 'copiloto pidió Boston ya dictado');
    t.ok(!c.cop2.some(function (x) { return /Biopsias|retiro/i.test(x); }), '«sin biopsias» / retiro no taparon lo que faltaba: ' + c.cop2.join(' | '));
    t.ok(/^alias\|Hemorroides internas\|ok$/.test(c.l3), 'lo aprendido no se usó: ' + c.l3);
    t.ok(c.bx === false, '«sin biopsias» no apagó las biopsias');
    await t.page.waitForTimeout(400);
    var mk = await t.page.evaluate(function () { return document.querySelectorAll('.dx-map .mmk').length + '|' + document.querySelectorAll('.dx-map .mreg.f').length + '|' + /falta/.test(document.querySelector('.dx-cop').textContent); });
    t.ok(/^2\|[1-9]\|true$/.test(mk), 'mapa/copiloto del panel: ' + mk);
    await t.page.evaluate(function () { try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { } var o = document.querySelector('.dx-ov'); if (o) o.remove(); });
  } }
];
