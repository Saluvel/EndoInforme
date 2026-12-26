// Cuarta ronda de auditoría de la v1.2.80 (textos inventados)
var SININTRO = function (t) { return t.page.waitForFunction(function () { return !document.getElementById('intro'); }, null, { timeout: 15000 }).catch(function () { }); }, NADA = /x{9}/;
// Dictar examen: [examen, frase, lo que tiene que decir la hoja o la tarjeta, lo que la hoja no puede decir]
var DIC = [
  ['colono', 'Pólipo de 4 mm en ciego, pólipo de 5 mm en transverso y pólipo de 12 mm en sigmoides. Todos resecados con asa fría excepto el último con asa caliente.', /elige la t[ée]cnica de cada uno/i, /asa (?:fr[íi]a|caliente)/i],
  ['eda', 'Úlcera de 1 cm en antro, Forrest Ib, se inyectan 10 cc de adrenalina', /[úu]lcera (?:g[áa]strica )?de (?:1cm|10mm)/i, NADA],
  ['eda', 'Úlcera en bulbo cara anterior de 6 mm. Segunda úlcera en cara posterior de 8 mm.', /DE 6mm[^]*DE 8mm/i, /segunda porci[óo]n/i],
  ['eda', 'Úlcera prepilórica con estenosis, lumen de 8 mm', NADA2(), /[úu]lcera[^.]*de 8mm/i],
  ['colono', 'Tatuaje en sigmoides', /tatuaje/i, /sin (?:lesi[óo]n|recidiva)/i],
  ['eda', 'Páncreas ectópico antral de 8 mm', /DE 8mm EN ANTRO/i, NADA],
  ['eda', 'Duodeno normal, biopsias', /Frasco 1: Duodeno/i, /Frasco 1: (?:Antro|Est[óo]mago)/i],
  ['eda', 'Esófago con mucosa columnar 3 cm sobre los pliegues, C1M3', /C1M3/, NADA],
  ['colono', 'Pólipos de 3 a 8 mm en transverso, asa fría', /3 (?:a|y) 8mm/i, NADA],
  ['colono', 'A 25 cm del margen anal, lesión neoplásica ulcerada', /COLON:[^]*a 25cm del margen anal[^]*RECTO Y CANAL ANAL:/, /neopl[áa]sic[oa]? de recto/i],
  ['colono', 'A 30 cm del margen anal pólipo de 8 mm', /P[ÓO]LIPO[^\n]* DE 8mm EN COLON A 30cm/, /EN EL RECTO/],
  ['colono', 'A 10 cm del margen anal pólipo de 8 mm', /EN EL RECTO A 10cm/, /EN COLON A/]
];
function NADA2() { return /estenosis/i; }
// Traer mi informe: [texto, está en la hoja o se pregunta, la hoja no lo dice]
var TRAE = [
  ['EDA POR HEMATEMESIS\nEsófago, estómago y duodeno normales.', /INDICACI[ÓO]N: [^\n]*(?:hemat[ée]mesis|hemorragia digestiva)/i, NADA],
  ['COLONOSCOPIA. Hasta ciego. Pólipo de 4 mm en ciego, pólipo de 5 mm en transverso y pólipo de 12 mm en sigmoides. Todos resecados con asa fría excepto el último con asa caliente.', /pregunta: [^\n]*excepto/i, /asa (?:fr[íi]a|caliente)/i],
  ['COLONOSCOPIA. Hasta ciego. Pólipo de 6 mm en descendente, asa fría. Lesión de 25 mm en transverso, se deriva.\nConclusión:\nPólipo pediculado de transverso', /pregunta: [^\n]*pediculado/i, /0-Ip/],
  ['COLONOSCOPIA. Hasta ciego. Hemorroides internas grado III, prolapso.', /prolapso/i, NADA],
  ['EDA\nSedación: sin anestesiólogo, midazolam 3 mg y fentanilo 50 mcg.\nEsófago, estómago y duodeno normales.', /midazolam 3[^]*fentanilo 50/i, /por anestesi[óo]logo|sin midazolam|sin fentanilo/i],
  ['EDA\nSin sedación. Lidocaína en spray. Esófago, estómago y duodeno normales.', /lidoca[íi]na/i, /sin lidoca/i],
  ['COLONOSCOPIA\nColitis ulcerosa con compromiso hasta 40 cm, Mayo 2.', /pregunta: [^\n]*hasta 40 cm/i, /INCOMPLET/i],
  ['COLONOSCOPIA\nSe explora hasta 50 cm del margen anal.', /INCOMPLETA, HASTA LOS 50cm/, NADA],
  ['COLONOSCOPIA. Hasta ciego. A 30 cm del margen anal pólipo sésil de 8 mm, asa fría.', /EN COLON A 30cm DEL MARGEN ANAL/, /EN EL RECTO/]
];
var PARSE = function (L) { return L.map(function (x) { EndoUI.rapido.newReport(x[0]); var I = EndoUI.dictexamen.parse(x[1]).items, c = {}; I.forEach(function (i) { if (i.status === 'warn' && !i.low) c[i.key] = { on: true }; }); EndoUI.dictexamen.apply(I.filter(function (i) { return !i.low && i.kind !== 'cmd'; }), c); EndoUI.mapa.renderAll(); return { q: I.map(function (i) { return (i.kind === 'bad' ? 'bad' : i.status) + ' ' + i.src + ' ' + (i.guess || []).join('; '); }).join(' ¦ '), x: EndoUI.toText().split('\nRECOMENDACIONES')[0] }; }); };
// Modo sala: marca los segmentos, termina y responde
var CLIC = function (t, re) { return t.page.evaluate(function (re) { var r = new RegExp(re), b = [].filter.call(document.querySelectorAll('.sala button'), function (b) { return b.getClientRects().length && r.test(b.textContent); })[0]; if (b) b.click(); return !!b; }, re); };
var SALA = async function (t, segs, bot) { var p = t.page; await t.st(function () { EndoUI.sala.open(); }); await p.waitForTimeout(350); for (var i = 0; i < segs.length; i++) await p.evaluate(function (s) { EndoUI.sala.go(s); }, segs[i]); await CLIC(t, 'Terminar'); await p.waitForTimeout(200); var r = await t.st(function () { var d = document.querySelector('.sadone'); return d ? d.innerText.replace(/\n+/g, ' | ') : ''; }); if (bot) { t.ok(await CLIC(t, bot), 'no está «' + bot + '»: ' + r); await p.waitForTimeout(150); } await CLIC(t, 'Revisar el informe'); await p.waitForTimeout(250); await t.st(function () { if (EndoUI.sala.close) EndoUI.sala.close(); EndoUI.mapa.renderAll(); }); return r; };
// Copia una parte respondiendo «Antes de copiar» con lo que ofrece
var COPIA = async function (t, part) { await t.st(function (part) { window.__cp = 0; if (!window.__cpl) { window.__cpl = 1; document.addEventListener('endo:copied', function () { window.__cp = 1; }); } EndoUI.rapido.copy(part); }, part); for (var i = 0; i < 14; i++) { await t.page.waitForTimeout(150); if (await t.st(function () { if (window.__cp) return 1; var o = [].slice.call(document.querySelectorAll('.ov')).pop(); if (!o) return 0; var c = o.querySelectorAll('.chip.cur'), b = [].slice.call(o.querySelectorAll('.btn.primary')).pop(); if (b && b.disabled && c.length) [].forEach.call(c, function (x) { x.click(); }); else if (b) b.click(); return 0; })) return; } t.ok(false, 'no copia ' + part); };
var EDA = ['eso_sup', 'eso_med', 'eso_inf', 'ueg', 'fondo', 'cuerpo', 'angulo', 'antro', 'piloro', 'bulbo', 'd2'];
module.exports = [
  { n: 452, nombre: 'Dictar examen: «todos… excepto el último» se pregunta, 10 cc no borran la úlcera de 1 cm, el lumen de la estenosis no es la úlcera, y el tatuaje no supone que no hay lesión', run: async function (t) {
    await SININTRO(t); var r = await t.st(PARSE, DIC.map(function (l) { return [l[0], l[1]]; }));
    r.forEach(function (o, i) { var l = DIC[i], n = '«' + l[1] + '»: '; t.ok(l[2].test(o.x + '\n' + o.q), n + 'falta ' + l[2] + ' · ' + o.q + ' · ' + o.x.slice(0, 900)); t.ok(!l[3].test(o.x), n + 'sobra ' + l[3] + ' → ' + (o.x.match(l[3]) || [''])[0]); t.ok(!/undefined|null|NaN|\[object/.test(o.x), n + 'texto roto'); });
  } },
  { n: 453, nombre: 'Traer mi informe: el motivo del título es la indicación, «excepto» y la morfología que no calza se preguntan, y la sedación sin anestesiólogo conserva las dosis', run: async function (t) {
    await SININTRO(t); var r = await t.st(function (L) { return L.map(function (x) { EndoPrimer.abre(x); var p = EndoPrimer._t, R = p.pone(p.lee(x)), q = R.resto.map(function (y) { return y.t; }).join(' ¦ '); EndoUI.mapa.renderAll(); var s = EndoUI.toText().split('\nRECOMENDACIONES')[0]; p.cierra(); return { q: q, s: s }; }); }, TRAE.map(function (l) { return l[0]; }));
    r.forEach(function (o, i) { var l = TRAE[i], n = '«' + l[0].replace(/\n/g, ' ').slice(0, 70) + '»: '; t.ok(l[1].test(o.s + '\npregunta: ' + o.q), n + 'falta ' + l[1] + ' · ' + o.q + ' · ' + o.s.slice(0, 700)); t.ok(!l[2].test(o.s), n + 'sobra ' + (o.s.match(l[2]) || [''])[0]); });
  } },
  { n: 454, nombre: 'Modo sala: más allá de una lesión infranqueable no se pregunta ni se da por normal; lo operado no queda como «no explorado»', run: async function (t) {
    await SININTRO(t); await t.normal('eda'); await t.add('esofago', 'les_neo_esofagica_avanzada', { loc: 'tercio medio', estenosis: 'infranqueable', cmd: 25, cmh: 30 });
    var r = await SALA(t, ['eso_sup', 'eso_med']), x = await t.text(); t.ok(!/No los? explor/.test(r), 'pregunta por lo que está más allá de la lesión: ' + r); t.ok(/no (?:se )?eval[úu]a el est[óo]mago/i.test(x) && !/Bulbo y segunda porci[óo]n de aspecto normal/i.test(x), 'más allá de la lesión: ' + x.slice(0, 900));
    await t.normal('eda'); await t.add('estomago', 'est_gastrectomia_total', {}); r = await SALA(t, ['eso_sup', 'eso_med', 'eso_inf', 'ueg']); x = await t.text(); t.ok(!/no se explora[^.\n]*(?:antro|fondo|p[íi]loro)/i.test(x), 'gastrectomía total: ' + x.slice(0, 900));
  } },
  { n: 455, nombre: 'Modo sala: un hallazgo en el sitio que se dejó «no explorado» lo da por visto, y «Normal» también', run: async function (t) {
    await SININTRO(t); await t.normal('eda'); await SALA(t, EDA.filter(function (s) { return s !== 'antro'; }), 'No lo exploré'); var x = await t.text(); t.must(/no se explora[^.\n]*antro/i, 'no queda dicho', x);
    await t.add('estomago', 'hem_ulcera', { loc: 'antro' }); await t.st(function () { EndoUI.mapa.renderAll(); }); x = await t.text(); t.ok(!/no se explora[^.\n]*antro/i.test(x), 'la úlcera de antro no lo da por visto: ' + x.slice(0, 900));
    await t.normal('eda'); await SALA(t, EDA.filter(function (s) { return s !== 'fondo'; }), 'No lo exploré'); t.must(/no se explora[^.\n]*fondo/i, 'no queda dicho', await t.text());
    await t.st(function () { document.querySelector('#sec-estomago .nrmbtn').click(); }); await t.page.waitForTimeout(150); x = await t.text(); t.ok(!/no se explora/i.test(x), '«Normal» no lo da por visto: ' + x.slice(0, 900)); t.ok(!/fondo/i.test(await t.st(function () { return document.querySelector('#sec-estomago textarea.note').value; })), 'el recuadro de la nota se queda con lo de antes');
    await t.normal('eda'); await SALA(t, EDA.filter(function (s) { return !/bulbo|d2/.test(s); }), 'No los exploré'); await t.add('duodeno', 'hem_ulcera', { loc: 'segunda porción' }); await t.st(function () { EndoUI.mapa.renderAll(); }); x = await t.text(); t.ok(!/[úu]nicamente el bulbo|no se explora el duodeno/i.test(x), 'úlcera en D2 con el duodeno sin explorar: ' + x.slice(0, 1200));
  } },
  { n: 456, nombre: 'Ctrl+Z devuelve primero la nota escrita y no el hallazgo de antes; copiar el cuerpo y la conclusión por separado cuenta como copiado', run: async function (t) {
    await SININTRO(t); var p = t.page, ver = function () { return t.st(function () { var s = EndoUI.state().sections.estomago; return [s.note || '', s.findings.length]; }); }, bt = function () { return t.st(function () { return [].filter.call(document.querySelectorAll('#pvbar .btn.primary,.fab'), function (b) { return b.offsetParent; }).map(function (b) { return b.textContent.trim(); }).join('|'); }); };
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro' }); await p.locator('#sec-estomago textarea.note').click(); await p.keyboard.type('Se conversa con cirugía.'); await p.waitForTimeout(200); await t.st(function () { document.activeElement.blur(); }); await p.keyboard.press('Control+z'); await p.waitForTimeout(150); var a = await ver(); t.ok(a[0] === '' && a[1] === 1, 'tras Ctrl+Z: ' + JSON.stringify(a));
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { loc: 'antro' }); await COPIA(t, 'body'); await COPIA(t, 'concl'); await p.waitForTimeout(250); t.must(/Copiado/i, 'el botón', await bt());
  } },
  { n: 457, nombre: 'Barrett: con solo C o solo M se puede seguir con las flechas y falta avisar la que no está; Praga y «Antes de copiar» dan la vuelta con el tabulador de a un botón', run: async function (t) {
    await SININTRO(t); var p = t.page; await t.normal('eda'); await t.add('esofago', 'eso_barrett', { c: 3, m: '' }); t.must(/Praga M/i, 'avisar M', await t.st(function () { return EndoUI.hoja.faltan().L.map(function (x) { return x.label; }).join(' ; '); }));
    await t.st(function () { EndoUI.hoja.copy(); }); await p.waitForTimeout(400); var r = await t.st(function () { var o = document.querySelector('.guardov'); if (!o) return null; var L = [].filter.call(o.querySelectorAll('button,input,select,textarea,a[href],[tabindex="0"]'), function (e) { return e.getClientRects().length && !e.disabled && e.tabIndex >= 0; }); L[0].focus(); window.__L = L; return L.length; });
    if (r) { await p.keyboard.press('Shift+Tab'); t.ok(await t.st(function () { return window.__L.indexOf(document.activeElement) === window.__L.length - 1; }), 'Mayús+Tab desde el primero no cae en el último'); await p.keyboard.press('Tab'); t.ok(await t.st(function () { return window.__L.indexOf(document.activeElement) === 0; }), 'Tab desde el último no cae en el primero'); } else t.ok(false, 'no se abrió «Antes de copiar»');
    await p.keyboard.press('Escape');
  } }
];
