// Casos de regresión de la comisión fix-sec (v1.2.48): borrador 24 h, versión en el registro, CSP de la web,
// actualizaciones firmadas (lado JS de la app de escritorio, con Tauri simulado) y dictado en la app de Mac.
// Sin datos reales de pacientes. La verificación de la firma en sí (Rust) se prueba con `cargo test` en
// desktop/src-tauri del repositorio publicado.
var fs = require('fs'), crypto = require('crypto');

var URL_EXE = 'https://github.com/Saluvel/EndoInforme/releases/download/v1.2.48/EndoInforme_1.2.48_x64-setup.exe';

// Simula la app de escritorio (window.__TAURI_INTERNALS__) y la API de GitHub. Corre ANTES de los scripts de la página.
function tauriMock(o) {
  window.__calls = [];
  try { Object.defineProperty(navigator, 'platform', { get: function () { return o.mac ? 'MacIntel' : 'Win32'; } }); } catch (e) { }
  window.__TAURI_INTERNALS__ = {
    invoke: function (cmd, args) {
      window.__calls.push([cmd, args || {}]);
      if (cmd === 'info_app') return Promise.resolve({ version: '1.2.47', os: o.mac ? 'macos' : 'windows', arch: 'x86_64', auto: true });
      if (cmd === 'actualizar') return new Promise(function (res, rej) { setTimeout(function () { rej(o.actErr); }, 100); });
      return Promise.resolve(null);
    }
  };
  var exe = { name: 'EndoInforme_1.2.48_x64-setup.exe', browser_download_url: o.url, digest: 'sha256:' + new Array(65).join('a') };
  var rel = { tag_name: 'v1.2.48', draft: false, prerelease: false, assets: [exe] };
  if (o.sig) rel.assets.push({ name: exe.name + '.sig', browser_download_url: o.url + '.sig' });
  var of = window.fetch;
  window.fetch = function (u) {
    if (/api\.github\.com/.test(String(u))) return Promise.resolve(new Response(JSON.stringify(/releases\?/.test(String(u)) ? [rel] : rel), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    return of.apply(this, arguments);
  };
  if (o.sr) window.webkitSpeechRecognition = function () { this.start = function () { }; this.stop = function () { }; this.abort = function () { }; };
  else { try { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; } catch (e) { } window.webkitSpeechRecognition = undefined; window.SpeechRecognition = undefined; }
  try { localStorage.setItem('endoinforme.v1.dictado', o.dict ? '1' : '0'); } catch (e) { }
}
async function conTauri(t, o) {
  o.url = URL_EXE;
  await t.page.addInitScript(tauriMock, o);
  await t.page.reload(); await t.page.waitForTimeout(700);
}
// Ajustes → «Buscar actualizaciones» y espera el resultado
async function buscarAct(t) {
  await t.st(function () { EndoUI.openSettings(); });
  await t.page.waitForTimeout(200);
  await t.page.click('.ov .modal [data-upd]');
  await t.page.waitForTimeout(600);
  return t.st(function () {
    var box = document.querySelector('.ov .modal .updset'), st = box && box.querySelector('.updst');
    return { txt: st ? st.textContent : '', btns: st ? Array.prototype.map.call(st.querySelectorAll('button'), function (b) { return b.textContent; }) : [] };
  });
}
var llamadas = function (t, cmd) { return t.st(function (c) { return (window.__calls || []).filter(function (x) { return x[0] === c; }); }, cmd); };
function closeOv(t) { return t.st(function () { var ov = document.querySelector('.ov'); if (ov) ov.remove(); }); }

module.exports = [
  { n: 100, nombre: 'Borrador web: se conserva a las 23 h y vence a las 24 h (antes 12 h)', run: async function (t) {
    await t.normal('eda');
    await t.add('estomago', 'est_gph');
    await t.page.waitForTimeout(1500);
    // Con la máquina cargada, la página recargada puede ver el localStorage de un paso antes y el caso fallaba sin que la app tuviera nada malo.
    // Por eso el borrador que guardó la app se vuelve a poner, con la edad que toca, justo antes de que la app parta.
    await t.page.addInitScript(function () { if (window.name.indexOf('borrador:') !== 0) return; var x = JSON.parse(window.name.slice(9)); window.name = ''; localStorage.setItem('endoinforme.v1.draft', x.d); localStorage.setItem('endoinforme.v1.draftT', String(Date.now() - x.h * 3600e3)); });
    var guardado = await t.st(function () { return localStorage.getItem('endoinforme.v1.draft'); });
    t.ok(/est_gph/.test(guardado || ''), 'la app no guardó el borrador con el hallazgo');
    var recarga = async function (h) { await t.page.evaluate(function (x) { window.name = 'borrador:' + JSON.stringify(x); }, { d: guardado, h: h }); await t.page.reload(); await t.page.waitForTimeout(600); };
    var cuenta = function () { return t.st(function () { var s = EndoUI.state().sections, n = 0; Object.keys(s).forEach(function (k) { n += (s[k].findings || []).length; }); return n; }); };
    var n0 = await cuenta();
    t.ok(n0 > 0, 'no se agregó el hallazgo de prueba');
    // 23 h: sigue ahí (se ofrece continuar / se restaura)
    await recarga(23);
    t.ok(!!(await t.st(function () { return localStorage.getItem('endoinforme.v1.draft'); })), 'el borrador de 23 h se borró (debe durar 24 h)');
    var n1 = await cuenta();
    t.ok(n1 === n0, 'el borrador de 23 h no se restauró (' + n1 + ' de ' + n0 + ' hallazgos)');
    // 25 h: vencido, no se restaura y se borra
    await recarga(25);
    var n2 = await cuenta();
    t.ok(n2 === 0, 'el borrador de 25 h se restauró (' + n2 + ' hallazgos)');
    // lo guardado ahora es el informe vacío (la app vuelve a guardar al abrir): sin los hallazgos del borrador vencido
    var resto = await t.st(function () { var d = JSON.parse(localStorage.getItem('endoinforme.v1.draft') || 'null'); if (!d || !d.sections) return 0; var n = 0; Object.keys(d.sections).forEach(function (k) { n += (d.sections[k].findings || []).length; }); return n; });
    t.ok(resto === 0, 'el borrador vencido sigue guardado en el equipo (' + resto + ' hallazgos)');
  } },

  { n: 101, nombre: 'Registro de calidad: cada entrada guarda la versión de la app (columna «Versión app» del CSV), y el informe NO la muestra', run: async function (t) {
    await t.normal('eda');
    var r = await t.st(function () {
      window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint'));
      var L = JSON.parse(localStorage.getItem('endoinforme.v1.registro') || '[]'), last = L[L.length - 1] || {};
      return { ver: last.ver, app: window.ENDO_APPVER || '', build: window.ENDO_VERSION || '' };
    });
    t.ok(!!r.ver, 'la entrada del registro no tiene versión');
    t.ok(r.app ? r.ver === 'v' + r.app : r.ver === r.build, 'versión en el registro «' + r.ver + '» (app ' + r.app + ', build ' + r.build + ')');
    var csv = await t.st(function () {
      var out = null, oc = HTMLAnchorElement.prototype.click, ob = URL.createObjectURL;
      URL.createObjectURL = function (b) { out = b; return 'blob:x'; }; HTMLAnchorElement.prototype.click = function () { };
      try { EndoUI.openSettings(); var b = Array.prototype.filter.call(document.querySelectorAll('.ov .modal button'), function (x) { return /CSV|Exportar registro/i.test(x.textContent); })[0]; if (b) b.click(); } finally { URL.createObjectURL = ob; HTMLAnchorElement.prototype.click = oc; }
      var ov = document.querySelector('.ov'); if (ov) ov.remove();
      return out ? out.text() : null;
    });
    t.ok(csv != null && /Versión app/.test(csv.split(/\r?\n/)[0]), 'el CSV no trae la columna «Versión app»');
    if (csv && r.ver) t.ok(csv.indexOf(r.ver) >= 0, 'el CSV no trae la versión ' + r.ver);
    var x = await t.text();
    if (r.app) t.mustNot(new RegExp('\\b' + r.app.replace(/\./g, '\\.') + '\\b'), 'versión de la app en el informe', x);
    t.mustNot(/versi[oó]n\s+(de la app|v?\d+\.\d+)/i, 'versión en el informe', x);
  } },

  { n: 102, nombre: 'CSP web: meta presente, sin unsafe-inline/eval en scripts, y cada <script> en línea calza con su hash', run: async function (t) {
    if (await t.st(function () { return !!window.ENDO_DESKTOP; })) return; // escritorio: la CSP va en tauri.conf.json, no en el HTML
    var html = fs.readFileSync(decodeURIComponent(t.page.url().replace(/^file:\/\//, '')), 'utf8');
    var m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
    if (!t.ok(!!m, 'el index.html no trae la meta CSP')) return;
    var csp = m[1], dir = {};
    csp.split(/;\s*/).forEach(function (d) { var p = d.trim().split(/\s+/); dir[p[0]] = p.slice(1); });
    t.ok((dir['default-src'] || []).join(' ') === "'self'", 'default-src no es self: ' + dir['default-src']);
    t.ok(dir['script-src'] && dir['script-src'].indexOf("'unsafe-inline'") < 0 && dir['script-src'].indexOf("'unsafe-eval'") < 0, 'script-src permite inline/eval');
    t.ok((dir['object-src'] || []).join() === "'none'" && (dir['base-uri'] || []).join() === "'none'", 'object-src/base-uri no son none');
    ['https://api.github.com', 'https://saluvel.github.io'].forEach(function (u) { t.ok((dir['connect-src'] || []).indexOf(u) >= 0, 'connect-src sin ' + u); });
    t.ok((dir['connect-src'] || []).filter(function (x) { return /^https?:|\*/.test(x) && !/^https:\/\/(api\.github\.com|saluvel\.github\.io)$/.test(x); }).length === 0, 'connect-src deja salir datos a otros dominios: ' + dir['connect-src']);
    ['data:', 'blob:'].forEach(function (s) { t.ok((dir['img-src'] || []).indexOf(s) >= 0, 'img-src sin ' + s); });
    var head = html.slice(0, html.indexOf('</head>')), iMeta = head.indexOf('Content-Security-Policy'), iScr = head.indexOf('<script');
    t.ok(iMeta > 0 && (iScr < 0 || iMeta < iScr), 'la meta CSP va después de un <script>');
    var hashes = [], re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi, x;
    while ((x = re.exec(html))) hashes.push("'sha256-" + crypto.createHash('sha256').update(x[2], 'utf8').digest('base64') + "'");
    t.ok(hashes.length >= 3, 'se esperaban ≥3 scripts en línea, hay ' + hashes.length);
    hashes.forEach(function (h, i) { t.ok(dir['script-src'].indexOf(h) >= 0, 'el script en línea n.º ' + (i + 1) + ' no está en la CSP (' + h + ')'); });
    t.ok(!/http-equiv="Content-Security-Policy"/.test(html.replace(m[0], '')), 'hay más de una meta CSP');
    await t.normal('eda');
  } },

  { n: 103, nombre: 'CSP web: uso típico sin violaciones (plantilla, hallazgos, fotos, mapa, Ajustes, registro, tema oscuro, copiar)', run: async function (t) {
    var p = t.page, viol = [];
    await p.exposeFunction('__cspViol', function (s) { viol.push(s); });
    await p.addInitScript(function () { document.addEventListener('securitypolicyviolation', function (e) { window.__cspViol(e.violatedDirective + ' ' + (e.blockedURI || '') + ' ' + (e.sourceFile || '') + ':' + e.lineNumber); }); });
    await p.reload(); await p.waitForTimeout(800);
    t.ok(await t.st(function () { return !!window.EndoUI && !!document.querySelector('#home'); }), 'la app no arrancó con la CSP');
    await t.plantilla(/Dispepsia/); t.exam = 'eda';
    await t.add('estomago', 'est_gph');
    // foto (imagen PNG pegada como archivo: blob:/data:)
    await t.st(function () {
      var b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      var f = new File([u8], 'foto.png', { type: 'image/png' });
      return EndoUI.fotos.importFiles([f], { open: false });
    });
    await p.waitForTimeout(500);
    t.ok((await t.st(function () { return EndoUI.fotos.count(); })) === 1, 'no se importó la foto de prueba');
    await t.st(function () { EndoUI.fotos.open(); });
    await p.waitForTimeout(500);
    t.ok(await t.st(function () { var i = Array.prototype.filter.call(document.querySelectorAll('img'), function (x) { return /^(blob|data):/.test(x.src); })[0]; return !!i && i.complete && i.naturalWidth > 0; }), 'la miniatura de la foto (blob:/data:) no se ve con la CSP');
    await t.st(function () { EndoUI.fotos.close(); });
    // mapa, Ajustes, registro de calidad, tema oscuro, copiar
    await t.st(function () { try { EndoUI.mapaFeature && EndoUI.mapaFeature.openBig(); } catch (e) { } });
    await p.waitForTimeout(300); await closeOv(t);
    await p.keyboard.press('Escape');
    await t.st(function () { EndoUI.openSettings(); });
    await p.waitForTimeout(300);
    await t.st(function () { try { window.EndoCalidad && EndoCalidad.open(); } catch (e) { } });
    await p.waitForTimeout(300); await closeOv(t);
    await t.st(function () { document.documentElement.setAttribute('data-theme', 'dark'); });
    await t.st(function () { window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')); });
    await p.waitForTimeout(400);
    await t.text();
    t.ok(viol.length === 0, 'violaciones CSP: ' + viol.slice(0, 5).join(' | '));
  } },

  { n: 104, nombre: 'CSP web: bloquea un script inyectado y un <img onerror> (control positivo)', run: async function (t) {
    if (await t.st(function () { return !!window.ENDO_DESKTOP; })) return; // escritorio: la CSP va en tauri.conf.json, no en el HTML
    await t.normal('eda');
    var r = await t.st(function () {
      window.__x = 0; window.__y = 0;
      var s = document.createElement('script'); s.textContent = 'window.__x=1'; document.head.appendChild(s);
      var d = document.createElement('div'); d.innerHTML = '<img src="x-no-existe.png" onerror="window.__y=1">'; document.body.appendChild(d);
      return new Promise(function (res) { setTimeout(function () { res({ x: window.__x, y: window.__y }); d.remove(); }, 400); });
    });
    t.ok(r.x === 0, 'el script inyectado se ejecutó');
    t.ok(r.y === 0, 'el manejador onerror inyectado se ejecutó');
    await t.page.waitForTimeout(200);
    var csp = t.errors.filter(function (m) { return /^CSP:/.test(m); });
    t.ok(csp.length >= 1, 'el navegador no informó la violación CSP (¿está la meta?)');
    // las violaciones provocadas a propósito no cuentan como error del caso
    for (var i = t.errors.length - 1; i >= 0; i--) if (/^CSP:/.test(t.errors[i])) t.errors.splice(i, 1);
  } },

  { n: 105, nombre: 'Escritorio (Tauri simulado): release SIN .sig → no se descarga ni instala sola, ofrece descarga a mano', run: async function (t) {
    await conTauri(t, { sig: false, actErr: 'no debería llamarse' });
    await t.page.waitForTimeout(3300); // revisar() en segundo plano corre a los 3 s
    t.ok((await llamadas(t, 'descargar')).length === 0, 'descargó en segundo plano un instalador sin firma');
    var r = await buscarAct(t);
    t.ok(/Nueva versión 1\.2\.48/.test(r.txt), 'no detectó la versión nueva: ' + r.txt);
    t.ok(r.btns.indexOf('Actualizar y reiniciar') < 0, 'ofrece «Actualizar y reiniciar» sin firma');
    t.ok(/no trae firma/i.test(r.txt), 'no explica que falta la firma: ' + r.txt);
    t.ok(r.btns.some(function (b) { return /Descargar/.test(b); }), 'no ofrece la descarga a mano: ' + r.btns);
    await closeOv(t);
    await t.normal('eda');
  } },

  { n: 106, nombre: 'Escritorio (Tauri simulado): release CON .sig → descarga en segundo plano; si la firma no calza no abre la descarga sola y ofrece la página oficial', run: async function (t) {
    await conTauri(t, { sig: true, actErr: 'FIRMA: la firma del instalador no calza (archivo alterado o no publicado por SALUVEL). No se instaló nada.' });
    await t.page.waitForTimeout(3300);
    var d = await llamadas(t, 'descargar');
    t.ok(d.length === 1 && d[0][1].url === URL_EXE, 'no descargó en segundo plano el instalador firmado: ' + JSON.stringify(d));
    var r = await buscarAct(t);
    t.ok(r.btns.indexOf('Actualizar y reiniciar') >= 0, 'con firma no ofrece «Actualizar y reiniciar»: ' + r.btns);
    await t.page.click('.ov .modal .updst button:has-text("Actualizar y reiniciar")');
    await t.page.waitForTimeout(1800); // el plan B automático (abrir la descarga) corría a los 1,2 s
    var st = await t.st(function () { var s = document.querySelector('.ov .modal .updst'); return { txt: s.textContent, btns: Array.prototype.map.call(s.querySelectorAll('button'), function (b) { return b.textContent; }) }; });
    t.ok((await llamadas(t, 'actualizar')).length === 1, 'no llamó a actualizar');
    t.ok(/No se instaló la actualización/.test(st.txt) && /firma/.test(st.txt), 'no muestra el error de firma: ' + st.txt);
    t.ok((await llamadas(t, 'abrir_url')).length === 0, 'abrió sola la descarga de un instalador con firma inválida');
    t.ok(st.btns.indexOf('Abrir página de descargas') >= 0, 'no ofrece la descarga manual: ' + st.btns);
    await t.page.click('.ov .modal .updst button:has-text("Abrir página de descargas")');
    await t.page.waitForTimeout(200);
    var ab = await llamadas(t, 'abrir_url');
    t.ok(ab.length === 1 && /\/releases\/latest$/.test(ab[0][1].url), 'la descarga manual no abre la página oficial: ' + JSON.stringify(ab));
    await closeOv(t);
    await t.normal('eda');
  } },

  { n: 107, nombre: 'Escritorio (Tauri simulado): un error que NO es de firma (sin internet) mantiene el plan B de abrir la descarga', run: async function (t) {
    await conTauri(t, { sig: true, actErr: 'No se pudo descargar: curl terminó con error' });
    var r = await buscarAct(t);
    if (!t.ok(r.btns.indexOf('Actualizar y reiniciar') >= 0, 'no ofrece actualizar: ' + r.btns)) return;
    await t.page.click('.ov .modal .updst button:has-text("Actualizar y reiniciar")');
    await t.page.waitForTimeout(1800);
    var st = await t.st(function () { return document.querySelector('.ov .modal .updst').textContent; });
    t.ok(/No se pudo actualizar automáticamente/.test(st), 'mensaje de error de red cambiado: ' + st);
    var ab = await llamadas(t, 'abrir_url');
    t.ok(ab.length === 1 && ab[0][1].url === URL_EXE, 'no abrió la descarga a mano tras un error de red: ' + JSON.stringify(ab));
    await closeOv(t);
    await t.normal('eda');
  } },

  { n: 108, nombre: 'Dictado en la app de escritorio para Mac (Tauri simulado, con SpeechRecognition): disponible, sin «no disponible»', run: async function (t) {
    await conTauri(t, { mac: true, sr: true, dict: true, sig: false });
    await t.normal('eda');
    await t.page.waitForTimeout(400);
    var r = await t.st(function () {
      return { on: document.body.classList.contains('dk-on'), mics: document.querySelectorAll('.dk-mic, .dkmic, [data-dict], .dk-btn').length, na: /Dictado no disponible/.test(document.body.innerText) };
    });
    t.ok(r.on, 'el dictado quedó apagado en la app de Mac');
    t.ok(!r.na, 'sigue diciendo «Dictado no disponible» en la app de Mac');
    await t.st(function () { EndoUI.openSettings(); });
    await t.page.waitForTimeout(300);
    var aj = await t.st(function () { var m = document.querySelector('.ov .modal'); return m ? m.textContent : ''; });
    t.ok(!/no disponible en la app de escritorio para Mac/.test(aj), 'Ajustes dice que el dictado no está disponible en Mac');
    await closeOv(t);
  } },

  { n: 109, nombre: 'Dictado en la app de Mac sin SpeechRecognition en el WebView: avisa «no disponible» y no muestra micrófonos', run: async function (t) {
    await conTauri(t, { mac: true, sr: false, dict: true, sig: false });
    await t.normal('eda');
    await t.st(function () { EndoUI.openSettings(); });
    await t.page.waitForTimeout(300);
    var r = await t.st(function () { var m = document.querySelector('.ov .modal'); return { aj: m ? m.textContent : '', on: document.body.classList.contains('dk-on') }; });
    t.ok(!r.on, 'muestra micrófonos sin SpeechRecognition');
    t.ok(/Dictado no disponible en la app de escritorio para Mac/.test(r.aj), 'no avisa que el dictado no está disponible: ' + r.aj.slice(0, 200));
    await closeOv(t);
  } },
];
