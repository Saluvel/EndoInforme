// Plantillas ampliadas (Lucho, 2026-12-22): las 86 cargan limpias, ninguna trae medidas inventadas, lo que no se puede
// saber se pide («Falta por llenar» / «por confirmar») y el inicio las agrupa con buscador. Rango n 150-155. Sin datos de pacientes.
'use strict';
var falta = function (t) { return t.page.evaluate(function () { return EndoUI.hoja.qualityItems().filter(function (x) { return !x.ok; }).map(function (x) { return (x.empty ? 'FALTA ' : 'CONF ') + x.label; }); }); };
module.exports = [
  { n: 150, nombre: 'Todas las plantillas cargan sin errores ni huecos, con grupo y nombre propio', run: async function (t) {
    var L = await t.page.evaluate(function () {
      return EndoApp._R.presets.map(function (p) { var st = JSON.parse(JSON.stringify(p.state)); st.exam = p.exam; EndoUI.loadState(st, p.label); return { id: p.id, label: p.label, group: p.group, exam: p.exam, txt: EndoUI.toText() }; });
    });
    t.ok(L.length >= 86, 'hay ' + L.length + ' plantillas, se esperaban al menos 86');
    var ids = {}, labs = {};
    L.forEach(function (p) {
      t.ok(!ids[p.id], 'id repetido ' + p.id); ids[p.id] = 1;
      t.ok(!labs[p.exam + p.label], 'nombre repetido ' + p.label); labs[p.exam + p.label] = 1;
      t.ok(p.group, p.id + ' sin grupo');
      t.mustNot(/undefined|NaN|\[object|\bnull\b| {2,}\S| [,.;]|\.\.|\(\s*\)/, 'hueco en ' + p.id, p.txt.replace(/^ +/gm, ''));
      t.mustNot(/pinza fría|saliva|sugerente de (infección|H)|Baveno|^Tolerancia:|rezum|pezón/im, 'redacción que Lucho no usa en ' + p.id, p.txt);
      t.must(/CONCLUSIÓN/, 'conclusión en ' + p.id, p.txt);
      t.must(/^(Indicación|Indicaciones)[^\n]*: *\S/m, 'indicación en ' + p.id, p.id === 'pre_col_incompleta' ? 'Indicación: la elige el médico' : p.txt);
    });
  } },
  { n: 151, nombre: 'Ninguna plantilla trae de fábrica tamaños, bandas, volúmenes ni puntajes', run: async function (t) {
    var bad = await t.page.evaluate(function () {
      var NO = /^(size|smin|smax|bandas|clips_n|adr_ml|ciano_ml|vol|d_ini|d_fin|diam|cmd|cmh|c|m|z|pinz|circ|mayo|rut|goligher|cm|piel|largo|retiro|bost_.*)$/, out = [];
      EndoApp._R.presets.forEach(function (p) { Object.keys(p.state.sections).forEach(function (k) {
        var s = p.state.sections[k], see = function (v, w) { Object.keys(v || {}).forEach(function (f) { if (NO.test(f) && v[f] !== '' && v[f] != null) out.push(p.id + ' ' + w + '.' + f + '=' + v[f]); }); };
        see(s.v, k); (s.findings || []).forEach(function (fi) { see(fi.v, fi.fid); });
      }); });
      return out;
    });
    t.ok(!bad.length, 'medidas de fábrica: ' + bad.join(', '));
    // y tampoco las agrega el valor por defecto del hallazgo: el texto de lesiones no lleva mm
    var mm = await t.page.evaluate(function () {
      return EndoApp._R.presets.filter(function (p) { return /polip|lst|neo|subepit|superficial|ulcera/.test(p.id); }).filter(function (p) { var st = JSON.parse(JSON.stringify(p.state)); st.exam = p.exam; EndoUI.loadState(st, p.label); return /\d ?mm\b/.test(EndoUI.toText()); }).map(function (p) { return p.id; });
    });
    t.ok(!mm.length, 'tamaño en mm sin que el médico lo ponga: ' + mm.join(', '));
  } },
  { n: 152, nombre: 'La plantilla pide lo que no sabe: vacío falta, ejemplo por confirmar, cambiado queda listo', run: async function (t) {
    await t.plantilla(/^Sangrado variceal esofágico/i); t.exam = 'eda';
    var q = (await falta(t)).join('|');
    t.must(/FALTA [^|]*Nº de bandas/, 'pide el n.º de bandas', q);
    t.must(/CONF Várices esofágicas: Tamaño/, 'tamaño de ejemplo por confirmar', q);
    t.must(/CONF Várices esofágicas: Signos rojos/, 'signos rojos vacíos se confirman, no faltan', q);
    await t.setF('esofago', 'hem_varices_eso', { bandas: 5, tam: 'medianas' });
    q = (await falta(t)).join('|');
    t.mustNot(/bandas/, 'bandas ya puestas', q); t.mustNot(/Várices esofágicas: Tamaño/, 'tamaño ya cambiado', q);
    await t.page.evaluate(function () { EndoUI.hoja.qualityItems().filter(function (x) { return /Signos rojos/.test(x.label); }).forEach(EndoUI.hoja.qconfirm); });
    t.mustNot(/Signos rojos/, 'signos rojos confirmados', (await falta(t)).join('|'));
    // por sección (Kimura y EGGIM)
    await t.page.evaluate(function () { var p = EndoApp._R.presets.filter(function (x) { return x.id === 'pre_eda_atrofia_mi'; })[0], st = JSON.parse(JSON.stringify(p.state)); st.exam = 'eda'; EndoUI.loadState(st, p.label); });
    t.must(/FALTA Estómago: Atrofia Kimura/, 'pide Kimura', (await falta(t)).join('|'));
    await t.setV('estomago', { kimura: 'C-2', eg_ame: '1', eg_ama: '1', eg_inc: '1', eg_cme: '0', eg_cma: '0' });
    t.mustNot(/Kimura|EGGIM/, 'Kimura y EGGIM listos', (await falta(t)).join('|'));
    await t.text();
    t.must(/GASTROPATÍA CRÓNICA DE ASPECTO ENDOSCÓPICO ATRÓFICO[^\n]*KIMURA-TAKEMOTO C-2[^\n]*METAPLASIA INTESTINAL[^\n]*EGGIM 3\/10/i, 'atrofia y metaplasia en una línea', t.block('CONCLUSIÓN'));
  } },
  { n: 153, nombre: 'Biopsias por escenario: eosinofílica en dos frascos, colitis microscópica derecho e izquierdo', run: async function (t) {
    var get = function (id) { return t.page.evaluate(function (id) { var p = EndoApp._R.presets.filter(function (x) { return x.id === id; })[0], st = JSON.parse(JSON.stringify(p.state)); st.exam = p.exam; EndoUI.loadState(st, p.label); return EndoUI.toText(); }, id); };
    var x = await get('pre_eda_disfagia');
    t.must(/Esófago distal, 3 muestras/, 'distal', x); t.must(/Esófago medio y proximal, 3 muestras/, 'proximal', x);
    x = await get('pre_col_diarrea');
    t.must(/Colon derecho, 2 muestras/, 'derecho', x); t.must(/Colon izquierdo, 2 muestras/, 'izquierdo', x);
    x = await get('pre_ambos_diarrea');
    t.must(/Segunda porción duodenal, 4 muestras/, 'duodeno', x); t.must(/COLONOSCOPIA/, 'bloque de colonoscopia', x); t.must(/Colon izquierdo, 2 muestras/, 'colon', x);
  } },
  { n: 154, nombre: 'Inicio: «Ver más» agrupa, el buscador filtra por sinónimo y EDA + Colono tiene plantillas', run: async function (t) {
    var hq = t.page.locator('#home .hq').filter({ has: t.page.locator('.hnorm[data-normal="eda"]') }).first();
    t.ok(await hq.locator('.hqrow:visible').count() === 7, 'plegado muestra 7');
    await hq.locator('.hqmore').click();
    t.ok(await hq.locator('.hqg:visible').count() >= 6, 'títulos de grupo al desplegar');
    t.ok(await hq.locator('.hqrow:visible').count() === 50, 'las 50 de EDA a la vista');
    await hq.locator('.hqq').fill('sandía');
    t.ok(await hq.locator('.hqrow:visible').count() === 1, '«sandía» deja una');
    t.must(/GAVE/, 'es la de GAVE', await hq.locator('.hqrow:visible').first().innerText());
    await hq.locator('.hqq').fill('zzzz'); t.ok(await hq.locator('.hqnone').isVisible(), 'aviso de sin resultados');
    await hq.locator('.hqq').fill(''); await hq.locator('.hqmore').click();
    t.ok(await hq.locator('.hqrow:visible').count() === 7, 'vuelve a 7');
    await t.plantilla(/Tamizaje gástrico y colorrectal/); t.exam = 'ambos';
    var x = await t.text(); t.must(/EGGIM 0\/10/, 'EGGIM', x); t.must(/COLONOSCOPIA/, 'colonoscopia', x);
  } },
  { n: 155, nombre: 'Guardar versión propia conserva lo que se pide y no arrastra confirmaciones', run: async function (t) {
    var row = t.page.locator('#home .hqrow').filter({ hasText: /^Sangrado variceal esofágico/ }).first();
    if (!(await row.isVisible())) await t.page.locator('#home .hqmore').first().click();
    await row.locator('.hqe').first().click(); await t.page.locator('.hqmenu button', { hasText: 'Editar plantilla' }).click(); await t.page.waitForTimeout(250);
    await t.page.getByRole('button', { name: /^Guardar/ }).first().click(); await t.page.waitForTimeout(250);
    var ask = await t.page.evaluate(function () { var L = JSON.parse(localStorage.getItem('endoinforme.v1.templates') || localStorage.getItem('endoinforme.v1.tpl') || '[]'); var f = L.length && L[0].state.sections.esofago.findings[0]; return f ? JSON.stringify(f.ask) : 'sin plantilla'; });
    t.must(/^\[.*"bandas".*\]$/, 'ask guardado como lista', ask);
  } }
];
