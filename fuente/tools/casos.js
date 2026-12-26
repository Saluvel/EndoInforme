#!/usr/bin/env node
// Batería de casos clínicos típicos (regresión antes de cada versión).
// Uso:  node tools/casos.js [ruta a dist/index.html]      (por defecto dist/index.html)
//       SOLO=3,4  node tools/casos.js                       (corre solo esos casos)
//       VER=1     node tools/casos.js                       (imprime el texto de cada informe)
//       ENDO_PIN=xxxx node tools/casos.js                   (caso 18 prueba también que la clave maestra desbloquea)
// Termina con exit code 1 si algún caso falla.
'use strict';
var path = require('path'), fs = require('fs');
var pw;
try { pw = require('playwright'); } catch (e) {
  pw = require(path.join(require('child_process').execSync('npm root -g').toString().trim(), 'playwright'));
}
var HTML = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html'));
if (!fs.existsSync(HTML)) { console.error('No existe ' + HTML + ' (corre antes: node tools/build.js)'); process.exit(2); }
var URL = 'file://' + HTML;
var SOLO = process.env.SOLO ? process.env.SOLO.split(',').map(Number) : null;
var VER = process.env.VER === '1';

// ---------------------------------------------------------------------------
// Utilidades de texto
// ---------------------------------------------------------------------------
var TITLE_RE = /^([A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ0-9 ,.\/()\-]*:|(TEST DE UREASA|BIOPSIAS): .*)$/;
// Bloque de una sección: desde "NOMBRE:" hasta el próximo título en mayúsculas con dos puntos.
function block(txt, name) {
  var L = String(txt).split('\n'), out = [], on = false;
  var re = new RegExp('^' + name + '[A-ZÁÉÍÓÚÑ \\-]*:( .*)?$');
  for (var i = 0; i < L.length; i++) {
    var l = L[i].trim();
    if (on && TITLE_RE.test(l)) break;
    if (on) out.push(L[i]);
    if (!on && re.test(l)) on = true;
  }
  return out.join('\n').trim();
}
// Partes del informe por examen (para "ambos"): devuelve { eda, colono }
// En "ambos" BIOPSIAS, CONCLUSIÓN y RECOMENDACIONES son comunes: la parte colono es el cuerpo de la colonoscopia
// (desde su título hasta la primera sección común) más el sub-bloque "COLONOSCOPIA:" de la conclusión.
function byExam(txt) {
  var i = txt.search(/^COLONOSCOP[ÍI]A$/m);
  if (i < 0) return { eda: txt, colono: '' };
  var rest = txt.slice(i), j = rest.search(/^(BIOPSIAS|CONCLUSIÓN):( .*)?$/m);
  var body = j < 0 ? rest : rest.slice(0, j), shared = j < 0 ? '' : rest.slice(j);
  var k = shared.search(/^COLONOSCOP[ÍI]A:$/m), cc = k < 0 ? '' : shared.slice(k).split(/^RECOMENDACIONES/m)[0];
  return { eda: txt.slice(0, i), colono: body + '\n' + cc, shared: shared };
}
var EXAM_TITLES = /^(ENDOSCOP[ÍI]A DIGESTIVA ALTA|COLONOSCOP[ÍI]A|ENDOSCOP[ÍI]A DIGESTIVA ALTA Y COLONOSCOP[ÍI]A|EDA Y COLONOSCOP[ÍI]A)( .*)?$/;
var SEC_NAMES = ['ESÓFAGO', 'ESTÓMAGO', 'PÍLORO', 'DUODENO', 'PROCEDIMIENTOS', 'ÍLEON', 'COLON', 'RECTO', 'BIOPSIAS', 'CONCLUSIÓN', 'RECOMENDACIONES', 'INDICACIONES'];

// Reglas de redacción que se aplican a TODOS los textos
function globalChecks(txt, c) {
  var f = [];
  var no = function (re, why) { if (re.test(txt)) f.push('regla: ' + why + ' (' + (txt.match(re) || [''])[0] + ')'); };
  no(/gastroscop/i, 'dice "gastroscopio"');
  no(/sugerente de (H\.?\s*pylori|Helicobacter)/i, '"sugerente de H. pylori"');
  no(/\bsaliva/i, '"saliva"');
  no(/pez[oó]n de fibrina/i, '"pezón de fibrina"');
  no(/piel de serpiente/i, '"piel de serpiente"');
  no(/\bfirmad[oa]s?\b/i, '"firmado" (debe ser "Consentimiento informado: sí/no")');
  no(/undefined|NaN|\[object|\bnull\b/, 'hueco de plantilla');
  no(/PROCEDIMIENTOS Y TEST/i, '"PROCEDIMIENTOS Y TEST"');
  if (!c.baveno) no(/Baveno/i, 'Baveno sin haberlo pedido');
  if (!c.tolerancia) { no(/^Tolerancia:/im, 'tolerancia sin haberla pedido'); no(/(buena|regular|mala) tolerancia|tolerancia (buena|regular|mala|adecuada)/i, 'tolerancia sin haberla pedido'); }
  var parts = c.exam === 'colono' ? { eda: '', colono: txt } : c.exam === 'ambos' ? byExam(txt) : { eda: txt, colono: '' };
  if (/sydney/i.test(parts.colono)) f.push('regla: Sydney dentro de la colonoscopia');
  if (c.exam === 'ambos' && !parts.colono) f.push('regla: informe "ambos" sin bloque COLONOSCOPIA');
  // títulos de sección con dos puntos
  txt.split('\n').forEach(function (l) {
    var t = l.trim(); if (!t) return;
    if (!EXAM_TITLES.test(t)) SEC_NAMES.forEach(function (s) { if (t.indexOf(s) === 0 && /^[A-ZÁÉÍÓÚÑ \-\/]+$/.test(t) && !/:$/.test(t)) f.push('regla: título sin dos puntos «' + t + '»'); });
    if (/^[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ \-\/]{3,}$/.test(t) && !EXAM_TITLES.test(t)) f.push('regla: línea en mayúsculas sin dos puntos ni punto «' + t + '»');
  });
  return f;
}

// ---------------------------------------------------------------------------
// Contexto de un caso: página limpia + ayudantes
// ---------------------------------------------------------------------------
async function makeCtx(browser, opts) {
  opts = opts || {};
  var context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  var page = await context.newPage();
  var errors = [], fails = [], texts = [];
  page.on('pageerror', function (e) { errors.push(e.message); });
  // CSP (v1.2.48): toda violación de la Content-Security-Policy cuenta como error del caso
  page.on('console', function (m) { if (/Content Security Policy/i.test(m.text())) errors.push('CSP: ' + m.text().slice(0, 300)); });
  if (!opts.locked) await page.addInitScript(function () { if (window.top !== window) return; sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); });
  // Recargar: con el equipo cargado, Chromium puede mostrarle a la página nueva el localStorage de un momento antes y el caso falla sin que la app
  // tenga nada malo (100, 191, 231). Lo que hay al recargar se lleva en window.name y se repone antes de que la app parta.
  await page.addInitScript(function () {
    if (window.top !== window || window.name.indexOf('ls:') !== 0) return;
    var x = JSON.parse(window.name.slice(3)); window.name = ''; localStorage.clear(); Object.keys(x).forEach(function (k) { localStorage.setItem(k, x[k]); });
  });
  var recarga = page.reload.bind(page);
  page.reload = async function (o) {
    await page.waitForTimeout(300); // lo que la app guarda con retraso (250 ms)
    await page.evaluate(function () { var x = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); x[k] = localStorage.getItem(k); } window.name = 'ls:' + JSON.stringify(x); });
    return recarga(o);
  };
  await page.goto(URL);
  await page.waitForTimeout(500);
  var t = {
    page: page, context: context, errors: errors, fails: fails, texts: texts, exam: 'eda', baveno: false, tolerancia: false,
    fail: function (m) { fails.push(m); },
    ok: function (cond, m) { if (!cond) fails.push(m); return !!cond; },
    // el texto debe/no debe calzar con la regex; scope opcional = texto parcial
    must: function (re, why, scope) { var s = scope != null ? scope : t.last; if (!re.test(s)) fails.push('falta ' + (why || re)); },
    mustNot: function (re, why, scope) { var s = scope != null ? scope : t.last; if (re.test(s)) fails.push('sobra ' + (why || re) + ' → «' + (s.match(re) || [''])[0] + '»'); },
    // Inicio: plantilla de fábrica por su nombre visible (clic real)
    plantilla: async function (re) {
      var b = page.locator('#home .hqb').filter({ hasText: re }).first();
      if (!(await b.count()) || !(await b.isVisible())) { var more = page.locator('#home .hq').filter({ has: page.locator('.hqb').filter({ hasText: re }) }).first().locator('.hqmore'); if (await more.count()) await more.click(); }
      await b.click(); await page.waitForTimeout(250);
    },
    normalBtn: async function (ex) { await page.locator('#home .hnorm[data-normal="' + ex + '"]').first().click(); await page.waitForTimeout(250); },
    normal: async function (ex) { t.exam = ex; await page.evaluate(function (ex) { EndoUI.loadNormal(ex); }, ex); await page.waitForTimeout(150); },
    setV: async function (sec, vals) { await page.evaluate(function (a) { var s = EndoUI.state(); Object.assign(s.sections[a[0]].v, a[1]); EndoUI.rapido.renderAll(); }, [sec, vals]); await page.waitForTimeout(60); },
    setAlta: async function (vals) { return t.setV('alta', vals); },
    add: async function (sec, fid, vals) {
      var r = await page.evaluate(function (a) { var u = EndoUI.addFinding(a[0], a[1], true); if (!u) return null; if (typeof u === 'object') u = u.uid; var fi = EndoUI.state().sections[a[0]].findings.filter(function (x) { return x.uid === u; })[0]; if (!fi) return null; Object.assign(fi.v, a[2] || {}); EndoUI.rapido.renderAll(); return u; }, [sec, fid, vals]);
      if (!r) fails.push('no se pudo agregar el hallazgo ' + fid + ' en ' + sec);
      await page.waitForTimeout(60); return r;
    },
    // modifica el primer hallazgo fid de la sección
    setF: async function (sec, fid, vals) {
      var ok = await page.evaluate(function (a) { var ss = EndoUI.state().sections[a[0]]; var fi = ss && ss.findings.filter(function (x) { return x.fid === a[1]; })[0]; if (!fi) return false; Object.assign(fi.v, a[2]); EndoUI.rapido.renderAll(); return true; }, [sec, fid, vals]);
      if (!ok) fails.push('no está el hallazgo ' + fid + ' en ' + sec);
      await page.waitForTimeout(60);
    },
    st: async function (fn, arg) { return page.evaluate(fn, arg); },
    block: function (name, txt) { return block(txt != null ? txt : t.last, name); }, // bloque de una sección del último texto (casos-extra)
    med: async function () { return await page.evaluate(function () { return EndoUI.toText('med'); }); }, // hoja aparte para el médico (v1.2.33)
    text: async function () { var x = await page.evaluate(function () { return EndoUI.toText(); }); t.last = x; texts.push({ exam: t.exam, txt: x, baveno: t.baveno, tolerancia: t.tolerancia }); return x; },
    chip: async function (sec, fld, label) {
      var c = page.locator('#sec-' + sec + ' .fld[data-f="' + fld + '"] .chip').filter({ hasText: label }).first();
      if (!(await c.count())) { fails.push('UI: no existe el chip «' + label + '» de ' + sec + '.' + fld); return false; }
      if (!(await c.isVisible())) {
        // la tarjeta está contraída: se informa y se expande como lo haría el médico, para seguir probando el texto
        fails.push('UI: chip «' + label + '» de ' + sec + '.' + fld + ' no visible (tarjeta contraída)');
        await page.locator('#sec-' + sec + ' > .hd h2').first().click(); await page.waitForTimeout(150);
        if (!(await c.isVisible())) return false;
      }
      await c.click(); await page.waitForTimeout(120); return true;
    },
    last: ''
  };
  return t;
}

// ---------------------------------------------------------------------------
// CASOS
// ---------------------------------------------------------------------------
var CD_EJ = { segs: ['íleon', 'colon derecho'], s_il_u: '2', s_il_s: '2', s_il_a: '2', s_il_e: '0', s_cd_u: '1', s_cd_s: '1', s_cd_a: '1', s_cd_e: '0', lesiones: ['úlceras serpiginosas', 'úlceras aftoides', 'áreas de mucosa respetada (skip lesions)', 'compromiso de la válvula ileocecal'] };
var CASOS = [
  { n: 1, nombre: 'EDA normal (botón del inicio)', run: async function (t) {
    await t.normalBtn('eda'); t.exam = 'eda';
    var x = await t.text();
    ['ESÓFAGO', 'ESTÓMAGO', 'PÍLORO', 'DUODENO', 'CONCLUSIÓN'].forEach(function (s) { t.must(new RegExp('^' + s + ':', 'm'), s + ':'); });
    t.must(/DENTRO DE L[ÍI]MITES NORMALES|SIN HALLAZGOS/i, 'conclusión normal');
    // consentimiento: viene en Sí por defecto (pedido de Lucho, v1.2.6); siempre, solo como "Consentimiento informado: Sí/No"
    if (/consentimiento/i.test(x)) t.must(/^Consentimiento informado[^:\n]*: (S[íi]|No)$/m, 'formato "Consentimiento informado: Sí/No"');
    t.must(/^BIOPSIAS: No$/m, '«BIOPSIAS: No»'); t.must(/^TEST DE UREASA: NO$/m, '«TEST DE UREASA: NO»'); t.mustNot(/sydney|ureasa(?!: NO$)/im, 'Sydney/ureasa en EDA normal');
    t.ok(!(await t.page.locator('#home').isVisible().catch(function () { return false; })), 'UI: el inicio no se cerró');
  } },

  { n: 2, nombre: 'Colonoscopia normal Boston 9', run: async function (t) {
    await t.normalBtn('colono'); t.exam = 'colono';
    var x = await t.text();
    t.must(/^COLONOSCOP[ÍI]A/m, 'título COLONOSCOPIA');
    t.must(/Boston[^.\n]*3\s*\+\s*3\s*\+\s*3\s*=\s*9/, 'Boston 3+3+3 = 9');
    t.must(/ciego|orificio apendicular|válvula ileocecal/i, 'llegada a ciego');
    t.must(/^CONCLUSIÓN:/m, 'CONCLUSIÓN:');
    t.mustNot(/sydney|ureasa|es[óo]fago|est[óo]mago/i, 'términos de EDA');
    t.must(/^BIOPSIAS: No$/m, '«BIOPSIAS: No»'); t.mustNot(/^TEST DE UREASA/m, 'ureasa en colonoscopia');
  } },

  { n: 3, nombre: 'Dispepsia: Sydney + ureasa (Positivo/Negativo, sin "en curso"); quitar ureasa con el chip "No realizado"', run: async function (t) {
    await t.plantilla(/Dispepsia/); t.exam = 'eda';
    var x = await t.text();
    t.mustNot(/ureasa[^.\n]*pendiente/i, 'ureasa "pendiente" (opción en curso eliminada)');
    await t.chip('eda_proc', 'ureasa', /^Positivo$/);
    x = await t.text();
    t.must(/^TEST DE UREASA: SÍ \(POSITIVO\)$/m, '«TEST DE UREASA: SÍ (POSITIVO)»');
    t.must(/Frasco 1:[^\n]*Sydney/i, 'frascos Sydney', block(x, 'BIOPSIAS')); t.must(/^BIOPSIAS: S[íi]$/m, '«BIOPSIAS: Sí»');
    await t.chip('eda_proc', 'ureasa', /^No realizado$/);
    x = await t.text();
    t.must(/^TEST DE UREASA: NO$/m, '«TEST DE UREASA: NO» tras "No realizado"');
    t.mustNot(/ureasa[^.\n]*pendiente/i, 'ureasa pendiente en cualquier parte');
    t.must(/Sydney/i, 'Sydney se mantiene', block(x, 'BIOPSIAS'));
    var v = await t.st(function () { return EndoUI.state().sections.eda_proc.v.ureasa; });
    t.ok(v === 'no' || v === '', 'estado: ureasa quedó en «' + v + '»');
  } },

  { n: 4, nombre: 'Sospecha de EoE: frasco esofágico con dispepsia no trae Sydney ni ureasa; con disfagia y 3 muestras avisa ≥ 6', run: async function (t) {
    var p = t.page;
    await t.normalBtn('eda'); t.exam = 'eda';
    await t.chip('eda_datos', 'indicacion', /^Dispepsia$/);
    var sw = p.locator('#sec-frascos .bxsw');
    if (!/on/.test((await sw.getAttribute('class')) || '')) await sw.click();
    await p.locator('#sec-frascos .hd button', { hasText: 'Frasco' }).first().click();
    await p.waitForTimeout(150);
    var inp = p.locator('#sec-frascos .fr input.s').last();
    await inp.fill('esófago distal y medio'); await p.keyboard.press('Escape');
    var num = p.locator('#sec-frascos .fr input[type="number"]').last();
    await num.fill('6'); await p.waitForTimeout(150);
    await p.evaluate(function () { EndoUI.rapido.renderAll(); });
    var x = await t.text();
    t.must(/Frasco 1: Esófago distal y medio, 6 muestras/i, 'Frasco 1: Esófago distal y medio, 6 muestras', block(x, 'BIOPSIAS'));
    t.mustNot(/sydney/i, 'Sydney en el informe');
    t.mustNot(/ureasa(?!: NO$)/im, 'ureasa en el informe');
    t.ok(!/Frasco 2/.test(block(x, 'BIOPSIAS')), 'se agregó un frasco extra que el médico no pidió');
    var sug = (await p.locator('#frsug').innerText().catch(function () { return ''; })) || '';
    t.ok(!/\+ ?Sydney/i.test(sug), 'UI: sigue sugiriendo Sydney («' + sug.replace(/\s+/g, ' ').trim() + '»)');
    var ure = await t.st(function () { return EndoUI.state().sections.eda_proc.v.ureasa; });
    t.ok(!ure || ure === 'no', 'estado: ureasa quedó en «' + ure + '»');
    // parte 2: disfagia + 3 muestras → aviso ≥ 6
    await t.chip('eda_datos', 'indicacion', /^Dispepsia$/);
    await t.chip('eda_datos', 'indicacion', /^Disfagia$/);
    num = p.locator('#sec-frascos .fr input[type="number"]').last();
    await num.fill('3'); await p.waitForTimeout(200);
    var hint = (await p.locator('#sec-frascos .frhint').first().innerText().catch(function () { return ''; })) || '';
    t.ok(/≥\s*6/.test(hint), 'UI: falta el aviso EoE ≥ 6 biopsias (hint: «' + hint + '»)');
    x = await t.text();
    t.mustNot(/sydney/i, 'Sydney con disfagia');
  } },

  { n: 5, nombre: 'Sospecha celíaca: frascos bulbo + segunda porción', run: async function (t) {
    await t.plantilla(/celíaca/i); t.exam = 'eda';
    var x = await t.text(), b = block(x, 'BIOPSIAS');
    t.must(/Frasco \d+: Bulbo duodenal, [12] muestras?/i, 'frasco bulbo (1-2)', b);
    t.must(/Frasco \d+: Segunda porción duodenal, ([4-9]|\d\d) muestras/i, 'frasco D2 ≥ 4', b);
    t.ok((b.match(/Frasco \d+:[^\n]*(bulbo|segunda porción)/gi) || []).length >= 2, 'bulbo y D2 en frascos separados');
    t.must(/Indicación:[^\n]*cel[ií]ac/i, 'indicación sospecha celíaca');
  } },

  { n: 6, nombre: 'Barrett C2M4: Praga en el cuerpo e intervalo al pie', run: async function (t) {
    await t.plantilla(/Barrett/); t.exam = 'eda';
    await t.setF('esofago', 'eso_barrett', { c: 2, m: 4 });
    var x = await t.text();
    t.must(/Praga C2\s?M4/i, 'Praga C2M4 en el cuerpo', block(x, 'ESÓFAGO'));
    t.must(/BARRETT/i, 'Barrett en conclusión', block(x, 'CONCLUSIÓN'));
    var pie = x.slice(x.search(/^(RECOMENDACIONES|INDICACIONES)/m)) + '\n' + (await t.med());
    t.must(/3 años[^\n]*C2\s?M4|C2\s?M4[^\n]*3 años/i, 'intervalo 3 años por C2M4 al pie', pie);
    t.must(/Seattle/i, 'biopsias Seattle', block(x, 'BIOPSIAS') + block(x, 'ESÓFAGO'));
  } },

  { n: 7, nombre: 'Metaplasia intestinal OLGIM III: vigilancia a 3 años (MAPS III)', run: async function (t) {
    await t.normalBtn('eda'); t.exam = 'eda';
    await t.setV('eda_datos', { indicacion: ['metaplasia'] });
    await t.setV('estomago', { kimura: 'O-2', gim_riesgo: ['olgim34'] });
    await t.st(function () { EndoUI.rapido.addSydney('2'); });
    var x = await t.text();
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/OLGIM III-IV/, 'OLGIM III-IV al pie', pie);
    t.must(/3 años/, 'vigilancia en 3 años', pie);
    t.must(/MAPS III 2025/, 'cita MAPS III', pie);
    t.must(/Kimura-Takemoto O-2/i, 'Kimura O-2 en el cuerpo', block(x, 'ESTÓMAGO'));
    t.must(/Sydney/, 'frascos Sydney', block(x, 'BIOPSIAS'));
  } },

  { n: 20, nombre: 'Kimura C-1 + EGGIM: conclusión "de aspecto endoscópico", sin diagnóstico histológico', run: async function (t) {
    await t.normalBtn('eda'); t.exam = 'eda';
    await t.setV('estomago', { kimura: 'C-1', eggim_on: true, eg_ame: '1', eg_ama: '0', eg_inc: '1', eg_cme: '0', eg_cma: '0' });
    var x = await t.text();
    var c = block(x, 'CONCLUSI');
    t.must(/Gastropat[íi]a cr[óo]nica de aspecto endosc[óo]pico atr[óo]fico \(Kimura-Takemoto C-1/i, 'gastropatía de aspecto endoscópico atrófico + Kimura (una sola línea con la MI)', c || x);
    t.must(/y de metaplasia intestinal [^\n]*, EGGIM 2\/10/i, 'MI con sus localizaciones y EGGIM al final, en la misma línea', c || x);
    t.mustNot(/aspecto endosc[óo]pico[^\n]*aspecto endosc[óo]pico/i, '"aspecto endoscópico" repetido en una línea', c || x);
    t.must(/^(?![\s\S]*Atrofia g[áa]strica Kimura)/i, 'sin "Atrofia gástrica Kimura"', x);
  } },

  { n: 8, nombre: 'Dos adenomas < 10 mm con asa fría: intervalo provisorio "histología pendiente"', run: async function (t) {
    await t.normalBtn('colono'); t.exam = 'colono';
    await t.setV('col_datos', { indic: ['Tamizaje de cáncer colorrectal'] });
    await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', paris: '0-Is', size: 6, n: 1, reseccion: 'asa fría', recup: 'sí' });
    await t.add('colon', 'col_polipo', { loc: 'colon ascendente', paris: '0-IIa', size: 8, n: 1, reseccion: 'asa fría', recup: 'sí' });
    var x = await t.text();
    t.must(/asa fr[íi]a/i, 'asa fría en el cuerpo', block(x, 'COLON'));
    t.must(/\(#1\)[\s\S]*\(#2\)|#1[\s\S]*#2/, 'lesiones numeradas #1 y #2');
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/histolog[íi]a pendiente/i, 'intervalo provisorio según histología pendiente', pie);
    t.must(/\b(7 a 10|10) años/, 'intervalo 7-10 años para 1-2 adenomas < 10 mm', pie);
    t.mustNot(/\b3 años/, 'intervalo de 3 años (alto riesgo) para 2 adenomas pequeños', pie);
    t.must(/histol[óo]gic|biopsias/i, 'retirar histología', pie);
  } },

  { n: 9, nombre: 'LST 25 mm resecada en piecemeal: control a 6 meses', run: async function (t) {
    await t.plantilla(/LST/); t.exam = 'colono';
    await t.setF('colon', 'col_lst', { size: 25, manejo: 'EMRp', nfrag: 4 });
    var x = await t.text();
    t.must(/25mm/, '25mm en el cuerpo (unidad pegada)', block(x, 'COLON')); t.mustNot(/\d (mg|mm|cm|ml|µg)\b/, 'unidad separada del número');
    t.must(/fragmentad|piecemeal/i, 'resección fragmentada', block(x, 'COLON'));
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/6 meses/, 'control a 6 meses', pie);
    t.mustNot(/sydney/i, 'Sydney');
  } },

  { n: 10, nombre: 'HDA: úlcera Forrest IIa tratada → indicaciones de IBP', run: async function (t) {
    await t.plantilla(/úlcera duodenal/i); t.exam = 'eda';
    var x = await t.text();
    t.must(/Forrest IIa/i, 'Forrest IIa en el cuerpo', block(x, 'DUODENO'));
    t.must(/FORREST IIA/i, 'Forrest IIa en conclusión', block(x, 'CONCLUSIÓN'));
    t.must(/adrenalina/i, 'terapia con adrenalina descrita');
    t.must(/clips?/i, 'clips descritos');
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/bomba de protones[^\n]*80mg|80mg[^\n]*bomba de protones/i, 'IBP en dosis altas (bolo 80 mg)', pie);
    t.must(/hemoglobina/i, 'control de hemoglobina', pie);
    t.mustNot(/Régimen liviano durante las próximas 8 horas/, 'dieta ambulatoria en HDA', pie);
  } },

  { n: 11, nombre: 'Várices esofágicas con ligadura', run: async function (t) {
    await t.plantilla(/^Sangrado variceal esofágico/i); t.exam = 'eda';
    // el n.º de bandas ya no viene de fábrica: la plantilla lo pide (caso 152) y lo pone el médico
    await t.setF('esofago', 'hem_varices_eso', { bandas: 6 });
    var x = await t.text();
    t.must(/v[áa]rices/i, 'várices en el cuerpo', block(x, 'ESÓFAGO'));
    t.must(/ligadura/i, 'ligadura descrita', block(x, 'ESÓFAGO') + block(x, 'PROCEDIMIENTOS'));
    t.must(/\b6 bandas|seis bandas/i, 'nº de bandas');
    t.must(/V[ÁA]RICES/i, 'várices en conclusión', block(x, 'CONCLUSIÓN'));
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/2 a 4 semanas/, 'nueva ligadura en 2 a 4 semanas', pie);
    t.must(/ceftriaxona/i, 'profilaxis antibiótica en sangrado variceal', pie);
    t.must(/vasoactivo|terlipresina|octre/i, 'vasoactivo', pie);
  } },

  { n: 12, nombre: 'Colitis ulcerosa (Mayo/UCEIS) con biopsias escalonadas', run: async function (t) {
    await t.plantilla(/Colitis ulcerosa/); t.exam = 'colono';
    // EII-11 (Lucho, v1.2.47): la plantilla no trae puntajes ni cm de fábrica; el médico los elige
    var x = await t.text();
    t.mustNot(/Mayo endosc[óo]pico \d|UCEIS \d|35cm/i, 'puntaje o cm de fábrica');
    await t.setF('colon', 'eii_cu', { mayo: '2', u_v: '2', u_s: '1', u_e: '1' });
    x = await t.text();
    t.must(/Mayo\s*(endosc[óo]pico\s*)?2|Mayo 2/i, 'Mayo 2');
    t.must(/UCEIS\s*\d|UCEIS[^\n.]*=\s*\d/i, 'UCEIS con puntaje');
    t.must(/COLITIS ULCEROSA/i, 'CU en conclusión', block(x, 'CONCLUSIÓN'));
    var b = block(x, 'BIOPSIAS'), nfr = (b.match(/^Frasco \d+:/gm) || []).length;
    t.ok(nfr >= 4, 'biopsias escalonadas: solo ' + nfr + ' frascos');
    t.must(/recto/i, 'frasco de recto', b); t.must(/[íi]leon|colon derecho|ciego|ascendente/i, 'frasco proximal', b);
    t.mustNot(/sydney/i, 'Sydney');
  } },

  { n: 13, nombre: 'Enfermedad de Crohn con SES-CD', run: async function (t) {
    await t.plantilla(/Crohn/); t.exam = 'colono';
    await t.setF('ileon', 'eii_crohn', CD_EJ); // la plantilla ya no trae puntajes: los pone el médico
    var x = await t.text();
    t.must(/SES-CD[^\n.]*\d/, 'SES-CD con puntaje');
    t.must(/CROHN/i, 'Crohn en conclusión', block(x, 'CONCLUSIÓN'));
    t.must(/SES-CD/i, 'SES-CD en conclusión', block(x, 'CONCLUSIÓN'));
    t.mustNot(/sydney/i, 'Sydney');
  } },

  { n: 14, nombre: 'Diarrea crónica: biopsias de colon derecho + izquierdo (colitis microscópica)', run: async function (t) {
    var p = t.page;
    await t.normalBtn('colono'); t.exam = 'colono';
    await t.chip('col_datos', 'indic', /^Diarrea crónica$/);
    var sw = p.locator('#sec-frascos .bxsw');
    t.ok(!/\bon\b/.test((await sw.getAttribute('class')) || ''), 'UI: biopsias deben partir apagadas (solo Sydney las enciende)');
    var sg = p.locator('#frsug .chip').filter({ hasText: /derecho/i }).first();
    if (await sg.count()) await sg.click(); else t.fail('UI: no aparece la sugerencia colon derecho + izquierdo');
    await p.waitForTimeout(150);
    t.ok(/\bon\b/.test((await sw.getAttribute('class')) || ''), 'UI: al elegir la sugerencia las biopsias deben encenderse');
    var x = await t.text(), b = block(x, 'BIOPSIAS');
    t.must(/Colon derecho, [2-9] muestras/i, 'frasco colon derecho ≥ 2', b);
    t.must(/Colon izquierdo, [2-9] muestras/i, 'frasco colon izquierdo ≥ 2', b);
    t.mustNot(/sydney/i, 'Sydney');
    t.must(/Diarrea cr[óo]nica/i, 'indicación diarrea crónica');
  } },

  { n: 15, nombre: 'Boston inadecuado (1+2+2): repetir colonoscopia', run: async function (t) {
    await t.normalBtn('colono'); t.exam = 'colono';
    await t.setV('col_datos', { bost_d: '1', bost_t: '2', bost_i: '2' });
    var x = await t.text();
    t.must(/Boston[^\n]*1\s*\+\s*2\s*\+\s*2\s*=\s*5/, 'Boston 1+2+2 = 5');
    t.must(/inadecuad|insuficiente/i, 'preparación inadecuada');
    var pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) + '\n' + (await t.med());
    t.must(/Repetir colonoscop[íi]a/i, 'repetir colonoscopia al pie', pie);
    t.mustNot(/10 años/, 'tamizaje a 10 años con preparación inadecuada', pie);
  } },

  { n: 16, nombre: 'EDA + colonoscopia ("ambos"): sin mezcla Sydney/colon', run: async function (t) {
    var p = t.page;
    await t.normal('ambos'); t.exam = 'ambos';
    await t.setV('eda_datos', { indicacion: ['dispepsia'] });
    await t.setV('col_datos', { indic: ['Diarrea crónica'] });
    await t.st(function () { EndoUI.rapido.addSydney('2'); });
    await p.evaluate(function () { var d = document.querySelector('#sec-frascos details.frmore'); if (d) d.open = true; });
    var q = p.locator('#sec-frascos .frblk-colono .quick').first();
    if (await q.count()) await q.click(); else t.fail('UI: sin botones rápidos de colon en Biopsias');
    await p.waitForTimeout(150);
    var x = await t.text(), P = byExam(x);
    t.must(/^ENDOSCOP[ÍI]A DIGESTIVA ALTA/m, 'bloque EDA'); t.must(/^COLONOSCOP[ÍI]A/m, 'bloque COLONOSCOPIA');
    t.mustNot(/Sydney|antro|cuerpo gástrico|ureasa/i, 'términos gástricos en el cuerpo de la colonoscopia', P.colono);
    t.mustNot(/Boston/i, 'Boston en la EDA', P.eda);
    // BIOPSIAS es común a ambos exámenes: cada frasco debe ser de un solo examen y los de EDA van primero
    var fr = (block(x, 'BIOPSIAS').match(/^Frasco \d+:[^\n]*/gm) || []);
    var isCol = function (l) { return /colon|recto|[íi]leon|ciego|sigm/i.test(l); }, isEda = function (l) { return /sydney|antro|cuerpo|es[óo]fago|duoden|bulbo/i.test(l); };
    t.ok(fr.some(function (l) { return /Sydney/.test(l); }), 'faltan los frascos Sydney');
    t.ok(fr.some(isCol), 'falta el frasco de colon');
    t.ok(!fr.some(function (l) { return isCol(l) && isEda(l); }), 'un frasco mezcla sitios altos y de colon');
    var lastEda = -1, firstCol = 1e9; fr.forEach(function (l, k) { if (isEda(l)) lastEda = k; if (isCol(l) && k < firstCol) firstCol = k; });
    t.ok(lastEda < firstCol, 'frascos de EDA y colon intercalados: ' + fr.join(' | '));
    var cc = P.shared ? (P.shared.split(/^RECOMENDACIONES/m)[0]) : '';
    t.must(/^ENDOSCOP[ÍI]A DIGESTIVA ALTA:$[\s\S]*^COLONOSCOP[ÍI]A:$/m, 'conclusión separada por examen', cc);
  } },

  { n: 17, nombre: 'Antitrombóticos: polipectomía + AVK + ACOD; diagnóstico + ACOD', run: async function (t) {
    await t.normalBtn('colono'); t.exam = 'colono';
    await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', size: 6, reseccion: 'asa fría' });
    await t.setAlta({ atb: ['avk', 'acod'] });
    var x = await t.text(), pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m)));
    t.must(/warfarina[^;\n]*la noche del procedimiento/i, 'warfarina: reiniciar la noche del procedimiento', pie);
    t.must(/ACOD[^;\n]*2 a 3 d[íi]as/i, 'ACOD: reiniciar 2 a 3 días después', pie);
    t.must(/polipectom[íi]a/i, 'menciona la polipectomía como causa', pie);
    // sin terapéutica (bajo riesgo): ACOD no se suspende días
    await t.st(function () { EndoUI.state().sections.colon.findings = []; EndoUI.rapido.renderAll(); });
    await t.setAlta({ atb: ['acod'] });
    x = await t.text(); pie = x.slice(Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m)));
    t.mustNot(/ACOD[^;\n]*2 a 3 d[íi]as/i, 'ACOD 2-3 días sin terapéutica de alto riesgo', pie);
    t.must(/ACOD/i, 'línea de ACOD en examen diagnóstico', pie);
  } },

  { n: 18, nombre: 'Clave maestra: instalación limpia pide la clave', locked: true, run: async function (t) {
    var p = t.page;
    await p.waitForTimeout(400);
    var h2 = p.locator('.acclock h2', { hasText: 'Bienvenido a EndoInforme' });
    t.ok(await h2.isVisible().catch(function () { return false; }), 'UI: no aparece la pantalla de clave maestra («Bienvenido a EndoInforme») en una instalación limpia');
    if (!(await h2.count())) return;
    // clave equivocada → no desbloquea
    var wrong = process.env.ENDO_PIN === '0000' ? '1111' : '0000';
    for (var i = 0; i < wrong.length; i++) await p.keyboard.press(wrong[i]);
    await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    t.ok(await p.locator('.acclock').count() > 0, 'una clave equivocada desbloqueó la app');
    if (!process.env.ENDO_PIN) { t.note = 'desbloqueo no probado (sin ENDO_PIN)'; return; }
    for (var j = 0; j < process.env.ENDO_PIN.length; j++) await p.keyboard.press(process.env.ENDO_PIN[j]);
    await p.waitForTimeout(150);
    if (await p.locator('.acclock.acclk').count()) { await p.keyboard.press('Enter'); }
    await p.waitForTimeout(600);
    t.ok(!(await p.locator('.acclock.acclk').count()), 'ENDO_PIN no desbloqueó la app');
  } },

  { n: 19, nombre: 'Biopsias Sí/No: apagar el interruptor deja «BIOPSIAS: No»', run: async function (t) {
    var p = t.page;
    await t.normalBtn('eda'); t.exam = 'eda';
    await t.st(function () { EndoUI.rapido.addSydney('2'); });
    var x = await t.text();
    t.must(/^BIOPSIAS: Sí$/m, '«BIOPSIAS: Sí» con frascos');
    await p.locator('#sec-frascos .bxsw').click(); await p.waitForTimeout(150);
    x = await t.text();
    t.must(/^BIOPSIAS: No$/m, '«BIOPSIAS: No» con el interruptor en No');
    t.mustNot(/^Frasco \d/m, 'frascos con el interruptor en No');
    t.mustNot(/resultado de biopsias/i, '"retirar resultado de biopsias" con el interruptor en No');
    t.ok(/No/.test(await p.locator('#sec-frascos .bxsw').innerText()), 'UI: el interruptor no quedó en No');
    await p.locator('#sec-frascos .bxsw').click(); await p.waitForTimeout(150);
    x = await t.text();
    t.must(/^Frasco 1:[^\n]*Sydney/m, 'los frascos vuelven al encender (se conservan)');
  } },

  { n: 21, nombre: 'Conclusión en orden del recorrido: hernia > esofagitis A > atrofia > TNE (sin reordenar por gravedad); EDA + colono sin eco del nombre', run: async function (t) {
    await t.normalBtn('eda'); t.exam = 'eda';
    await t.add('esofago', 'eso_hernia_hiatal', { tipo: 'I', z: 36, pinz: 39 });
    await t.add('esofago', 'eso_esofagitis_la', { grado: 'A' });
    await t.setV('estomago', { kimura: 'O-3' });
    await t.add('estomago', 'les_tne', { tipo: 'g1', n: 'múltiples' });
    var x = await t.text(), c = block(x, 'CONCLUSI');
    var iT = c.search(/TUMOR NEUROENDOCRINO/), iA = c.search(/ATR[ÓO]FICO, KIMURA/), iH = c.search(/HERNIA HIATAL/), iE = c.search(/ESOFAGITIS/);
    t.ok(iT >= 0 && iA >= 0 && iH >= 0 && iE >= 0, 'faltan líneas en la conclusión: ' + c.replace(/\n/g, ' | '));
    t.ok(iH < iE && iE < iA && iA < iT, 'orden anatómico incorrecto (hernia > esofagitis > atrofia > TNE): ' + c.replace(/\n/g, ' | '));
    // combinado normal: bajo "COLONOSCOPIA:" no se repite "COLONOSCOPIA SIN HALLAZGOS…"
    await t.normal('ambos'); t.exam = 'ambos';
    var y = await t.text(), cc = y.slice(y.search(/^CONCLUSIÓN:$/m));
    t.must(/^ENDOSCOP[ÍI]A DIGESTIVA ALTA:$[\s\S]*^COLONOSCOP[ÍI]A:$/m, 'subtítulos por examen en la conclusión', cc);
    t.mustNot(/^(ENDOSCOPIA DIGESTIVA ALTA|COLONOSCOPIA) (DENTRO|SIN)\b/m, 'eco del nombre del examen bajo su subtítulo', cc);
  } },

  { n: 22, nombre: 'Buscador con varios comandos: "polipo ascendente 8 asa fria; polipo sigmoides 5" (asa fría, no pinza; dos pólipos)', run: async function (t) {
    var p = t.page;
    await t.normalBtn('colono'); t.exam = 'colono';
    await p.keyboard.press('Control+k'); await p.waitForTimeout(150);
    var inp = p.locator('.ov input').first();
    await inp.fill('polipo ascendente 8 asa fria; polipo sigmoides 5'); await inp.dispatchEvent('input'); await p.waitForTimeout(200);
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    var F = await t.st(function () { return EndoUI.state().sections.colon.findings.map(function (f) { return { fid: f.fid, loc: f.v.loc, size: f.v.size, res: f.v.reseccion }; }); });
    t.ok(F.length === 2 && F.every(function (f) { return f.fid === 'col_polipo'; }), 'se esperaban 2 pólipos: ' + JSON.stringify(F));
    var a = F.filter(function (f) { return /ascendente/.test(f.loc); })[0], b = F.filter(function (f) { return /sigmoides/.test(f.loc); })[0];
    t.ok(a && Number(a.size) === 8 && a.res === 'asa fría', 'pólipo ascendente 8 mm con asa fría: ' + JSON.stringify(a));
    t.ok(b && Number(b.size) === 5, 'pólipo sigmoides 5 mm: ' + JSON.stringify(b));
    var x = await t.text();
    t.mustNot(/pinza fr[íi]a/i, '"pinza fría" cuando se escribió "asa fria"', block(x, 'COLON'));
  } },
  { n: 23, nombre: 'Ligadura programada: puntos rojos, atajo a várices gástricas (Sarin) y sin Kimura por defecto', run: async function (t) {
    var p = t.page;
    await t.plantilla(/^Ligadura programada/i); t.exam = 'eda';
    var x = await t.text();
    t.mustNot(/Kimura/i, 'Kimura en una EDA por várices');
    await t.chip('esofago', 'tam', /^Grandes/);
    await t.chip('esofago', 'rojos', /^Puntos rojos$/);
    await t.chip('esofago', 'gas', /^IGV1$/);
    x = await t.text();
    t.must(/grandes \(F3\)[^.]*con puntos rojos/i, 'várices grandes con puntos rojos', block(x, 'ESÓFAGO'));
    t.must(/v[áa]rices[^.]*\(Sarin IGV1\)/i, 'várices gástricas IGV1 en el cuerpo', block(x, 'ESTÓMAGO'));
    t.must(/V[ÁA]RICES ESOF[ÁA]GICAS[^\n]*GRANDES \(F3\) CON PUNTOS ROJOS/, 'conclusión con puntos rojos', block(x, 'CONCLUSIÓN'));
    t.must(/V[ÁA]RICES G[ÁA]STRICAS IGV1/, 'conclusión várices gástricas IGV1', block(x, 'CONCLUSIÓN'));
    t.mustNot(/Kimura/i, 'Kimura en una EDA por várices');
    var g = await t.st(function () { var e = EndoUI.state().sections.esofago.findings.filter(function (f) { return f.fid === 'hem_varices_eso'; })[0]; return e && e.v.gas; });
    t.ok(g === '', 'el atajo Sarin no quedó vacío («' + g + '»)');
    t.ok(!(await p.locator('#sec-esofago .fld[data-f="gas"]').first().isVisible().catch(function () { return false; })), 'UI: el atajo Sarin sigue visible con várices gástricas ya agregadas');
    var q = (await p.locator('#sec-estomago .addrow').first().innerText().catch(function () { return ''; })) || '';
    t.ok(/portal hipertensiva/i.test(q), 'UI: falta el botón rápido de gastropatía portal hipertensiva en Estómago («' + q.replace(/\s+/g, ' ') + '»)');
    // con signos rojos específicos: «con signos rojos (red wale)»
    await t.chip('esofago', 'rojos', /^Puntos rojos$/);
    await t.chip('esofago', 'rojos', /^Red wale$/);
    x = await t.text();
    t.must(/con signos rojos \(red wale\)/i, 'signos rojos específicos', block(x, 'ESÓFAGO'));
  } },
  { n: 24, nombre: 'Restos alimentarios como hallazgo (buscador), sin Kimura C-0 ni mucosa normal', run: async function (t) {
    await t.normal('eda');
    await t.add('estomago', 'est_bezoar', {});
    var x = await t.text();
    t.must(/restos alimentarios abundantes en el lumen g[áa]strico/i, 'restos alimentarios en el cuerpo', block(x, 'ESTÓMAGO'));
    t.must(/RESTOS ALIMENTARIOS EN EST[ÓO]MAGO, QUE LIMITAN LA EVALUACI[ÓO]N/, 'conclusión restos alimentarios', block(x, 'CONCLUSIÓN'));
    t.mustNot(/Kimura-Takemoto C-0/i, 'Kimura C-0 con restos que limitan');
    t.mustNot(/Bezoar/i, 'bezoar con tipo «Restos alimentarios»');
  } },
  { n: 25, nombre: 'Doble chequeo EDA (ureasa y biopsias), Los Ángeles «grado A de Los Ángeles» y laringe opcional', run: async function (t) {
    var p = t.page;
    await t.normal('eda');
    var x = await t.text();
    t.mustNot(/LARINGE/i, 'laringe sin activarla');
    await t.st(function () { EndoUI.rapido.copy(); });
    await p.waitForTimeout(300);
    var dc = p.locator('.ov.dcov');
    t.ok(await dc.isVisible().catch(function () { return false; }), 'UI: no aparece el doble chequeo al copiar una EDA');
    var cont = p.locator('.ov.guardov .btn.primary');
    t.ok(await cont.isDisabled().catch(function () { return false; }), 'UI: «Copiar» habilitado sin confirmar');
    await dc.locator('.dcrow').filter({ hasText: 'ureasa' }).locator('.chip', { hasText: 'Negativo' }).click();
    await dc.locator('.dcrow').filter({ hasText: 'Biopsias' }).locator('.chip', { hasText: /^No$/ }).click();
    // una sola ventana: respondidas las dos filas, el botón queda activo (o sigue solo si no falta nada más)
    if (await cont.count()) { t.ok(!(await cont.isDisabled({ timeout: 800 }).catch(function () { return false; })), 'UI: «Copiar» sigue deshabilitado tras confirmar'); await cont.click({ timeout: 800 }).catch(function () { }); } await p.waitForTimeout(300);
    t.ok(!(await dc.isVisible().catch(function () { return false; })), 'UI: el doble chequeo no se cerró');
    x = await t.text();
    t.must(/^TEST DE UREASA: SÍ \(NEGATIVO\)$/m, '«TEST DE UREASA: SÍ (NEGATIVO)»');
    t.must(/^BIOPSIAS: No$/m, '«BIOPSIAS: No»');
    var n = await t.st(function () { return document.querySelectorAll('.ov.dcov').length; });
    await t.st(function () { document.querySelectorAll('.ov.guardov').forEach(function (o) { o.remove(); }); EndoUI.rapido.copy(); });
    await p.waitForTimeout(250);
    t.ok(!(await dc.isVisible().catch(function () { return false; })), 'UI: el doble chequeo se repite ya confirmado');
    await t.add('esofago', 'eso_esofagitis_la', { grado: 'A' });
    await t.setV('laringe', { informar: true, signos: ['paquidermia cricofaríngea', 'edema interaritenoideo'] });
    x = await t.text();
    t.must(/ESOFAGITIS EROSIVA GRADO A DE LOS [ÁA]NGELES/, 'orden «grado A de Los Ángeles»', block(x, 'CONCLUSIÓN'));
    t.must(/paquidermia cricofaríngea y edema interaritenoideo/i, 'laringe en el cuerpo', block(x, 'LARINGE'));
    t.must(/LARINGITIS POSTERIOR/, 'laringitis posterior en la conclusión', block(x, 'CONCLUSIÓN'));
    t.ok(x.indexOf('LARINGE:') < x.indexOf('ESÓFAGO:'), 'laringe antes del esófago');
  } },
  { n: 26, nombre: 'Unidades pegadas y elegibles (mm/cm, µg/mcg/mg) y presión del EES opcional', run: async function (t) {
    var p = t.page;
    await t.normal('eda');
    await t.setV('eda_datos', { sedacion: ['lidocaina', 'midazolam', 'fentanilo'], midazolam_mg: 5, fentanilo_ug: 100 });
    var x = await t.text();
    t.must(/midazolam 5mg EV/, 'midazolam 5mg (pegado)'); t.must(/fentanilo 100µg EV/, 'fentanilo 100µg');
    t.mustNot(/Presi[óo]n/i, 'presión del EES sin marcarla');
    await t.setV('esofago', { presion: 'alta' });
    x = await t.text();
    t.must(/esf[íi]nter esof[áa]gico superior, de presi[óo]n alta\./, 'presión alta del EES', block(x, 'ESÓFAGO'));
    await p.evaluate(function () { var s = JSON.parse(localStorage.getItem('endoinforme.v1.settings') || '{}'); });
    var ub = p.locator('#sec-eda_datos .fld[data-f="fentanilo_ug"] .ubtn').first();
    t.ok(await ub.count() > 0, 'UI: falta el botón de unidad del fentanilo');
    if (await ub.count()) { await ub.click(); await p.waitForTimeout(150); await p.locator('#sec-eda_datos .fld[data-f="fentanilo_ug"] .ubtn').first().click(); await p.waitForTimeout(150); }
    x = await t.text();
    t.must(/fentanilo 0,1mg EV/, 'fentanilo en mg (0,1mg) tras elegir la unidad');
    var inp = await p.locator('#sec-eda_datos .fld[data-f="fentanilo_ug"] input').first().inputValue().catch(function () { return ''; });
    t.ok(inp === '0.1', 'UI: el campo muestra 0.1 mg («' + inp + '»)');
    var base = await t.st(function () { return EndoUI.state().sections.eda_datos.v.fentanilo_ug; });
    t.ok(base === 100, 'se guarda en µg (' + base + ')');
    await p.locator('#sec-eda_datos .fld[data-f="fentanilo_ug"] .ubtn').first().click(); await p.waitForTimeout(150);
  } },
  { n: 27, nombre: 'Médico(a) que deriva en el encabezado; recomendaciones para el médico en hoja aparte (no en el informe)', run: async function (t) {
    await t.plantilla(/Barrett/); t.exam = 'eda';
    await t.setV('eda_datos', { derivante: 'Dra. Prueba, Medicina Interna' });
    await t.setF('esofago', 'eso_barrett', { c: 2, m: 4 });
    var x = await t.text(), med = await t.med();
    t.must(/^Médico\(a\) que deriva: Dra\. Prueba, Medicina Interna$/m, 'línea del médico(a) que deriva', x);
    t.mustNot(/ESGE 2023/, 'intervalo de Barrett dentro del informe', x);
    t.must(/^RECOMENDACIONES PARA EL MÉDICO TRATANTE/, 'título de la hoja para el médico', med);
    t.must(/CONCLUSIÓN DEL EXAMEN:[\s\S]*BARRETT/i, 'conclusión en la hoja para el médico', med);
    t.must(/3 años[^\n]*C2\s?M4/i, 'intervalo de Barrett en la hoja para el médico', med);
    var dom = await t.page.evaluate(function () { var m = document.querySelector('#paper .medrec'); return m ? m.querySelectorAll('[data-mr]').length : -1; });
    t.ok(dom === 1, 'hoja aparte con botón Copiar en la vista previa (' + dom + ')');
    t.ok(await t.page.locator('#pvbar .pvlist .pvmed', { hasText: /Imprimir solo la hoja del médico/ }).count() === 1, '«Imprimir solo la hoja del médico» en Más');
    await t.setV('eda_datos', { derivante: '' });
    t.mustNot(/que deriva/, 'línea del médico(a) que deriva vacía', await t.text());
  } },
  { n: 28, nombre: 'Colonoscopia normal: «No se observan lesiones» y sin repetir alcance, ileoscopia ni retrovisión en los datos', run: async function (t) {
    await t.normal('colono');
    await t.setV('col_datos', { ileo_cm: 10, retiro: 10 });
    var x = await t.text();
    t.must(/patrón vascular conservado\. No se observan lesiones\./, '«No se observan lesiones» en el colon normal', block(x, 'COLON'));
    t.mustNot(/^(Alcance: Ciego|Ileoscopia: Sí|Retrovisión rectal:)/m, 'alcance/ileoscopia/retrovisión repetidos en los datos', x);
    t.must(/^Tiempo de retiro: 10min/m, 'tiempo de retiro se mantiene', x);
  } },
  { n: 29, nombre: 'Unidades cm/mm en tamaños (esofagitis, Praga, hernia) sin tocar distancias desde arcada', run: async function (t) {
    var p = t.page;
    await t.normal('eda');
    await t.add('esofago', 'eso_esofagitis_la', { grado: 'B', ext: 0.4 });
    var x = await t.text();
    t.must(/0,4 ?cm/, 'extensión 0,4cm en cm por defecto', block(x, 'ESÓFAGO'));
    var ub = p.locator('.fld[data-f="ext"] .ubtn').first();
    t.ok(await ub.count() > 0, 'UI: falta el botón cm/mm en «Extensión proximal a la línea Z»');
    if (await ub.count()) { await ub.click(); await p.waitForTimeout(200); }
    var inp = await p.locator('.fld[data-f="ext"] input').first().inputValue().catch(function () { return ''; });
    t.ok(inp === '4', 'UI: el campo muestra 4 mm («' + inp + '»)');
    x = await t.text();
    t.must(/4 ?mm/, 'extensión en mm (4mm) tras elegir la unidad', block(x, 'ESÓFAGO'));
    t.mustNot(/0,4 ?cm/, 'sigue en cm', block(x, 'ESÓFAGO'));
    t.ok(await p.locator('.fld[data-f="lineaZ"] .ubtn').count() === 0, 'UI: la línea Z desde arcada no debe tener botón cm/mm');
  } },
  { n: 30, nombre: 'Biopsias apagadas por defecto (salvo Sydney) y doble chequeo obligatorio también en colonoscopia', run: async function (t) {
    var p = t.page, sw = p.locator('#sec-frascos .bxsw');
    await t.normalBtn('colono'); t.exam = 'colono';
    t.ok(!/\bon\b/.test((await sw.getAttribute('class')) || ''), 'UI: colonoscopia normal parte con biopsias apagadas');
    var x = await t.text();
    t.mustNot(/BIOPSIAS:\s*\n?\s*Frasco/i, 'frascos sin haberlos pedido', x);
    var cp = p.locator('button.big', { hasText: /Copiar informe/ }).first(); t.ok(await cp.count() > 0, 'UI: no encuentro el botón Copiar informe');
    if (await cp.count()) { await cp.click(); await p.waitForTimeout(300); t.ok(await p.locator('.ov.dcov').count() > 0, 'UI: falta el doble chequeo de biopsias en colonoscopia'); await p.keyboard.press('Escape'); }
    await t.normal('eda'); t.exam = 'eda';
    await t.chip('eda_datos', 'indicacion', /^Dispepsia/);
    await p.waitForTimeout(150);
    t.ok(/\bon\b/.test((await p.locator('#sec-frascos .bxsw').getAttribute('class')) || ''), 'UI: con indicación de Sydney (dispepsia) las biopsias se encienden');
  } },
  { n: 31, nombre: 'Se escribe «pinza», nunca «pinza fría»', run: async function (t) {
    await t.normal('colono'); t.exam = 'colono';
    await t.add('colon', 'col_polipo', { reseccion: 'pinza fría', tam: 3 });
    var x = await t.text();
    t.mustNot(/pinza fr[íi]a/i, '«pinza fría» en el informe', x);
    t.must(/con pinza/i, 'resección con pinza', x);
  } },
  { n: 32, nombre: 'EII: calprotectina, tratamiento actual al final de la conclusión, scores plegables y hallazgos de EII', run: async function (t) {
    var p = t.page;
    await t.plantilla(/Colitis ulcerosa/); t.exam = 'colono';
    var pan = p.locator('#sec-col_datos .eiipanel');
    t.ok(await pan.count() > 0 && await pan.isVisible(), 'UI: falta el panel EII en Datos del examen');
    t.ok(await p.locator('#sec-col_datos .eiisc').filter({ hasText: 'Mayo endoscópico' }).count() > 0, 'UI: falta el score Mayo endoscópico');
    t.ok(await p.locator('#sec-col_datos .eiisc').filter({ hasText: 'UCEIS' }).count() > 0, 'UI: falta el score UCEIS');
    // clic real en la tabla de Mayo: 3
    await p.locator('#sec-col_datos .eiisc').filter({ hasText: 'Mayo endoscópico' }).locator('tr').filter({ hasText: /^3/ }).first().click(); await p.waitForTimeout(150);
    // minimizar y volver a abrir
    await p.locator('#sec-col_datos .eiisc > summary').first().click(); await p.waitForTimeout(80);
    t.ok(!(await p.locator('#sec-col_datos .eiisc').first().evaluate(function (d) { return d.open; })), 'UI: el score no se minimiza');
    await t.setV('col_datos', { calpro: 450, calpro_f: '10-11-2026', tb: 'infliximab endovenoso', tb_dosis: '5 mg/kg', tb_frec: 'cada 8 semanas', tconv: ['azatioprina'] });
    var x = await t.text(), cc = block(x, 'CONCLUSIÓN');
    t.must(/Calprotectina fecal: 450µg\/g \(10-11-2026\)/, 'calprotectina con fecha', x);
    t.must(/Mayo endoscópico 3/, 'Mayo 3 desde la tabla', x);
    var L = cc.split('\n').filter(Boolean);
    t.must(/ESTUDIO REALIZADO BAJO TRATAMIENTO CON: INFLIXIMAB ENDOVENOSO 5MG\/KG CADA 8 SEMANAS Y AZATIOPRINA/, 'tratamiento al final de la conclusión', cc);
    t.ok(/BAJO TRATAMIENTO/.test(L[L.length - 1] || ''), 'el tratamiento debe ser la última línea de la conclusión');
    t.mustNot(/En tratamiento actual con/, 'tratamiento repetido en el cuerpo', x);
    // hallazgos de EII seleccionables en el colon
    await t.setF('colon', 'eii_hallazgos', { locs: ['colon sigmoides'], act: ['eritema', 'friabilidad'], ulc: ['úlceras superficiales'] });
    x = await t.text();
    t.must(/En colon sigmoides se observan eritema, friabilidad y úlceras superficiales/, 'hallazgos de EII en el colon', block(x, 'COLON'));
  } },
  { n: 33, nombre: 'EII Crohn: SES-CD y Harvey-Bradshaw en el panel; sin panel EII en colonoscopia común', run: async function (t) {
    var p = t.page, x;
    await t.plantilla(/Crohn/); t.exam = 'colono';
    await t.setF('ileon', 'eii_crohn', CD_EJ); // la plantilla ya no trae puntajes: los pone el médico
    t.ok(await p.locator('#sec-col_datos .eiisc').filter({ hasText: 'SES-CD' }).count() > 0, 'UI: falta SES-CD');
    t.ok(await p.locator('#sec-col_datos .eiisc').filter({ hasText: 'Harvey-Bradshaw' }).count() > 0, 'UI: falta Harvey-Bradshaw');
    await t.setV('col_datos', { hbi_bien: '1', hbi_dolor: '1', hbi_dep: 3, hbi_masa: '0', hbi_comp: ['artralgias'], tb: 'sin' });
    x = await t.text();
    t.must(/Índice de Harvey-Bradshaw: 6 \(actividad clínica leve\)/, 'Harvey-Bradshaw', x);
    t.must(/ESTUDIO REALIZADO SIN TRATAMIENTO ACTUAL/, 'sin tratamiento', block(x, 'CONCLUSIÓN'));
    t.must(/Mucosa de colon transverso, descendente y sigmoides de aspecto normal/, 'colon igual que antes con el ítem de EII vacío', block(x, 'COLON'));
    // colonoscopia común: sin panel EII
    await t.normal('colono');
    t.ok(!(await p.locator('#sec-col_datos .eiipanel').isVisible()), 'UI: el panel EII no debe aparecer en una colonoscopia que no es de EII');
    x = await t.text();
    t.mustNot(/TRATAMIENTO CON|Calprotectina/, 'datos de EII en colonoscopia común', x);
  } },

  { n: 34, nombre: 'Auditoría v1.2.45: LST no resecada con biopsias y fístula con bordes infiltrados crean su frasco; aviso de dolor post-ligadura junto al régimen; Sydney en anemia; dieta y control en cáusticos', run: async function (t) {
    var x;
    await t.normal('colono');
    await t.add('colon', 'col_lst', { biopsias: true });
    x = await t.text();
    t.must(/Se toman biopsias dirigidas/, 'texto de biopsias dirigidas', block(x, 'COLON'));
    t.must(/^BIOPSIAS: S[íi]$/m, '«BIOPSIAS: Sí» con LST biopsiada'); t.must(/^Frasco 1: /m, 'frasco de la LST biopsiada');
    await t.normal('eda');
    await t.add('estomago', 'x_fistula_est', { signos: ['infiltrados'] });
    x = await t.text();
    t.must(/Se toman biopsias de los bordes/, 'texto de biopsias de la fístula', block(x, 'ESTÓMAGO'));
    t.must(/^Frasco 1: Bordes de orificio fistuloso/m, 'frasco de la fístula');
    await t.page.evaluate(function () { EndoUI.showHome(); }); await t.page.waitForTimeout(200);
    await t.plantilla(/Ligadura programada/); t.exam = 'eda';
    x = await t.text();
    t.must(/Régimen líquido frío[^\n]*Puede presentar dolor retroesternal o disfagia leve transitoria\./, 'aviso de dolor post-ligadura junto al régimen', x);
    t.mustNot(/carvedilol según indicación de médico tratante\. Puede presentar/, 'aviso de dolor pegado al betabloqueo', x);
    // plantilla Anemia o sospecha celíaca: Sydney (frasco 1) + bulbo y segunda porción (v1.2.45, Lucho)
    await t.page.evaluate(function () { EndoUI.showHome(); }); await t.page.waitForTimeout(200);
    await t.plantilla(/Anemia o sospecha celíaca/); t.exam = 'eda';
    x = await t.text();
    var bx = block(x, 'BIOPSIAS');
    t.must(/^BIOPSIAS: S[íi]$/m, '«BIOPSIAS: Sí» en anemia', x);
    t.must(/Frasco 1: Protocolo Sydney[^\n]*5 muestras/, 'Sydney en frasco 1', x);
    t.must(/Frasco 2: Bulbo duodenal, 2 muestras/, 'bulbo en frasco 2', x);
    t.must(/Frasco 3: Segunda porción duodenal, 4 muestras/, 'segunda porción en frasco 3', x);
    // cáusticos (v1.2.45, Lucho): Zargar ≤ IIa con dieta y control; ≥ IIb con control a las 3 a 6 semanas en la hoja del médico
    await t.page.evaluate(function () { EndoUI.showHome(); document.querySelectorAll('#home .hqmore').forEach(function (b) { b.click(); }); }); await t.page.waitForTimeout(200);
    await t.plantilla(/Ingesta de cáusticos/); t.exam = 'eda';
    x = await t.text();
    t.must(/Zargar IIa \(bajo riesgo de estenosis\): realimentación precoz/, 'dieta en cáusticos de bajo riesgo', x);
    t.must(/^\d\.- Control con médico tratante/m, 'control con médico tratante en cáusticos', x);
    await t.setF('esofago', 'eso_caustica', { grado: 'IIb' });
    t.must(/control a las 3 a 6 semanas por riesgo de estenosis cáustica \(Zargar IIb\)/, 'control 3 a 6 semanas', await t.med());
  } },
];
// Casos agregados por auditoría (v1.2.47+): cada archivo de tools/casos-extra/ exporta un arreglo de casos con el mismo formato.
(function () {
  var dir = path.join(__dirname, 'casos-extra');
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).filter(function (f) { return /\.js$/.test(f); }).sort().forEach(function (f) {
    CASOS = CASOS.concat(require(path.join(dir, f)));
  });
  CASOS.sort(function (a, b) { return a.n - b.n; });
})();

// ---------------------------------------------------------------------------
async function main() {
  var browser = await pw.chromium.launch();
  var res = [], t0 = Date.now();
  console.log('Casos clínicos · ' + path.relative(process.cwd(), HTML) + '\n');
  for (var i = 0; i < CASOS.length; i++) {
    var c = CASOS[i]; if (SOLO && SOLO.indexOf(c.n) < 0) continue;
    var t = null, ex = null;
    try {
      t = await makeCtx(browser, { locked: c.locked });
      await c.run(t);
      if (!c.locked && t.texts.length === 0) await t.text();
    } catch (e) { ex = e; }
    var fails = t ? t.fails.slice() : [];
    if (ex) fails.push('excepción: ' + String(ex.message || ex).split('\n').slice(0, 5).map(function (l) { return l.trim(); }).join(' | ').slice(0, 600));
    if (t) {
      t.texts.forEach(function (x) { globalChecks(x.txt, x).forEach(function (m) { if (fails.indexOf(m) < 0) fails.push(m); }); });
      t.errors.forEach(function (m) { fails.push('pageerror: ' + m); });
      if (VER) t.texts.forEach(function (x, k) { console.log('---- caso ' + c.n + ' texto ' + (k + 1) + ' ----\n' + x.txt + '\n'); });
      await t.context.close();
    }
    res.push({ c: c, fails: fails, note: t && t.note });
    console.log((fails.length ? '✗ ' : '✓ ') + String(c.n).padStart(2) + '. ' + c.nombre + (t && t.note ? '  [' + t.note + ']' : ''));
    fails.forEach(function (m) { console.log('      · ' + m); });
  }
  await browser.close();
  var bad = res.filter(function (r) { return r.fails.length; });
  console.log('\n' + (res.length - bad.length) + '/' + res.length + ' casos OK' + (bad.length ? ' · fallan: ' + bad.map(function (r) { return r.c.n; }).join(', ') : '') + ' · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  process.exit(bad.length ? 1 : 0);
}
main().catch(function (e) { console.error(e); process.exit(2); });

// ---------------------------------------------------------------------------
// CÓMO AGREGAR UN CASO NUEVO
// 1. Agrega un objeto al arreglo CASOS: { n: <número siguiente>, nombre: '...', run: async function (t) { ... } }.
//    Usa locked: true solo si el caso debe partir SIN desbloqueo (pantalla de clave).
// 2. Arma el informe como el médico:
//      await t.normalBtn('eda'|'colono')      botón "EDA normal"/"Colonoscopia normal" del inicio (clic real)
//      await t.plantilla(/Barrett/)           plantilla de fábrica del inicio por su nombre (clic real)
//      await t.normal('ambos')                EndoUI.loadNormal (para EDA + colono)
//      await t.setV('col_datos', {...})       cambia campos de una sección y re-renderiza
//      await t.add('colon', 'col_polipo', {...})   agrega un hallazgo con sus valores
//      await t.setF('esofago', 'eso_barrett', {...}) cambia el primer hallazgo de ese tipo
//      await t.chip('eda_proc', 'ureasa', /^No realizado$/)  clic real en un chip visible
//      t.page                                 página de Playwright para clicks/locators propios
// 3. Lee el texto con  var x = await t.text();  (cada lectura pasa también por las reglas globales de redacción).
//    Fija t.exam ('eda'|'colono'|'ambos') para que la regla "Sydney nunca en colonoscopia" sepa qué revisar;
//    si el caso pide Baveno o tolerancia a propósito, pon t.baveno = true / t.tolerancia = true antes de t.text().
// 4. Asserts semánticos (sobre lo clínicamente correcto, no sobre la frase exacta):
//      t.must(/regex/, 'qué falta', block(x, 'BIOPSIAS'))     debe aparecer (3er arg opcional: parte del texto)
//      t.mustNot(/regex/, 'qué sobra', block(x, 'PROCEDIMIENTOS'))
//      t.ok(condición, 'mensaje si falla')                     asserts de UI o de estado
//    block(x, 'NOMBRE') devuelve el contenido de la sección "NOMBRE:"; byExam(x) separa { eda, colono }.
// 5. Corre solo tu caso con  SOLO=20 VER=1 node tools/casos.js  y luego la batería completa.
