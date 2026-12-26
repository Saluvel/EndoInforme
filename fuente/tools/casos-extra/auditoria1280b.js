// Fallas de la primera ronda de auditoría de la v1.2.80 (textos inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); };
var COL = 'COLONOSCOPIA\nPreparación: Boston 9. Se avanza hasta el ciego.\n', FC = '\nRecto: mucosa normal.\n', EDA = 'ENDOSCOPIA DIGESTIVA ALTA\n', NORMAL = /SIN HALLAZGOS PATOL|DENTRO DE LÍMITES NORMALES/;
// [texto, lo que tiene que decir la hoja o lo que se pregunta, lo que no puede decir, ¿puede quedar normal?]
var LEE = [
  [EDA + 'Esófago: normal.\nEstómago: normal.\nDuodeno: duodenopatía eritematosa leve.\nConclusión: duodenopatía.', /duoden/i, /estómago[^.\n]*eritematos/i, 0],
  [EDA + 'Esófago: Barrett C2M4 con lengüetas.\nEstómago: normal.\nDuodeno: normal.\nConclusión: esófago de Barrett C2M4.', /C2 ?M4/i, /0-II|lesión superficial/i, 0],
  [EDA + 'Esófago: várices grandes, se colocan 5 bandas.\nEstómago: normal.\nDuodeno: normal.', /5 bandas/i, /[^5\d][2-46-9] bandas/i, 0],
  [EDA + 'Esófago: normal.\nEstómago: compresión extrínseca en cuerpo.\nDuodeno: normal.', /compresi[oó]n/i, /endometriosis/i, 0],
  [EDA + 'Esófago: normal.\nEstómago: bezoar en cuerpo.\nDuodeno: normal.', /bezoar/i, /12 ?cm|restos alimentarios escasos/i, 0],
  [COL + 'Colon: normal.' + FC + 'Conclusión: cáncer de colon.', /c[áa]ncer|neopl/i, /x{9}/, 0],
  [COL + 'Resto de colon: normal.' + FC, /ciego/i, /hem[áa]tic|sangre/i, 1],
  ['COLONOSCOPIA\nSe avanza hasta ángulo hepático, no siendo posible progresar.\nColon: sin lesiones.\nRecto: normal.', /ángulo hepático/i, /neopl|tumor|hasta (?:el )?ciego/i, 1],
  ['COLONOSCOPIA\nExamen incompleto, hasta colon transverso por mala preparación.\nColon: sin lesiones.\nRecto: normal.', /HASTA COLON TRANSVERSO, POR PREPARACIÓN INADECUADA/, /hasta (?:el )?ciego/i, 1],
  [COL + 'Colon: sin pólipos, divertículos ni angiectasias.' + FC, /colon/i, /pólipo de|diverticulosis|angiectasia de/i, 1],
  [COL + 'Colon: pólipo sésil de 8mm en sigmoides, no se usa clip.' + FC, /8mm/, /1 (?:hemo)?clip|un (?:hemo)?clip/i, 0],
  [COL + 'Colon: antecedente de cáncer de colon operado en 2015. Mucosa normal.' + FC, /colon/i, /2015 ?mm|lesión de aspecto neoplásico/i, 1],
  [COL + 'Colon: normal.\nRecto: lesión vegetante a 8 cm del margen anal de 4 cm.\nConclusión: neoplasia de recto.', /8 ?cm del margen anal/i, /8 ?cm de (?:di[áa]metro|tama)/i, 0]
];
module.exports = [
  { n: 428, nombre: 'Traer mi informe: lo que halló la auditoría (órganos parecidos, bandas, clips negados, exámenes incompletos, antecedentes) no se esconde ni se inventa', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return (y.mal ? '!! ' : '') + y.t; }).join(' ¦ '); R.resto.filter(function (y) { return y.mal; }).forEach(function (y) { p.nota(y); }); EndoUI.mapa.renderAll(); var tx = EndoUI.toText(); p.cierra(); return { q: q, x: tx }; }); }, LEE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = LEE[i], n = '«' + l[0].split('\n').slice(1).join(' ').slice(0, 90) + '»: '; t.ok(l[1].test(o.x + '\n' + o.q), n + 'falta ' + l[1] + ' · ' + o.x.slice(0, 700)); t.ok(!l[2].test(o.x), n + 'sobra ' + l[2] + ' → ' + (o.x.match(l[2]) || [''])[0]); if (!l[3]) t.ok(!NORMAL.test(o.x), n + 'la conclusión quedó normal'); });
  } },
  { n: 429, nombre: 'Informe estacionado: deshacer no pierde el que se dejó, la sedación pasa a «ambos», el quinto avisa, y los frascos siguen el orden de los pólipos', run: async function (t) {
    await SININTRO(t); var p = t.page; await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro', size: 9, forrest: 'III' }); await p.waitForTimeout(400); await t.st(function () { EndoUI.loadNormal('colono'); }); await p.waitForTimeout(400); await t.add('colon', 'col_polipo', { loc: 'ciego', size: 6 }); await p.waitForTimeout(700);
    await t.st(function () { EndoUI.est.retoma(EndoUI.est.lista()[0].s._rid); document.activeElement && document.activeElement.blur(); }); await p.waitForTimeout(500); for (var i = 0; i < 6 && await t.st(function () { return EndoUI.state().exam; }) === 'eda'; i++) { await p.keyboard.press('Control+z'); await p.waitForTimeout(200); }
    var todo = await t.st(function () { return EndoUI.toText() + '\n=====\n' + EndoUI.est.lista().map(function (y) { return JSON.stringify(y.s); }).join('\n'); }); t.ok(/9mm|"size":"?9/.test(todo), 'deshacer perdió la úlcera'); t.ok(/"size":"?6|6mm/.test(todo), 'deshacer perdió el pólipo del otro informe');
    await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 12, reseccion: 'asa fría', recuperado: 'Sí' }); await t.add('colon', 'col_polipo', { loc: 'ciego', size: 4, reseccion: 'asa fría', recuperado: 'Sí' }); await p.waitForTimeout(300);
    var x = await t.text(), a = (x.match(/En el ciego[^\n]*?\(#(\d)\)/i) || [])[1], b = (x.match(/En colon sigmoides[^\n]*?\(#(\d)\)/i) || [])[1], fr = t.block('BIOPSIAS'); if (a && b) t.ok(+a !== +b, 'dos pólipos con el mismo número'); t.ok(!fr || !a || new RegExp('Frasco ' + a + ':[^\\n]*ciego', 'i').test(fr), 'el frasco ' + a + ' no es el del ciego: ' + fr);
  } }
];
