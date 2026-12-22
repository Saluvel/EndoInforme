// Uso (solo Windows, ver .github/workflows/torre-windows.yml): node probar.js <EndoInforme.exe>
// Las capturas salen en el registro en base64 («FOTO nombre …») para poder mirarlas sin descargar nada.
'use strict';
const { chromium } = require('playwright-core'), cp = require('child_process'), fs = require('fs'), path = require('path');
const EXE = process.argv[2], ps = (...a) => cp.execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'sistema.ps1'), ...a], { timeout: 25000 }).toString();
const zz = ms => new Promise(r => setTimeout(r, ms)), fails = [];
const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALLA ') + m); if (!c) fails.push(m); };
function foto(n) { try { ps('foto', path.join(__dirname, n + '.jpg')); console.log('FOTO ' + n + ' ' + fs.readFileSync(path.join(__dirname, n + '.jpg')).toString('base64')); } catch (e) { console.log('sin foto ' + n + ': ' + e.message); } }
async function app(extra) {
  // el runner corre como administrador y ahí WebView2 no toma la variable de entorno: se pasa también por la directiva del equipo
  extra = '--remote-debugging-port=9222 ' + extra;
  for (const raiz of ['HKLM', 'HKCU']) for (const n of ['*', path.basename(EXE)]) cp.spawnSync('reg', ['add', raiz + '\\Software\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments', '/v', n, '/t', 'REG_SZ', '/d', extra, '/f']);
  cp.spawnSync('taskkill', ['/F', '/T', '/IM', path.basename(EXE)]);
  const pr = cp.spawn(EXE, [], { env: Object.assign({}, process.env, { WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: extra }) });
  let b; for (let i = 0; i < 40 && !b; i++) { await zz(1000); b = await chromium.connectOverCDP('http://127.0.0.1:9222').catch(() => null); }
  if (!b) { console.log(cp.execFileSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" | Select-Object -First 1 -ExpandProperty CommandLine; netstat -ano | Select-String 9222"]).toString()); foto('noabre'); throw new Error('la app no abrió el puerto de prueba'); }
  let p; for (let i = 0; i < 20 && !(p = b.contexts()[0].pages()[0]); i++) await zz(500);
  p.setDefaultTimeout(15000); for (let i = 0; i < 40; i++) { if (await p.evaluate(() => document.readyState === 'complete' && !!window.EndoUI).catch(() => false)) break; await zz(500); } await zz(1500); // espera la página real, no la en blanco
  await p.evaluate(() => { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); localStorage.removeItem('endoinforme.v1.torre'); });
  await p.reload(); await zz(2500); await p.keyboard.press('Shift'); await zz(500);
  return { p, fin: async () => { await b.close().catch(() => {}); cp.spawnSync('taskkill', ['/F', '/T', '/PID', String(pr.pid)]); await zz(2500); } };
}
const sala = async p => { await p.evaluate(() => { EndoUI.loadNormal('colono'); EndoUI.sala.open(); }); await zz(800); };
const corto = pr => Promise.race([pr, zz(20000).then(() => { throw new Error('la página no respondió'); })]);
const parte = async (n, f) => { console.log('--- ' + n); try { await Promise.race([f(), zz(150000).then(() => { throw new Error('se colgó'); })]); } catch (e) { foto('error-' + n); ok(false, n + ': ' + e.message.split('\n')[0]); } };
(async () => {
  const visor = cp.spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'visor.ps1')]); await zz(4000);
  let a, p;
  // 1) sin ayuda: ¿aparece el cuadro para elegir la ventana?
  await parte('elegir', async () => {
  a = await app(''); p = a.p; console.log('navegador:', await p.evaluate(() => navigator.userAgent + ' · seguro=' + isSecureContext + ' · carpeta=' + typeof showDirectoryPicker + ' · ventana=' + typeof navigator.mediaDevices.getDisplayMedia));
  await sala(p); ok(await p.locator('.sanone .btn', { hasText: 'ventana' }).count() === 1, 'está el botón de la ventana'); ok(await p.locator('.sacv .cvbtn').count() === 1, 'está el botón de vigilar carpeta');
  await p.locator('.sanone .btn', { hasText: 'ventana' }).click(); await zz(4000); foto('elegir-ventana'); console.log(ps('ventanas'));
  });
  // 2) elegir el visor con el mouse, como una persona: imagen real de otra ventana y foto
  await parte('ventana', async () => {
  ps('clic', '0.496;0.287'); await zz(800); foto('visor-marcado'); ps('clic', '0.686;0.576'); await zz(3500);
  const v = await p.evaluate(() => { const v = document.querySelector('.trov video'); if (!v || !v.videoWidth) return null; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const x = c.getContext('2d'); x.drawImage(v, 0, 0); return [c.width, c.height].concat(Array.from(x.getImageData(c.width >> 1, c.height - 40, 1, 1).data)); });
  console.log('imagen:', JSON.stringify(v)); ok(v && v[2] > 150 && v[3] < 140, 'se ve la ventana del visor'); foto('sala-con-ventana');
  const mov = () => p.evaluate(() => { const v = document.querySelector('.trov video'), c = document.createElement('canvas'); c.width = 60; c.height = 40; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 60, 40); return Array.from(x.getImageData(0, 0, 60, 40).data).filter((_, i) => i % 4 === 0).join(); });
  const activa = ps('activa').trim(); console.log('al frente:', activa); ok(activa === 'EndoInforme', 'EndoInforme sigue al frente al conectar');
  const m1 = await mov(); await zz(700); ok(m1 !== await mov(), 'la imagen sigue viva con el visor tapado');
  if (v) { await p.keyboard.press('F8'); await zz(1000); ok(await p.evaluate(() => EndoUI.fotos.count()) === 1, 'F8 toma la foto'); }
  });
  // 3) carpeta vigilada con el cuadro real de Windows
  await parte('carpeta', async () => {
  const dir = 'C:\\FotosTorre'; fs.mkdirSync(dir, { recursive: true }); const n0 = await p.evaluate(() => EndoUI.fotos.count());
  await p.locator('.sacv .cvbtn').click(); await zz(3000); foto('elegir-carpeta');
  ps('teclas', dir); await zz(800); ps('teclas', '{ENTER}'); await zz(1500); foto('carpeta-escrita');
  let st = await corto(p.evaluate(() => EndoUI.carpeta.state())); if (!st.name) { ps('teclas', '{ENTER}'); await zz(2000); foto('carpeta-permiso'); ps('clic', '0.578;0.197'); await zz(2000); // «Permitir»
    foto('carpeta-lista'); st = await corto(p.evaluate(() => EndoUI.carpeta.state())); }
  console.log('carpeta:', JSON.stringify(st)); ok(st.on, 'quedó vigilando la carpeta');
  if (st.on) { const jpg = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#b54'; x.fillRect(0, 0, 300, 200); return c.toDataURL('image/jpeg').split(',')[1]; }); fs.writeFileSync(path.join(dir, 'IMG0001.jpg'), Buffer.from(jpg, 'base64')); await zz(10000); ok(await p.evaluate(() => EndoUI.fotos.count()) === n0 + 1, 'la foto nueva entró sola'); }
  });
  foto('final'); await Promise.race([a.fin(), zz(15000)]); visor.kill();
  console.log(fails.length ? '\nFallas: ' + fails.join(' · ') : '\nTodo OK'); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); foto('error'); process.exit(1); });
