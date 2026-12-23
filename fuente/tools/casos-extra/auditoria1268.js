// Auditoría de la v1.2.68 (casos 260-265): procedimientos y sospechas en la película, cáncer escrito a mano en la carta,
// letra de los campos en iPhone, navegadores sin color-mix y permisos de la app de escritorio.
'use strict';
var fs = require('fs'), path = require('path');
var guion = function (t) { return t.st(function () { return EndoPelicula.guion('').E.map(function (e) { return (e.off ? '[NO] ' : '') + e.tit + ': ' + e.txt; }).join('\n'); }); };
var A = function (t) {
  return {
    has: function (x, s) { t.ok(x.indexOf(s) >= 0, 'falta «' + s + '» en: ' + x); },
    not: function (x, re) { t.ok(!re.test(x), 'no debe decir ' + re + ': ' + x); }
  };
};
module.exports = [
  { n: 260, nombre: 'Película: un procedimiento terapéutico no termina en «Todo se vio bien»', run: async function (t) { var a = A(t), f;
    await t.normal('eda'); await t.add('eda_proc', 'tx_cuerpo_extrano', { tipo: 'bolo', resultado: 'fallida' });
    f = await guion(t); a.has(f, 'comida detenida y no se pudo sacar'); a.not(f, /se vio bien/);
    await t.normal('eda'); await t.add('eda_proc', 'tx_dilatacion', {}); f = await guion(t); a.has(f, 'Se amplió con cuidado'); a.not(f, /se vio bien/);
    await t.normal('colono'); await t.add('col_proc', 'tx_descompresion', { mucosa: 'viable' }); f = await guion(t); a.has(f, 'El colon estaba dilatado'); a.not(f, /se vio bien/);
    await t.normal('eda'); await t.add('eda_proc', 'tx_stent', { ind: 'maligna' }); f = await guion(t); a.has(f, '[NO] Una prótesis'); a.has(f, 'Converse el resultado con su médico');
    await t.normal('eda'); await t.add('eda_proc', 'tx_gep', {}); f = await guion(t); a.has(f, 'Sonda para alimentarse'); a.has(f, 'Todo se vio bien');
  } },
  { n: 261, nombre: 'Película: una sospecha de tumor marcada en cualquier hallazgo queda apagada', run: async function (t) { var a = A(t), L = [['colono', 'recto', 'col_subepitelial', { sosp: 'NET' }], ['eda', 'estomago', 'les_subepitelial', { dx: 'GIST' }], ['eda', 'duodeno', 'duo_estenosis', { etio: 'neoplásica' }], ['colono', 'ileon', 'x_ileon_subepitelial', {}]], f;
    for (var i = 0; i < L.length; i++) { await t.normal(L[i][0]); await t.add(L[i][1], L[i][2], L[i][3]); f = await guion(t); a.has(f, '[NO] Una zona que hay que estudiar'); a.has(f, 'no incluye todo lo que se vio'); a.not(f, /NET|GIST|neopl/i); }
    await t.normal('eda'); await t.add('estomago', 'les_subepitelial', { dx: 'lipoma' }); a.not(await guion(t), /\[NO\]/);
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', { numero: '2' }); a.has(await guion(t), 'heridas llamadas úlceras');
  } },
  { n: 262, nombre: 'Texto del patólogo: reconoce más formas de nombrar un cáncer sin confundir las negaciones', run: async function (t) {
    var R = await t.st(function () { return [
      ['Displasia severa.', 1], ['Proceso neoplásico infiltrante.', 1], ['No hay invasión de submucosa en adenocarcinoma bien diferenciado.', 1], ['No se observa invasión vascular por el carcinoma.', 1], ['Tumor neuroendocrino bien diferenciado.', 1],
      ['Sin evidencia de adenocarcinoma.', 0], ['Pólipo no neoplásico.', 0], ['No se observa infiltración por carcinoma.', 0], ['Hiperplasia de células neuroendocrinas.', 0], ['Negativo para neoplasia.', 0], ['Adenoma tubular con displasia de bajo grado.', 0]
    ].filter(function (x) { return EndoPAT.alarma(x[0]) !== !!x[1]; }).map(function (x) { return x[0]; }); });
    t.ok(!R.length, 'mal clasificados: ' + R.join(' | '));
  } },
  { n: 263, nombre: 'Carta al paciente: un cáncer escrito a mano no va tal cual y el médico recibe un aviso', run: async function (t) { var a = A(t);
    await t.normal('eda'); await t.add('estomago', 'hem_ulcera', {});
    await t.st(function () { var s = EndoUI.state(); s.bxOn = true; s.frascos.length = 0; s.frascos.push({ uid: 'fz1', sitio: 'úlcera de antro', n: 6 }); EndoUI.rapido.renderAll(); EndoPAT.resultado(); });
    var ta = t.page.locator('.apfr textarea').first(); await ta.fill('Adenocarcinoma gástrico.'); await t.page.waitForTimeout(300);
    await t.st(function () { EndoPAT.carta(); }); var c = await t.page.locator('.apletter').innerText(), w = await t.page.locator('.apwarn').allInnerTexts();
    a.not(c, /adenocarcinoma/i); a.has(c, 'necesita conversarse en persona'); a.not(c, /en \d+ a \d+ semanas/); a.has(c, 'coordinará con usted los próximos pasos'); a.has(w.join(' '), 'Revisa el frasco 1');
    await t.st(function () { EndoPAT.resultado(); }); await t.page.locator('.apfr textarea').first().fill('Gastritis crónica leve.'); await t.page.waitForTimeout(300);
    await t.st(function () { EndoPAT.carta(); }); a.has(await t.page.locator('.apletter').innerText(), 'Gastritis crónica leve.'); t.ok(!await t.page.locator('.apwarn').count(), 'sin aviso si no hay nada que revisar');
  } },
  { n: 264, nombre: 'Navegador sin color-mix: la barra y la pantalla de bloqueo no quedan transparentes', run: async function (t) {
    var R = await t.st(function () {
      var css = Array.prototype.map.call(document.querySelectorAll('style'), function (s) { return s.textContent; }).join('\n').replace(/color-mix/g, 'color-nomix'), f = document.createElement('iframe'); document.body.appendChild(f);
      var d = f.contentDocument, st = d.createElement('style'); st.textContent = css; d.head.appendChild(st);
      return ['top', 'ov', 'fotov', 'rspov', 'calov', 'repov', 'usrov', 'acclock', 'sadone', 'fodz'].filter(function (c) { var e = d.createElement('div'); e.className = c; d.body.appendChild(e); var b = f.contentWindow.getComputedStyle(e); return b.backgroundColor === 'rgba(0, 0, 0, 0)' && b.backgroundImage === 'none'; });
    });
    t.ok(!R.length, 'transparentes: ' + R.join(', '));
  } },
  { n: 265, nombre: 'Escritorio: la app puede imprimir y guardar archivos en Mac', run: async function (t) {
    var D = path.join(__dirname, '..', '..', '..', 'desktop', 'src-tauri'); if (!fs.existsSync(D)) return;
    var c = JSON.parse(fs.readFileSync(path.join(D, 'capabilities', 'default.json'), 'utf8'));
    t.ok(c.windows.indexOf('main') >= 0 && c.permissions.indexOf('core:webview:allow-print') >= 0, 'falta el permiso para imprimir');
    t.ok(/\.on_download\(/.test(fs.readFileSync(path.join(D, 'src', 'main.rs'), 'utf8')), 'falta on_download: macOS cancela las descargas');
  } }
];
