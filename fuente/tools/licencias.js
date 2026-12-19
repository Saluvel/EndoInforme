#!/usr/bin/env node
// Genera fuente/features/licencias-datos.js: la lista de TODAS las bibliotecas de Rust que van dentro de la app de
// escritorio (Mac y Windows), con su versión y licencia, leída de `cargo metadata`. Falla si alguna es GPL/AGPL/LGPL
// (la app es de código cerrado y se vende: no puede llevar piezas con esas licencias).
// Uso: node tools/licencias.js            (escribe el archivo)
//      node tools/licencias.js --revisar  (solo comprueba: falla si el archivo no está al día o hay GPL)
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', '..', 'desktop', 'src-tauri');
const out = path.join(__dirname, '..', 'features', 'licencias-datos.js');
const seen = new Map();
for (const t of ['aarch64-apple-darwin', 'x86_64-apple-darwin', 'x86_64-pc-windows-msvc']) {
  const m = JSON.parse(cp.execFileSync('cargo', ['metadata', '--format-version', '1', '--locked', '--filter-platform', t], { cwd: dir, maxBuffer: 1 << 28 }).toString());
  const ids = new Set(m.resolve.nodes.map(n => n.id));
  for (const p of m.packages) if (ids.has(p.id) && p.source) seen.set(p.name + '@' + p.version, [p.name, p.version, (p.license || 'ver archivo de licencia').replace(/\s*\/\s*/g, ' OR ')]);
}
const list = [...seen.values()].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
const gpl = list.filter(x => /\b(A|L)?GPL/i.test(x[2]));
if (gpl.length) { console.error('Licencias no permitidas:', gpl); process.exit(1); }
const txt = '// GENERADO por tools/licencias.js desde `cargo metadata` (no editar a mano): bibliotecas de Rust dentro de la app\n' +
  '// de escritorio, con versión y licencia. Lo muestra «Licencias de terceros» (licencias.js).\n' +
  "'use strict';\nvar UI = window.EndoUI; if (!UI) return;\nUI.licRust = " + JSON.stringify(list) + ';\n';
if (process.argv.includes('--revisar')) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur !== txt) { console.error('licencias-datos.js no está al día: corre node tools/licencias.js'); process.exit(1); }
  console.log('Licencias OK:', list.length, 'bibliotecas, ninguna GPL');
} else { fs.writeFileSync(out, txt); console.log('Escrito', out, list.length, 'bibliotecas'); }
