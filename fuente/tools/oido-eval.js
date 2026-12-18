#!/usr/bin/env node
// Métrica de «oído»: cada caso trae lo que el reconocedor entregó con errores típicos (oido) y lo que el médico dijo
// (limpio). Se aplica cada uno sobre el examen normal y se compara el informe resultante. Aprobado = mismo informe.
// Uso: node tools/oido-eval.js <página.html> tools/dictado-corpus/oido.json [--quiet] [--estricto]
// --aislado: recarga la página antes de cada frase (descarta estado que quede de la frase anterior).
// --estricto: además, la frase bien dicha debe cambiar el informe normal (si no, el caso no prueba nada: «vacía»).
// Casos con "control": true y "keep": [...]: frases ya bien oídas con palabras comunes que el corrector NO debe tocar;
// se aprueban si cada palabra de keep sigue en el texto normalizado (dxLex.base).
'use strict';
const fs = require('fs'), path = require('path');
const a = process.argv.slice(2), quiet = a.includes('--quiet'), strict = a.includes('--estricto'), iso = a.includes('--aislado'), pos = a.filter(x => !x.startsWith('--'));
const html = path.resolve(pos[0]), corpus = JSON.parse(fs.readFileSync(pos[1], 'utf8'));
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  await p.addInitScript(c => { try { if (c) localStorage.setItem('endoinforme.v1.dxcapas', c); sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); ['usage', 'lastloc', 'dxaprende'].forEach(function (k) { localStorage.removeItem('endoinforme.v1.' + k); }); } catch (e) { } }, process.env.DXCAPAS || '');
  await p.goto('file://' + html);
  await p.waitForFunction(() => window.EndoUI && EndoUI.dictexamen && EndoUI.loadNormal, null, { timeout: 15000 });
  const ready = () => p.waitForFunction(() => window.EndoUI && EndoUI.dictexamen && EndoUI.loadNormal, null, { timeout: 15000 });
  const run = async (ex, txt) => { if (iso) { await p.reload(); await ready(); } return run0(ex, txt); };
  const run0 = (ex, txt) => p.evaluate(([ex, txt]) => {
    const ov = document.querySelector('.dx-ov'); if (ov) ov.remove();
    EndoUI.loadNormal(ex); if (EndoUI.hideHome) EndoUI.hideHome();
    try { localStorage.removeItem('endoinforme.v1.dxaprende'); localStorage.removeItem('endoinforme.v1.usage'); } catch (e) { } // lo aprendido y el uso cambian el orden de las opciones
    if (txt) { const m = EndoUI.dictexamen.parse(txt); EndoUI.dictexamen.apply((m && m.items) || [], {}); } return EndoUI.toText();
  }, [ex, txt]);
  const baseOf = (txt) => p.evaluate((txt) => EndoUI.dxLex.base(txt), txt);
  const normal = {};
  let ok = 0, n = 0, vac = 0, cok = 0, cn = 0;
  for (const c of corpus) {
    if (c.control) {
      cn++; const bq = ' ' + await baseOf(c.oido) + ' ', lost = (c.keep || []).filter(w => bq.indexOf(' ' + w + ' ') < 0);
      if (!lost.length) cok++; else if (!quiet) console.log('✗ control ' + JSON.stringify(c.oido) + ' → ' + bq.trim() + ' (cambió: ' + lost.join(', ') + ')');
      continue;
    }
    n++;
    if (!(c.ex in normal)) normal[c.ex] = await run(c.ex, '');
    const t1 = await run(c.ex, c.oido), t0 = await run(c.ex, c.limpio), same = t1 === t0, empty = t0 === normal[c.ex];
    if (empty) vac++;
    if (same && !(strict && empty)) ok++; else if (!quiet) console.log('✗ ' + JSON.stringify(c.oido) + (same ? ' (vacía: la frase bien dicha no cambia el informe)' : ''));
  }
  console.log('Oído: ' + ok + '/' + n + ' frases mal oídas dan el mismo informe que la frase bien dicha' + (strict ? ' (estricto)' : '') + (vac ? ' · ' + vac + ' frases bien dichas no cambian el informe' : ''));
  if (cn) console.log('Controles: ' + cok + '/' + cn + ' frases ya bien oídas quedan intactas');
  await b.close();
})();
