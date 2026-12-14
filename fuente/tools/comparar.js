#!/usr/bin/env node
// Comprueba que un index.html publicado corresponde a la fuente (PRIVSEC-9).
// Uso: node tools/comparar.js <recién construido> <publicado>
// Ignora solo lo que cambia en cada build o se pone al publicar: ENDO_VERSION (fecha de compilación),
// ENDO_APPVER (número de versión), el <link rel="icon"> y los hashes de la CSP (dependen de ENDO_VERSION).
// Además revisa que la CSP del publicado (si trae) calce con SUS propios <script> en línea.
'use strict';
const fs = require('fs'), crypto = require('crypto');
const [a, b] = process.argv.slice(2);
if (!a || !b) { console.error('uso: comparar.js <construido> <publicado>'); process.exit(2); }
const norm = (s) => s
  .replace(/window\.ENDO_VERSION="[^"]*"/g, 'window.ENDO_VERSION="?"')
  .replace(/window\.ENDO_APPVER="[^"]*"/g, 'window.ENDO_APPVER="?"')
  .replace(/<link rel="icon"[^>]*>/g, '<link rel="icon">')
  .replace(/'sha256-[A-Za-z0-9+/=]+'/g, "'sha256-?'");
const A = fs.readFileSync(a, 'utf8'), B = fs.readFileSync(b, 'utf8');
let ok = true;
if (norm(A) !== norm(B)) {
  ok = false;
  const la = norm(A).split('\n'), lb = norm(B).split('\n');
  let i = 0; while (i < Math.max(la.length, lb.length) && la[i] === lb[i]) i++;
  console.error('DIFERENTE: ' + b + ' no corresponde a la fuente. Primera diferencia en la línea ' + (i + 1) + ':');
  console.error('  fuente:    ' + String(la[i]).slice(0, 300));
  console.error('  publicado: ' + String(lb[i]).slice(0, 300));
}
const m = B.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/);
if (m) {
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi; let x, n = 0;
  while ((x = re.exec(B))) {
    if (/\ssrc=/i.test(x[1] || '')) continue; n++;
    const h = "'sha256-" + crypto.createHash('sha256').update(x[2], 'utf8').digest('base64') + "'";
    if (m[1].indexOf(h) < 0) { ok = false; console.error('CSP: el script en línea n.º ' + n + ' de ' + b + ' no calza con ningún hash de su CSP (la página no funcionaría)'); }
  }
}
if (!ok) process.exit(1);
console.log('OK: ' + b + ' corresponde a la fuente' + (m ? ' (CSP coherente)' : ''));
