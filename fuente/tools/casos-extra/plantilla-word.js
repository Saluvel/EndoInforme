// «Crear plantilla desde mi Word o PDF» (Lucho, 2026-12-23): lectura de archivos dentro de la app, limpieza de datos del
// paciente, espacios por llenar, varias plantillas en un documento y hallazgos solo propuestos. Rango n 290-296.
// Los documentos de tools/formatos/plantillas/ son INVENTADOS (nombres ficticios, RUT 11.111.111-1).
'use strict';
var path = require('path'), fs = require('fs'), DIR = path.join(__dirname, '..', 'formatos', 'plantillas');
var lee = function (t, f) { return t.page.evaluate(async function (a) {
  try { var r = await EndoLeer.leer({ name: a[0], bytes: Uint8Array.from(atob(a[1]), function (c) { return c.charCodeAt(0); }) }), A = EndoPegar.analizar(r.texto, a[0]);
    return { tipo: r.tipo, texto: r.texto, L: A.lista.map(function (x) { return { name: x.name, exam: x.exam, nMed: x.nMed, alta: x.alta, sed: x.sed, secs: x.secs.map(function (s) { return [s.id, s.txt, s.hall.map(function (h) { return h.fid + (h.on ? '!' : ''); })]; }), concl: Object.keys(x.concl).map(function (k) { return x.concl[k].txt; }), guardado: JSON.stringify(EndoPegar.aEstado(x)) }; }) };
  } catch (e) { return { err: e.message, claro: !!e.claro }; }
}, [f, fs.readFileSync(path.join(DIR, f)).toString('base64')]); };
var sinNombre = function (r) { return JSON.stringify(r.L.map(function (x) { return [x.name, x.secs.map(function (s) { return s.slice(0, 2); }), x.concl, x.alta, x.exam]; })); };
module.exports = [
  { n: 290, nombre: 'Plantilla desde Word (.docx y .doc), PDF, OpenOffice y RTF: el mismo resultado', run: async function (t) {
    var b = await lee(t, 'eda-normal.docx'); t.ok(!b.err, 'docx: ' + b.err); if (b.err) return;
    var x = b.L[0]; t.ok(b.L.length === 1 && x.exam === 'eda' && x.name === 'EDA normal', 'nombre o examen: ' + x.name + ' ' + x.exam);
    t.ok(x.secs.map(function (s) { return s[0]; }).join() === 'esofago,estomago,piloro,duodeno', 'secciones: ' + x.secs.map(function (s) { return s[0]; }));
    t.ok(/a ____ cm de la arcada dentaria\. Pinzamiento diafragmático a ____ cm/.test(x.secs[0][1]), 'XX y ..... como espacios: ' + x.secs[0][1]);
    t.ok(/\[continente\/incontinente\]/.test(x.secs[1][1]), 'opciones entre corchetes');
    t.ok(!x.secs.some(function (s) { return s[2].length; }), 'propone hallazgos en una plantilla normal: ' + JSON.stringify(x.secs));
    t.ok(!/Inventado|Fulano|Gastroenterólogo/.test(x.guardado), 'la firma quedó guardada');
    for (var f of ['eda-normal.doc', 'eda-normal.odt', 'eda-normal.rtf', 'eda-normal.pdf']) { var r = await lee(t, f); t.ok(!r.err && sinNombre(r) === sinNombre(b), f + ' distinto del .docx: ' + (r.err || sinNombre(r))); }
  } },
  { n: 291, nombre: 'Informe real como plantilla: fuera nombre, RUT, ficha y fecha; medidas en blanco; hallazgos sin marcar', run: async function (t) {
    for (var f of ['informe-inventado.docx', 'informe-inventado.pdf']) {
      var r = await lee(t, f); t.ok(!r.err, f + ': ' + r.err); if (r.err) return; var x = r.L[0], g = x.guardado, col = x.secs.filter(function (s) { return s[0] === 'colon'; })[0];
      t.ok(!/Zutanita|Ficticia|Perengano|Imaginario|11\.111|123456|2023|2026/i.test(g + x.name), f + ': quedaron datos: ' + g);
      t.ok(/de ____ mm/.test(col[1]) && /mayores de 5 mm/.test(col[1]), f + ': medida del paciente o límite: ' + col[1]);
      t.ok(/en 5 años/.test(x.alta), f + ': el intervalo de control se conserva: ' + x.alta);
      t.ok(col[2].join().indexOf('col_polipo') >= 0 || col[2].length === 2, f + ': no propuso pólipo y divertículos: ' + col[2]);
      t.ok(!/!/.test(JSON.stringify(x.secs)) && !/"fid"/.test(g), f + ': un hallazgo quedó marcado solo');
      t.ok(/"ovHall":true/.test(g), f + ': el texto con hallazgo no se avisa');
    }
  } },
  { n: 292, nombre: 'Un documento con cuatro plantillas; títulos sin dos puntos; tablas con lista y campo vacío', run: async function (t) {
    for (var f of ['varias.docx', 'varias.pdf']) { var r = await lee(t, f); t.ok(!r.err && r.L.map(function (x) { return x.name + '/' + x.exam + '/' + x.secs.length; }).join(' | ') === 'EDA normal/eda/3 | Gastropatía eritematosa/eda/3 | Esofagitis erosiva/eda/3 | Colonoscopia normal/colono/3', f + ': ' + (r.err || r.L.map(function (x) { return x.name + '/' + x.exam + '/' + x.secs.length; }).join(' | '))); }
    var d = await lee(t, 'formulario.docx'); t.ok(!d.err && /Unión escamocolumnar \[regular\/irregular\] a ____ cm\./.test(d.L[0].secs[0][1]), 'formulario: ' + (d.err || d.L[0].secs[0][1]));
    var s = await t.st(function () { var T = 'ESÓFAGO: normal.\nESTÓMAGO: normal.\nCONCLUSIÓN: EDA normal.\n\nCOLON: normal.\nRECTO: normal.\nCONCLUSIÓN: colonoscopia normal.'; var a = EndoPegar.analizar(T, ''), b = EndoPegar.analizar(T, '', { separar: true }); return [a.lista.map(function (x) { return x.exam; }).join(), a.separable, b.lista.map(function (x) { return x.exam; }).join()]; });
    t.ok(s.join('|') === 'ambos|true|eda,colono', 'EDA y colonoscopia juntas o separadas: ' + s.join('|'));
  } },
  { n: 293, nombre: 'Lo que no se puede leer se dice claro: escaneo, archivo roto, otro tipo', run: async function (t) {
    var e = await lee(t, 'escaneo.pdf'); t.ok(e.claro && /escaneo/.test(e.err), 'escaneo: ' + JSON.stringify(e).slice(0, 200));
    var r = await t.page.evaluate(async function (L) {
      var out = [], go = async function (n, b) { try { var r = await EndoLeer.leer({ name: n, bytes: b }); out.push(n + ' ok ' + r.texto.length); } catch (e) { out.push(n + (e.claro ? ' claro' : ' CRUDO ' + e.message)); } };
      for (var x of L) { var u = Uint8Array.from(atob(x[1]), function (c) { return c.charCodeAt(0); }); await go(x[0] + ' mitad', u.slice(0, u.length >> 1)); var v = u.slice(); for (var i = 600; i < v.length; i += 97) v[i] = (v[i] * 7 + i) & 255; await go(x[0] + ' dañado', v); }
      await go('foto', new Uint8Array([255, 216, 255, 224, 0, 16])); await go('vacío', new Uint8Array(0)); return out;
    }, ['eda-normal.docx', 'eda-normal.doc', 'eda-normal.pdf', 'eda-normal.odt', 'eda-normal.rtf'].map(function (f) { return [f, fs.readFileSync(path.join(DIR, f)).toString('base64')]; }));
    t.ok(!r.some(function (x) { return /CRUDO/.test(x); }), r.join(' · ')); t.ok(/foto claro/.test(r.join()) && /vacío claro/.test(r.join()), r.join(' · '));
  } },
  { n: 294, nombre: 'Medidas, espacios, negaciones y nombres: reglas de texto', run: async function (t) {
    var r = await t.st(function () { var P = EndoPegar, m = function (s) { return P.medidas(s).t; }; return {
      a: m('Línea Z a 38 cm. Boston 3+3+3 = 9 puntos. Pólipo de 6 x 4 mm. Praga C2M4. Toronto 12.'), b: m('Sin pólipos mayores de 5 mm. Hernia menor de 2 cm.'),
      c: P.espacios('a __ cm, a ...... cm, a XX cm, {{hallazgo}}, <lugar>, ( )'), d: P.anormal('No se observan erosiones, várices ni estenosis. Sin hernia ni úlceras. Mucosa normal. Pliegues que se aplanan bien'),
      e: P.anormal('Sin úlceras. Se observa pólipo en antro. No hay várices, pero con hernia hiatal').length, f: P.sospechas('Se compara con examen de Juana Inventada Soto. Esofagitis Los Ángeles A, Kimura Takemoto C1'), g: P.sospechas('Régimen liviano. Control con Médico Tratante. Unión en Tercio Inferior'),
      h: P.limpiar('RECOMENDACIONES: si hay sangrado llamar al 226183000.').texto }; });
    t.ok(r.a === 'Línea Z a ____ cm. Boston ____. Pólipo de ____ mm. Praga ____. Toronto ____.', 'medidas: ' + r.a); t.ok(r.b === 'Sin pólipos mayores de 5 mm. Hernia menor de 2 cm.', 'límites: ' + r.b);
    t.ok(r.c === 'a ____ cm, a ____ cm, a ____ cm, [hallazgo], [lugar], ____', 'espacios: ' + r.c); t.ok(!r.d.length, 'negado leído como hallazgo: ' + r.d); t.ok(r.e === 2, 'hallazgos afirmados: ' + r.e);
    t.ok(r.f.length === 1 && /Juana/.test(r.f[0]), 'nombre sin avisar: ' + r.f); t.ok(!r.g.length, 'falso nombre: ' + r.g); t.ok(/226183000/.test(r.h), 'borró el teléfono de la clínica: ' + r.h);
  } },
  { n: 295, nombre: 'De punta a punta: elegir el archivo, revisar, guardar y usar; la app pide los espacios y al llenarlos queda listo', run: async function (t) {
    var p = t.page; await p.locator('.pghome').first().click(); await p.setInputFiles('.pgbox input[type=file]', path.join(DIR, 'eda-normal.docx')); await p.locator('.pgname').waitFor();
    t.ok((await p.locator('.pgname').inputValue()) === 'EDA normal', 'nombre propuesto'); await p.getByText('Guardar y usar').click(); await p.waitForTimeout(300);
    var falta = function () { return p.evaluate(function () { return EndoUI.hoja.qualityItems().filter(function (x) { return !x.ok && x.empty; }).map(function (x) { return x.label; }).join('|'); }); };
    var q = await falta(); t.ok(/Esófago: 2 espacios/.test(q) && /Estómago: 1 espacio/.test(q), 'no pide los espacios: ' + q);
    var e = p.locator('#sec-esofago .hue input'); await e.nth(0).fill('38'); await e.nth(0).press('Enter'); await p.locator('#sec-esofago .hue input').first().fill('40'); await p.locator('#sec-esofago .hue input').first().press('Enter');
    await p.locator('#sec-estomago .hue .chip').first().click(); await p.waitForTimeout(200);
    q = await falta(); t.ok(!/espacio/.test(q), 'siguen pendientes: ' + q); t.exam = 'eda'; var x = await p.evaluate(function () { return EndoUI.toText(); });
    t.must(/Línea Z regular a 38 ?cm de la arcada dentaria\. Pinzamiento diafragmático a 40 ?cm/, 'texto con los datos', x); t.must(/cardias continente/, 'opción elegida', x); t.mustNot(/____|\[/, 'espacio sin llenar', x);
    var n = await p.evaluate(function () { return JSON.parse(localStorage.getItem('endoinforme.v1.templates')).filter(function (y) { return /____/.test(JSON.stringify(y.state)); }).length; }); t.ok(n === 1, 'la plantilla guardada perdió sus espacios');
  } },
  { n: 296, nombre: 'Hallazgo marcado en la revisión: lo redacta la app, pide el tamaño y no arrastra la conclusión del documento; un nombre sin revisar no deja guardar', run: async function (t) {
    var p = t.page; await p.evaluate(function () { EndoUI.loadNormal('eda'); EndoUI.rapido.patient; }); var antes = await p.evaluate(function () { return JSON.stringify(EndoUI.state()); });
    await p.evaluate(function () { EndoPegar.open(); }); await p.setInputFiles('.pgbox input[type=file]', path.join(DIR, 'informe-inventado.docx')); await p.locator('.pghall').first().waitFor();
    t.ok((await p.evaluate(function () { return JSON.stringify(EndoUI.state()); })) === antes, 'leer el documento tocó el informe abierto');
    t.ok((await p.locator('.pghall input:checked').count()) === 0, 'algo venía marcado'); await p.locator('.pghall input').first().check();
    t.ok(/Recto/.test(await p.locator('.pgat').last().textContent()), 'no avisa lo que faltará en la conclusión');
    var ta = p.locator('.pgtx').first(), v = await ta.inputValue(); await ta.fill(v + ' Acompaña Juana Inventada Soto.'); t.ok(await p.getByText('Guardar y usar').isDisabled(), 'deja guardar con un posible nombre'); await ta.fill(v);
    await p.getByText('Guardar y usar').click(); await p.waitForTimeout(300); var r = await p.evaluate(function () { return { x: EndoUI.toText(), q: EndoUI.hoja.qualityItems().filter(function (x) { return !x.ok; }).map(function (x) { return x.label; }).join('|') }; });
    t.must(/PÓLIPO/, 'conclusión de la app', r.x); t.mustNot(/DIVERTICULOSIS DE SIGMOIDES|6 ?mm/, 'conclusión o tamaño del paciente anterior', r.x); t.ok(/tamaño/i.test(r.q) && /Recto[^|]*describe un hallazgo/.test(r.q), 'pendientes: ' + r.q);
  } }
];
