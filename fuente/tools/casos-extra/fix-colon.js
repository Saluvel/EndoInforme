// Casos de regresión de la comisión fix-colon (v1.2.47): TERAP-1/2/3/4/6/15, HEM-1/2/3/4/6/13,
// COLON-1/2/5/6/7/8/12/17, EII-3/7/9/10/17, EDA-7/15. Rango n 65-84. Sin datos de pacientes.
'use strict';
function preset(t, id) {
  return t.st(function (id) {
    var p = EndoApp._R.presets.filter(function (x) { return x.id === id; })[0];
    var st = JSON.parse(JSON.stringify(p.state)); st.exam = p.exam; EndoUI.loadState(st, p.label); return p.exam;
  }, id).then(function (ex) { t.exam = ex; return new Promise(function (r) { setTimeout(r, 250); }); });
}
var POL = function (o) { return Object.assign({ loc: 'colon sigmoides', paris: '0-Is', n: 1, reseccion: 'asa fría', recup: 'sí' }, o); };
module.exports = [
  {
    n: 65, nombre: 'TERAP-1 perforación como evento adverso: hospitalizado, régimen cero y conducta en la hoja del médico', run: async function (t) {
      await t.normal('colono');
      await t.add('colon', 'col_polipo', POL({ size: 15, reseccion: 'EMR' }));
      await t.add('col_proc', 'proc_complicacion', { tipo: 'perforacion', cierre: 'clips' });
      await t.text();
      var med = await t.med();
      t.must(/Régimen cero hasta evaluación por equipo tratante/, 'régimen cero en el pie');
      t.mustNot(/Régimen liviano|retomar su alimentación habitual|No conducir vehículos/, 'indicaciones de alta ambulatoria con perforación');
      t.must(/perforaciones iatrogénicas/, 'línea de perforación (ESGE 2020) en la hoja del médico', med);
      await t.normal('eda');
      await t.add('eda_proc', 'tx_dilatacion', { etio: 'péptica' });
      await t.add('eda_proc', 'proc_complicacion', { tipo: 'perforacion', cierre: 'otsc' });
      await t.text();
      t.must(/Régimen cero hasta evaluación por equipo tratante/, 'régimen cero en EDA con perforación');
      t.mustNot(/Régimen liviano/, 'régimen liviano con perforación en EDA');
    }
  },
  {
    n: 66, nombre: 'HEM-3 hemostasia fallida (sangrado persistente): pie de rescate, sin control ni alimentación', run: async function (t) {
      await preset(t, 'pre_eda_hda_forrest_iia');
      await t.setF('duodeno', 'hem_ulcera', { forrest: 'Ia', tx: ['adrenalina', 'clips', 'polvo'], tx_res: 'persiste' });
      await t.text();
      t.must(/Hemostasia endoscópica incompleta/, 'línea de rescate');
      t.must(/angiografía con embolización transarterial o cirugía/, 'opciones de rescate no variceal');
      t.mustNot(/Régimen liviano|retomar su alimentación|EDA de control en/, 'alimentación o control con sangrado activo');
    }
  },
  {
    n: 67, nombre: 'HEM-1 Dieulafoy tratado sin indicación HDA marcada: antitrombóticos de HDA, no de procedimiento electivo', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'hem_dieulafoy', { tx: ['adrenalina', 'clips'], tx_res: 'hemostasia' });
      await t.setAlta({ atb: ['acod', 'aspirina'] });
      await t.text();
      var med = await t.med();
      t.must(/ESGE 2021 HDA no variceal/, 'antitrombóticos según HDA (hoja médica)', med);
      t.mustNot(/Régimen liviano durante las próximas 8 horas/, 'alta ambulatoria estándar tras hemostasia');
    }
  },
  {
    n: 68, nombre: 'HEM-2 divertículo sangrante tratado: hospitalizado y antitrombóticos de hemorragia digestiva baja', run: async function (t) {
      await preset(t, 'pre_col_hdb');
      await t.setF('colon', 'hem_diverticular', { estado: 'jet', tx: ['clips'], clips_n: 3, tx_res: 'hemostasia' });
      await t.setAlta({ atb: ['aspirina'] });
      await t.text();
      var med = await t.med();
      t.mustNot(/No conducir vehículos|omitir solo la dosis de la mañana/i, 'alta ambulatoria o regla electiva en HDB tratada');
      t.must(/hemorragia digestiva baja aguda/, 'cita de HDB en la hoja médica', med);
    }
  },
  {
    n: 69, nombre: 'TERAP-3 COLON-7 tejido residual no tratado y pólipo NICE 3 no resecado biopsiado y tatuado', run: async function (t) {
      await t.normal('colono');
      await t.add('colon', 'col_polipo', POL({ size: 8, margen: 'residual' }));
      await t.text();
      var med = await t.med();
      t.must(/CON TEJIDO RESIDUAL NO TRATADO/, 'conclusión con residual');
      t.must(/Resección incompleta \(tejido residual no tratado\): control endoscópico del sitio/, 'control del residual en la hoja', med);
      t.mustNot(/Próxima colonoscopia en (3|5|7|10) años/, 'intervalo de tamizaje con residual', med);
      await t.normal('colono');
      await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', paris: '0-IIa+IIc', size: 15, nice: '3', reseccion: 'no', biopsias: true, tatuaje: 'distal', tat_cm: 3 });
      await t.text();
      t.must(/No se reseca en este procedimiento\. Se toman biopsias\. Se realiza tatuaje/, 'biopsias y tatuaje en el texto');
      t.must(/NO RESECADA POR SOSPECHA ENDOSCÓPICA DE INVASIÓN SUBMUCOSA PROFUNDA, BIOPSIADA Y TATUADA/, 'conclusión biopsiada y tatuada');
      t.must(/Frasco 1: Lesión del colon sigmoides \(#1\)/, 'frasco de biopsias');
    }
  },
  {
    n: 70, nombre: 'TERAP-4 ESD gástrica: control a 3-6 meses (ESGE 2022), hospitalización y sin alta estándar', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'les_sup_gastrica', { tx: 'esd', size: 20, loc: 'antro gástrico' });
      await t.text();
      var med = await t.med();
      t.must(/EDA de control a los 3 a 6 meses y luego anual \(ESGE 2022\)/, 'control post-ESD', med);
      t.must(/estudio histológico/, 'pieza para estudio histológico');
    }
  },
  {
    n: 71, nombre: 'TERAP-2 control editado a mano: se reemplaza solo el intervalo, no las demás recomendaciones', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'les_neo_gastrica_avanzada', {});
      await t.add('esofago', 'eso_esofagitis_la', { grado: 'C' });
      await t.setAlta({ control: 'editar', control_txt: 'EDA en 8 semanas' });
      await t.text();
      var med = await t.med();
      t.must(/EDA en 8 semanas/, 'control editado', med);
      t.must(/etapificación|comité oncológico/, 'recomendación de la neoplasia se mantiene', med);
    }
  },
  {
    n: 72, nombre: 'COLON-1/12 lesión rectal infranqueable: no «hasta ciego», sin retrovisión; retiro sin calificar si incompleto', run: async function (t) {
      await t.normal('colono');
      await t.setV('col_datos', { bost_d: '', bost_t: '', bost_i: '3', retiro: 8 });
      await t.add('recto', 'col_neoplasia', { esten: 'no pasa', dist: 6 });
      await t.text();
      t.must(/No se logra progresar al colon/, 'colon no explorado', t.block('COLON'));
      t.mustNot(/Se progresa hasta ciego|en retrovisión/, 'ciego o retrovisión con recto infranqueable');
      await t.normal('colono');
      await t.setV('col_datos', { bost_d: '3', bost_t: '3', bost_i: '3', alcance: 'incompleto', hasta: 'colon descendente', motivo: 'intolerancia del paciente', retiro: 3 });
      await t.text();
      t.mustNot(/retiro.{0,40}(insuficiente|inadecuado|menor a 6)/i, 'tiempo de retiro calificado en examen incompleto');
    }
  },
  {
    n: 73, nombre: 'COLON-2 Boston de examen incompleto: solo segmentos explorados', run: async function (t) {
      await t.normal('colono');
      await t.setV('col_datos', { alcance: 'incompleto', hasta: 'colon transverso', motivo: 'preparación inadecuada', bost_d: '', bost_t: '1', bost_i: '1', retiro: 7 });
      await t.text();
      t.must(/Boston en segmentos explorados: colon transverso 1, colon izquierdo 1/i, 'Boston parcial en la conclusión');
      t.mustNot(/Boston [0-9]\/9/, 'Boston total con segmento no explorado');
    }
  },
  {
    n: 74, nombre: 'COLON-5/6 LST con EMR bajo agua fragmentada y pieza no recuperada', run: async function (t) {
      await t.normal('colono');
      await t.add('colon', 'col_lst', { loc: 'colon ascendente', size: 30, manejo: 'UEMR', bloque: 'fragmentada', nfrag: 4, lecho: 'sangrado controlado', hemostasia: 'clips', clips: 3 });
      await t.text();
      t.mustNot(/EMR BAJO AGUA EN BLOQUE|bajo agua \(underwater EMR\) en bloque/i, 'UEMR afirmada en bloque');
      t.must(/FRAGMENTADA \(PIECEMEAL\)/, 'UEMR fragmentada en la conclusión');
      await t.normal('colono');
      await t.add('colon', 'col_lst', { loc: 'colon transverso', size: 35, manejo: 'EMRp', lecho: 'diana', clips: 2, recup: 'no' });
      await t.text();
      t.must(/No se recupera/, 'pieza no recuperada en el texto');
      t.must(/NO RECUPERADA/, 'no recuperada en la conclusión');
      t.mustNot(/Frasco 1/, 'frasco de una pieza no recuperada');
    }
  },
  {
    n: 75, nombre: 'COLON-8/17 grupo de pólipos por NICE e inyección en el pedículo del 0-Ip', run: async function (t) {
      await t.normal('colono');
      await t.add('colon', 'col_polipo', { loc: 'ciego', size: 4, nice: '2' });
      await t.add('colon', 'col_polipo', { loc: 'colon ascendente', size: 6, nice: '2' });
      await t.add('recto', 'col_polipo', { size: 3, nice: '1', reseccion: 'pinza fría', paris: '0-IIa' });
      await t.text();
      t.must(/DOS PÓLIPOS SÉSILES 0-Is DE 4 A 6mm EN CIEGO Y COLON ASCENDENTE \(#1 Y #2\), NICE 2/, 'grupo NICE 2');
      t.mustNot(/TRES PÓLIPOS/, 'grupo que mezcla NICE');
      await t.normal('colono');
      await t.add('colon', 'col_polipo', { loc: 'colon sigmoides', paris: '0-Ip', size: 25, reseccion: 'asa caliente', endoloop: true, inyeccion: ['adrenalina diluida 1:10.000'] });
      await t.text();
      t.must(/inyección de adrenalina diluida 1:10\.000 en el pedículo/, 'inyección en el pedículo');
      t.mustNot(/inyección submucosa de adrenalina/, 'inyección submucosa en 0-Ip');
    }
  },
  {
    n: 76, nombre: 'EII-3/7 Crohn sin ileoscopia: sin Montreal L2 ni frasco de íleon', run: async function (t) {
      await t.normal('colono');
      await t.setV('col_datos', { ileo: 'No' });
      await t.add('colon', 'eii_crohn', { segs: ['colon izquierdo'], s_ci_u: '1', s_ci_s: '1', s_ci_a: '1', s_ci_e: '0', biop: 'tomadas' });
      await t.text();
      t.must(/ÍLEON NO EVALUADO/, 'íleon no evaluado en la conclusión');
      t.mustNot(/\bL2\b/, 'Montreal L2 sin evaluar el íleon');
      t.mustNot(/Frasco \d+: [ÍI]leon/i, 'frasco de íleon sin ileoscopia');
    }
  },
  {
    n: 77, nombre: 'EII-9/10/14/17 ileítis no Crohn, estenosis infranqueable en Hallazgos de EII, concordancia y backwash', run: async function (t) {
      await t.normal('colono');
      await t.add('ileon', 'eii_ileitis', { et: 'AINE' });
      await t.text();
      var med = await t.med();
      t.mustNot(/enfermedad inflamatoria intestinal/i, 'recomendación EII con ileítis no Crohn', med);
      await t.normal('colono');
      await t.add('colon', 'eii_hallazgos', { cro: ['cicatrices mucosas'], com: ['estenosis infranqueable'] });
      await t.text();
      t.mustNot(/Se progresa hasta ciego/, 'ciego con estenosis infranqueable');
      t.must(/COLONOSCOPIA INCOMPLETA/, 'examen incompleto');
      t.must(/CON ESTENOSIS INFRANQUEABLE/, 'estenosis en la conclusión');
      await t.normal('colono');
      await t.add('colon', 'eii_hallazgos', { act: ['erosiones'] });
      await t.text();
      t.must(/En el colon se observan erosiones/, 'concordancia y artículo');
      await t.normal('colono');
      await t.add('colon', 'eii_cu', { hasta: 'ciego', backwash: true, mayo: '3' });
      await t.text();
      t.must(/ILEÍTIS POR REFLUJO \(BACKWASH ILEITIS\)/, 'backwash en la conclusión');
    }
  },
  {
    n: 78, nombre: 'TERAP-6 ureasa positiva sin úlcera: erradicación de H. pylori en la hoja del médico', run: async function (t) {
      await t.normal('eda');
      await t.st(function () { EndoUI.rapido.addSydney('1'); });
      await t.setV('eda_proc', { ureasa: 'pos' });
      await t.text();
      var med = await t.med();
      t.must(/pylori/i, 'conducta Hp con ureasa positiva', med);
    }
  },
  {
    n: 79, nombre: 'HEM-4/13 cianoacrilato en várices gástricas: sin «Nueva EDA con ligadura» y con control', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'hem_varices_gas', { sarin: 'IGV1', txg: ['ciano'] });
      await t.text();
      var med = await t.med();
      t.mustNot(/Nueva EDA con ligadura/, 'ligadura sin várices esofágicas tratadas');
      t.mustNot(/Nueva EDA con ligadura/, 'ligadura en la hoja médica', med);
      t.must(/cianoacrilato/i, 'línea de control del cianoacrilato', med);
    }
  },
  {
    n: 80, nombre: 'TERAP-15 antitrombóticos en el pie del paciente sin citas de guías', run: async function (t) {
      await t.normal('colono');
      await t.add('colon', 'col_polipo', POL({ size: 12, reseccion: 'asa caliente' }));
      await t.setAlta({ atb: ['acod'] });
      await t.text();
      var pie = t.block('RECOMENDACIONES POST-COLONOSCOPIA');
      t.must(/Antitrombóticos/, 'línea de antitrombóticos en el pie', pie);
      t.mustNot(/ESGE|BSG|orientativo/, 'citas de guías en el pie del paciente', pie);
      var med = await t.med();
      t.must(/ESGE\/BSG 2021/, 'cita en la hoja del médico', med);
    }
  },
  {
    n: 81, nombre: 'EDA-7/15 extras: concordancia y «del tercio medio» en esofagitis actínica', run: async function (t) {
      await t.normal('eda');
      await t.add('esofago', 'x_eso_actinica', {});
      await t.text();
      t.mustNot(/DE TERCIO MEDIO/, '«de tercio medio» sin artículo');
    }
  },
];
