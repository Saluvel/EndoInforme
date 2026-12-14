// Casos del coordinador (auditoría v1.2.47): avisos en pantalla de hemorragia (HEM-7, HEM-8)
module.exports = [
  { n: 85, nombre: 'Avisos en pantalla (no en el informe): várices sangrantes sin resultado de hemostasia; adrenalina sola en Forrest Ia', run: async function (t) {
    await t.normal('eda');
    await t.add('esofago', 'hem_varices_eso', { tam: 'grandes', sangrado: 'jet', txv: ['ligadura'], tx_res: 'sin_inc' });
    var x = await t.text();
    var ui = await t.page.evaluate(function () { return document.body.innerText; });
    t.ok(/resultado de la hemostasia/i.test(ui), 'falta aviso «resultado de la hemostasia» en pantalla');
    t.mustNot(/resultado de la hemostasia/i, 'aviso dentro del informe', x);
    await t.setF('esofago', 'hem_varices_eso', { tx_res: 'hemostasia' });
    await t.text();
    ui = await t.page.evaluate(function () { return document.body.innerText; });
    t.ok(!/resultado de la hemostasia/i.test(ui), 'el aviso no se va al elegir «hemostasia»');
    await t.add('estomago', 'hem_ulcera', { forrest: 'Ia', hda: 'si', tx: ['adrenalina'] });
    x = await t.text();
    var q = await t.page.evaluate(function () { return EndoUI.hoja.qualityItems().map(function (x) { return x.label; }).join(' | '); });
    t.ok(/adrenalina sola/i.test(q), 'falta aviso de adrenalina sola en Forrest Ia (avisos: ' + q + ')');
    t.mustNot(/adrenalina sola|ESGE 2021 sugiere/i, 'aviso de adrenalina dentro del informe', x);
  } },
  { n: 86, nombre: 'HEM-16 aviso en pantalla: Glasgow-Blatchford alto con paciente «Ambulatorio» (el informe no cambia)', run: async function (t) {
    await t.normal('eda');
    await t.add('estomago', 'hem_riesgo', { bun: 30, hb: 9, pas: 120, fc: 80 });
    await t.setAlta({ paciente: 'amb' });
    var x = await t.text();
    var q = await t.page.evaluate(function () { return EndoUI.hoja.qualityItems().map(function (x) { return x.label; }).join(' | '); });
    t.ok(/Glasgow-Blatchford \d+ con paciente/.test(q), 'falta aviso GBS alto + ambulatorio (avisos: ' + q + ')');
    t.mustNot(/ESGE 2021 reserva/, 'aviso dentro del informe', x);
    await t.setAlta({ paciente: 'auto' });
    q = await t.page.evaluate(function () { return EndoUI.hoja.qualityItems().map(function (x) { return x.label; }).join(' | '); });
    t.ok(!/con paciente «Ambulatorio»/.test(q), 'el aviso sigue sin paciente ambulatorio');
  } }
];
