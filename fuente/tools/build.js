// node tools/build.js → dist/index.html (archivo único) + PWA (manifest, sw, íconos)
// sw.js: abre al tiro desde la caché y la actualiza en segundo plano (versionweb.js avisa la versión nueva y pide sin caché al actualizar).
// La página se pide saltando la caché HTTP (GitHub Pages: 10 min); si no, tras publicar se volvía a guardar la versión vieja (v1.2.64).
// No toca otros dominios ni voz/ (motor de voz local: el modelo lo guarda transformers.js en su propia caché, que no se borra al actualizar)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const mods = fs.readdirSync(path.join(root, 'modules')).filter(f => f.endsWith('.js') && !f.startsWith('_') && (!process.env.MODS || process.env.MODS.split(',').includes(f))).sort();
// servicio de cuentas (nube/, features/nube.js): la dirección va en fuente/nube-url.txt (o en NUBE_URL); sin ella la función queda apagada y no se conecta a nada
const fNube = path.join(root, 'nube-url.txt');
const NUBE = (process.env.NUBE_URL != null ? process.env.NUBE_URL : fs.existsSync(fNube) ? fs.readFileSync(fNube, 'utf8').trim() : '').replace(/\/$/, '');
if (NUBE && !/^https:\/\/[a-z0-9.-]+$/.test(NUBE)) throw new Error('build: NUBE_URL debe ser https://dominio');
const js = [process.env.DESKTOP ? 'window.ENDO_DESKTOP=true;' : '', rd('helpers.js'), rd('registry.js')]
  .concat(mods.map(m => '/* ===== ' + m + ' ===== */\ntry{(function(){\n' + rd('modules/' + m) + '\n})();}catch(e){console.error("Módulo ' + m + '",e);}'))
  .concat([fs.existsSync(path.join(root, 'assets', 'atlas.js')) ? (process.env.PUBLIC ? rd('assets/atlas.js').replace(/data:image\/[^"']+/g, '') + "\n;['emura','kimura','eggim'].forEach(function(k){var a=EndoAtlas[k];if(!a)return;a.figs=(a.figs||[]).filter(function(f){return f.src;});if(a.rows)a.rows=a.rows.map(function(r){return [r[0],r[1],''];});});" : rd('assets/atlas.js')) : '', rd('assets/diagrams.js') + (process.env.PUBLIC && fs.existsSync(path.join(root, 'assets', 'diagrams2.js')) ? '\n;\n' + rd('assets/diagrams2.js') : ''), rd('scales.js'), 'window.ENDO_NUBE_URL=' + JSON.stringify(NUBE) + ';', rd('nube0.js'), rd('core.js')].concat(fs.readdirSync(path.join(root,'features')).filter(f=>f.endsWith('.js')).sort().map(f=>'/* ===== feature '+f+' ===== */\ntry{(function(){\n'+rd('features/'+f)+'\n})();}catch(e){console.error("Feature '+f+'",e);}'))).join('\n;\n').replace(/<\/script/gi, '<\\/script')
  // mapa «Transparente» (features/mapa-3d.js): imágenes propias ya dibujadas y su geometría
  .replace(/%%JPG:([\w-]+)%%/g, (m, f) => fs.readFileSync(path.join(root, 'assets', f + '.jpg')).toString('base64')).replace(/%%PNG:([\w-]+)%%/g, (m, f) => fs.readFileSync(path.join(root, 'assets', f + '.png')).toString('base64')).replace(/%%JSON:([\w-]+)%%/g, (m, f) => rd('assets/' + f + '.json').trim());
const ver = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
// versión visible (x.y.z): APP_VER=1.2.46 al construir; si no, se toma de ../desktop/package.json cuando existe (v1.2.46)
// (v1.2.48: también ../../desktop/package.json, para construir desde la carpeta fuente/ del repositorio publicado)
const appVer = process.env.APP_VER || [path.join(__dirname, '..', 'desktop', 'package.json'), path.join(__dirname, '..', '..', 'desktop', 'package.json')].reduce(function (v, f) { if (v) return v; try { return JSON.parse(fs.readFileSync(f, 'utf8')).version || ''; } catch (e) { return ''; } }, '');
let html = rd('template.html').replace('/*CSS*/', () => rd('core.css') + '\n' + (fs.existsSync(path.join(__dirname,'..','ui2.css')) ? rd('ui2.css') : '') + '\n' + fs.readdirSync(path.join(root,'features')).filter(f=>f.endsWith('.css')).sort().map(f=>rd('features/'+f)).join('\n')).replace('/*JS*/', () => js + '\nwindow.ENDO_VERSION="' + ver + '";window.ENDO_APPVER=' + JSON.stringify(appVer) + ';window.ENDO_WEB_URL=' + JSON.stringify(process.env.WEB_URL || '') + ';');
// Animación de entrada (features/intro.html): va al inicio del <body> para pintarse antes de que cargue el script grande
if (fs.existsSync(path.join(root, 'features', 'intro.html'))) {
  const dOf = f => rd(f).match(/ d="([^"]*)"/)[1], P = dOf('assets/app.svg').split(/(?=M)/), rep = { P0: P[0], P1: P.slice(1, 5).join(''), P5: P[5], P6: P[6], P7: P[7], APP: P.join(''), EDA: dOf('assets/eda.svg'), COL: dOf('assets/colono.svg'), DEF: process.env.INTRO || 'luz' };
  const ih = rd('features/intro.html').replace(/%%(\w+)%%/g, (m, k) => rep[k]);
  html = html.replace('<body>', () => '<body>\n' + ih);
}
// CSP de la web (PRIVSEC-7, v1.2.48): solo los <script> en línea de ESTE archivo (por su hash sha256) pueden correr;
// sin eval, sin scripts de otros sitios, sin enviar datos a otros dominios (solo GitHub para avisar versiones nuevas).
// Estilos en línea permitidos (la app los usa en atributos style). La app de escritorio NO lleva esta meta: su CSP
// va en desktop/src-tauri/tauri.conf.json (necesita además el canal ipc: de Tauri).
if (!process.env.DESKTOP) {
  const crypto = require('crypto'), hashes = [];
  html.replace(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi, function (m, attrs, code) {
    if (!/\ssrc=/i.test(attrs || '')) hashes.push("'sha256-" + crypto.createHash('sha256').update(code, 'utf8').digest('base64') + "'");
    return m;
  });
  const CSP = ["default-src 'self'", "script-src 'self' " + hashes.join(' '), "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
    "media-src 'self' data: blob:", "connect-src 'self' https://api.github.com https://saluvel.github.io" + (NUBE ? ' ' + NUBE : ''), "worker-src 'self'", "manifest-src 'self'",
    "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'"].join('; ');
  html = html.replace(/(<meta name="viewport"[^>]*>)/, function (m) { return m + '\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">'; });
  if (html.indexOf('http-equiv="Content-Security-Policy"') < 0) throw new Error('build: no se pudo insertar la CSP');
}
// Compatibilidad con WebKit antiguo (Safari < 16.4, p. ej. Mac con macOS Monterey o anterior): una regex con
// lookbehind es un error de sintaxis ahí y deja TODA la app en blanco (v1.2.48). Se prohíbe al construir.
if (/\(\?<[=!]/.test(html)) throw new Error('build: hay una expresión regular con lookbehind (no funciona en Safari < 16.4)');
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify({
  name: 'EndoInforme', short_name: 'EndoInforme', description: 'Informes de endoscopia en clics',
  start_url: './', scope: './', display: 'standalone', background_color: '#f3f5f9', theme_color: '#0e7490', lang: 'es',
  icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-192.png', sizes: '192x192', type: 'image/png' }]
}, null, 1));
['192', '512'].forEach(function (n) { var f = path.join(__dirname, '..', 'assets', 'icon-' + n + '.png'); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dist, 'icon-' + n + '.png')); });
fs.writeFileSync(path.join(dist, 'icon.svg'), fs.readFileSync(path.join(__dirname, '..', 'assets', 'icon-app.svg'), 'utf8'));
fs.writeFileSync(path.join(dist, 'sw.js'), "const C='endoinforme-" + ver + "';const F=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];\nself.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).catch(()=>{}))});\nself.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.indexOf('endoinforme-')===0).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});\nself.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin||/\\/voz\\//.test(e.request.url)||/\\/version\\.json(\\?|$)/.test(e.request.url))return;const net=(e.request.mode==='navigate'?fetch(e.request.url,{cache:'no-cache',credentials:'same-origin'}):fetch(e.request)).then(r=>{if(!r.ok)return r;const cp=r.clone();return caches.open(C).then(c=>c.put(e.request,cp)).then(()=>r,()=>r)});const fb=()=>caches.match(e.request).then(r=>r||caches.match('index.html'));if(e.request.cache==='no-store'||e.request.cache==='reload'){e.respondWith(net.catch(fb));return}e.waitUntil(net.catch(()=>{}));e.respondWith(caches.match(e.request).then(r=>r||net).catch(fb))});\n");
// version.json: la app web lo pide sin caché para avisar si hay una versión nueva (features/versionweb.js, v1.2.46)
fs.writeFileSync(path.join(dist, 'version.json'), JSON.stringify({ version: appVer, build: ver }) + '\n');
// Variante para Artifact (sin doctype/head/body, sin PWA)
const art = html.replace(/<!doctype html>\s*<html[^>]*>\s*<head>/i, '').replace(/<meta charset[^>]*>\s*<meta name="viewport"[^>]*>/i, '').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/, '').replace(/<link rel="manifest"[^>]*>/, '').replace('</head>', '').replace('<body>', '').replace(/<\/body>\s*<\/html>\s*$/i, '').replace(/<script>\s*if \('serviceWorker'[\s\S]*?<\/script>/, '').replace('<script>', '<script>window.ENDO_ARTIFACT=true;');
fs.writeFileSync(path.join(dist, 'artifact.html'), art);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB,', mods.length, 'módulos');
