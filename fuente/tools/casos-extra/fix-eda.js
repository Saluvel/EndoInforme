// Casos de regresión de la comisión fix-eda (v1.2.47): EDA-1/2/3/4/8/12/13/15, HEM-5/11/12/14, UX-6/14.
// Rango n 55-64. Sin datos de pacientes.
'use strict';
module.exports = [
  {
    n: 55, nombre: 'EDA-1 obstáculo esofágico infranqueable (Schatzki, membrana): no se informa normal lo distal', run: async function (t) {
      await t.normal('eda');
      await t.add('esofago', 'eso_schatzki', { paso: 'no' });
      await t.text();
      t.must(/No se evalúa el estómago por no lograr franquear el anillo de Schatzki/, 'estómago no evaluado (Schatzki)', t.block('ESTÓMAGO'));
      t.must(/No se evalúa el píloro/, 'píloro no evaluado', t.block('PÍLORO'));
      t.must(/No se evalúa el duodeno/, 'duodeno no evaluado', t.block('DUODENO'));
      t.mustNot(/Hill I|Kimura|Bulbo y segunda porción de aspecto normal|coincidente con el fin de los pliegues/, 'órganos distales descritos como normales');
      t.must(/ANILLO DE SCHATZKI, INFRANQUEABLE/, 'conclusión con «infranqueable»');
      await t.normal('eda');
      await t.add('esofago', 'eso_membrana', { paso: 'no', loc: 'tercio superior' });
      await t.text();
      t.must(/No se evalúan los tercios medio e inferior ni la unión esofagogástrica por no lograr franquear la membrana esofágica/, 'tercios distales no evaluados', t.block('ESÓFAGO'));
      t.must(/MEMBRANA ESOFÁGICA EN EL TERCIO SUPERIOR, INFRANQUEABLE/, 'membrana infranqueable en conclusión');
      // con dilatación que logra el paso, la exploración sigue
      await t.add('eda_proc', 'tx_dilatacion', { resultado: 'paso' });
      await t.text();
      t.mustNot(/No se evalúa el estómago/, 'dilatación con paso reabre la exploración');
    }
  },
  {
    n: 56, nombre: 'EDA-1 obstáculo gástrico (tumor infranqueable, vólvulo, Billroth I estenótico): píloro y duodeno no evaluados', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'les_neo_gastrica_avanzada', { estenosis: 'infranqueable', piloro: true });
      await t.text();
      t.must(/Comprometido por la lesión tumoral gástrica descrita/, 'píloro comprometido', t.block('PÍLORO'));
      t.must(/No se evalúa el duodeno por no lograr franquear la lesión tumoral gástrica/, 'duodeno no evaluado', t.block('DUODENO'));
      t.mustNot(/Centrado, redondo y permeable|Papila mayor de características habituales/, 'píloro/duodeno normales');
      await t.normal('eda');
      await t.add('estomago', 'x_volvulo_gastrico', { manejo: 'fallido', piloro: false });
      await t.text();
      t.must(/No se logra alcanzar el píloro/, 'píloro no alcanzado', t.block('PÍLORO'));
      t.must(/No se evalúa el duodeno/, 'duodeno no evaluado (vólvulo)', t.block('DUODENO'));
      await t.normal('eda');
      await t.add('estomago', 'est_billroth', { tipo: 'I', permeable: false });
      await t.text();
      t.must(/No se evalúa el duodeno por no lograr franquear la anastomosis gastroduodenal/, 'duodeno no evaluado (Billroth I)', t.block('DUODENO'));
    }
  },
  {
    n: 57, nombre: 'EDA-3 línea Z de la sección + hernia hiatal (y + Barrett): el dato medido no se pierde', run: async function (t) {
      await t.normal('eda');
      await t.setV('esofago', { lineaZ: 38 });
      await t.add('esofago', 'eso_hernia_hiatal', { pinz: 41 });
      await t.text();
      t.must(/hernia hiatal por deslizamiento de 3cm, con línea Z regular a 38cm y pinzamiento hiatal a 41cm/, 'tamaño calculado con la línea Z de la sección', t.block('ESÓFAGO'));
      t.must(/HERNIA HIATAL POR DESLIZAMIENTO DE 3cm/, 'conclusión con tamaño');
      await t.normal('eda');
      await t.setV('esofago', { lineaZ: 34 });
      await t.add('esofago', 'eso_hernia_hiatal', { z: 38, pinz: 41 });
      await t.add('esofago', 'eso_barrett', { c: 2, m: 4 });
      await t.text();
      t.must(/Línea Z a 34cm de la arcada dentaria/, 'línea Z de 34cm presente con Barrett + hernia', t.block('ESÓFAGO'));
    }
  },
  {
    n: 58, nombre: 'EDA-2/4/8 pliegues, Kyoto con MI focal y nodular, «porciones»', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'x_pliegues_gigantes', {});
      await t.text();
      var est = t.block('ESTÓMAGO');
      t.mustNot(/Pliegues de aspecto normal/, '«pliegues de aspecto normal» con pliegues gigantes', est);
      t.mustNot(/Mucosa de fondo/, 'fondo normal con pliegues gigantes en cuerpo y fondo', est);
      await t.normal('eda');
      await t.setV('estomago', { kyoto_on: true });
      await t.add('estomago', 'est_mi_focal', {});
      await t.add('estomago', 'est_nodular', {});
      await t.text();
      t.must(/Puntaje de Kyoto 2\/8 \(atrofia 0, metaplasia intestinal 1, hipertrofia de pliegues 0, nodularidad 1/, 'Kyoto cuenta MI focal y nodularidad');
      await t.normal('eda');
      await t.setV('duodeno', { alcance: '3ª porción' });
      await t.text();
      t.must(/Bulbo, segunda y tercera porciones de aspecto normal/, '«porciones»', t.block('DUODENO'));
    }
  },
  {
    n: 59, nombre: 'EDA-12/15 defaults y redacción: úlcera en estómago con sitio, neoplasia esofágica sin estenosis asumida, hernia hiatal mixta, incisura', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'hem_ulcera', {});
      await t.add('estomago', 'est_hernia_pe', { tipo: 'III' });
      await t.add('estomago', 'les_sup_gastrica', { loc: 'ángulo (incisura angularis)', pared: 'curvatura menor' });
      await t.add('esofago', 'eso_ulcera', { forrest: 'III' });
      await t.text();
      t.must(/En la curvatura menor del antro se observa una úlcera/, 'úlcera gástrica con ubicación por defecto', t.block('ESTÓMAGO'));
      t.must(/HERNIA HIATAL MIXTA \(TIPO III\)/, 'hernia hiatal mixta (tipo III)');
      t.must(/CURVATURA MENOR DE LA INCISURA ANGULARIS \(#\d\)/, 'incisura sin doble paréntesis');
      t.mustNot(/\(INCISURA ANGULARIS\) \(#/, 'doble paréntesis');
      t.must(/se observa una úlcera de base limpia cubierta por fibrina \(Forrest III\)/, 'úlcera esofágica sin comas sueltas', t.block('ESÓFAGO'));
      await t.normal('eda');
      await t.add('esofago', 'les_neo_esofagica_avanzada', {});
      await t.text();
      t.mustNot(/estenosis del lumen|ESTENOSIS FRANQUEABLE/i, 'estenosis no marcada no se afirma');
    }
  },
  {
    n: 60, nombre: 'HEM-5/11/12/14 Glasgow-Blatchford en los cortes, Rockall linfoma, unidades pegadas', run: async function (t) {
      await t.normal('eda');
      await t.add('estomago', 'hem_riesgo', { bun_u: 'bun', bun: 18.2, hb: 14, pas: 120, fc: 80 });
      await t.text();
      t.must(/Glasgow-Blatchford 2 puntos/, 'BUN 18,2 = 2 puntos');
      t.mustNot(/Glasgow-Blatchford 0 puntos \(bajo riesgo\)/, 'BUN 18,2 no es bajo riesgo');
      await t.setF('estomago', 'hem_riesgo', { bun: 70 });
      await t.text(); t.must(/Glasgow-Blatchford 6 puntos/, 'BUN 70 = 6');
      await t.setF('estomago', 'hem_riesgo', { bun_u: 'urea', bun: 60 });
      await t.text(); t.must(/Glasgow-Blatchford 4 puntos/, 'urea 60 mg/dL = 4');
      await t.setF('estomago', 'hem_riesgo', { bun_u: 'mmol', bun: 6.4 });
      await t.text(); t.must(/Glasgow-Blatchford 0 puntos/, 'urea 6,4 mmol/L = 0');
      await t.normal('eda');
      await t.add('estomago', 'hem_riesgo', { edad: 50, pas: 130, fc: 80 });
      await t.add('estomago', 'les_linfoma', {});
      await t.text(); t.must(/Rockall completo 2 puntos/, 'linfoma = neoplasia (2)');
      await t.normal('eda');
      await t.add('estomago', 'hem_varices_gas', { sarin: 'GOV2', sangrado: 'jet', txg: ['ciano'], ciano_ml: 2, tx_res: 'hemostasia' });
      await t.add('estomago', 'hem_angiectasia', { tx: ['apc'], apc_w: 40 });
      await t.text();
      t.mustNot(/\d ML\b/, '«2 ML» separado en la conclusión');
      t.mustNot(/\d W\b/, '«40 W» separado');
      t.must(/APC, 40W/, '«40W» pegado');
      var hint = await t.st(function () { var d = (window.EndoApp && EndoApp._R && EndoApp._R.findings || []).filter(function (f) { return f.id === 'hem_ulcera'; })[0]; return d ? JSON.stringify(d.fields.filter(function (f) { return f.id === 'forrest'; })[0].options) : ''; });
      t.ok(!!hint, 'definición hem_ulcera accesible'); if (hint) { t.must(/~90-100%/, 'Forrest Ia igual a la ficha', hint); t.must(/~10-30%/, 'Forrest Ib igual a la ficha', hint); }
    }
  },
  {
    n: 61, nombre: 'UX-6/UX-14 atrofia: Kimura + gastropatía atrófica en una línea; RAC presente no se escribe con C-2', run: async function (t) {
      await t.normal('eda');
      await t.setV('estomago', { kimura: 'C-2', rac: 'presente' });
      await t.add('estomago', 'est_gastropatia', { tipo: 'atrofica', distr: 'antral', sev: 'leve' });
      await t.text();
      var est = t.block('ESTÓMAGO');
      t.ok((est.match(/mucosa pálida y adelgazada/g) || []).length === 1, 'la mucosa pálida y adelgazada se describe una sola vez');
      t.mustNot(/RAC\) en cuerpo y ángulo/, 'RAC presente con atrofia C-2', est);
      t.must(/GASTROPATÍA CRÓNICA DE ASPECTO ENDOSCÓPICO ATRÓFICO, KIMURA-TAKEMOTO C-2\./, 'una línea de atrofia con Kimura');
      t.mustNot(/ANTRAL/, 'distribución que contradice Kimura');
      await t.normal('eda');
      await t.setV('estomago', { kimura: 'C-1', rac: 'presente' });
      await t.text();
      t.must(/RAC\) en cuerpo y ángulo/, 'RAC presente se mantiene con C-1');
    }
  },
  {
    n: 62, nombre: 'EDA-13 sugerencias al médico (acalasia, linfoma, TNE) van a la hoja aparte', run: async function (t) {
      await t.normal('eda');
      await t.setAlta({ ind: ['control'], control: 'auto' });
      await t.add('esofago', 'eso_acalasia', {});
      await t.add('estomago', 'les_linfoma', {});
      await t.add('estomago', 'les_tne', { lab: true });
      await t.text();
      t.mustNot(/manometría|inmunohistoquímica|gastrinemia/i, 'sugerencias al médico dentro del informe');
      var m = await t.med();
      t.must(/acalasia: se sugiere manometría esofágica de alta resolución/, 'manometría en la hoja', m);
      t.must(/linfoma \(#\d\): se sugiere estudio de Helicobacter pylori e inmunohistoquímica/, 'linfoma en la hoja', m);
      t.must(/gastrinemia y cromogranina A/, 'TNE en la hoja', m);
    }
  }
];
