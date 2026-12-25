// Casos del dictado LOCAL de la app de escritorio (features/voznativa.js, dictado-ia.js, licencias.js) con Tauri
// simulado: Ajustes → «Dictado local» (descarga la primera vez), la voz nativa entrega frases a «Dictar examen», el
// intérprete solo elige entre candidatos reales (y lo no dicho queda ámbar), y «Licencias de terceros».
// Sin datos de pacientes. La parte nativa (Rust: micrófono, Silero, Whisper, llama.cpp) se prueba con `cargo test` en
// desktop/voz y con .github/workflows/voz-escritorio.yml (modelos reales en Mac, Windows y Linux).
function tauriVoz(o) {
  window.__calls = [];
  var st = { piezas: [
    { id: 'oido-turbo', tipo: 'oido', nombre: 'Whisper large-v3-turbo (oído, recomendado)', bytes: 574e6, licencia: 'MIT', presente: !!o.listo, disponible: true },
    { id: 'oido-small', tipo: 'oido', nombre: 'Whisper small', bytes: 190e6, licencia: 'MIT', presente: false, disponible: true },
    { id: 'vad-silero', tipo: 'vad', nombre: 'Silero VAD', bytes: 885e3, licencia: 'MIT', presente: !!o.listo, disponible: true },
    { id: 'ia-qwen3-4b', tipo: 'ia', nombre: 'Qwen3-4B', bytes: 2.5e9, licencia: 'Apache-2.0', presente: !!o.listo, disponible: true },
    { id: 'motor-ia-win', tipo: 'motor-ia', nombre: 'llama.cpp', bytes: 30e6, licencia: 'MIT', presente: !!o.listo, disponible: true }
  ] }, prog = {}, evq = [];
  window.__vozEv = evq;
  window.__TAURI_INTERNALS__ = {
    invoke: function (cmd, a) {
      a = a || {}; window.__calls.push([cmd, JSON.parse(JSON.stringify(a))]);
      if (cmd === 'info_app') return Promise.resolve({ version: '1.2.52', os: 'windows', arch: 'x86_64', auto: true });
      if (cmd === 'voz_info') return Promise.resolve({ piezas: st.piezas, recomendado: 'oido-turbo', nucleos: 8, gpu: false, os: 'windows', arch: 'x86_64', cargado: '', escuchando: false, ia: false });
      if (cmd === 'voz_descargar') { a.ids.forEach(function (id) { prog[id] = { estado: 'listo', error: '', bytes: 10, total: 10 }; st.piezas.forEach(function (p) { if (p.id === id) p.presente = true; }); }); return Promise.resolve(null); }
      if (cmd === 'voz_progreso') return Promise.resolve(prog);
      if (cmd === 'voz_cargar') return Promise.resolve({ modelo: a.oido, vad: true, ms: 10 });
      if (cmd === 'voz_eventos') return Promise.resolve(evq.splice(0, evq.length));
      if (cmd === 'ia_preguntar') {
        var P = a.esquema.properties;
        if (P.hallazgo) { var e = P.hallazgo.enum; return Promise.resolve({ hallazgo: o.ninguno ? 'ninguno' : e[0] }); }
        var r = {}; Object.keys(P).forEach(function (k) { var p = P[k]; r[k] = p.type === 'array' ? [] : p.anyOf ? (o.inventa ? 99 : (/\b8\b/.test(a.prompt) ? 8 : 'no_dicho')) : 'no_dicho'; });
        return Promise.resolve(r);
      }
      return Promise.resolve(null);
    }
  };
}
async function conVoz(t, o) { await t.page.addInitScript(tauriVoz, o || {}); await t.page.reload(); await t.page.waitForTimeout(700); }
var llamadas = function (t, cmd) { return t.st(function (c) { return (window.__calls || []).filter(function (x) { return x[0] === c; }); }, cmd); };

module.exports = [
  { n: 130, nombre: 'Escritorio: Ajustes → «Dictado local» descarga oído + Silero (y el intérprete si se activa) la primera vez y deja la voz local elegida', run: async function (t) {
    await conVoz(t, {});
    await t.normal('eda');
    await t.st(function () { EndoUI.openSettings('inf'); }); await t.page.waitForTimeout(400);
    var s = await t.st(function () { var b = document.querySelector('.ov .modal .vnset'); return b ? b.textContent : ''; });
    t.ok(/Dictado local/.test(s) && /recomendado para este equipo/.test(s), 'no aparece «Dictado local» en Ajustes: ' + s.slice(0, 200));
    t.ok(/Licencias de terceros/.test(s), 'falta el botón de licencias en «Dictado local»');
    // activar el intérprete y descargar
    await t.st(function () { var c = document.querySelector('.ov .modal .vnia input'); c.click(); });
    await t.page.waitForTimeout(300);
    await t.st(function () { document.querySelector('.ov .modal .vnrow .btn.primary').click(); });
    await t.page.waitForTimeout(1200);
    var d = await llamadas(t, 'voz_descargar');
    var ids = d.length ? d[0][1].ids : [];
    t.ok(ids.indexOf('oido-turbo') >= 0 && ids.indexOf('vad-silero') >= 0 && ids.indexOf('ia-qwen3-4b') >= 0 && ids.indexOf('motor-ia-win') >= 0, 'descargó ' + JSON.stringify(ids));
    t.ok(ids.indexOf('oido-small') < 0, 'descargó también el oído liviano');
    t.ok(await t.st(function () { return localStorage.getItem('endoinforme.v1.dxmotor'); }) === 'local', 'la voz local no quedó elegida');
    t.ok(await t.st(function () { return EndoUI.vozLocal.native === true && EndoUI.vozLocal.supported(); }), 'la voz local no es la nativa');
  } },
  { n: 131, nombre: 'Escritorio: la voz nativa entrega cada frase a «Dictar examen» (hernia hiatal y Kimura quedan en el informe)', run: async function (t) {
    await conVoz(t, { listo: true });
    await t.normal('eda');
    var r = await t.page.evaluate(function () {
      return new Promise(function (res) {
        var got = [];
        EndoUI.vozLocal.load().then(function () {
          return EndoUI.vozLocal.start({ onText: function (x) { got.push(x); } });
        }).then(function () {
          window.__vozEv.push({ tipo: 'estado', hablando: true, cola: 0, nivel: 0.4 }, { tipo: 'texto', texto: 'Hernia hiatal de 3 cm.', ms: 800, segundos: 2 }, { tipo: 'texto', texto: 'Estómago: Kimura C2.', ms: 700, segundos: 2 });
          setTimeout(function () { EndoUI.vozLocal.stop(); window.__vozEv.push({ tipo: 'fin' }); setTimeout(function () { res(got); }, 400); }, 500);
        });
      });
    });
    t.ok(r.length === 2 && /Hernia hiatal/.test(r[0]), 'no llegaron las frases: ' + JSON.stringify(r));
    var c = await llamadas(t, 'voz_iniciar'); t.ok(c.length === 1 && c[0][1].pausaMs >= 400, 'voz_iniciar sin pausa');
    await t.st(function (txt) { var m = EndoUI.dictexamen.parse(txt); EndoUI.dictexamen.apply(m.items, {}); }, r.join('\n'));
    var x = await t.text();
    t.ok(/hernia hiatal por deslizamiento de 3cm/i.test(x) && /Kimura-Takemoto C-2/.test(x), 'el texto de la voz nativa no llegó al informe');
  } },
  { n: 132, nombre: 'Intérprete local: solo elige entre candidatos reales; lo que no se dijo queda ámbar; frases negadas no se le preguntan', run: async function (t) {
    await conVoz(t, { listo: true, inventa: true });
    await t.normal('eda');
    var r = await t.page.evaluate(function () {
      var src = 'Lesión rara blanquecina que parece algo';
      return EndoUI.dxIA.start().then(function () { return EndoUI.dxIA.settle('no se observa lesión rara blanquecina').then(function () { return EndoUI.dxIA.settle(src); }); }).then(function (m) {
        var ia = m.items.filter(function (it) { return it.ia; })[0];
        var cands = EndoUI.dictexamen._ia.candidates(src, '').map(function (c) { return c.fid; });
        return { ia: ia ? { fid: ia.r.it.f.id, status: ia.status, guess: ia.guess } : null, cands: cands, asked: (window.__calls || []).filter(function (x) { return x[0] === 'ia_preguntar'; }).map(function (x) { return x[1].prompt; }) };
      });
    });
    t.ok(r.ia, 'el intérprete no dio tarjeta');
    if (r.ia) {
      t.ok(r.cands.indexOf(r.ia.fid) >= 0, 'eligió un hallazgo fuera de los candidatos: ' + r.ia.fid);
      if (r.ia.guess.some(function (g) { return /dedujo/.test(g); })) t.ok(r.ia.status === 'warn', 'un valor no dicho quedó verde');
    }
    t.ok(r.asked.length >= 1 && !r.asked.some(function (p) { return /no se observa lesi/.test(p); }), 'se le preguntó una frase negada');
    t.ok(r.asked.every(function (p) { return /<think>\n\n<\/think>/.test(p); }), 'el prompt no apaga el modo «pensar» de Qwen3');
  } },
  { n: 133, nombre: 'Intérprete local: «ninguno» no crea hallazgo, y el número dicho sí se acepta (verde si todo calza)', run: async function (t) {
    await conVoz(t, { listo: true, ninguno: true });
    await t.normal('eda');
    var n = await t.page.evaluate(function () { return EndoUI.dxIA.start().then(function () { return EndoUI.dxIA.settle('Lesión rara blanquecina que parece algo'); }).then(function (m) { return m.items.filter(function (it) { return it.ia; }).length; }); });
    t.ok(n === 0, '«ninguno» creó una tarjeta');
    var ok = await t.page.evaluate(function () { var F = [{ id: 'size', label: 'Tamaño', type: 'size' }]; return EndoUI.dxIA.said('pólipo de 8 mm en sigmoides', F[0], 8) && !EndoUI.dxIA.said('pólipo de 8 mm en sigmoides', F[0], 12) && EndoUI.dxIA.said('lesion de 3 cm', F[0], 30); });
    t.ok(ok, 'la comprobación de números dichos falla');
  } },
  { n: 134, nombre: '«Licencias de terceros»: escritorio con Whisper, Silero, llama.cpp y Qwen3, sin GPL; en la web solo lo de la web', run: async function (t) {
    await conVoz(t, {});
    await t.normal('eda');
    await t.st(function () { EndoUI.openSettings('inf'); }); await t.page.waitForTimeout(300);
    await t.st(function () { document.querySelector('.ov .modal .licbtn').click(); }); await t.page.waitForTimeout(200);
    var x = await t.st(function () { var b = document.querySelector('.licbox'); return b ? b.textContent : ''; });
    ['whisper.cpp', 'Silero VAD', 'llama.cpp', 'Qwen3-4B', 'cpal', 'Apache License', 'Permission is hereby granted'].forEach(function (w) { t.ok(x.indexOf(w) >= 0, 'falta ' + w + ' en licencias'); });
    t.ok(!/\bGPL\b/.test(x.replace(/Ninguna es GPL/g, '')), 'aparece una licencia GPL');
    t.ok(await t.st(function () { return (EndoUI.licRust || []).length > 100; }), 'falta la lista de bibliotecas de Rust');
  } },
  { n: 171, nombre: 'Escritorio: analiza el equipo, recomienda el modo de dictado y «Preparar lo recomendado» baja solo lo necesario y lo deja elegido; la voz local en modo procedimiento no repite frases', run: async function (t) {
    await conVoz(t, {});
    await t.normal('eda');
    await t.st(function () { EndoUI.openSettings('inf'); }); await t.page.waitForTimeout(400);
    var s = await t.st(function () { var b = document.querySelector('.ov .modal .vnrec'); return b ? b.textContent : ''; });
    t.ok(/Recomendado para este equipo: Voz local/.test(s) && /PC con Windows · 8 núcleos/.test(s), 'sin recomendación del equipo: ' + s);
    await t.st(function () { document.querySelector('.ov .modal .vnrec .btn').click(); });
    await t.page.waitForTimeout(1200);
    var d = await llamadas(t, 'voz_descargar'), ids = d.length ? d[0][1].ids : [];
    t.ok(ids.length === 2 && ids.indexOf('vad-silero') >= 0 && ids.indexOf('ia-qwen3-4b') < 0, 'descargó ' + JSON.stringify(ids));
    t.ok(await t.st(function () { return localStorage.getItem('endoinforme.v1.dxmotor'); }) === 'local', 'no quedó elegida la voz local');
    var ok = await t.st(function () { var b = document.querySelector('.ov .modal .vnrec'); return b ? b.textContent : ''; });
    t.ok(/ya está listo/.test(ok), 'tras preparar no dice que está listo: ' + ok);
    await t.page.waitForFunction(function () { return !document.documentElement.classList.contains('intro-on'); }); // con la animación de entrada, la primera tecla solo la salta
    await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(300);
    // panel de dictado: el modo recomendado marcado
    await t.st(function () { EndoUI.dictexamen.open('', { motor: true }); });
    try { await t.page.waitForSelector('.dx-mo.dx-rec', { timeout: 5000 }); } catch (e) {}
    var rec = await t.st(function () { var b = document.querySelector('.dx-mo.dx-rec'); return b ? b.getAttribute('data-k') + '|' + b.textContent : ''; });
    t.ok(/^local\|.*recomendado para este equipo/.test(rec), 'no marca el modo recomendado: ' + rec);
  } },
  { n: 172, nombre: 'Escritorio, modo procedimiento con voz local y parlantes: la confirmación en voz alta que vuelve por el micrófono no se escribe otra vez (no hay bucle)', run: async function (t) {
    await t.page.addInitScript(function () {
      localStorage.setItem('endoinforme.v1.dxmotor', 'local'); window.__dichos = [];
      var S = { speaking: false, getVoices: function () { return [{ lang: 'es-CL', localService: true, name: 'Paulina' }]; }, cancel: function () { },
        speak: function (u) { window.__dichos.push(u.text); setTimeout(function () { if (u.onend) u.onend(); // el micrófono del Mac oye la voz de la app y Whisper la transcribe un rato después
          setTimeout(function () { window.__vozEv.push({ tipo: 'texto', texto: u.text + '.', ms: 900, segundos: 2 }); }, 300); }, 200); } };
      Object.defineProperty(window, 'speechSynthesis', { get: function () { return S; } });
      window.SpeechSynthesisUtterance = function (x) { this.text = x; };
    });
    await conVoz(t, { listo: true });
    await t.normal('eda');
    await t.st(function () { EndoUI.dictexamen.open(''); }); await t.page.waitForTimeout(400);
    await t.page.click('.dx-mb[data-m="proc"]'); await t.page.waitForTimeout(300);
    await t.st(function () { var b = document.querySelector('.dx-mic'); if (b && !b.classList.contains('on')) b.click(); });
    await t.page.waitForTimeout(1500);
    await t.st(function () { window.__vozEv.push({ tipo: 'texto', texto: 'Esófago con esofagitis erosiva.', ms: 900, segundos: 2 }); });
    await t.page.waitForTimeout(5000);
    var r = await t.st(function () { return { ta: document.querySelector('.dx-ta').value, dichos: window.__dichos }; });
    t.ok(r.dichos.length >= 1, 'la app no confirmó en voz alta: ' + JSON.stringify(r));
    t.ok((r.ta.match(/esofagitis erosiva/gi) || []).length === 1, 'se repitió (bucle de eco): ' + JSON.stringify(r));
  } },
];
