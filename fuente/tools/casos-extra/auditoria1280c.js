// Fallas de la segunda ronda de auditoría de la v1.2.80 (textos y nombres inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); };
var COL = 'COLONOSCOPIA\nPreparación: Boston 9. Se avanza hasta el ciego.\n', FC = '\nRecto: mucosa normal.\n', EDA = 'ENDOSCOPIA DIGESTIVA ALTA\n';
// [texto, lo que tiene que decir la hoja o lo que se pregunta, lo que la hoja no puede decir]
var LEE = [
  [EDA + 'Esófago: normal.\nEstómago: úlcera en antro, se inyecta adrenalina 8 cc.\nDuodeno: normal.', /adrenalina/i, /úlcera[^.]*de 8 ?mm/i],
  [EDA + 'Esófago: normal.\nEstómago: gastropatía.\nDuodeno: normal.', /gastropat[ií]a/i, /eritematosa|erosiva|atr[óo]fic|nodular/i],
  ['EDA\nEsófago: normal.\nEstómago: normal.\nDuodeno: normal.\n\nCOLONOSCOPIA\nPreparación Boston 9, hasta ciego.\nColon: pólipo de 7 mm en transverso.\nRecto: normal.', /7mm/, /x{9}/],
  ['COLONOSCOPIA\nPreparación: regular.\nNo se logra progresar más allá del ángulo esplénico.\nColon: sin lesiones.\nRecto: normal.', /esplénico/i, /hasta (?:el )?ciego|resecci/i],
  [EDA + 'Esófago: normal.\nEstómago: normal, distiende bien.\nDuodeno: normal.', /est[óo]mago/i, /no distiende/i],
  [EDA + 'Esófago: normal.\nEstómago: lesión tatuada con tinta china.\nDuodeno: normal.', /tinta china/i, /x{9}/],
  [COL + 'Colon: normal.\nRecto: plicoma centinela.', /centinela/i, /x{9}/],
  [EDA + 'Esófago normal. Estómago y duodeno no evaluados por intolerancia.', /no (?:evaluad|explorad|se explor)/i, /mucosa duodenal[^.]*normal/i],
  [EDA + 'Se progresa hasta segunda porción. Midazolam 3 mg.\nEsófago: hernia hiatal de 4 cm.\nEstómago: normal.\nDuodeno: normal.', /4cm/, /hernia[^.]*3 ?mg|x{9}/],
  ['Edad: 60. Úlcera gástrica de 8 mm en antro. Esófago y duodeno normales.', /[úu]lcera g[áa]strica de 8 ?mm/i, /LÍMITES NORMALES/],
  ['Sexo: F, Edad 45, colonoscopia hasta ciego, pólipo de 6 mm en sigmoides.', /6mm/, /SIN HALLAZGOS/],
  ['Médico tratante: Dr. Evaristo Lloncón. Colonoscopia hasta ciego. Pólipo de 6 mm en sigmoides.', /6mm/, /SIN HALLAZGOS|LÍMITES NORMALES|llonc/i],
  ['EDA\nEsófago: desde los 28 cm hasta los 34 cm de la arcada dentaria lesión vegetante no franqueable.\nEstómago y duodeno no evaluados.', /28 ?cm[^.]*34 ?cm/, /mucosa duodenal[^.]*normal/i],
  ['EDA\nEsófago normal. Úlcera de 9 mm en antro, de base limpia. Duodeno normal.', /base limpia|Forrest III/i, /x{9}/],
  ['COLONOSCOPIA\nBajo sedación con propofol 120 mg. Hasta ciego. Preparación deficiente.\nColon y recto normales.', /deficiente|inadecuada/i, /anestesi[óo]log/i]
];
// nombres inventados en los formatos con que suelen venir
var NOM = ['Paciente: Filomena Quintral Rapimán', 'FILOMENA QUINTRAL RAPIMÁN, 66 años, RUT 1.111.111-1', 'Nombre | Filomena Quintral | Edad | 66', 'EDA de FILOMENA QUINTRAL', 'Pcte: Filomena Quintral\nDr: Evaristo Lloncón', 'filomena quintral rut 1.111.111-1', 'Atte. Dr. Evaristo Lloncón (Cesfam Los Aromos)', 'Nombre: Quintral, Filomena. Edad: 66', 'Paciente: filomena quintral rapimán, 66 años, diabética.', 'DR. EVARISTO LLONCON\nCIRUJANO DIGESTIVO', 'Enfermera: Filomena Quintral, pabellón 3'];
module.exports = [
  { n: 430, nombre: 'Traer mi informe: lo que halló la segunda ronda (volúmenes, gastropatía a secas, dos informes, exámenes incompletos, palabras sin campo) no se inventa ni se pierde', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return (y.mal ? '!! ' : '') + y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var solo = EndoUI.toText(); R.resto.filter(function (y) { return y.mal; }).forEach(function (y) { p.nota(y); }); EndoUI.mapa.renderAll(); var tx = EndoUI.toText(); p.cierra(); return { q: q, s: solo, x: tx }; }); }, LEE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = LEE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 110) + '»: '; t.ok(l[1].test(o.x + '\n' + o.q), n + 'falta ' + l[1] + ' · ' + o.x.slice(0, 700)); t.ok(!l[2].test(o.s), n + 'sobra ' + l[2] + ' → ' + (o.s.match(l[2]) || [''])[0]); });
  } },
  { n: 431, nombre: 'Traer mi informe: el nombre del paciente y de los médicos no entra al informe, venga como venga', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (c) { var x = c + '\nENDOSCOPIA DIGESTIVA ALTA\nEsófago: normal.\nEstómago: úlcera de 8 mm en antro.\nDuodeno: normal.'; EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)); R.resto.forEach(function (y) { p.nota(y); }); EndoUI.mapa.renderAll(); var tx = EndoUI.toText() + JSON.stringify(EndoUI.state()); p.cierra(); return tx; }); }, NOM);
    r.forEach(function (x, i) { t.ok(!/filomena|quintral|rapim|evaristo|llonc|1\.111\.111/i.test(x), 'pasó un nombre con «' + NOM[i].replace(/\n/g, ' ') + '»'); t.ok(/8mm/.test(x), 'se perdió la úlcera con «' + NOM[i].replace(/\n/g, ' ') + '»'); });
  } },
  { n: 432, nombre: 'Traer un segundo informe no bota el primero que ya se había seguido trabajando', run: async function (t) {
    await SININTRO(t); var p = t.page, trae = async function (x) { await t.st(function () { EndoUI.primer.abre(); }); await p.waitForTimeout(300); await p.fill('.prta', x); await p.click('.prim .prac .btn.primary'); await p.waitForTimeout(2500); await p.keyboard.press('Escape'); await p.waitForTimeout(500); };
    await trae('Colonoscopia. Boston 9, hasta el ciego. En colon ascendente se observa pólipo de 6 mm.\nCONCLUSIÓN: Pólipo de colon ascendente.'); await t.st(function () { EndoUI.state().sections.recto.note = 'Agregado a mano.'; EndoUI.rapido.renderAll(); }); await p.waitForTimeout(400);
    await trae('Endoscopia digestiva alta. Esófago normal. Estómago con úlcera de 9 mm en antro. Duodeno normal.\nCONCLUSIÓN: Úlcera gástrica.'); var todo = await t.st(function () { return EndoUI.toText() + '\n' + EndoUI.est.lista().map(function (y) { return JSON.stringify(y.s); }).join('\n'); }); t.ok(/Agregado a mano/.test(todo), 'el primer informe se perdió al traer el segundo'); t.ok(/9mm|"size":"?9/.test(todo), 'el segundo no entró');
  } },
  { n: 433, nombre: 'Tablero de pólipos: moverlo hacia el lado cambia el segmento y no los milímetros, ni agarrado fuera del centro', run: async function (t) {
    await SININTRO(t); var p = t.page, med = ['4,5', '25', '12', '60'];
    for (var i = 0; i < med.length; i++) {
      await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: med[i] }); await t.st(function () { EndoUI.tablero.abre('colon', 'col_polipo'); }); await p.waitForTimeout(1300);
      var a = await p.locator('.tbpol').first().evaluate(function (e) { var m = new DOMMatrix(getComputedStyle(e).transform), r = e.offsetParent.getBoundingClientRect(); return [r.left + m.e, r.top + m.f]; }), r = await p.locator('.tbtab').boundingBox(), x = r.x + 5.5 * r.width / 8, d = i % 2 ? 5 : -5;
      await p.mouse.move(a[0], a[1] + d); await p.mouse.down(); await p.mouse.move((a[0] + x) / 2, a[1] + d, { steps: 5 }); await p.mouse.move(x, a[1] + d, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400);
      var v = await t.st(function () { var f = EndoUI.state().sections.colon.findings.concat(EndoUI.state().sections.recto.findings).filter(function (y) { return y.fid === 'col_polipo'; })[0]; return [f.v.loc, String(f.v.size)]; }); t.ok(v[0] !== 'colon sigmoides', med[i] + 'mm: no cambió de segmento'); t.ok(v[1].replace('.', ',') === med[i], med[i] + 'mm pasó a ' + v[1]); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
  } },
  { n: 434, nombre: 'Modo sala: «No los exploré» no describe como normal lo que no se vio, aunque el órgano tenga un hallazgo', run: async function (t) {
    await SININTRO(t); var p = t.page, cl = async function (s) { var ok = await t.st(function (s) { var b = [].filter.call(document.querySelectorAll('.sala button'), function (b) { return b.textContent.trim() === s && b.offsetParent; })[0]; if (b) b.click(); return !!b; }, s); await p.waitForTimeout(250); return ok; };
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro', size: 9 }); await t.st(function () { EndoUI.sala.open(); }); await p.waitForTimeout(500); var L = ['eso_sup', 'eso_med', 'cuerpo', 'antro']; for (var i = 0; i < L.length; i++) { await t.st(function (x) { document.querySelector('.satrk [data-s=' + x + ']').click(); }, L[i]); await p.waitForTimeout(40); }
    t.ok(await cl('Terminar examen'), 'sin «Terminar examen»'); t.ok(await cl('No los exploré'), 'sin «No los exploré»'); await cl('Revisar el informe'); var x = await t.text(), est = (x.match(/ESTÓMAGO:[^]*?(?=\n\n|DUODENO)/) || [''])[0];
    t.ok(/9mm/.test(est), 'se perdió la úlcera: ' + est); t.ok(!/fondo[^.]*(?:normal|conservad)/i.test(est), 'describe normal el fondo que no se exploró: ' + est); t.ok(!/bulbo[^.]*(?:normal|conservad)/i.test(x), 'describe normal el bulbo que no se exploró');
  } },
  { n: 435, nombre: 'Sedación en «ambos»: si se cambia en uno de los exámenes, vale lo último que escribió', run: async function (t) {
    await SININTRO(t); var r = await t.st(function () { var btn = function (x) { document.querySelector('.seg [data-ex="' + x + '"]').click(); }, sed = function () { return (EndoUI.toText().match(/midazolam[^.,\n]*/i) || ['-'])[0]; }, o = []; EndoUI.rapido.newReport('ambos'); var s = function () { return EndoUI.state(); }; s().sections.eda_datos.v.midazolam_mg = '3'; (s()._qc = s()._qc || {})['eda_datos|midazolam_mg'] = 1; EndoUI.rapido.renderAll(); o.push(sed()); btn('colono'); o.push(sed()); s().sections.col_datos.v.midaz = '5'; (s()._qc = s()._qc || {})['col_datos|midaz'] = 1; EndoUI.rapido.renderAll(); btn('ambos'); o.push(sed()); btn('eda'); o.push(sed()); return o; });
    t.ok(/3/.test(r[0]) && /3/.test(r[1]), 'se perdió la dosis al cambiar de examen: ' + r); t.ok(/5/.test(r[2]) && /5/.test(r[3]), 'volvió la dosis vieja: ' + r);
    var g = await t.st(function () { EndoUI.rapido.newReport('ambos'); document.querySelector('.seg [data-ex="eda"]').click(); return EndoUI.toText(); }); t.ok(!/lidocaína gel/i.test(g), 'la lidocaína gel de la colonoscopia quedó en la EDA sola');
  } }
];
