// Prueba del motor de voz LOCAL (voz/worker.js) en Chromium, con frases de endoscopia leídas por voces sintéticas
// (Piper). Uso (lo corre .github/workflows/voz-local.yml): node tools/voz-prueba.js <carpeta voces .onnx> <carpeta audios>
// Requiere la app servida en http://localhost:8765/index.html con la carpeta voz/ al lado. Sin datos de pacientes.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { chromium } = require('playwright');
const [VOCES, OUT] = process.argv.slice(2);
const FRASES = {
  eda: ['Esófago.', 'Se observa una hernia hiatal por deslizamiento de tres centímetros.', 'Esofagitis grado B.', 'Línea Z a treinta y ocho centímetros de la arcada.',
    'Estómago.', 'Eritema en antro, erosiones planas en antro.', 'Un pólipo de cinco milímetros en el cuerpo.', 'Kimura C dos.', 'Se toman biopsias Sydney.',
    'Píloro normal.', 'Duodeno.', 'Úlcera bulbar de ocho milímetros, Forrest tres.', 'Test de ureasa negativo.'],
  colono: ['Preparación Boston tres, tres, dos.', 'Íleon terminal normal.', 'Colon.', 'En sigmoides, pólipo de seis milímetros, sésil, resecado con asa fría, recuperado.',
    'Divertículos en sigmoides.', 'Pólipo pediculado de quince milímetros en transverso, resecado con asa caliente.', 'Recto.', 'Hemorroides internas grado dos.',
    'Tiempo de retiro ocho minutos.', 'Lesión plana de veinte milímetros en ascendente, París cero dos a.', 'Angiodisplasia en ciego tratada con argón.']
};
const NUM = { cero: 0, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, 'treinta y ocho': 38 };
function nrm(s) {
  s = String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[.,;:¿?¡!"()]/g, ' ');
  Object.keys(NUM).sort((a, b) => b.length - a.length).forEach(k => { s = s.replace(new RegExp('\\b' + k + '\\b', 'g'), String(NUM[k])); });
  return s.replace(/\bmilimetros?\b/g, 'mm').replace(/\bcentimetros?\b/g, 'cm').replace(/\bminutos?\b/g, 'min').replace(/(\d)\s*(mm|cm|min)\b/g, '$1 $2').replace(/\s+/g, ' ').trim();
}
function wer(ref, hyp) {
  const r = nrm(ref).split(' ').filter(Boolean), h = nrm(hyp).split(' ').filter(Boolean);
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i].concat(Array(h.length).fill(0)));
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return { e: d[r.length][h.length], n: r.length };
}

// 1) audios con Piper
fs.mkdirSync(OUT, { recursive: true });
const voces = fs.readdirSync(VOCES).filter(f => f.endsWith('.onnx'));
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
const AUD = [];
voces.forEach(vf => {
  const jobs = [];
  Object.keys(FRASES).forEach(ex => FRASES[ex].forEach((t, i) => { const f = path.join(OUT, vf.replace('.onnx', '') + '-' + ex + '-' + i + '.wav'); jobs.push([f, t]); AUD.push({ voz: vf.replace('.onnx', ''), ex, i, t, f }); }));
  fs.writeFileSync(path.join(OUT, 'jobs.json'), JSON.stringify(jobs));
  cp.execFileSync('python3', [path.join(OUT, 'sintetizar.py'), path.join(VOCES, vf), path.join(OUT, 'jobs.json')], { stdio: 'inherit' });
});

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  p.on('pageerror', e => console.error('PAGEERR', e.message));
  await p.addInitScript(() => { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  console.log('# Voz local (Whisper en el navegador): prueba con voces sintéticas\n');
  console.log('Soportado: ' + await p.evaluate(() => EndoUI.vozLocal.supported() + ' ' + EndoUI.vozLocal.why()) + ' · CPU del runner: ' + require('os').cpus()[0].model + ' × ' + require('os').cpus().length + '\n');
  // en la app el detector de pausas manda frases: se juntan de a 3 frases (con 0,4 s de silencio entre ellas)
  const GR = []; const keyOf = a => a.voz + '|' + a.ex;
  AUD.forEach(a => { const last = GR[GR.length - 1]; if (last && keyOf(last[0]) === keyOf(a) && last.length < 3) last.push(a); else GR.push([a]); });
  for (const [mod, prompt] of [['base', false], ['base', true], ['small', true]]) {
    const t0 = Date.now();
    const ld = await p.evaluate(async m => { EndoUI.vozLocal.setModel(m); try { const r = await EndoUI.vozLocal.load(); return r.device || EndoUI.vozLocal.device(); } catch (e) { return 'ERROR ' + e.message; } }, mod);
    console.log('## whisper-' + mod + (prompt ? ' + vocabulario' : '') + ' · carga ' + Math.round((Date.now() - t0) / 1000) + ' s · motor ' + ld + '\n');
    if (/^ERROR/.test(ld)) continue;
    let E = 0, N = 0, aud = 0, ms = 0, usedPrompt = 0; const byVoz = {};
    console.log('| voz | dictado | transcrito | ms | errores |'); console.log('|---|---|---|---|---|');
    for (const g of GR) {
      const b64s = g.map(a => fs.readFileSync(a.f).toString('base64')), ref = g.map(a => a.t).join(' ');
      const r = await p.evaluate(async ([b64s, prompt]) => {
        const parts = [];
        for (const b64 of b64s) {
          const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
          const ctx = new OfflineAudioContext(1, 16000, 16000), buf = await ctx.decodeAudioData(bin);
          const off = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000), s = off.createBufferSource(); s.buffer = buf; s.connect(off.destination); s.start();
          parts.push(new Float32Array((await off.startRendering()).getChannelData(0))); parts.push(new Float32Array(6400));
        }
        let n = 0; parts.forEach(x => n += x.length); const x = new Float32Array(n); let k = 0; parts.forEach(a => { x.set(a, k); k += a.length; });
        const dur = n / 16000, m = await EndoUI.vozLocal.transcribe(x, { prompt: prompt }); return { text: m.text, ms: m.ms, dur: dur, prompt: m.prompt };
      }, [b64s, prompt]);
      const w = wer(ref, r.text); E += w.e; N += w.n; aud += r.dur; ms += r.ms; if (r.prompt) usedPrompt++;
      (byVoz[keyOf(g[0])] = byVoz[keyOf(g[0])] || []).push(r.text);
      console.log('| ' + g[0].voz + ' | ' + ref + ' | ' + r.text.replace(/\|/g, '/') + ' | ' + r.ms + ' | ' + w.e + '/' + w.n + ' |');
    }
    console.log('\n**whisper-' + mod + (prompt ? ' + vocabulario (' + usedPrompt + '/' + GR.length + ' con vocabulario)' : '') + '**: error de palabras ' + (100 * E / N).toFixed(1) + ' % · velocidad ' + (aud / (ms / 1000)).toFixed(2) + '× tiempo real (audio ' + aud.toFixed(0) + ' s en ' + (ms / 1000).toFixed(0) + ' s)\n');
    console.log('| voz | examen | tarjetas verdes | ámbar | no entendidas |'); console.log('|---|---|---|---|---|');
    for (const k of Object.keys(byVoz)) {
      const [voz, ex] = k.split('|');
      const r = await p.evaluate(([ex, txt]) => { EndoUI.loadNormal(ex); const m = EndoUI.dictexamen.parse(txt); const c = { ok: 0, warn: 0, bad: 0, badTxt: [] }; m.items.forEach(it => { if (it.status === 'ok') c.ok++; else if (it.status === 'warn') c.warn++; else if (it.status === 'bad') { c.bad++; c.badTxt.push(it.src); } }); return c; }, [ex, byVoz[k].join('.\n')]);
      console.log('| ' + voz + ' | ' + ex + ' | ' + r.ok + ' | ' + r.warn + ' | ' + r.bad + (r.badTxt.length ? ' («' + r.badTxt.join('», «') + '»)' : '') + ' |');
    }
    console.log('');
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
