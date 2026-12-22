// Casos de «Dictar examen» (features/dictexamen.js): lo dictado se interpreta en tarjetas y se aplica de una vez.
// Sin datos de pacientes. Se prueba con texto (el reconocimiento de voz no existe en el navegador de pruebas).
function aplica(txt) {
  var m = EndoUI.dictexamen.parse(txt), r = EndoUI.dictexamen.apply(m.items, {});
  return { n: r.n, kinds: m.items.map(function (it) { return it.status + ':' + it.kind; }), low: m.items.filter(function (it) { return it.low; }).length };
}
function cards(txt) { var m = EndoUI.dictexamen.parse(txt); return m.items.map(function (it) { return it.status + ':' + it.kind + ':' + ((it.r && it.r.it && it.r.it.f && it.r.it.f.id) || (it.r && it.r.label) || it.label || '') + ':' + JSON.stringify(it.r && it.r.pv && it.r.pv.vals || {}); }); }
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
    t.ok(/colon sigmoides se observa pólipo sésil París 0-Is de 6mm/i.test(x) && /colon sigmoides se observan (escasos )?divertículos/i.test(x), 'sigmoides mal separado: ' + t.block('COLON', x));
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
    var mk = await t.page.evaluate(function () { return document.querySelectorAll('.dx-map .mmk').length + '|' + document.querySelectorAll('.dx-map .mreg.f').length + '|' + /Copiloto · (falta|completo)/.test(document.querySelector('.dx-cop').textContent); }); // ya no pide la indicación
    t.ok(/^2\|[1-9]\|true$/.test(mk), 'mapa/copiloto del panel: ' + mk);
    await t.page.evaluate(function () { try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { } var o = document.querySelector('.dx-ov'); if (o) o.remove(); });
  } },
  { n: 114, nombre: 'Dictar examen (seguridad): lo negado no se agrega, ruido y frases normales no crean hallazgos, duodeno no evaluado no queda normal, atrofia sin histología', run: async function (t) {
    await t.normal('eda');
    var r = await t.st(aplica, 'Estómago: no se ve úlcera. Se descarta úlcera en el antro. Vaso de calibre normal. Kimura C dos con metaplasia intestinal en antro.\nEsófago con esofagitis Los Ángeles A pero no hay várices.\neh. sí sí. ya.\nDuodeno no evaluado.');
    var x = await t.text();
    t.ok(!/úlcera/i.test(x), 'lo negado («no se ve úlcera», «se descarta úlcera») llegó al informe');
    t.ok(!/Dieulafoy/i.test(x), '«vaso de calibre normal» creó un Dieulafoy');
    t.ok(/Los Ángeles A/.test(x) && /No se observan várices/i.test(x), 'esofagitis A y «no hay várices» (campo sin várices)');
    t.ok(/No se evalúa el duodeno/.test(x) && !/Bulbo y segunda porción de aspecto normal|Mucosa bulbar de aspecto normal/.test(t.block('DUODENO', x)), 'duodeno no evaluado quedó normal o con alcance inventado');
    var c = t.block('CONCLUSI', x);
    t.ok(/aspecto endosc[óo]pico atr[óo]fico \(Kimura-Takemoto C-2\)/i.test(c) && !/signos endosc[óo]picos de atrofia/i.test(c), 'conclusión de atrofia: ' + c.replace(/\n/g, ' ').slice(0, 200));
    t.ok(!/HISTOL|ADENOCARCINOMA|HELICOBACTER/.test(c), 'la conclusión afirma algo histológico');
    t.ok(r.kinds.filter(function (k) { return k === 'ok:find' || k === 'warn:find'; }).length <= 3, 'hallazgos de más: ' + r.kinds.join(' '));
  } },
  { n: 115, nombre: 'Dictar examen (seguridad): colonoscopia incompleta, «no resecado» sin polipectomía ni frasco de pieza, sangrado activo sin «sin estigmas»', run: async function (t) {
    await t.normal('colono');
    var r = await t.st(aplica, 'no se logra llegar a ciego por mala preparación. pólipo de 20 mm en ascendente no resecado, se toman biopsias. divertículo con sangrado activo en sigmoides se colocan tres clips');
    var x = await t.text();
    t.ok(/sin lograr intubaci[óo]n cecal/i.test(x) && !/Se progresa hasta ciego/.test(x), 'examen incompleto no quedó en el alcance');
    t.ok(/No se reseca/.test(x) && !/polipectom[íi]a|Se realiza resecci[óo]n/i.test(t.block('COLON', x)), '«no resecado» escribió una resección');
    t.ok(!/Pólipo del colon ascendente/.test(x), 'frasco de pieza para un pólipo no resecado');
    t.ok(!/sin estigmas/i.test(x) && /sangrado activo/i.test(x), '«sangrado activo» quedó «sin estigmas» o se perdió');
  } },
  { n: 116, nombre: 'Dictar examen (seguridad): escalas ambiguas o imposibles no caen al valor por defecto ni rellenan otros campos', run: async function (t) {
    await t.normal('eda');
    var c = await t.st(function (txt) { var m = EndoUI.dictexamen.parse(txt); return m.items.map(function (it) { return it.status + ':' + it.kind + ':' + JSON.stringify(it.r && it.r.pv && it.r.pv.vals || {}); }); },
      'úlcera bulbar forrest 2. esofagitis cáustica zargar 2. barrett praga c 3 m 1. forrest 3. hiato a 40 cm');
    t.ok(!c.some(function (k) { return /^ok:find/.test(k); }), 'una escala ambigua quedó verde: ' + c.join(' | '));
    t.ok(!c.some(function (k) { return /"forrest":"(III|IIa|IIb|IIc)"/.test(k) && /bulbo/.test(k); }), '«forrest 2» eligió un Forrest');
    t.ok(!c.some(function (k) { return /"c":3/.test(k); }), 'Praga C3 M1 aceptada');
    t.ok(!c.some(function (k) { return /"tamano":40/.test(k); }), '«hiato a 40 cm» se volvió hernia de 40 cm');
    await t.normal('colono');
    var c2 = await t.st(function (txt) { var m = EndoUI.dictexamen.parse(txt); return m.items.map(function (it) { return it.status + ':' + JSON.stringify(it.r && it.r.pv && it.r.pv.vals || {}); }); }, 'pólipo de 6 mm en sigmoides paris 2. mayo 2');
    t.ok(c2.every(function (k) { return !/^ok/.test(k) && !/"tat_cm":2|"paris":"0-I/.test(k); }), '«paris 2» / «mayo 2» solos: ' + c2.join(' | '));
  } },
  { n: 117, nombre: 'Dictar examen: autocorrecciones, sitio dicho antes o después, cantidad dicha y sin valores por defecto inventados', run: async function (t) {
    await t.normal('colono');
    var r = await t.st(aplica, 'colon ascendente pólipo de 8 mm resecado con asa fría en sigmoides divertículos. pólipo de 5 mm en sigmoides pediculado no perdón sésil. pólipo de 6 mm en el descendente no, perdón, en el ascendente. descendente dos pólipos de 4 mm resecados con asa caliente');
    var x = await t.text(), col = t.block('COLON', x);
    t.ok(/colon ascendente se observa pólipo de 8mm/.test(col) && /DIVERTICULOSIS DE COLON SIGMOIDES/.test(x), 'sitio del pólipo y de los divertículos');
    t.ok(/0-Is/.test(x) && !/0-Ip|pediculad/i.test(x), '«pediculado no perdón sésil» no corrigió');
    t.ok(/pólipo de 6mm/.test(col) && !/descendente se observa pólipo de 6mm/.test(col), '«en el descendente no, perdón, en el ascendente» no corrigió');
    t.ok(/\(2\) pólipos|dos pólipos/i.test(x) && /asa caliente/.test(x) && !/múltiples \(4\)/.test(x), '«dos pólipos… asa caliente»');
    t.ok(!/Pólipo del colon sigmoides|Pólipo del colon ascendente \(#3\)/.test(x), 'frasco de pieza para pólipos sin resección dicha');
    t.ok(!/Paris 0-Is[^\n]*6mm|6mm[^\n]*0-Is/.test(x), 'París por defecto en un pólipo sin morfología dicha');
  } },
  { n: 118, nombre: 'Dictar examen: tras una pausa, la línea sin hallazgo propio sigue al anterior (técnica, corrección, NICE); «dos pólipos / uno… / otro… / ambos…»', run: async function (t) {
    await t.normal('colono');
    var c = await t.st(cards, 'pólipo de 12 mm en transverso\nse reseca con asa caliente\npólipo de 6 mm en descendente\nno, perdón, en el ascendente, sésil nice dos\ndos pólipos\nuno en sigmoides de seis milímetros sésil\notro en recto de cuatro milímetros sésil\nambos con asa fría');
    var pol = c.filter(function (k) { return /:find:col_polipo:/.test(k); });
    t.ok(pol.length === 4 && !c.some(function (k) { return /polipos_mult|:bad:/.test(k); }), 'pólipos duplicados o de más: ' + c.join(' | '));
    t.ok(/"reseccion":"asa caliente"/.test(pol[0]) && /transverso/.test(pol[0]), 'la técnica tras la pausa no siguió al pólipo: ' + pol[0]);
    t.ok(/colon ascendente/.test(pol[1]) && /"nice":"2"/.test(pol[1]) && /"paris":"0-Is"/.test(pol[1]), 'la corrección tras la pausa no cambió el pólipo: ' + pol[1]);
    t.ok(/sigmoides/.test(pol[2]) && /"size":6/.test(pol[2]) && /asa fría/.test(pol[2]) && /"size":4/.test(pol[3]) && /asa fría/.test(pol[3]), '«ambos con asa fría»: ' + pol.slice(2).join(' | '));
    t.ok(pol.every(function (k) { return /^ok:/.test(k); }), 'quedaron por confirmar: ' + pol.join(' | '));
  } },
  { n: 119, nombre: 'Dictar examen: «eda» suelto no aplica la plantilla normal; muletillas no vuelven ámbar; «ureasa… ureasa positiva» y «Sydney… 5 muestras» sin tarjetas de más', run: async function (t) {
    await t.normal('eda');
    var c = await t.st(cards, 'ya a ver eda\neh con erosiones distales los ángeles a\nureasa\nureasa positiva\nbiopsias sydney cinco muestras\n5 muestras');
    t.ok(!c.some(function (k) { return /normal/i.test(k) && /:act:/.test(k); }), '«ya a ver eda» propuso la plantilla normal: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /^ok:find:eso_esofagitis|^ok:find:[a-z_]*:\{"grado":"A"/.test(k); }), 'esofagitis A con muletilla no quedó verde: ' + c.join(' | '));
    t.ok(!c.some(function (k) { return /^bad:/.test(k); }), 'quedó una tarjeta roja de un fragmento completado: ' + c.join(' | '));
    t.ok(c.filter(function (k) { return /:act:/.test(k) && !/ureasa/i.test(k); }).length === 0 && c.filter(function (k) { return /:sydney:/.test(k); }).length === 1, '«5 muestras» hizo otra tarjeta: ' + c.join(' | '));
    var c2 = await t.st(cards, 'eda normal');
    t.ok(c2.some(function (k) { return /:act:/.test(k); }), '«eda normal» explícito dejó de funcionar');
  } },
  { n: 120, nombre: 'Dictar examen: una lesión con muchos descriptores es un solo hallazgo; descriptores dichos aparte van al hallazgo anterior; biopsias sin sitio heredan el del hallazgo', run: async function (t) {
    await t.normal('eda');
    var c = await t.st(cards, 'lesión ulcerada de bordes irregulares de tres centímetros en antro sospechosa de neoplasia\nduodeno atrofia de vellosidades y festoneado de pliegues en segunda porción\nesófago de barrett lengüetas de menos de un centímetro, praga c cero m uno\nestómago con restos alimentarios no se evalúa bien');
    t.ok(c.filter(function (k) { return /les_neo_gastrica_avanzada/.test(k); }).length === 1 && !c.some(function (k) { return /malt|linfoma|esofagica/i.test(k); }) && /"size":30/.test(c.join(' ')), 'lesión sospechosa: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /^ok:find:duo_enteropatia/.test(k); }), 'enteropatía nombrada explícitamente no quedó verde: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /^ok:find:eso_barrett:.*"c":0,"m":1/.test(k); }), 'Barrett C0M1: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /alim_abund|alimentario/i.test(k); }) && !c.some(function (k) { return /^info:neg/.test(k); }), 'restos alimentarios: ' + c.join(' | '));
    await t.normal('colono');
    var c2 = await t.st(cards, 'colitis ulcerosa activa mayo tres hasta ciego\nulceraciones profundas sangrado espontáneo\npólipo de 6 mm en ascendente\nse toman biopsias');
    t.ok(c2.length === 3 && /úlceras profundas/.test(c2[0]) && /sangrado espontáneo/.test(c2[0]), 'descriptores de la CU: ' + c2.join(' | '));
    var r = await t.st(aplica, 'pólipo de 6 mm en ascendente\nse toman biopsias'), x = await t.text();
    t.ok(/Frasco 1: Colon ascendente/.test(x), 'biopsias sin sitio no heredaron el del pólipo: ' + t.block('BIOPSIAS', x));
  } },
  { n: 121, nombre: 'Dictar examen: «se toman biopsias y se tatúa» es tatuaje hecho ahora (no frasco «tatuajenuevo», no tatuaje previo)', run: async function (t) {
    await t.normal('colono');
    var r = await t.st(aplica, 'neoplasia estenosante de 4 cm en sigmoides\nse toman biopsias y se tatúa'), x = await t.text();
    t.ok(!/tatuajenuevo|Y tatuaje/i.test(x) && !/tatuaje previo/i.test(x), 'tatuaje mal interpretado: ' + x.slice(0, 50));
    t.ok(/Frasco 1: Colon sigmoides/.test(x), 'frasco sin el sitio de la lesión: ' + t.block('BIOPSIAS', x));
    var c = await t.st(cards, 'neoplasia estenosante de 4 cm en sigmoides\nse toman biopsias y se tatúa');
    t.ok(/Tatuaje dicho/.test(JSON.stringify(await t.st(function (txt) { return EndoUI.dictexamen.parse(txt).items.map(function (it) { return it.guess || []; }); }, 'neoplasia estenosante de 4 cm en sigmoides\nse toman biopsias y se tatúa'))), 'el tatuaje se perdió: ' + c.join(' | '));
    t.ok(!c.some(function (k) { return /"esten":"no"/.test(k); }), '«estenosante» quedó como «no estenosante»');
  } }
  ,
  { n: 122, nombre: 'Dictar examen: frase cortada por una pausa de Chrome («gastropatía | erosiva», «test de ureasa | no se tomó») no crea otro hallazgo ni se pierde; «llegamos al estómago» no es un hallazgo', run: async function (t) {
    await t.normal('eda');
    var c = await t.st(cards, 'Estómago.\ngastropatía.\nerosiva.\ntest de ureasa.\nno se tomó');
    t.ok(!c.some(function (k) { return /esofagitis/.test(k); }), '«erosiva» suelta se volvió esofagitis: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /^ok:find:est_gastropatia/.test(k) && /eros/.test(k); }), 'gastropatía erosiva no quedó verde: ' + c.join(' | '));
    t.ok(c.some(function (k) { return /^ok:act:Test de ureasa → No realizado/.test(k); }) && !c.some(function (k) { return /^bad:/.test(k); }), '«test de ureasa | no se tomó»: ' + c.join(' | '));
    var c2 = await t.st(cards, 'gastropatía, erosiva');
    t.ok(c2.length === 1 && /^ok:find:est_gastropatia/.test(c2[0]), '«gastropatía, erosiva» (dirigido): ' + c2.join(' | '));
    var c3 = await t.st(cards, 'llegamos al estómago\nir a duodeno');
    t.ok(!c3.some(function (k) { return /:find:/.test(k); }), '«llegamos al estómago» creó un hallazgo: ' + c3.join(' | '));
    var c4 = await t.st(cards, 'erosiva');
    t.ok(!c4.some(function (k) { return /^ok:find/.test(k); }), 'un adjetivo suelto quedó verde: ' + c4.join(' | '));
  } },
  { n: 160, nombre: 'Dictar examen: lo dicho no se repite en bucle aunque el reconocedor repita frases (Safari/Mac), reinicie la lista o las acumule (Android); modo libre y procedimiento', run: async function (t) {
    await t.page.addInitScript(function () {
      localStorage.setItem('endoinforme.v1.dictado', '1'); window.__recs = [];
      function R() { var me = this; window.__recs.push(me); me.start = function () { }; me.stop = function () { setTimeout(function () { if (me.onend) me.onend(); }, 10); }; me.abort = me.stop; }
      window.webkitSpeechRecognition = R; window.SpeechRecognition = R;
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = function () { return Promise.resolve({ getTracks: function () { return [{ stop: function () { } }]; }, getAudioTracks: function () { return []; } }); };
      window.__emit = function (list) { var r = window.__recs[window.__recs.length - 1]; r.onresult({ resultIndex: 0, results: list.map(function (x) { var a = [{ transcript: x[0], confidence: 0.9 }]; a.isFinal = x[1]; return a; }) }); };
    });
    await t.page.reload(); await t.page.waitForTimeout(600);
    var F = 'en el esófago distal erosiones lineales compatibles con esofagitis erosiva';
    var modos = ['nav', 'proc'];
    for (var k = 0; k < modos.length; k++) {
      if (k) { await t.page.reload(); await t.page.waitForTimeout(600); }
      await t.normal('eda');
      await t.st(function () { EndoUI.dictexamen.open(''); });
      await t.page.waitForTimeout(300);
      if (modos[k] === 'proc') { await t.page.click('.dx-mb[data-m="proc"]'); await t.page.waitForTimeout(200); }
      await t.page.waitForTimeout(300);
      for (var i = 0; i < 5; i++) { await t.st(function (a) { var l = []; for (var j = 0; j <= a[1]; j++) l.push([a[0], true]); __emit(l); }, [F, i]); }
      await t.st(function () { __emit([['estómago con eritema en antro', true]]); });
      await t.st(function () { __emit([['estómago con eritema en antro', true]]); });
      await t.st(function () { __emit([['estómago con eritema en antro', true], ['estómago con eritema en antro duodeno normal', true]]); });
      await t.page.waitForTimeout(300);
      var v = await t.st(function () { var ta = document.querySelector('.dx-ta'); var x = ta.value; ta.value = ''; return x; });
      t.ok((v.match(/esofagitis erosiva/g) || []).length === 1, modos[k] + ': la frase se repitió: ' + JSON.stringify(v));
      t.ok((v.match(/eritema en antro/g) || []).length === 1 && /duodeno normal/.test(v), modos[k] + ': reinicio/acumulado mal: ' + JSON.stringify(v));
    }
  } },
];
