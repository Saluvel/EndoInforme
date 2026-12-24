// Casos de regresión de la comisión fix-dec (v1.2.47): decisiones clínicas aprobadas por Lucho
// (HEM-9b, TERAP-11, HEM-15, TERAP-14, EDA-10, EDA-14, EII-16, EII-11, UX-4, TERAP-18). Rango n 87-99. Sin datos de pacientes.
'use strict';
module.exports = [
  {
    n: 87, nombre: 'HEM-9b úlcera post-ligadura sangrante: conducta de hipertensión portal, sin esquema de úlcera péptica', run: async function (t) {
      await t.normal('eda');
      await t.add('esofago', 'eso_ulcera', { causa: 'post-ligadura', forrest: 'Ib' });
      await t.text();
      var pie = t.block('RECOMENDACIONES');
      t.must(/ceftriaxona/, 'ceftriaxona en el pie', pie);
      t.must(/vasoactivo/, 'vasoactivo en el pie', pie);
      t.mustNot(/bolo de 80\s?mg|IBP|bomba de protones|Helicobacter|Suspender AINE/, 'conducta de úlcera péptica (bolo IBP, H. pylori, AINE)', pie);
      var med = await t.med();
      t.must(/Úlcera post-ligadura con sangrado[^\n]*hipertensión portal/, 'hoja médica: manejo como hemorragia por hipertensión portal', med);
      t.mustNot(/Helicobacter|bolo de 80/, 'H. pylori o bolo IBP en la hoja', med);
      // la úlcera esofágica péptica Forrest Ib sigue con su conducta de úlcera péptica
      await t.normal('eda');
      await t.add('esofago', 'eso_ulcera', { causa: 'péptica', forrest: 'Ib' });
      await t.text();
      t.must(/Inhibidor de bomba de protones en dosis altas/, 'úlcera péptica conserva el IBP en dosis altas', t.block('RECOMENDACIONES'));
      t.mustNot(/ceftriaxona/, 'ceftriaxona en úlcera péptica', t.block('RECOMENDACIONES'));
    }
  },
  {
    n: 88, nombre: 'TERAP-11 pila de botón esofágica con úlcera: hospitalizado, régimen propio y conducta en la hoja médica', run: async function (t) {
      await t.normal('eda');
      await t.add('eda_proc', 'tx_cuerpo_extrano', { tipo: 'pila', loc: 'tercio superior del esófago', mucosa: 'ulcera' });
      await t.text();
      var pie = t.block('RECOMENDACIONES');
      t.must(/Pila de botón con úlcera esofágica: hospitalización[^\n]*régimen cero inicial/, 'pie: hospitalización y régimen cero inicial', pie);
      t.mustNot(/Régimen liviano durante las próximas 8 horas|No conducir/, 'alta ambulatoria estándar', pie);
      var med = await t.med();
      t.must(/Pila de botón esofágica con úlcera por decúbito: observación hospitalaria[^\n]*fístula traqueoesofágica o aortoesofágica[^\n]*estenosis/, 'hoja médica: vigilancia de complicaciones tardías y control por estenosis', med);
      // lesión superficial (hallazgo esofágico): régimen líquido 24 h, ambulatorio, línea de vigilancia en la hoja
      await t.normal('eda');
      await t.add('esofago', 'eso_cuerpo_extrano', { tipo: 'pila', manejo: 'red', mucosa: 'erosiones' });
      await t.text();
      t.must(/Pila de botón con lesión superficial del esófago: régimen líquido durante 24 horas/, 'pie: régimen líquido 24 h', t.block('RECOMENDACIONES'));
      t.mustNot(/Régimen liviano durante las próximas 8 horas/, 'régimen liviano estándar', t.block('RECOMENDACIONES'));
      t.must(/lesión superficial de la mucosa[^\n]*vigilancia clínica/, 'hoja médica: vigilancia', await t.med());
      // mucosa indemne: alta estándar, sin indicación de pila
      await t.normal('eda');
      await t.add('eda_proc', 'tx_cuerpo_extrano', { tipo: 'pila', loc: 'tercio superior del esófago', mucosa: 'indemne' });
      await t.text();
      t.mustNot(/Pila de botón/, 'indicación de pila con mucosa indemne', t.block('RECOMENDACIONES'));
    }
  },
  {
    n: 89, nombre: 'HEM-15 umbral transfusional, esquema de IBP EV y TIPS preventivo en la hoja; en el pie solo las órdenes', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'hem_ulcera', { forrest: 'IIa', tx: ['adrenalina', 'clips'], resultado: 'lograda' });
      await t.add('esofago', 'hem_varices_eso', { tam: 'grandes', txv: ['ligadura'], sangrado: 'activo' });
      await t.text();
      var pie = t.block('RECOMENDACIONES');
      t.must(/Inhibidor de bomba de protones en dosis altas endovenoso por 72 horas/, 'pie: IBP (orden)', pie);
      t.must(/Régimen cero durante 6 horas/, 'pie: régimen', pie);
      t.must(/ceftriaxona/, 'pie: ceftriaxona', pie);
      t.must(/vasoactivo/, 'pie: vasoactivo', pie);
      t.mustNot(/Hb <|umbral transfusional|80\s?mg|8\s?mg\/h|TIPS|Child-Pugh/, 'umbral, esquema EV o TIPS en el pie', pie);
      var med = await t.med();
      t.must(/bolo de 80\s?mg EV seguido de infusión continua de 8\s?mg\/h/, 'hoja: esquema de IBP EV', med);
      t.must(/Umbral transfusional restrictivo: Hb < 7\s?g\/dL/, 'hoja: umbral transfusional', med);
      t.must(/TIPS preventivo[^\n]*Child-Pugh C < 14/, 'hoja: criterios de TIPS preventivo', med);
    }
  },
  {
    n: 90, nombre: 'TERAP-14 re-ligadura y control de várices solo en el pie (no repetidos en la hoja)', run: async function (t) {
      await t.normal('eda');
      await t.add('esofago', 'hem_varices_eso', { tam: 'medianas', txv: ['ligadura'] });
      await t.text();
      t.must(/Nueva EDA con ligadura en 2 a 4 semanas/, 'pie: re-ligadura', t.block('RECOMENDACIONES'));
      t.mustNot(/Nueva EDA con ligadura|Várices erradicadas/, 're-ligadura repetida en la hoja', await t.med());
      // erradicadas con ligadura de consolidación: el pie dice el control de erradicación (no «nueva ligadura en 2 a 4 semanas»)
      await t.normal('eda');
      await t.add('esofago', 'hem_varices_eso', { estado: 'erradicadas', txv: ['ligadura'] });
      await t.text();
      t.must(/Várices erradicadas: EDA de control en 3 a 6 meses/, 'pie: control de várices erradicadas', t.block('RECOMENDACIONES'));
      t.mustNot(/Nueva EDA con ligadura/, '«nueva ligadura» con várices erradicadas', t.block('RECOMENDACIONES'));
      t.mustNot(/Várices erradicadas/, 'control de erradicación repetido en la hoja', await t.med());
      // sin «Sugerir indicaciones según terapia» el control no se pierde: queda en la hoja
      await t.normal('eda');
      await t.add('esofago', 'hem_varices_eso', { tam: 'medianas', txv: ['ligadura'] });
      await t.setAlta({ auto_tx: false });
      await t.text();
      t.must(/Nueva EDA con ligadura/, 'hoja: re-ligadura cuando el pie no la trae', await t.med());
    }
  },
  {
    n: 91, nombre: 'EDA-10 Kimura O-3 + gastritis autoinmune con antro respetado: aviso en pantalla, el informe no cambia', run: async function (t) {
      var avisos = function () { return t.page.evaluate(function () { return EndoUI.hoja.qualityItems().map(function (x) { return x.label; }).join(' | '); }); };
      await t.normal('eda');
      await t.add('estomago', 'est_autoinmune', {});
      await t.text();
      var antes = t.last;
      t.ok(!/se contradicen/.test(await avisos()), 'aviso sin Kimura');
      await t.setV('estomago', { kimura: 'O-3' });
      var x = await t.text();
      var q = await avisos();
      t.ok(/Kimura-Takemoto O-3[^|]*antro respetado se contradicen/.test(q), 'falta el aviso Kimura/antro respetado (avisos: ' + q + ')');
      t.mustNot(/se contradicen/, 'aviso dentro del informe', x);
      t.must(/KIMURA-TAKEMOTO O-3/, 'el informe conserva el Kimura elegido', t.block('CONCLUSIÓN'));
      t.must(/CON ANTRO RESPETADO, SUGERENTE DE GASTRITIS ATRÓFICA AUTOINMUNE/, 'el informe conserva la línea autoinmune', t.block('CONCLUSIÓN'));
      t.ok(antes !== x, 'control: el Kimura cambia el texto');
    }
  },
  {
    n: 92, nombre: 'EDA-14 «Sospecha de parasitosis» sin biopsias marcadas: el texto no afirma biopsias; con biopsias, sí y con frasco', run: async function (t) {
      await t.normal('eda');
      await t.add('duodeno', 'duo_parasitos', {});
      await t.text();
      t.mustNot(/biopsias/i, 'biopsias afirmadas sin marcarlas', t.block('DUODENO') + '\n' + t.block('CONCLUSIÓN'));
      t.must(/^BIOPSIAS: No$/m, '«BIOPSIAS: No»');
      // estado sin el campo (informe guardado o pegado de una versión anterior): tampoco se afirman
      await t.st(function () { var f = EndoUI.state().sections.duodeno.findings.filter(function (x) { return x.fid === 'duo_parasitos'; })[0]; delete f.v.biopsia; EndoUI.rapido.renderAll(); });
      await t.text();
      t.mustNot(/biopsias/i, 'biopsias afirmadas con el campo vacío', t.block('DUODENO') + '\n' + t.block('CONCLUSIÓN'));
      await t.setF('duodeno', 'duo_parasitos', { biopsia: true });
      await t.text();
      t.must(/se toman biopsias de segunda porción duodenal/, 'biopsias marcadas en el cuerpo', t.block('DUODENO'));
      t.must(/SE TOMAN BIOPSIAS DUODENALES/, 'biopsias en la conclusión', t.block('CONCLUSIÓN'));
      t.must(/^BIOPSIAS: S[íi]$/m, '«BIOPSIAS: Sí» con frasco');
    }
  },
  {
    n: 93, nombre: 'EII-16 Montreal: unión rectosigmoidea sigue siendo E1 y la ayuda dice «hasta la unión rectosigmoidea»', run: async function (t) {
      await t.normal('colono');
      await t.add('recto', 'eii_cu', { hasta: 'unión rectosigmoidea', mayo: '1' });
      await t.text();
      t.must(/E1 \(proctitis ulcerosa\)|PROCTITIS ULCEROSA/i, 'unión rectosigmoidea = E1');
      var ui = await t.page.evaluate(function () { return document.body.innerHTML; });
      t.ok(/limitado al recto \(hasta la unión rectosigmoidea\)/.test(ui), 'ayuda del chip E1 con «hasta la unión rectosigmoidea»');
      t.ok(!/distal a la unión rectosigmoidea/.test(ui), 'la ayuda aún dice «distal a la unión rectosigmoidea»');
    }
  },
  {
    n: 94, nombre: 'EII-11 scores EII sin valor de fábrica: CU sin Mayo/UCEIS/cm y Crohn sin SES-CD; avisos en pantalla', run: async function (t) {
      var avisos = function () { return t.page.evaluate(function () { return EndoUI.hoja.qualityItems().filter(function (x) { return x.warn; }).map(function (x) { return x.label; }).join(' | '); }); };
      await t.normal('colono');
      await t.add('colon', 'eii_cu', {});
      await t.add('ileon', 'eii_crohn', {});
      var x = await t.text();
      t.mustNot(/Mayo endosc[óo]pico \d|\(Mayo \d|UCEIS \d|SES-CD|\d+cm del margen anal/i, 'puntaje de fábrica en el informe', x);
      var q = await avisos();
      t.ok(/Mayo endoscópico/.test(q), 'falta el aviso «Mayo endoscópico» (avisos: ' + q + ')');
      t.ok(/UCEIS sin puntuar/.test(q), 'falta el aviso «UCEIS sin puntuar» (avisos: ' + q + ')');
      t.ok(/SES-CD sin segmentos puntuados/.test(q), 'falta el aviso de SES-CD sin puntuar (avisos: ' + q + ')');
      // al marcar un segmento sus 4 variables parten vacías (aviso), y con los 4 valores el total sale
      await t.setF('ileon', 'eii_crohn', { segs: ['íleon'] });
      await t.text();
      t.mustNot(/SES-CD total/, 'SES-CD total con el segmento sin puntuar');
      t.ok(/descriptores incompletos en íleon/.test(await avisos()), 'falta aviso de íleon sin puntuar');
      await t.setF('ileon', 'eii_crohn', { s_il_u: '1', s_il_s: '1', s_il_a: '1', s_il_e: '0' });
      await t.setF('colon', 'eii_cu', { mayo: '1', uceis: false });
      x = await t.text();
      t.must(/SES-CD total 3/, 'SES-CD con los puntajes elegidos', x);
      t.must(/Mayo endoscópico 1/, 'Mayo elegido', x);
      t.ok(!/Mayo endoscópico|UCEIS|SES-CD/.test(await avisos()), 'avisos que no se van al puntuar');
    }
  },
  {
    n: 95, nombre: 'UX-4 premedicación por defecto de EDA + colonoscopia = suma de ambas (con fentanilo); EDA sola con lidocaína, midazolam y fentanilo', run: async function (t) {
      var SUMA = /^Premedicación y sedación \(ambos exámenes\): Lidocaína tópica en spray faríngeo, lidocaína gel, midazolam EV y fentanilo EV$/m;
      await t.normalBtn('ambos'); t.exam = 'ambos';
      await t.text();
      t.must(SUMA, 'botón «EDA + colonoscopia normales»: suma de premedicaciones');
      // tarjeta «EDA + Colonoscopia» del inicio (informe vacío)
      await t.st(function () { EndoUI.showHome(); });
      await t.page.locator('#home .hboth').first().click();
      await t.page.waitForTimeout(200);
      var ex = await t.st(function () { return EndoUI.state().exam; });
      t.ok(ex === 'ambos', 'UI: la tarjeta EDA + Colonoscopia no abrió el combinado (' + ex + ')');
      await t.text(); t.must(SUMA, 'tarjeta EDA + Colonoscopia: suma de premedicaciones');
      await t.normal('eda'); t.exam = 'eda';
      await t.text();
      // Lucho (2026-12-15): el fentanilo viene preseleccionado en la EDA, igual que el midazolam (se puede desmarcar)
      t.must(/^Premedicación y sedación: Lidocaína tópica en spray faríngeo, midazolam EV y fentanilo EV$/m, 'EDA sola: lidocaína, midazolam y fentanilo por defecto');
      t.mustNot(/lidocaína gel/i, 'gel en la EDA sola');
    }
  },
  {
    n: 96, nombre: 'TERAP-18 EDA + colonoscopia: control manual por examen (EDA 1 año, colonoscopia 3 años)', run: async function (t) {
      await t.normal('ambos'); t.exam = 'ambos';
      await t.add('colon', 'col_polipo', { size: 6, reseccion: 'asa fría', loc: 'colon sigmoides' });
      await t.add('estomago', 'est_gastropatia', { tipo: 'atrofica', distr: 'pangastritis' });
      // sin tocar el control de la colonoscopia: igual que antes (un control para ambos)
      await t.setAlta({ control: '1 año' });
      await t.text();
      t.must(/EDA y colonoscopia de control en 1 año\./, 'un solo control para ambos con «Igual»', t.block('RECOMENDACIONES'));
      // chip propio de la colonoscopia (clic real)
      await t.chip('alta', 'control_col', /^3 años$/);
      await t.text();
      var pie = t.block('RECOMENDACIONES');
      t.must(/EDA de control en 1 año\./, 'pie: control de la EDA', pie);
      t.must(/Colonoscopia de control en 3 años\./, 'pie: control de la colonoscopia', pie);
      t.mustNot(/EDA y colonoscopia de control/, 'control único con controles separados', pie);
      var med = await t.med();
      t.must(/EDA de control en 1 año\.[\s\S]*Colonoscopia de control en 3 años\./, 'hoja: ambos controles', med);
      t.mustNot(/Próxima colonoscopia|Intervalo provisorio/, 'intervalos sugeridos junto a los fijados', med);
      // EDA sugerida + colonoscopia fija: se mantiene el intervalo sugerido de la EDA
      await t.setAlta({ control: 'auto' });
      await t.text();
      med = await t.med();
      t.must(/Colonoscopia de control en 3 años\./, 'colonoscopia fija con EDA sugerida', med);
      t.must(/(Intervalo provisorio|sin biopsias en este examen)[^\n]*EDA de alta calidad[^\n]*en 3 años/, 'EDA conserva su intervalo sugerido', med);
      t.mustNot(/Próxima colonoscopia/, 'intervalo sugerido de colonoscopia junto al fijado', med);
      // colonoscopia sola: no aparece el chip
      await t.normal('colono'); t.exam = 'colono';
      t.ok(!(await t.page.locator('#sec-alta .fld[data-f="control_col"]').isVisible().catch(function () { return false; })), 'UI: chip de control de colonoscopia visible fuera del combinado');
    }
  },
];
