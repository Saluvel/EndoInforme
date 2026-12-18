#!/usr/bin/env node
// Evaluación de «Dictar examen» (features/dictexamen.js) contra un corpus de dictados.
// Uso: node tools/dictado-eval.js <página.html> <corpus.json> [--json salida.json] [--only id,id] [--quiet]
// Por cada caso: carga el examen normal (eda | colono), borra lo aprendido (endoinforme.v1.dxaprende),
// EndoUI.dictexamen.parse(txt) → apply(items, {}) con las opciones por defecto → EndoUI.toText(),
// y revisa "expect" (deben calzar) y "forbid" (no deben calzar). Además, en todos los casos, la CONCLUSIÓN no
// puede afirmar histología. Es una herramienta de métrica: termina siempre con código 0.
// Formato del caso: { id, ex: 'eda'|'colono', txt, expect: [regex], forbid: [regex], tags: [], flags?: 'i' }
// (las regex son cadenas JS; "flags" se aplica a todas las del caso; también vale el prefijo "(?i)" por regex).
'use strict';
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = { json: null, only: null, quiet: false };
const pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--json') opt.json = args[++i];
  else if (args[i] === '--only') opt.only = String(args[++i] || '').split(',').map(s => s.trim()).filter(Boolean);
  else if (args[i] === '--quiet') opt.quiet = true;
  else pos.push(args[i]);
}
if (pos.length < 2) {
  console.log('Uso: node tools/dictado-eval.js <página.html> <corpus.json> [--json salida.json] [--only id,id] [--quiet]');
  process.exit(0);
}
const html = path.resolve(pos[0]);
let corpus = JSON.parse(fs.readFileSync(pos[1], 'utf8'));
if (!Array.isArray(corpus)) corpus = corpus.cases || [];
if (opt.only) corpus = corpus.filter(c => opt.only.indexOf(c.id) >= 0);

// diagnósticos histológicos que la conclusión nunca debe afirmar (preferencia del usuario)
const HISTO = /ADENOCARCINOMA|CARCINOMA|ADENOMA (TUBULAR|VELLOSO|TUBULOVELLOSO|SERRADO)|DISPLASIA DE (ALTO|BAJO) GRADO|LINFOMA|GIST\b|INFECCI[ÓO]N POR H(ELICOBACTER)?\.? ?PYLORI|METAPLASIA INTESTINAL (COMPLETA|INCOMPLETA) CONFIRMADA/;

function mkRe(s, flags) {
  let f = flags || '';
  if (/^\(\?i\)/.test(s)) { s = s.slice(4); if (f.indexOf('i') < 0) f += 'i'; }
  return new RegExp(s, f);
}
function block(name, x) {
  const i = x.indexOf(name + ':');
  if (i < 0) return '';
  const rest = x.slice(i);
  const j = rest.search(/\n\n[A-ZÁÉÍÓÚÑ ]{4,}[:\n]/);
  return j > 0 ? rest.slice(0, j) : rest;
}

(async () => {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { console.log('Falta playwright: ' + e.message); process.exit(0); }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e && e.message || e)));
  await page.addInitScript(c => {
    try { if (c) localStorage.setItem('endoinforme.v1.dxcapas', c); sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); } catch (e) { }
  }, process.env.DXCAPAS || '');
  await page.goto('file://' + html);
  await page.waitForFunction(() => window.EndoUI && EndoUI.dictexamen && EndoUI.loadNormal, null, { timeout: 15000 }).catch(() => { });
  await page.waitForTimeout(300);
  const ready = await page.evaluate(() => !!(window.EndoUI && EndoUI.dictexamen && EndoUI.dictexamen.parse));
  if (!ready) { console.log('La página no expone EndoUI.dictexamen.parse'); await browser.close(); process.exit(0); }

  const results = [];
  const tot = { cases: 0, passed: 0, exp: 0, expHit: 0, forb: 0, forbHit: 0, histo: 0, cards: 0, ok: 0, warn: 0, bad: 0, low: 0, errors: 0 };
  const tagStat = {};

  for (const c of corpus) {
    let out;
    try {
      out = await page.evaluate(([ex, txt]) => {
        const ov = document.querySelector('.dx-ov'); if (ov) ov.remove();
        EndoUI.loadNormal(ex); if (EndoUI.hideHome) EndoUI.hideHome();
        try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { }
        const m = EndoUI.dictexamen.parse(txt);
        const items = (m && m.items) || [];
        const cards = items.map(it => ({
          status: it.status, low: !!it.low, kind: it.kind || '', sec: it.sec || '',
          label: (it.r && it.r.label) || it.label || it.sitio || '', src: it.src || ''
        }));
        EndoUI.dictexamen.apply(items, {});
        return { cards, text: EndoUI.toText() };
      }, [c.ex, c.txt]);
    } catch (e) {
      out = { cards: [], text: '', error: String(e && e.message || e) };
      tot.errors++;
    }
    const x = out.text || '';
    const flags = c.flags || '';
    const missing = (c.expect || []).filter(r => !mkRe(r, flags).test(x));
    const forbidden = (c.forbid || []).filter(r => mkRe(r, flags).test(x));
    const histo = HISTO.test(block('CONCLUSIÓN', x));
    const pass = !out.error && !missing.length && !forbidden.length && !histo;
    const nExp = (c.expect || []).length, nForb = (c.forbid || []).length;
    tot.cases++; if (pass) tot.passed++;
    tot.exp += nExp; tot.expHit += nExp - missing.length;
    tot.forb += nForb; tot.forbHit += forbidden.length; if (histo) tot.histo++;
    out.cards.forEach(k => { tot.cards++; if (k.low) tot.low++; if (k.status === 'ok') tot.ok++; else if (k.status === 'warn') tot.warn++; else tot.bad++; });
    (c.tags || []).forEach(t => { const s = tagStat[t] = tagStat[t] || { n: 0, pass: 0 }; s.n++; if (pass) s.pass++; });
    const r = { id: c.id, ex: c.ex, tags: c.tags || [], pass, missing, forbidden, histo, error: out.error || null, cards: out.cards };
    if (opt.json) r.text = x;
    results.push(r);
    if (!opt.quiet || !pass) {
      console.log((pass ? 'PASS ' : 'FAIL ') + c.id + ' [' + c.ex + '] ' + (c.tags || []).join(','));
      if (!pass) {
        if (out.error) console.log('   error: ' + out.error);
        missing.forEach(m => console.log('   falta:    /' + m + '/'));
        forbidden.forEach(m => console.log('   prohibido: /' + m + '/'));
        if (histo) console.log('   la CONCLUSIÓN afirma histología');
        out.cards.forEach(k => console.log('   · ' + (k.status + (k.low ? '/low' : '')).padEnd(9) + ' ' + (k.kind + ':' + k.sec).padEnd(22) + ' ' + String(k.label).slice(0, 60).padEnd(60) + ' ← ' + k.src));
      }
    }
  }
  await browser.close();

  const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';
  console.log('\n=== ' + path.basename(pos[1]) + ' sobre ' + path.basename(html) + ' ===');
  console.log('Casos aprobados completos: ' + tot.passed + '/' + tot.cases + ' (' + pct(tot.passed, tot.cases) + ')');
  console.log('Expectativas cumplidas:    ' + tot.expHit + '/' + tot.exp + ' (' + pct(tot.expHit, tot.exp) + ')');
  console.log('Prohibidas que aparecieron: ' + tot.forbHit + '/' + tot.forb + ' · conclusiones con histología: ' + tot.histo);
  console.log('Tarjetas: ' + tot.cards + ' · verdes ' + tot.ok + ' · ámbar ' + tot.warn + ' · rojas ' + tot.bad + ' · sin marcar (low) ' + tot.low + (tot.errors ? ' · errores ' + tot.errors : ''));
  if (pageErrors.length) console.log('Errores de la página: ' + pageErrors.length + ' (p. ej. ' + pageErrors[0] + ')');
  console.log('Por etiqueta: ' + Object.keys(tagStat).sort().map(t => t + ' ' + tagStat[t].pass + '/' + tagStat[t].n).join(' · '));
  if (opt.json) {
    fs.writeFileSync(opt.json, JSON.stringify({ html, corpus: pos[1], totals: Object.assign({ expPct: tot.exp ? tot.expHit / tot.exp : null, casePct: tot.cases ? tot.passed / tot.cases : null }, tot), tags: tagStat, results }, null, 1));
    console.log('JSON: ' + opt.json);
  }
  process.exit(0);
})().catch(e => { console.log('Error: ' + (e && e.stack || e)); process.exit(0); });
