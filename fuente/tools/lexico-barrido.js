#!/usr/bin/env node
// Barrido de falsos positivos del corrector de frases del dictado (dxLex.phrases + fuzzy + phRules): cada palabra y cada
// ventana de 2 a 4 palabras del texto de los corpus (ya bien dicho) pasa por el corrector; se listan las que cambian.
// Uso: node tools/lexico-barrido.js <página.html> tools/dictado-corpus/dev.json tools/dictado-corpus/test.json [...] [--modulos]
// --modulos: suma los textos de los módulos (fuente/modules/*.js, frases de 3+ palabras): castellano clínico bien escrito.
'use strict';
const fs = require('fs'), path = require('path');
const a0 = process.argv.slice(2), mods = a0.includes('--modulos'), a = a0.filter(x => x !== '--modulos'), html = path.resolve(a[0]);
const txt = [];
a.slice(1).forEach(f => JSON.parse(fs.readFileSync(f, 'utf8')).forEach(c => {
  if (c.txt) txt.push(c.txt); if (c.limpio) txt.push(c.limpio); if (c.control && c.oido) txt.push(c.oido);
}));
if (mods) {
  const dir = path.join(__dirname, '..', 'modules');
  fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8'), re = /'([^'\\\n]{12,})'/g; let m;
    while ((m = re.exec(src))) if (m[1].split(' ').length >= 3 && !/[{}<>=]/.test(m[1])) txt.push(m[1]);
  });
}
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  await p.addInitScript(() => { try { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); } catch (e) { } });
  await p.goto('file://' + html);
  await p.waitForFunction(() => window.EndoUI && EndoUI.dxLex, null, { timeout: 15000 });
  const r = await p.evaluate((txt) => {
    const L = EndoUI.dxLex, seen = {}, out = [];
    // mismo orden que base(): números, tabla de mal oídos, frases, fuzzy, reglas (sin unidades ni raíces)
    const pre = s => L.mishear(L.words2num(L.norm(s).replace(/[,:;()"¿?¡!.]/g, ' ').replace(/\s+/g, ' ').trim()));
    const id = x => x, fix = s => (L.phRules || id)(L.fuzzy(L.mishear((L.phrases || id)(s)))); // (página sin corrector de frases: solo fuzzy)
    let n = 0;
    txt.forEach(t => t.split('\n').forEach(line => {
      const w = pre(line).split(' ').filter(Boolean);
      for (let i = 0; i < w.length; i++) for (let k = 1; k <= 4 && i + k <= w.length; k++) {
        const s = w.slice(i, i + k).join(' '); if (seen[s]) continue; seen[s] = 1; n++;
        const f = fix(s); if (f !== s) out.push(s + ' → ' + f);
      }
    }));
    return { n, out };
  }, txt);
  r.out.forEach(x => console.log('· ' + x));
  console.log('Barrido: ' + r.n + ' palabras y ventanas de 2-4 palabras; cambian ' + r.out.length);
  await b.close();
})();
