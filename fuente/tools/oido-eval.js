#!/usr/bin/env node
// Métrica de «oído»: cada caso trae lo que el reconocedor entregó con errores típicos (oido) y lo que el médico dijo
// (limpio). Se aplica cada uno sobre el examen normal y se compara el informe resultante. Aprobado = mismo informe.
// Uso: node tools/oido-eval.js <página.html> tools/dictado-corpus/oido.json [--quiet]
'use strict';
const fs = require('fs'), path = require('path');
const a = process.argv.slice(2), quiet = a.includes('--quiet'), pos = a.filter(x => !x.startsWith('--'));
const html = path.resolve(pos[0]), corpus = JSON.parse(fs.readFileSync(pos[1], 'utf8'));
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  await p.addInitScript(() => { try { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); } catch (e) { } });
  await p.goto('file://' + html);
  await p.waitForFunction(() => window.EndoUI && EndoUI.dictexamen && EndoUI.loadNormal, null, { timeout: 15000 });
  const run = (ex, txt) => p.evaluate(([ex, txt]) => {
    const ov = document.querySelector('.dx-ov'); if (ov) ov.remove();
    EndoUI.loadNormal(ex); if (EndoUI.hideHome) EndoUI.hideHome();
    try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { }
    const m = EndoUI.dictexamen.parse(txt); EndoUI.dictexamen.apply((m && m.items) || [], {}); return EndoUI.toText();
  }, [ex, txt]);
  let ok = 0;
  for (const c of corpus) {
    const t1 = await run(c.ex, c.oido), t0 = await run(c.ex, c.limpio), same = t1 === t0;
    if (same) ok++; else if (!quiet) console.log('✗ ' + JSON.stringify(c.oido));
  }
  console.log('Oído: ' + ok + '/' + corpus.length + ' frases mal oídas dan el mismo informe que la frase bien dicha');
  await b.close();
})();
