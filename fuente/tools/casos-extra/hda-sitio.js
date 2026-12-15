// Casos de regresión v1.2.50 (Lucho): las plantillas de HDA no asumen el sitio de la fuente y el selector «Órgano»
// de la tarjeta mueve la lesión (informe y conclusión siguen al órgano elegido). Rango n 110-113. Sin datos de pacientes.
'use strict';
module.exports = [
  {
    n: 110, nombre: 'HDA úlcera gástrica: la lesión va en ESTÓMAGO (curvatura menor del antro), duodeno normal', run: async function (t) {
      await t.plantilla(/úlcera gástrica/i); t.exam = 'eda';
      var x = await t.text();
      t.must(/úlcera[^\n]*Forrest IIa/i, 'úlcera Forrest IIa en el cuerpo del estómago', t.block('ESTÓMAGO'));
      t.must(/curvatura menor del antro/i, 'ubicación en curvatura menor del antro', t.block('ESTÓMAGO'));
      t.mustNot(/úlcera|bulbo cara|Forrest/i, 'úlcera en duodeno', t.block('DUODENO'));
      t.must(/ÚLCERA GÁSTRICA[^\n]*FORREST IIA/i, 'úlcera gástrica en la conclusión', t.block('CONCLUSIÓN'));
      t.mustNot(/DUODENAL|BULBO/i, 'restos de duodeno en la conclusión', t.block('CONCLUSIÓN'));
      t.must(/cicatrización de la úlcera gástrica/i, 'control con biopsias de úlcera gástrica en la hoja del médico', await t.med());
    }
  },
  {
    n: 111, nombre: 'HDA úlcera duodenal → «Órgano: Estómago» (clic real): se mueve sin dejar restos del bulbo', run: async function (t) {
      await t.plantilla(/úlcera duodenal/i); t.exam = 'eda';
      var x = await t.text();
      t.must(/ÚLCERA DUODENAL/i, 'parte como duodenal', t.block('CONCLUSIÓN'));
      var chip = t.page.locator('.find .orgsw .chip').filter({ hasText: /^Estómago$/ }).first();
      t.ok(await chip.count(), 'selector «Órgano» en la tarjeta de la úlcera');
      await chip.click(); await t.page.waitForTimeout(250);
      x = await t.text();
      t.must(/úlcera[^\n]*Forrest IIa/i, 'úlcera ahora en ESTÓMAGO', t.block('ESTÓMAGO'));
      t.mustNot(/úlcera|Forrest/i, 'úlcera en duodeno tras moverla', t.block('DUODENO'));
      t.mustNot(/bulbo/i, 'bulbo en el estómago', t.block('ESTÓMAGO'));
      t.must(/ÚLCERA GÁSTRICA/i, 'conclusión gástrica', t.block('CONCLUSIÓN'));
      t.mustNot(/DUODENAL|BULBO/i, 'restos de duodeno en la conclusión', t.block('CONCLUSIÓN'));
      t.must(/adrenalina/i, 'la terapia se conserva al mover', t.block('ESTÓMAGO') + t.block('PROCEDIMIENTOS'));
      // Ctrl+Z la devuelve al duodeno
      await t.page.evaluate(function () { EndoUI.undo ? EndoUI.undo() : document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); });
      await t.page.waitForTimeout(250);
      x = await t.text();
      t.must(/ÚLCERA DUODENAL/i, 'Ctrl+Z la devuelve al duodeno', t.block('CONCLUSIÓN'));
    }
  },
  {
    n: 112, nombre: 'HDA fuente por definir: sin lesión preasumida; al agregar la úlcera desaparece «no se identifica fuente»', run: async function (t) {
      await t.plantilla(/fuente por definir/i); t.exam = 'eda';
      var x = await t.text();
      t.mustNot(/úlcera|Forrest/i, 'lesión preasumida', x.slice(0, Math.max(0, x.search(/^(RECOMENDACIONES|INDICACIONES)/m))) || x);
      t.must(/restos hem[áa]ticos/i, 'restos hemáticos en el estómago', t.block('ESTÓMAGO'));
      await t.add('estomago', 'hem_ulcera', { forrest: 'Ib', tx: ['adrenalina', 'clips'], tx_res: 'hemostasia' });
      x = await t.text();
      t.mustNot(/no se identifica (la )?fuente/i, '«no se identifica fuente» con la úlcera marcada', x);
      t.must(/ÚLCERA GÁSTRICA[^\n]*FORREST IB/i, 'úlcera gástrica Forrest Ib en la conclusión', t.block('CONCLUSIÓN'));
    }
  },
  {
    n: 113, nombre: 'HDA variceal gástrica (GOV2, cianoacrilato) y el inicio dice «Plantillas pre-escritas»', run: async function (t) {
      await t.plantilla(/variceal gástrico/i); t.exam = 'eda';
      var x = await t.text();
      t.must(/GOV2/, 'Sarin GOV2 en el estómago', t.block('ESTÓMAGO'));
      t.must(/cianoacrilato/i, 'cianoacrilato descrito', t.block('ESTÓMAGO') + t.block('PROCEDIMIENTOS'));
      t.must(/V[ÁA]RICES G[ÁA]STRICAS/i, 'várices gástricas en la conclusión', t.block('CONCLUSIÓN'));
      var body = await t.page.evaluate(function () { return document.body.innerText; });
      t.mustNot(/de fábrica/i, '«de fábrica» en un texto visible', body);
    }
  },
];
