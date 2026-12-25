// «Dirigido» y «Procedimiento» (durante el examen) captan lo mismo que «Libre» (Lucho, 25-12-2026).
// Reconocedor simulado que se comporta como los reales: resultados provisorios antes del final, frases cortas que se
// repiten («normal», «no», «siguiente»), iPhone que no entrega el final en las pausas, y la voz de la app en el parlante.
function falso(o) {
  localStorage.setItem('endoinforme.v1.dictado', '1'); window.__recs = []; window.__dichos = [];
  Object.keys(o.ls || {}).forEach(function (k) { localStorage.setItem(k, o.ls[k]); });
  if (o.ios) { Object.defineProperty(navigator, 'platform', { get: function () { return 'iPhone'; } }); Object.defineProperty(navigator, 'userAgent', { get: function () { return 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'; } }); }
  function R() { var me = this; me._l = []; window.__recs.push(me); me.start = function () { me._on = 1; }; me.stop = me.abort = function () { if (!me._on) return; me._on = 0; setTimeout(function () { if (me.onend) me.onend(); }, 10); }; }
  window.webkitSpeechRecognition = R; window.SpeechRecognition = R;
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = function () { return Promise.resolve({ getTracks: function () { return [{ stop: function () { } }]; }, getAudioTracks: function () { return []; } }); };
  var ult = function () { return window.__recs[window.__recs.length - 1]; };
  window.__ev = function (t, fin) { // un evento del reconocedor: la frase en curso (provisoria o final)
    var r = ult(); if (r._l.length && !r._l[r._l.length - 1][1]) r._l.pop(); r._l.push([t, !!fin]);
    r.onresult({ resultIndex: r._l.length - 1, results: r._l.map(function (x) { var a = [{ transcript: x[0], confidence: 0.9 }]; a.isFinal = x[1]; return a; }) });
  };
  window.__di = function (t) { window.__ev(t.split(' ')[0], false); window.__ev(t, false); window.__ev(t, true); };
  window.__err = function (e) { var r = ult(); r._on = 0; r.onerror({ error: e }); r.onend(); };
  try {
    window.speechSynthesis.getVoices = function () { return [{ lang: 'es-MX', localService: true, name: 'x' }]; };
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    window.speechSynthesis.speak = function (u) { window.__dichos.push(u.text); setTimeout(function () { if (u.onend) u.onend(); }, 60); };
    window.speechSynthesis.cancel = function () { };
  } catch (e) { }
}
async function abre(t, modo, o, ex) {
  await t.page.addInitScript(falso, o || {}); await t.page.reload(); await t.page.waitForTimeout(600);
  await t.normal(ex || 'eda');
  await t.st(function () { EndoUI.dictexamen.open(''); }); await t.page.waitForTimeout(400);
  if (modo !== 'libre') { await t.page.click('.dx-mb[data-m="' + modo + '"]'); await t.page.waitForTimeout(400); }
}
var di = async function (t, s, ms) { await t.st(function (x) { __di(x); }, s); await t.page.waitForTimeout(ms || 80); };
var texto = function (t) { return t.st(function () { return document.querySelector('.dx-ta').value; }); };
var pregunta = function (t) { return t.st(function () { var e = document.querySelector('.dx-gq .dx-gt'); return e ? e.textContent : ''; }); };

module.exports = [
  { n: 348, nombre: 'Dirigido: las respuestas iguales seguidas («normal», «siguiente», «no») se captan todas', run: async function (t) {
    await abre(t, 'dir');
    await di(t, 'siguiente'); await di(t, 'siguiente'); await di(t, 'siguiente');
    t.ok(/Laringe/.test(await pregunta(t)), 'tres «siguiente» no llegaron a laringe: ' + await pregunta(t));
    await di(t, 'normal'); await di(t, 'normal');
    t.ok(/línea Z/.test(await pregunta(t)), 'dos «normal» no llegaron a la línea Z: ' + await pregunta(t));
    await di(t, '38', 1400);
    await di(t, 'normal'); await di(t, 'normal');
    t.ok(/ureasa/.test(await pregunta(t)), 'no llegó a ureasa: ' + await pregunta(t));
    await di(t, 'no', 1400); t.ok(/biopsias/.test(await pregunta(t)), 'no llegó a biopsias: ' + await pregunta(t));
    await di(t, 'no se tomaron biopsias', 300);
    var v = await texto(t);
    t.ok(/Laringe normal/.test(v) && /Esófago normal/.test(v) && /línea Z a 38/.test(v) && /Estómago normal/.test(v) && /Duodeno normal/.test(v) && /ureasa no realizado/.test(v) && /Sin biopsias/.test(v), 'quedó: ' + JSON.stringify(v));
  } },
  { n: 349, nombre: 'iPhone/Safari sin frase final en las pausas: Dirigido y Procedimiento anotan igual, una sola vez', run: async function (t) {
    await abre(t, 'dir', { ios: true });
    await di(t, 'ir a estómago', 200);
    await t.st(function () { __ev('eritema', false); __ev('eritema antral', false); }); await t.page.waitForTimeout(2300);
    t.ok(/Estómago: eritema antral/i.test(await texto(t)), 'dirigido no anotó lo provisorio: ' + JSON.stringify(await texto(t)));
    // sigue hablando en el mismo resultado, y al final llega todo junto
    await t.st(function () { __ev('eritema antral siguiente', false); }); await t.page.waitForTimeout(2300);
    t.ok(/Duodeno/.test(await pregunta(t)), '«siguiente» no avanzó: ' + await pregunta(t));
    await t.st(function () { __ev('Eritema antral siguiente', true); }); await t.page.waitForTimeout(300);
    t.ok(/Duodeno/.test(await pregunta(t)) && ((await texto(t)).match(/eritema/gi) || []).length === 1, 'el final tardío se repitió: ' + JSON.stringify(await texto(t)) + ' ' + await pregunta(t));
    await t.page.click('.dx-mb[data-m="proc"]'); await t.page.waitForTimeout(500);
    await t.st(function () { __ev('duodeno normal', false); }); await t.page.waitForTimeout(2300);
    t.ok(/duodeno normal/i.test(await texto(t)), 'procedimiento no anotó lo provisorio: ' + JSON.stringify(await texto(t)));
    await t.st(function () { __ev('duodeno normal pólipo de 5 mm en antro', false); }); await t.page.waitForTimeout(400);
    // el teléfono corta la escucha: lo pendiente no se pierde
    await t.st(function () { var r = __recs[__recs.length - 1]; r._on = 0; r.onend(); }); await t.page.waitForTimeout(500);
    var v = await texto(t);
    t.ok((v.match(/duodeno normal/gi) || []).length === 1 && /pólipo de 5 mm en antro/i.test(v), 'lo pendiente al cortarse se perdió: ' + JSON.stringify(v));
  } },
  { n: 350, nombre: 'Procedimiento: la voz de la app en el parlante no se anota, lo que dice el médico sí, y un corte del sistema no apaga el micrófono', run: async function (t) {
    await abre(t, 'proc', { ls: { 'endoinforme.v1.dxpvoz': '1' } });
    await di(t, 'eritema en antro', 900);
    var d = await t.st(function () { return __dichos.slice(); }); t.ok(d.length === 1, 'no confirmó con voz: ' + JSON.stringify(d));
    await di(t, d[0].toLowerCase(), 300); // el eco llega cuando la app ya terminó de hablar
    var v1 = await texto(t); t.ok(v1.split('\n').length === 1, 'se anotó el eco: ' + JSON.stringify(v1));
    await di(t, 'duodeno normal', 700); t.ok(/duodeno normal/.test(await texto(t)), 'no anotó duodeno normal');
    await di(t, 'pausa'); await di(t, 'sigue'); await di(t, 'pausa'); await di(t, 'sigue', 900); await di(t, 'pólipo de 5 mm en cuerpo', 300);
    t.ok(/pólipo de 5 mm en cuerpo/.test(await texto(t)), 'el segundo «sigue» no reanudó: ' + JSON.stringify(await texto(t)));
    await t.st(function () { __err('aborted'); }); await t.page.waitForTimeout(500);
    t.ok(await t.st(function () { return __recs[__recs.length - 1]._on === 1 && document.querySelector('.dx-mic').classList.contains('on'); }), 'el corte del sistema apagó el micrófono');
  } },
  { n: 351, nombre: 'Dirigido leyendo las preguntas: contestar con el nombre de la pregunta y un número no se confunde con eco', run: async function (t) {
    await abre(t, 'dir', { ls: { 'endoinforme.v1.dxleer': '1' } }, 'colono');
    await di(t, 'ir a preparación', 10); await di(t, 'boston 3 3 2', 1600);
    t.ok(/Boston 3 3 2/.test(await texto(t)), 'perdió el Boston: ' + JSON.stringify(await texto(t)));
    await di(t, 'ir a retiro', 10); await di(t, 'tiempo de retiro 8 minutos', 300);
    t.ok(/retiro 8 minutos/.test(await texto(t)), 'perdió el retiro: ' + JSON.stringify(await texto(t)));
    // cambiar de modo varias veces seguidas no apaga el micrófono
    for (var i = 0; i < 2; i++) { await t.page.click('.dx-mb[data-m="proc"]'); await t.page.waitForTimeout(250); await t.page.click('.dx-mb[data-m="dir"]'); await t.page.waitForTimeout(250); }
    t.ok(await t.st(function () { return document.querySelector('.dx-mic').classList.contains('on'); }), 'cambiar de modo apagó el micrófono');
  } },
  { n: 352, nombre: 'Teléfono: en Dirigido y Procedimiento lo que se capta queda a la vista, sin deslizar', run: async function (t) {
    await t.page.setViewportSize({ width: 390, height: 664 });
    var visto = function (sel) { return t.st(function (q) { return Array.prototype.some.call(document.querySelectorAll(q), function (e) { var r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), b = r.bottom - 2, c = document.elementFromPoint(r.left + 6, b); return r.height > 8 && !!h && (e === h || e.contains(h)) && !!c && (e === c || e.contains(c)); }); }, sel); };
    await abre(t, 'dir', { ios: true });
    await t.page.waitForTimeout(3500); // que se vaya el aviso de abajo
    await t.st(function () { __ev('dispepsia', false); }); await t.page.waitForTimeout(100);
    t.ok(await visto('.dx-gint'), 'dirigido: no se ve lo que va oyendo');
    await t.st(function () { __ev('dispepsia', true); }); await t.page.waitForTimeout(200);
    t.ok(await visto('.dx-gin'), 'dirigido: no se ve la respuesta');
    await t.page.addStyleTag({ content: '.dx-pr *{font-family:"DejaVu Sans",Verdana,sans-serif!important}' }); // letra ancha: menos espacio
    await t.page.click('.dx-mb[data-m="proc"]'); await t.page.waitForTimeout(500);
    await t.st(function () { __ev('duodeno normal', true); }); await t.page.waitForTimeout(1500);
    t.ok(await visto('.dx-prr.cur li'), 'procedimiento: no se ve lo anotado');
  } }
];
