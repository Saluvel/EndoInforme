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
];
