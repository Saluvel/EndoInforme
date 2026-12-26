// Mi cuenta (features/nube.js + nube/worker.js): dos boxes simulados contra el servicio real con datos en memoria.
// La web puede venir construida sin NUBE_URL: aquí se sirve la misma página, por https, con la dirección de prueba puesta.
var path = require('path'), fs = require('fs'), APP = 'https://app.prueba/', URLN = 'https://nube.prueba', PASS = 'camello violeta 42 rio';
var K = 'endoinforme.v1.';
async function servicio() { var W = await import('file://' + path.join(__dirname, '..', '..', '..', 'nube', 'worker.js')); var db = require('../nube-memoria.js')(); return { W: W, db: db, vivo: true, log: [] }; }
// un computador: su propio navegador (contexto), con lo que ya tenía guardado
async function box(t, sv, ini) {
  var cx = await t.page.context().browser().newContext({ viewport: { width: 1400, height: 900 }, bypassCSP: true }), p = await cx.newPage(), html = fs.readFileSync(decodeURIComponent(t.page.url().split('#')[0].replace(/^file:\/\//, '')), 'utf8').replace(/window\.ENDO_NUBE_URL="[^"]*"/, 'window.ENDO_NUBE_URL="' + (sv.apagado ? '' : URLN) + '"');
  await cx.route(APP + '**', function (r) { return r.request().url() === APP ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.fulfill({ status: 404, body: '' }); });
  p.on('pageerror', function (e) { t.errors.push(String(e)); });
  await cx.route(URLN + '/**', async function (r) {
    if (!sv.vivo) return r.abort(); var q = r.request(), b = q.postData() || undefined; sv.log.push([q.method(), q.url(), b || '']);
    var x = await sv.W.atender(new Request(q.url(), { method: q.method(), headers: Object.assign({}, q.headers(), { origin: 'https://app.prueba', 'cf-connecting-ip': ini && ini.ip || '1.1.1.1' }), body: b }), sv.db, { ORIGENES: 'https://app.prueba', MAX_CUENTAS: sv.max || '200' });
    await r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: await x.text() });
  });
  await cx.addInitScript(function (a) { try { localStorage.setItem('endoinforme.v1.intro', '0'); if (!localStorage.getItem('_ini')) { localStorage.setItem('_ini', '1'); Object.keys(a.d).forEach(function (k) { localStorage.setItem('endoinforme.v1.' + k, JSON.stringify(a.d[k])); }); if (a.open) sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); } } catch (e) { } }, { d: (ini && ini.d) || {}, open: !!(ini && ini.open) });
  await p.goto(APP); await p.waitForTimeout(600);
  p.ls = function (k) { return p.evaluate(function (k) { return JSON.parse(localStorage.getItem(k) || 'null'); }, K + k); };
  p.todo = function () { return p.evaluate(function () { return JSON.stringify(localStorage) + JSON.stringify(sessionStorage); }); };
  p.recarga = async function (fn, a) { var w = p.waitForEvent('load', { timeout: 20000 }); await p.evaluate(fn, a); await w; await p.waitForTimeout(700); };
  p.fin = function () { return cx.close(); };
  return p;
}
var H64 = 'a'.repeat(64), FIRMA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function lucho() { return { open: true, d: { bienvenida: 1, medicos: { active: 'lu', list: [{ id: 'lu', nombre: 'Dr. Prueba Uno', esp: 'Gastroenterología', reg: '', firma: FIRMA }, { id: 'ot', nombre: 'Dra. Vecina', esp: '', reg: '', firma: '' }] }, claves: { lu: { s: 'x', h: H64 } }, templates: [{ id: 't1', name: 'Mi EDA especial', exam: 'eda', state: { exam: 'eda', sections: {} } }], settings: { inst: 'Clínica Norte', altaDefault: false, _recMig: 1, _de: 'u:lu', noTour: true }, registro: [{ id: 'r1', secreto: 'REGISTRO-LOCAL' }], draft: { exam: 'eda', nota: 'BORRADOR-LOCAL' } } }; }
var otroBox = function () { return { d: { bienvenida: 1, medicos: { active: 'zz', list: [{ id: 'zz', nombre: 'Dr. Del Box' }] }, claves: { zz: { s: 'y', h: H64 } }, templates: [{ id: 'z1', name: 'Plantilla del box', exam: 'eda', state: { exam: 'eda', sections: {} } }], settings: { inst: 'Hospital Sur', _recMig: 1, _de: 'u:zz', noTour: true } }, ip: '2.2.2.2' }; };
var crear = function (p, u, propio) { return p.evaluate(function (a) { return EndoNube._t.crear(a[0], a[1], a[2]); }, [u, PASS, propio]); };
var entrar = function (p, u, propio) { return p.recarga(function (a) { EndoNube._t.entrar(a[0], a[1], a[2]).then(function () { location.reload(); }); }, [u, PASS, propio]); };
var sale = function (p) { return p.recarga(function () { EndoNube._t.salir(); }); };

module.exports = [
  { n: 360, nombre: 'Mi cuenta: crear en un box, entrar en otro con todo lo mío, y al salir no queda nada', run: async function (t) {
    var sv = await servicio(), a = await box(t, sv, lucho()), cod = await crear(a, 'Prueba1', true);
    t.ok(/^[A-Z2-9]{20}$/.test(cod), 'código: ' + cod);
    // lo que salió del equipo va cifrado y sin contraseña
    var env = JSON.stringify(sv.log); ['camello', 'Prueba Uno', 'Mi EDA', 'Clínica Norte', 'prueba1', 'REGISTRO', 'BORRADOR', cod].forEach(function (x) { t.ok(env.indexOf(x) < 0, 'viaja a la vista: ' + x); });
    var b = await box(t, sv, otroBox()), antes = await b.ls('templates');
    t.ok(await b.locator('.acclock .nubent').count() === 1 && /Ya tienes tu cuenta/.test(await b.locator('.nubox h2').textContent()), 'al abrir no pregunta si ya tiene cuenta');
    await b.locator('.nubox .btn.primary').click(); await b.locator('.nubox input').nth(0).fill(' PRUEBA1 '); await b.locator('.nubox input').nth(1).fill('equivocada larga'); await b.keyboard.press('Enter');
    await b.waitForFunction(function () { return /incorrectos/.test(document.querySelector('.nubox .accmsg').textContent); });
    await b.locator('.nubox input').nth(1).fill(PASS); var w = b.waitForEvent('load'); await b.keyboard.press('Enter'); await w; await b.waitForTimeout(700);
    t.ok(await b.locator('.acclock').count() === 0, 'pide otra clave después de entrar');
    var m = await b.ls('medicos'), s = await b.ls('settings'), tp = await b.ls('templates');
    t.ok(m.list.length === 1 && m.list[0].firma === FIRMA, 'perfil y firma: ' + JSON.stringify(m).slice(0, 200)); t.ok(tp.length === 1 && tp[0].id === 't1', 'plantillas'); t.ok(s.altaDefault === false && s.inst === 'Hospital Sur', 'preferencias o institución del box: ' + JSON.stringify(s));
    t.ok(await b.ls('registro') === null && !/BORRADOR|REGISTRO/.test(await b.todo()), 'viajó el registro o el informe en curso');
    await sale(b); var q = await b.todo();
    ['Prueba Uno', 'Mi EDA', 'iVBOR', 'nubeSes', 'nubeCasa'].forEach(function (x) { t.ok(q.indexOf(x) < 0, 'queda en el box: ' + x); });
    t.ok(JSON.stringify(await b.ls('templates')) === JSON.stringify(antes) && (await b.ls('medicos')).list[0].id === 'zz', 'no volvió lo que tenía el box'); t.ok(await b.locator('.acclk').count() === 1, 'quedó abierta');
    await a.fin(); await b.fin(); await t.normal('eda');
  } },
  { n: 361, nombre: 'Mi cuenta: lo que cambio en dos equipos se junta, y sin internet nada se pierde', run: async function (t) {
    var sv = await servicio(), a = await box(t, sv, lucho()); await crear(a, 'prueba2', true);
    var b = await box(t, sv, otroBox()); await entrar(b, 'prueba2', false);
    var add = function (p, id) { return p.evaluate(function (id) { var k = 'endoinforme.v1.templates', T = JSON.parse(localStorage.getItem(k)); T.push({ id: id, name: id, exam: 'eda', state: { exam: 'eda', sections: {} } }); localStorage.setItem(k, JSON.stringify(T)); return EndoNube._t.subir(); }, id).then(async function (r) { await p.waitForTimeout(900); return r; }); };
    t.ok(await add(b, 'delB') === true, 'no subió B'); t.ok(await add(a, 'delA') === true, 'no subió A tras el choque');
    var ids = (await a.ls('templates')).map(function (x) { return x.id; }).sort().join(); t.ok(ids === 'delA,delB,t1', 'A: ' + ids);
    sv.vivo = false; await add(b, 'sinRed'); await b.evaluate(function () { var s = EndoUI.state; EndoUI.loadNormal('eda'); }); await b.waitForTimeout(600); await sale(b);
    var q = await b.todo(); t.ok(q.indexOf('sinRed') < 0 && q.indexOf('nubePend') > 0, 'lo pendiente no quedó cifrado'); sv.vivo = true;
    await entrar(b, 'prueba2', false); await b.waitForTimeout(500); ids = (await b.ls('templates')).map(function (x) { return x.id; }).sort().join(); t.ok(ids === 'delA,delB,sinRed,t1', 'B al volver: ' + ids); t.ok(!!(await b.ls('draft')), 'no recuperó el informe en curso');
    await a.evaluate(function () { return EndoNube._t.traer(); }); await a.waitForTimeout(1500); t.ok((await a.ls('templates')).length === 4, 'A no recibió lo pendiente');
    // borrar en uno se borra en el otro
    await a.evaluate(function () { localStorage.setItem('endoinforme.v1.templates', JSON.stringify(JSON.parse(localStorage.getItem('endoinforme.v1.templates')).filter(function (x) { return x.id !== 'delB'; }))); return EndoNube._t.subir(); }); await b.evaluate(function () { return EndoNube._t.traer(); }); await b.waitForTimeout(1200);
    t.ok(!(await b.ls('templates')).some(function (x) { return x.id === 'delB'; }), 'revive lo borrado'); await a.fin(); await b.fin(); await t.normal('eda');
  } },
  { n: 362, nombre: 'Mi cuenta: si cierran la ventana sin salir, el siguiente médico encuentra el box como estaba', run: async function (t) {
    var sv = await servicio(), a = await box(t, sv, lucho()); await crear(a, 'prueba3', true); await a.fin();
    var b = await box(t, sv, otroBox()); await entrar(b, 'prueba3', false); await b.evaluate(function () { EndoUI.loadNormal('eda'); EndoUI.state().sections.eda_datos.v.indicacion_otra = 'SECRETO-PAC'; EndoUI.rapido.save ? EndoUI.rapido.save() : EndoUI.rapido.renderAll(); }); await b.waitForTimeout(5000); t.ok(/SECRETO-PAC/.test(await b.evaluate(function () { return localStorage.getItem('endoinforme.v1.draft'); })), 'prueba mal armada: no hay borrador');
    var c = await b.context().newPage(); await b.close(); await c.goto(APP); await c.waitForTimeout(600);
    var q = await c.evaluate(function () { return JSON.stringify(localStorage); }); ['Prueba Uno', 'Mi EDA', 'iVBOR', 'SECRETO-PAC'].forEach(function (x) { t.ok(q.indexOf(x) < 0, 'el siguiente médico ve: ' + x); }); t.ok(/Dr\. Del Box/.test(q), 'no volvió el usuario del box');
    // con la otra pestaña en uso no se le quita la sesión
    c.recarga = b.recarga.bind(c); var w = c.waitForEvent('load'); await c.evaluate(function (p) { EndoNube._t.entrar('prueba3', p, false).then(function () { location.reload(); }); }, PASS); await w; await c.waitForTimeout(500);
    t.ok(await c.evaluate(function () { return /SECRETO-PAC/.test(localStorage.getItem('endoinforme.v1.draft')); }), 'no recuperó el informe en curso');
    var d = await c.context().newPage(); await d.goto(APP); await d.waitForTimeout(500); t.ok(/Prueba Uno/.test(await c.evaluate(function () { return localStorage.getItem('endoinforme.v1.medicos'); })), 'una segunda pestaña cerró la sesión de la primera'); t.ok(await d.locator('.acclock').count() === 1, 'la segunda pestaña abre sin clave');
    await c.context().close(); await t.normal('eda');
  } },
  { n: 363, nombre: 'Mi cuenta: contraseña nueva y código de recuperación cierran las otras sesiones; eliminar borra todo', run: async function (t) {
    var sv = await servicio(), a = await box(t, sv, lucho()), cod = await crear(a, 'prueba4', true), NP = 'otra frase distinta 7';
    var b = await box(t, sv, otroBox()); var c2 = await b.evaluate(function (x) { return EndoNube._t.nuevaClave('prueba4', { cod: x[0].toLowerCase().replace(/(.{5})/g, '$1-') }, x[1]); }, [cod, NP]); t.ok(c2 && c2 !== cod, 'el código no cambió');
    var falla = function (p, fn, arg) { return p.evaluate(fn, arg).then(function () { return ''; }, function (e) { return String(e); }); };
    t.ok(/clave/.test(await falla(b, function (p) { return EndoNube._t.entrar('prueba4', p, false); }, PASS)), 'la contraseña vieja sigue sirviendo'); t.ok(/clave/.test(await falla(b, function (x) { return EndoNube._t.nuevaClave('prueba4', { cod: x }, 'algo muy largo 99'); }, cod)), 'el código viejo sigue sirviendo');
    await a.evaluate(function () { return EndoNube._t.traer(); }); t.ok(await a.evaluate(function () { return EndoNube.estado(); }) === 'vencida', 'la sesión vieja sigue abierta');
    await a.evaluate(function (p) { return EndoNube._t.renovar(p); }, NP); t.ok(await a.evaluate(function () { return EndoNube.estado(); }) === 'ok', 'no renueva');
    await a.evaluate(function () { EndoUI.openSettings('usr'); }); await a.locator('.nubset .btn', { hasText: 'Eliminar' }).click(); await a.locator('.nubox input').fill(NP); var w = a.waitForEvent('load'); await a.locator('.nubox .accok').click(); await w; t.ok(sv.db.C.size === 0 && sv.db.S.size === 0, 'quedan datos en el servicio');
    t.ok((await a.ls('templates')).length === 1, 'en el computador propio se perdieron las plantillas'); await a.fin(); await b.fin(); await t.normal('eda');
  } },
  { n: 364, nombre: 'Servicio de cuentas: orígenes, topes de intentos, sesiones, choques y tamaños', run: async function (t) {
    var sv = await servicio(), D = sv.db, H = function (c) { return c.repeat(64); };
    var q = async function (m, r, b, o) { o = o || {}; var x = await sv.W.atender(new Request('https://x' + r, { method: m, headers: Object.assign({ origin: o.or || 'https://saluvel.github.io', 'cf-connecting-ip': o.ip || '9' }, o.tok ? { authorization: 'Bearer ' + o.tok } : {}), body: b ? JSON.stringify(b) : undefined }), D, { MAX_CUENTAS: '2' }); return [x.status, x.status === 204 ? {} : await x.json(), x.headers.get('access-control-allow-origin')]; };
    var cu = { id: H('1'), auth: H('a'), rauth: H('b'), w: 'w', rw: 'rw', d: 'd' }, r = await q('POST', '/v1/crear', cu, { or: 'https://malo.example' }); t.ok(r[0] === 403 && !r[2], 'acepta otro origen'); r = await q('POST', '/v1/crear', cu); t.ok(r[0] === 201, 'crear ' + r[0]); var tok = r[1].tok;
    t.ok((await q('POST', '/v1/crear', cu))[0] === 409, 'pisa una cuenta existente'); await q('POST', '/v1/crear', Object.assign({}, cu, { id: H('2') })); t.ok((await q('POST', '/v1/crear', Object.assign({}, cu, { id: H('3') })))[0] === 503, 'sin tope de cuentas');
    t.ok(JSON.stringify([...D.C.values()]).indexOf(H('a')) < 0 && [...D.S.keys()].indexOf(tok) < 0, 'guarda la llave o la sesión sin hash');
    r = await q('PUT', '/v1/perfil', { d: 'd2', rev: 1 }, { tok: tok }); t.ok(r[1].rev === 2, 'guardar'); r = await q('PUT', '/v1/perfil', { d: 'd3', rev: 1 }, { tok: tok }); t.ok(r[0] === 409 && r[1].d === 'd2', 'choque'); t.ok((await q('GET', '/v1/perfil', null, { tok: H('c') }))[0] === 401, 'sesión inventada');
    t.ok((await q('PUT', '/v1/perfil', { d: 'x'.repeat(1600000), rev: 2 }, { tok: tok }))[0] === 413, 'sin tope de tamaño'); t.ok((await q('POST', '/v1/entrar', { id: { a: 1 }, auth: 'x' }))[0] === 400, 'datos raros');
    var L = []; for (var i = 0; i < 9; i++) L.push((await q('POST', '/v1/entrar', { id: H('1'), auth: H('f') }))[0]); t.ok(L.slice(0, 8).every(function (x) { return x === 401; }) && L[8] === 429, 'intentos: ' + L); t.ok((await q('POST', '/v1/entrar', { id: H('1'), auth: H('a') }, { ip: '10' }))[0] === 200, 'otro equipo quedó bloqueado');
    t.ok((await q('POST', '/v1/entrar', { id: H('8'), auth: H('f') }, { ip: '11' }))[1].error === 'clave', 'delata qué usuarios existen'); await q('POST', '/v1/salir', {}, { tok: tok }); t.ok((await q('GET', '/v1/perfil', null, { tok: tok }))[0] === 401, 'la sesión cerrada sigue viva'); await t.normal('eda');
  } },
  { n: 365, nombre: 'Mi cuenta apagada: sin servicio configurado no aparece ni se conecta a nada', run: async function (t) {
    var sv = await servicio(); sv.apagado = true; var p = await box(t, sv, lucho()), fuera = []; p.on('request', function (r) { if (r.url().indexOf(APP) !== 0 && /^http/.test(r.url())) fuera.push(r.url()); });
    await p.evaluate(function () { EndoUI.openSettings('usr'); }); t.ok(await p.locator('.ov .modal').count() === 1 && await p.locator('.nubset, .nubox, .nubent').count() === 0, 'aparece estando apagada'); await p.waitForTimeout(800); t.ok(!sv.log.length && !fuera.some(function (u) { return /nube|workers\.dev/.test(u); }), 'se conecta: ' + fuera); await p.fin(); await t.normal('eda');
  } },
  { n: 366, nombre: 'Al abrir un box pregunta si ya tienes cuenta: entrar, crearla de cero o seguir con la clave del equipo', run: async function (t) {
    var sv = await servicio(), hay = function (p) { return p.locator('.nubox h2').allTextContents().then(function (x) { return x.join(); }); };
    var b = await box(t, sv, otroBox()); t.ok(/Ya tienes tu cuenta/.test(await hay(b)), 'no pregunta'); if (process.env.FOTOS) { await b.waitForTimeout(5000); await b.screenshot({ path: process.env.FOTOS + '/pregunta.png' }); }
    // volver desde «Entrar» regresa a la pregunta; teclear la clave de siempre la salta y no pierde el número
    await b.locator('.nubox .btn.primary').click(); await b.locator('.nubox .acclink', { hasText: 'Volver' }).click(); t.ok(/Ya tienes tu cuenta/.test(await hay(b)), 'Volver no regresa a la pregunta');
    await b.keyboard.press('1'); t.ok(await b.locator('.nubox').count() === 0 && await b.locator('.acclk .accdots i.on').count() === 1, 'la clave del equipo se detiene en la pregunta');
    await b.reload(); await b.waitForTimeout(600); await b.locator('.nubox .acclink', { hasText: 'No preguntar' }).click(); await b.reload(); await b.waitForTimeout(600);
    t.ok(await b.locator('.nubox').count() === 0 && await b.locator('.acclk .nubent').count() === 1, 'no recuerda «No preguntar más», o perdió el enlace'); await b.fin();
    // equipo recién instalado: «Soy nuevo» no salta la clave de instalación
    var c = await box(t, sv, { d: { bienvenida: 1 }, ip: '3.3.3.3' }); await c.locator('.nubox .btn', { hasText: 'Soy nuevo' }).click(); await c.waitForTimeout(1500);
    t.ok(await c.locator('.acclk').count() === 1 && await c.locator('.nubox, .usrov').count() === 0, 'crear cuenta saltó la clave del equipo'); await c.fin();
    // con usuario propio en el equipo: apenas se abre, sigue solo con crear la cuenta
    var d = lucho(); d.open = false; d.ip = '4.4.4.4'; var e = await box(t, sv, d); await e.locator('.nubox .btn', { hasText: 'Soy nuevo' }).click();
    await e.evaluate(function () { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); document.querySelector('.acclk').remove(); document.documentElement.classList.remove('acc-locked'); }); await e.waitForSelector('.nubox', { timeout: 8000 });
    t.ok(/Crear mi cuenta/.test(await hay(e)), 'no siguió con crear la cuenta: ' + await hay(e)); await e.fin();
  } },
  { n: 421, nombre: 'Primer minuto con «Mi cuenta»: en un equipo nuevo se trae un informe, se entra con la cuenta y al recargar el informe está ahí igual', run: async function (t) {
    var sv = await servicio(), a = await box(t, sv, lucho()); await crear(a, 'prueba9', true); await a.fin(); var b = await box(t, sv, { d: {}, ip: '3.3.3.3' });
    await b.locator('.prim').waitFor({ timeout: 6000 }); await b.locator('.prac .btn', { hasText: 'Prueba con este' }).click(); await b.locator('.prsh').waitFor({ timeout: 8000 }); await b.waitForTimeout(900);
    for (var i = 0; i < 30 && !await b.locator('.prfin').count(); i++) { var s = b.locator('.prq').first().locator('button', { hasText: /^Saltar$/ }), q = b.locator('.prq').first().locator('button', { hasText: 'Agregar tal cual' }); if (await q.count()) await q.first().click({ timeout: 1500 }).catch(function () { }); else await s.first().click({ timeout: 1500 }).catch(function () { }); await b.waitForTimeout(250); }
    var antes = await b.evaluate(function () { return EndoUI.toText(); }); await b.locator('.prfin .btn.primary', { hasText: 'Copiar' }).click(); await b.locator('.prfin .btn', { hasText: 'Entrar con mi cuenta' }).click(); await b.locator('.nubox input').nth(0).fill('prueba9'); await b.locator('.nubox input').nth(1).fill(PASS); var w = b.waitForEvent('load', { timeout: 20000 }); await b.keyboard.press('Enter'); await w; await b.waitForTimeout(1800);
    var r = await b.evaluate(function () { return { t: EndoUI.toText(), l: document.querySelectorAll('.acclock').length, p: document.querySelectorAll('.prim').length, k: sessionStorage.getItem('endoinforme.v1.primerEx'), h: !!(document.querySelector('#home') && document.querySelector('#home').offsetParent), u: EndoAcceso.activeId && EndoAcceso.activeId() }; });
    var qs = function (x) { return x.replace(/^Dr\. Prueba Uno.*$/gm, '') /* al entrar aparece su nombre al pie */.replace(/\s+/g, ' ').trim(); }; t.ok(qs(r.t) === qs(antes), 'el informe no llegó igual: ' + (function (a, b) { for (var i = 0; i < a.length && a[i] === b[i]; i++); return a.slice(Math.max(0, i - 40), i + 80) + ' <> ' + b.slice(Math.max(0, i - 40), i + 80); })(qs(r.t), qs(antes))); t.ok(!r.l && !r.p && !r.h && r.k === null, 'algo quedó abierto o guardado: ' + JSON.stringify([r.l, r.p, r.h, r.k])); t.ok(r.u === 'lu', 'no entró su usuario: ' + r.u);
    await b.fin(); await t.normal('eda');
  } },
];
