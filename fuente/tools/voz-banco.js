#!/usr/bin/env node
// Banco de pruebas del DICTADO LOCAL de escritorio (lo corre .github/workflows/voz-escritorio.yml). Sin datos de pacientes:
// los dictados son los del corpus público (tools/dictado-corpus/test.json) leídos por voces sintéticas (Piper, solo pruebas).
//   node tools/voz-banco.js audios <carpeta voces .onnx> <salida> [casos] [voces]   → WAV 16 kHz + manifiesto.json
//   node tools/voz-banco.js evaluar <página.html> <manifiesto.json> <motor=archivo.jsonl> … [--ia http://127.0.0.1:8080 [--ia-motor nombre]]
//        [--parte a|b] (dictados 1-25 o 26-50) [--detalle] (qué falló en cada dictado, por stderr)
// «evaluar» mide, por motor: errores de palabra (WER), términos médicos bien oídos, velocidad, y el examen completo:
// las frases transcritas de cada caso pasan por «Dictar examen» y se revisan las expectativas del corpus
// (lo que debe quedar en el informe). Con --ia, además, con el intérprete local (Qwen3 en llama-server).
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [modo, ...A] = process.argv.slice(2);
const corpus = JSON.parse(fs.readFileSync(path.join(__dirname, 'dictado-corpus', 'test.json'), 'utf8'));

const NUM = { cero: 0, uno: 1, un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40 };
function nrm(s) {
  s = String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,;:¿?¡!"()«»]/g, ' ');
  Object.keys(NUM).sort((a, b) => b.length - a.length).forEach(k => { s = s.replace(new RegExp('\\b' + k + '\\b', 'g'), String(NUM[k])); });
  return s.replace(/\bmilimetros?\b/g, 'mm').replace(/\bcentimetros?\b/g, 'cm').replace(/\bminutos?\b/g, 'min').replace(/(\d)\s*(mm|cm|min)\b/g, '$1 $2').replace(/\b(eh|em|este|ehh|mmm)\b/g, ' ').replace(/\s+/g, ' ').trim();
}
function wer(ref, hyp) {
  const r = nrm(ref).split(' ').filter(Boolean), h = nrm(hyp).split(' ').filter(Boolean);
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i].concat(Array(h.length).fill(0)));
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return { e: d[r.length][h.length], n: r.length };
}
// términos que el reconocedor general suele oír mal: se cuenta si quedaron bien escritos
const TERM = ['kimura', 'hill', 'forrest', 'barrett', 'praga', 'sydney', 'ureasa', 'boston', 'paris', 'goligher', 'los angeles', 'esofagitis', 'gastropatia', 'hernia hiatal', 'piloro', 'antro', 'bulbo', 'duodeno', 'sigmoides', 'ciego', 'ileon', 'polipo', 'sesil', 'pediculado', 'diverticulos', 'hemorroides', 'erosiones', 'eritema', 'ulcera', 'atrofia', 'metaplasia', 'varices', 'mallory', 'angiectasia', 'xantoma', 'candidiasis', 'retrovision', 'incisura', 'cardias', 'fondo', 'biopsias'];

if (modo === 'audios') {
  const [VOCES, OUT, NC, NV] = A;
  const nCasos = Number(NC) || 30, nVoces = Number(NV) || 3;
  fs.mkdirSync(OUT, { recursive: true });
  const voces = fs.readdirSync(VOCES).filter(f => f.endsWith('.onnx')).sort().slice(0, nVoces);
  const py = `
import sys, wave, json
from piper import PiperVoice
model, jobs = sys.argv[1], json.load(open(sys.argv[2]))
v = PiperVoice.load(model)
for out, text in jobs:
    with wave.open(out, 'wb') as wf:
        if hasattr(v, 'synthesize_wav'): v.synthesize_wav(text, wf)
        else: v.synthesize(text, wf)
`;
  fs.writeFileSync(path.join(OUT, 'sintetizar.py'), py);
  const man = [];
  voces.forEach(vf => {
    const voz = vf.replace('.onnx', ''), jobs = [];
    corpus.slice(0, nCasos).forEach(c => c.txt.split('\n').map(x => x.trim()).filter(Boolean).forEach((t, i) => {
      const f = path.join(OUT, voz + '__' + c.id + '__' + i + '.raw.wav');
      jobs.push([f, t]); man.push({ voz, caso: c.id, i, ref: t, wav: f.replace('.raw.wav', '.wav') });
    }));
    fs.writeFileSync(path.join(OUT, 'jobs.json'), JSON.stringify(jobs));
    cp.execFileSync('python3', [path.join(OUT, 'sintetizar.py'), path.join(VOCES, vf), path.join(OUT, 'jobs.json')], { stdio: 'inherit' });
  });
  // 16 kHz mono (lo que recibe Whisper desde el micrófono)
  man.forEach(m => { cp.execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', m.wav.replace('.wav', '.raw.wav'), '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', m.wav]); fs.unlinkSync(m.wav.replace('.wav', '.raw.wav')); m.wav = path.basename(m.wav); });
  fs.writeFileSync(path.join(OUT, 'manifiesto.json'), JSON.stringify(man, null, 1));
  console.log(man.length + ' audios · ' + voces.join(', '));
  process.exit(0);
}

if (modo !== 'evaluar') { console.log('uso: voz-banco.js audios … | evaluar …'); process.exit(0); }
const html = path.resolve(A[0]);
// --parte a = dictados 1-25 · b = 26-50 (para medir el corrector con dictados que no se usaron para afinarlo)
const parte = A.includes('--parte') ? A[A.indexOf('--parte') + 1] : '';
const man = JSON.parse(fs.readFileSync(A[1], 'utf8')).filter(m => { const n = Number((String(m.caso).match(/(\d+)$/) || [])[1]); return !parte || (parte === 'a' ? n <= 25 : n > 25); });
const iaMotor = A.includes('--ia-motor') ? A[A.indexOf('--ia-motor') + 1] : '';
const iaUrl = A.includes('--ia') ? A[A.indexOf('--ia') + 1] : '';
const motores = A.slice(2).filter((x, i, a) => x.includes('=') && a[i - 1] !== '--ia').map(x => { const [n, f] = x.split('='); return { n, f }; }).filter(m => fs.existsSync(m.f));
function leer(f) { const o = {}; fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).forEach(l => { try { const j = JSON.parse(l); o[path.basename(j.wav)] = j; } catch (e) { } }); return o; }
function mkRe(s, flags) { let f = flags || ''; if (/^\(\?i\)/.test(s)) { s = s.slice(4); if (f.indexOf('i') < 0) f += 'i'; } return new RegExp(s, f); }

// tiempos del intérprete: cada pregunta a llama-server (ms) y lo que suma cada examen
const IAT = []; let IAX = [];
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => console.error('PAGEERR', e.message));
  if (iaUrl) {
    // el intérprete real: las preguntas de la página van a llama-server (como lo hace la app con ia_preguntar)
    await p.exposeFunction('__iaFetch', async (prompt, esquema, max) => {
      const t0 = Date.now();
      const r = await fetch(iaUrl + '/completion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, json_schema: esquema, n_predict: Math.min(max || 160, 512), temperature: 0, top_k: 1, cache_prompt: true }) });
      const j = await r.json(); IAT.push(Date.now() - t0); return JSON.parse(String(j.content || '').trim());
    });
    await p.addInitScript(() => {
      window.__TAURI_INTERNALS__ = { invoke: (c, a) => {
        if (c === 'ia_preguntar') return window.__iaFetch(a.prompt, a.esquema, a.max);
        if (c === 'voz_info') return Promise.resolve({ piezas: [] });
        return Promise.resolve(null);
      } };
    });
  }
  await p.addInitScript(() => { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); });
  await p.goto(require('url').pathToFileURL(path.resolve(html)).href); await p.waitForTimeout(1500);
  if (iaUrl) await p.evaluate(() => EndoUI.dxIA.start());
  async function examen(c, txt, ia) {
    return p.evaluate(async ([ex, txt, ia]) => {
      EndoUI.rapido.newReport(ex); try { localStorage.removeItem('endoinforme.v1.dxaprende'); } catch (e) { }
      let m = ia && EndoUI.dxIA && EndoUI.dxIA.ready() ? await EndoUI.dxIA.settle(txt) : EndoUI.dictexamen.parse(txt);
      EndoUI.dictexamen.apply(m.items, {});
      return { txt: EndoUI.toText(), n: m.items.filter(it => it.ia).length };
    }, [c.ex, txt, ia]);
  }
  const casos = {}; man.forEach(m => { (casos[m.voz + '|' + m.caso] = casos[m.voz + '|' + m.caso] || []).push(m); });
  const out = ['# Dictado local de escritorio · banco con voces sintéticas', '', man.length + ' frases de ' + Object.keys(casos).length + ' dictados (corpus público test.json, ' + [...new Set(man.map(m => m.voz))].join(', ') + '). Sin datos de pacientes.', ''];
  out.push('| Motor | WER | Términos médicos bien oídos | Expectativas del informe | Exámenes perfectos | Tiempo medio por frase |', '|---|---|---|---|---|---|');
  const filas = [], tiempos = [];
  for (const mo of motores.concat(iaUrl ? motores.filter(m => iaMotor ? iaMotor.split(',').includes(m.n) : /turbo/.test(m.n)).map(m => Object.assign({}, m, { n: m.n + ' + intérprete Qwen3', ia: true })) : [])) {
    const R = leer(mo.f); let E = 0, N = 0, tOk = 0, tN = 0, ms = 0, nms = 0, eOk = 0, eN = 0, perf = 0, nC = 0, ias = 0;
    man.forEach(m => {
      const r = R[m.wav]; if (!r) return;
      const w = wer(m.ref, r.texto || ''); E += w.e; N += w.n; ms += r.ms || 0; nms++;
      const rn = nrm(m.ref), hn = nrm(r.texto || '');
      TERM.forEach(t => { if (rn.includes(t)) { tN++; if (hn.includes(t)) tOk++; } });
    });
    for (const k of Object.keys(casos)) {
      const L = casos[k], c = corpus.find(x => x.id === L[0].caso); if (!c) continue;
      if (L.some(m => !R[m.wav])) continue;
      const txt = L.sort((a, b) => a.i - b.i).map(m => R[m.wav].texto || '').join('\n');
      const q0 = IAT.length, t0 = Date.now();
      const res = await examen(c, txt, !!mo.ia); ias += res.n;
      if (mo.ia) IAX.push({ preguntas: IAT.length - q0, ms: Date.now() - t0 });
      let all = true;
      (c.expect || []).forEach(s => { eN++; if (mkRe(s, c.flags).test(res.txt)) eOk++; else all = false; });
      (c.forbid || []).forEach(s => { eN++; if (!mkRe(s, c.flags).test(res.txt)) eOk++; else all = false; });
      nC++; if (all) perf++;
      if (!all && A.includes('--detalle')) {
        const fall = (c.expect || []).filter(s => !mkRe(s, c.flags).test(res.txt)).concat((c.forbid || []).filter(s => mkRe(s, c.flags).test(res.txt)).map(s => 'PROHIBIDO ' + s));
        console.error('· ' + mo.n + ' ' + k + '\n    oído: ' + txt.replace(/\n/g, ' | ') + '\n    falta: ' + fall.join(' ; '));
      }
    }
    const pct = (a, b) => b ? (100 * a / b).toFixed(1) + ' %' : '—';
    filas.push([mo.n, pct(E, N), pct(tOk, tN), pct(eOk, eN), perf + '/' + nC, nms ? Math.round(ms / nms) + ' ms' : '—', ias]);
    if (mo.ia && IAX.length) {
      const P = IAX.reduce((n, x) => n + x.preguntas, 0), ms2 = IAX.map(x => x.ms).sort((a, b) => a - b), med = a => a.length ? a[Math.floor(a.length / 2)] : 0;
      const pq = IAT.slice(-P).sort((a, b) => a - b);
      console.error('IA ' + mo.n + ': ' + IAX.length + ' exámenes, ' + P + ' preguntas; por pregunta mediana ' + med(pq) + ' ms (máx ' + (pq[pq.length - 1] || 0) + '); por examen mediana ' + med(ms2) + ' ms, máx ' + ms2[ms2.length - 1] + ' ms');
      tiempos.push('| ' + mo.n + ' | ' + IAX.length + ' | ' + P + ' | ' + (med(pq) / 1000).toFixed(1) + ' s | ' + (med(ms2) / 1000).toFixed(1) + ' s | ' + (ms2[ms2.length - 1] / 1000).toFixed(1) + ' s |');
      IAX = [];
    }
    out.push('| ' + mo.n + ' | ' + pct(E, N) + ' | ' + pct(tOk, tN) + ' (' + tOk + '/' + tN + ') | ' + pct(eOk, eN) + ' | ' + perf + '/' + nC + ' | ' + (nms ? Math.round(ms / nms) + ' ms' : '—') + ' |' + (mo.ia ? ' (' + ias + ' tarjetas del intérprete)' : ''));
  }
  // referencia: el texto perfecto (techo del intérprete de reglas con este corpus)
  let eOk = 0, eN = 0, perf = 0, nC = 0;
  for (const k of Object.keys(casos)) { const L = casos[k], c = corpus.find(x => x.id === L[0].caso); if (!c) continue; const res = await examen(c, L.sort((a, b) => a.i - b.i).map(m => m.ref).join('\n'), false); let all = true; (c.expect || []).forEach(s => { eN++; if (mkRe(s, c.flags).test(res.txt)) eOk++; else all = false; }); (c.forbid || []).forEach(s => { eN++; if (!mkRe(s, c.flags).test(res.txt)) eOk++; else all = false; }); nC++; if (all) perf++; }
  out.push('| Texto perfecto (techo de las reglas) | 0 % | 100 % | ' + (eN ? (100 * eOk / eN).toFixed(1) + ' %' : '—') + ' | ' + perf + '/' + nC + ' | — |');
  out.push('', 'WER: errores de palabra (menos es mejor). Tiempo: lo que tarda en transcribir cada frase en el runner de GitHub (CPU de 4 núcleos, sin GPU); en un Mac M1 con Metal es varias veces menor.');
  if (tiempos.length) out.push('', '**Tiempo del intérprete** (solo frases dudosas van a Qwen3; el resto lo resuelven las reglas al instante)', '', '| Motor | Exámenes | Preguntas a Qwen3 | Mediana por pregunta | Mediana por examen | Peor examen |', '|---|---|---|---|---|---|', ...tiempos);
  console.log(out.join('\n'));
  if (A.includes('--json')) fs.writeFileSync(A[A.indexOf('--json') + 1], JSON.stringify(filas));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
