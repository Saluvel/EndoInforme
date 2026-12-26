// Las diez fallas que encontró la revisión de la v1.2.78 (Lucho, 2026-12-26: «corregir todas las fallas»)
'use strict';
var busca = function (L) { var P = EndoUI.rapido.resolver({}); return L.map(function (q) { var r = P.resolve(q)[0]; return r ? r.label + ' ' + JSON.stringify((r.pv && r.pv.vals) || {}) : ''; }); };
var dictaYaplica = function (a) { EndoUI.loadNormal(a[0]); var it = EndoUI.dictexamen.parse(a[1], a[0]); EndoUI.dictexamen.apply(it.map ? it : it.items, {}); return EndoUI.state().sections.col_datos.v; };
var falta = function () { return EndoUI.hoja.qualityItems().filter(function (x) { return !x.ok; }).map(function (x) { return (x.empty ? 'FALTA ' : 'CONF ') + x.label; }).join('|'); };
module.exports = [
  { n: 391, nombre: 'Buscador: «subepitelial cuerpo 20mm» no trae un TNE; París se entiende sin el cero (ip, iia)', run: async function (t) {
    await t.normal('eda'); var a = await t.st(busca, ['subepitelial cuerpo 20mm', 'subepitelial antro 15mm', 'subepitelial 20mm']);
    a.forEach(function (x) { t.ok(/^Lesión subepitelial/i.test(x) && !/neuroendocrin|TNE/i.test(x), 'subepitelial: ' + x); }); t.ok(/20/.test(a[0]), 'sin los 20mm: ' + a[0]);
    await t.normal('colono'); var c = await t.st(busca, ['polipo 8 sigmoides ip', 'polipo 4 ascendente iia', 'polipo sesil 5 sigmoides']);
    t.ok(/"0-Ip"/.test(c[0]) && /sigmoides/.test(c[0]), 'ip: ' + c[0]); t.ok(/"0-IIa"/.test(c[1]) && /ascendente/.test(c[1]), 'iia: ' + c[1]); t.ok(!/"0-Ip"/.test(c[2]), '«pólipo» no es «ip»: ' + c[2]);
  } },
  { n: 392, nombre: 'Dictar examen: «preparación regular» deja Boston por llenar y «hasta el ciego/transverso» llena el alcance', run: async function (t) {
    var v = await t.st(dictaYaplica, ['colono', 'Preparación regular. Se introduce colonoscopio hasta el ciego.']);
    t.ok(!v.bost_d && !v.bost_t && !v.bost_i, 'Boston inventado: ' + [v.bost_d, v.bost_t, v.bost_i]); t.ok(v.alcance === 'ciego', 'alcance: ' + v.alcance);
    t.ok(/FALTA Preparación \(Boston\)/.test(await t.st(falta)), 'Boston debe pedirse'); t.mustNot(/3\+3\+3|= 9/, 'Boston 9 sin dictarlo', await t.text());
    v = await t.st(dictaYaplica, ['colono', 'Se introduce colonoscopio hasta el colon transverso']); t.ok(v.alcance === 'incompleto' && v.hasta === 'colon transverso', 'incompleto: ' + v.alcance + ' ' + v.hasta);
    v = await t.st(dictaYaplica, ['colono', 'Preparación inadecuada, Boston 1 1 2']); t.ok([v.bost_d, v.bost_t, v.bost_i].join('') === '112', 'Boston dictado: ' + [v.bost_d, v.bost_t, v.bost_i]);
  } },
  { n: 393, nombre: 'Clips, bandas y volúmenes: nunca vienen puestos y se piden antes de copiar', run: async function (t) {
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { forrest: 'IIa', tx: ['adrenalina', 'clips'] });
    var x = await t.text(); t.mustNot(/\b(1|2|dos|un) (hemo)?clip/i, 'n.º de clips supuesto', x); var q = await t.st(falta); t.ok(/FALTA [^|]*Nº de hemoclips/.test(q) && /FALTA [^|]*Volumen de adrenalina/.test(q), 'no pide clips y volumen: ' + q);
    await t.setF('estomago', 'hem_ulcera', { clips_n: 3, adr_ml: 8 }); q = await t.st(falta); t.ok(!/hemoclips|Volumen de adrenalina/i.test(q), 'sigue pidiendo: ' + q);
    await t.normal('eda'); await t.add('esofago', 'hem_varices_eso', { txv: ['ligadura'] }); t.mustNot(/\b(6|seis) bandas/i, 'bandas supuestas', await t.text()); t.ok(/FALTA [^|]*Nº de bandas/.test(await t.st(falta)), 'no pide las bandas');
  } },
  { n: 394, nombre: 'Modo sala: al terminar, lo no marcado no sale normal sin preguntar', run: async function (t) {
    var p = t.page, fin = async function (ex, L) { await t.st(function (a) { EndoUI.sala.open(a[0]); }, [ex]); await p.waitForTimeout(150); for (var i = 0; i < L.length; i++) await t.st(function (s) { EndoUI.sala.go(s); }, L[i]); await p.locator('.sahd .btn', { hasText: 'Terminar examen' }).click(); await p.waitForSelector('.sadone'); };
    await fin('eda', ['eso_sup', 'eso_med']); t.ok(/sin marcar/i.test(await p.locator('.sadone').innerText()), 'no dice qué quedó sin marcar');
    await p.locator('.sasin .btn', { hasText: 'No los exploré' }).click(); await p.locator('.sadone .btn', { hasText: 'Revisar el informe' }).click(); await p.waitForTimeout(150);
    t.must(/examen incompleto/i, 'debe decir que quedó incompleto', await t.text()); t.mustNot(/bulbo y segunda porción duodenal de aspecto normal/i, 'duodeno normal sin explorarlo', t.last);
    await fin('colono', ['recto', 'sigma']); await p.locator('.sadone .btn', { hasText: 'Revisar el informe' }).click(); await p.waitForTimeout(150);
    t.ok(/CONF [^|]*(sin marcar|explor|vis)/i.test(await t.st(falta)) || /FALTA [^|]*alcance/i.test(await t.st(falta)), 'sin responder, debe quedar por confirmar: ' + await t.st(falta));
  } },
  { n: 395, nombre: 'Empezar otro informe no borra el que estaba a medias: queda en Inicio y vuelve con paciente y hallazgos', run: async function (t) {
    var p = t.page; await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6 }); await p.locator('#memb input[aria-label="Paciente"]').fill('Paciente Uno'); await p.waitForTimeout(80);
    await t.st(function () { EndoUI.showHome(); }); await p.waitForTimeout(250); await p.locator('#home .hnorm[data-normal="eda"]').click(); await p.waitForTimeout(250);
    t.ok(/Colonoscopia/.test(await p.locator('.mesa').innerText()), 'no quedó en la franja de estacionados'); t.ok(await t.st(function () { return EndoUI.state().exam === 'eda' && !EndoUI.patient().nombre; }), 'el nuevo no parte limpio');
    t.ok(await t.st(function () { for (var i = 0, s = ''; i < localStorage.length; i++) s += localStorage.getItem(localStorage.key(i)); return s.indexOf('Paciente Uno') < 0; }), 'el nombre del paciente quedó guardado en el equipo');
    await t.st(function () { EndoUI.showHome(); }); await p.waitForTimeout(250); t.ok(/Colonoscopia a medias/.test(await p.locator('#home .hest').innerText()), 'no está en Inicio');
    await p.locator('#home .hest').click(); await p.waitForTimeout(250); var s = await t.st(function () { var e = EndoUI.state(); return [e.exam, (e.sections.colon.findings[0] || { v: {} }).v.size, EndoUI.patient().nombre].join('|'); });
    t.ok(s === 'colono|6|Paciente Uno', 'no volvió completo: ' + s); t.must(/pólipo/i, 'pólipo', await t.text());
    // sin tocar nada no se guarda: no llenar Inicio de informes vacíos
    await t.st(function () { EndoUI.loadNormal('eda'); EndoUI.loadNormal('colono'); EndoUI.loadNormal('eda'); EndoUI.showHome(); }); await p.waitForTimeout(250); t.ok(await p.locator('#home .hest').count() === 1, 'guardó normales sin tocar: ' + await p.locator('#home .hest').count());
  } },
  { n: 396, nombre: 'Mapa de la hoja: Kimura, EGGIM y la extensión de la colitis se ven como tramo; el número cae dentro', run: async function (t) {
    var p = t.page; await t.normal('eda'); await p.waitForTimeout(150); t.ok(/Sin hallazgos marcados/.test(await p.locator('#paper .mapl').innerText()) && await p.locator('#paper .mapfig .lvk').count() === 0, 'normal: el dibujo va limpio');
    await t.setV('estomago', { kimura: 'O-2', eggim_on: true, eg_ame: '2', eg_ama: '1', eg_inc: '0', eg_cme: '1', eg_cma: '0' }); await p.waitForTimeout(150);
    var l = await p.locator('#paper .mapl').innerText(); t.ok(!/Sin hallazgos/.test(l) && /Kimura-Takemoto O-2/.test(l) && /EGGIM 4\/10/.test(l), 'leyenda: ' + l);
    t.ok(await p.locator('#paper .mapfig .lvk').count() === 1 && await p.locator('#paper .mapfig .xmi path').count() === 3, 'no dibuja la extensión en el estómago');
    await t.normal('colono'); await t.add('colon', 'eii_cu', { hasta: 'colon transverso', mayo: '2' }); await p.waitForTimeout(150); t.ok(await p.locator('#paper .mapfig .mreg.ext').count() === 5, 'E3 hasta transverso: ' + await p.locator('#paper .mapfig .mreg.ext').count() + ' tramos');
    await t.setF('colon', 'eii_cu', { hasta: 'recto superior' }); await p.waitForTimeout(150); t.ok(await p.locator('#paper .mapfig .mreg.ext').count() === 1, 'proctitis');
    await t.normal('colono'); await t.add('colon', 'eii_crohn', { segs: ['íleon', 'colon derecho'] }); await p.waitForTimeout(150); t.ok(await p.locator('#paper .mapfig .mreg.ext').count() === 3, 'Crohn ileocolónico');
    for (var e of ['relieve', 'transparente']) { await t.st(function (e) { EndoUI.gustos.poner('mapaEstilo', e); EndoUI.loadNormal('eda'); Object.assign(EndoUI.state().sections.estomago.v, { kimura: 'C-3' }); EndoUI.mapa.renderAll(); }, e); await p.waitForTimeout(250); t.ok(await p.locator('#paper .mapfig .lvk').count() === 1, 'sin extensión en el estilo ' + e); }
  } },
  { n: 397, nombre: 'Cáncer de recto: pide la distancia al margen anal y no afirma circunferencia, friabilidad, muestras ni cm de tatuaje', run: async function (t) {
    await t.normal('colono'); await t.add('recto', 'col_neoplasia', { tatuaje: 'distal' }); var x = await t.text(), b = t.block('RECTO');
    t.mustNot(/circunferencia|friable|muestras|3 ?cm|ulcerovegetante/i, 'dato supuesto', b); t.must(/lesión de aspecto neoplásico/i, 'la lesión', b);
    var q = await t.st(falta); t.ok(/FALTA [^|]*Distancia al margen anal/.test(q) && /FALTA [^|]*permite el paso/.test(q), 'no pide distancia: ' + q); t.ok(/CONF [^|]*Tatuaje/.test(q) && /CONF [^|]*circunferencia/.test(q), 'por confirmar: ' + q);
    await t.setF('recto', 'col_neoplasia', { dist: 6, esten: 'no', morf: 'ulcerada', circ: '25-50', tat_cm: 2 }); q = await t.st(falta); t.ok(!/margen anal|circunferencia|Tatuaje|Morfología/.test(q), 'sigue pidiendo: ' + q);
    t.must(/A 6CM DEL MARGEN ANAL/i, 'distancia en la conclusión', (await t.text()).split('CONCLUSI')[1]);
    await t.normal('colono'); await t.add('colon', 'col_neoplasia', { loc: 'colon sigmoides' }); t.ok(!/margen anal/.test(await t.st(falta)), 'en sigmoides no es obligatoria');
  } },
  { n: 398, nombre: 'París: 2,5mm en estómago, colon y Barrett; 1,2mm solo en esófago escamoso', run: async function (t) {
    var L = await t.st(function () { var o = []; (function ve(x, n) { if (typeof x === 'string') { if (/1,2 ?mm/.test(x)) o.push(x); } else if (x && typeof x === 'object' && n < 9) Object.keys(x).forEach(function (k) { ve(x[k], n + 1); }); })([typeof EndoAtlas !== 'undefined' ? EndoAtlas.paris.rows : [], EndoApp._R.findings.map(function (f) { return (f.fields || []).map(function (c) { return Array.isArray(c.options) ? c.options : []; }); })], 0); return o; });
    t.ok(L.length > 0 && L.every(function (x) { return /1,2 mm en esófago escamoso/.test(x) && !/1,2 mm en estómago/.test(x); }), 'corte mal atribuido: ' + L.join(' | '));
  } },
  { n: 399, nombre: '«Antes de copiar» con teclado: 1, 2 y 3 responden, Tab no se sale, Enter en un dato va al dato', run: async function (t) {
    var p = t.page, act = function () { return t.st(function () { var a = document.activeElement; return [!!a.closest('.guardov'), a.tagName, a.textContent.trim()].join('|'); }); };
    await p.waitForFunction(function () { return !document.querySelector('#intro'); }); // la animación de entrada se queda con las teclas
    await t.normal('eda'); await t.st(function () { EndoUI.rapido.copy(); }); await p.waitForSelector('.guardov'); t.ok(/^true/.test(await act()), 'el foco queda fuera de la ventana');
    await p.keyboard.press('Enter'); t.ok(await p.locator('.guardov').count() === 1, 'Enter copió sin responder');
    await p.keyboard.press('2'); t.ok(await p.locator('.guardov .dcf').first().locator('.chip.on').count() === 1, 'la tecla 2 no responde el primer dato'); await p.keyboard.press('2'); t.ok(/^Negativo$/.test((await p.locator('.guardov .dcrow:not(.dcf)').first().locator('.chip.on').allTextContents()).join()), 'la tecla 2 no responde'); t.ok(await t.st(function () { return EndoUI.state().sections.eda_proc.v.ureasa; }) === 'neg', 'ureasa');
    for (var i = 0; i < 14; i++) { await p.keyboard.press('Tab'); if (!/^true/.test(await act())) { t.ok(false, 'Tab se salió en el paso ' + i); break; } }
    await p.locator('.guardov .gq.falt a').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200); t.ok(await p.locator('.guardov').count() === 0 && !(await t.st(function () { return !!EndoUI.state()._cop; })), 'Enter en el dato debe llevar a él, no copiar');
  } },
  { n: 400, nombre: 'Clic en una frase con medidas de la hoja: abre su hallazgo', run: async function (t) {
    await t.normal('colono'); await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6 }); await t.add('colon', 'cb_diverticulos', {}); await t.page.waitForTimeout(150);
    var n = await t.st(function () { return EndoUI.mapaFeature.segments(document.querySelector('#paper p[data-s="colon"]')).length; }); t.ok(n === 2, 'frases reconocidas: ' + n + ' de 2');
  } }
];
