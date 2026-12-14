// Formato propio de un especialista: crear → guardar → usar → exportar → otro PC (localStorage vacío) → importar → usar
const { chromium } = require('playwright');
const fs = require('fs');
const DIR = '/tmp/claude-0/-home-user/c41a1efd-7185-5dce-8472-fa6bd7f28b76/scratchpad/formatos/';
const URL = 'file:///home/user/endoapp/dist/index.html';
const res = []; const ok = (c, m, d) => { res.push((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' :: ' + JSON.stringify(d === undefined ? '' : d).slice(0, 500))); };
const norm = t => t.replace(/\d{2}-\d{2}-\d{4}/g, 'FECHA').replace(/PACIENTE PRUEBA ZZZ|11\.111\.111-1/g, '');
function diff(a, c) { const A = a.split('\n'), C = c.split('\n'); for (let i = 0; i < Math.max(A.length, C.length); i++) if (A[i] !== C[i]) return { linea: i, antes: A[i], despues: C[i] }; return null; }
const toastTxt = pg => pg.evaluate(() => [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' | '));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ acceptDownloads: true });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); });
  await p.goto(URL); await p.waitForTimeout(700);
  await p.keyboard.press('2'); await p.waitForTimeout(400); await p.keyboard.press('Escape');
  await p.evaluate(() => {
    const U = EndoUI, st = U.state();
    st.sections.col_datos.v.indic = ['Tamizaje cáncer colorrectal'];
    U.addFinding('colon', 'col_polipo', true);
    st.sections.alta.v.otra = 'Control con su gastroenterólogo tratante en la consulta del especialista';
    st.sections.alta.v.ind = ['liviano', 'sedacion', 'urgencia', 'control', 'sinresiduo'];
    st.sections.alta.v.control = 'editar'; st.sections.alta.v.control_txt = 'Colonoscopía de control según resultado histológico, a criterio del especialista';
    st.conclExtra.push({ uid: 'x1', text: 'LÍNEA PROPIA DEL ESPECIALISTA', exam: 'colono' });
    st.sections.col_datos.note = 'Equipo Olympus CF-HQ190 (frase habitual del especialista).';
    U.rapido.renderAll();
  });
  await p.waitForTimeout(300);
  const memb = await p.$$('#memb input'); if (memb.length >= 2) { await memb[0].fill('PACIENTE PRUEBA ZZZ'); await memb[1].fill('11.111.111-1'); }
  const T1 = norm(await p.evaluate(() => EndoUI.toText()));
  ok(/LÍNEA PROPIA DEL ESPECIALISTA/.test(T1) && /a criterio del especialista/.test(T1) && /Olympus/.test(T1), 'el informe de prueba tiene los textos propios', T1.slice(0, 600));
  await p.click('.tb .btn:has-text("Plantillas")'); await p.waitForTimeout(200);
  await p.fill('.ov .modal input[type=text]', 'Formato Dr. Prueba colono tamizaje'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  const raw = await p.evaluate(() => { const k = Object.keys(localStorage).find(k => /templates|tpl|plantill/i.test(k) && !/name/i.test(k)); return [k, localStorage.getItem(k)]; });
  ok(raw[1] && JSON.parse(raw[1]).length === 1, 'plantilla guardada (' + raw[0] + ')', raw[0]);
  ok(!/ZZZ|11\.111/.test(raw[1] || ''), 'la plantilla NO guarda nombre ni RUT del paciente');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('.ov .modal button:has-text("Exportar")')]);
  let file = null; if (dl) { file = DIR + 'export.json'; await dl.saveAs(file); }
  ok(!!file, 'exportar descarga un .json');
  await p.click('.ov .modal button:has-text("Cerrar")');
  await p.evaluate(() => EndoUI.rapido.newReport('eda')); await p.waitForTimeout(200);
  await p.evaluate(() => EndoUI.showHome()); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /Formato Dr\. Prueba/.test(document.querySelector('#home').textContent)), 'la plantilla aparece en el Inicio');
  const clicked = await p.evaluate(() => { const el = [...document.querySelectorAll('#home button')].find(x => /Formato Dr\. Prueba/.test(x.textContent)); if (el) el.click(); return !!el; });
  await p.waitForTimeout(500);
  const T2 = norm(await p.evaluate(() => EndoUI.toText()));
  ok(clicked && T2 === T1, 'usar la plantilla desde el Inicio reproduce el informe igual', diff(T1, T2));
  // otro computador
  const ctx2 = await b.newContext(); const q = await ctx2.newPage(); q.on('pageerror', e => errs.push('2:' + e.message));
  await q.addInitScript(() => { sessionStorage.setItem('endoinforme.v1.desbloqueo', '1'); localStorage.setItem('endoinforme.v1.bienvenida', '1'); });
  await q.goto(URL); await q.waitForTimeout(700); await q.keyboard.press('1'); await q.waitForTimeout(300); await q.keyboard.press('Escape');
  await q.click('.tb .btn:has-text("Plantillas")'); await q.waitForTimeout(200);
  if (file) await q.setInputFiles('.ov .modal input[type=file]', file); await q.waitForTimeout(500);
  const t1 = await toastTxt(q); ok(/1 plantilla importada/.test(t1), 'importar en otro PC', t1);
  await q.click('.ov .modal .tpl button:has-text("Usar")'); await q.waitForTimeout(500);
  const T3 = norm(await q.evaluate(() => EndoUI.toText()));
  ok(T3 === T1, 'en el otro PC el formato importado produce el mismo informe', diff(T1, T3));
  await q.click('.tb .btn:has-text("Plantillas")'); await q.waitForTimeout(200);
  await q.setInputFiles('.ov .modal input[type=file]', file); await q.waitForTimeout(500);
  const t2 = await toastTxt(q); ok(/ya exist/.test(t2), 'reimportar no duplica', t2);
  fs.writeFileSync(DIR + 'malo.json', '{"hola": 1}');
  await q.setInputFiles('.ov .modal input[type=file]', DIR + 'malo.json'); await q.waitForTimeout(500);
  const t3 = await toastTxt(q); ok(/no válido/i.test(t3), 'archivo inválido avisa', t3);
  const old = JSON.parse(fs.readFileSync(file)); old.templates[0].name = 'Formato viejo'; old.templates[0].state.sections.colon.findings.push({ uid: 'zz', fid: 'no_existe_xx', v: {} });
  fs.writeFileSync(DIR + 'viejo.json', JSON.stringify(old));
  await q.setInputFiles('.ov .modal input[type=file]', DIR + 'viejo.json'); await q.waitForTimeout(500);
  await q.evaluate(() => { const r = [...document.querySelectorAll('.ov .modal .tpl')].find(x => /Formato viejo/.test(x.textContent)); r.querySelector('button').click(); }); await q.waitForTimeout(500);
  const t4 = await toastTxt(q); ok(/ya no existe/.test(t4), 'formato con hallazgo de otra versión: avisa y carga el resto', t4);

  // plantilla suelta y archivo de Respaldo
  const one = JSON.parse(fs.readFileSync(file)).templates[0]; one.name = 'Suelta'; fs.writeFileSync(DIR + 'suelta.json', JSON.stringify(one));
  await q.click('.tb .btn:has-text("Plantillas")'); await q.waitForTimeout(200);
  await q.setInputFiles('.ov .modal input[type=file]', DIR + 'suelta.json'); await q.waitForTimeout(500);
  const t5 = await toastTxt(q); ok(/1 plantilla importada/.test(t5), 'importa una plantilla suelta', t5);
  const resp = { app: 'EndoInforme', tipo: 'respaldo', formato: 1, datos: { 'endoinforme.v1.templates': JSON.stringify([Object.assign({}, one, { name: 'Desde respaldo' })]) } };
  fs.writeFileSync(DIR + 'resp.json', JSON.stringify(resp));
  await q.setInputFiles('.ov .modal input[type=file]', DIR + 'resp.json'); await q.waitForTimeout(500);
  const t6 = await toastTxt(q); ok(/1 plantilla importada/.test(t6), 'toma las plantillas de un archivo de Respaldo', t6);
  await q.click('.ov .modal button:has-text("Cerrar")');
  // Editar desde Inicio: cambiar algo y guardar
  await q.evaluate(() => EndoUI.showHome()); await q.waitForTimeout(400);
  const ed = await q.evaluate(() => { const c = [...document.querySelectorAll('#home *')].filter(x => x.children.length < 40 && /Formato Dr\. Prueba/.test(x.textContent)); const row = c[c.length - 1] && c[c.length - 1].closest('div'); let btn = null; for (let n = c[c.length - 1]; n && !btn; n = n.parentElement) btn = n.querySelector && n.querySelector('[title*="ditar"], .hqe, button[aria-label*="ditar"]'); if (btn) btn.click(); return !!btn; });
  await q.waitForTimeout(500);
  const bar = await q.$('#tplbar'); ok(ed && !!bar, 'Editar abre el modo edición de plantilla', { ed });
  if (bar) {
    await q.evaluate(() => { EndoUI.state().conclExtra.push({ uid: 'x2', text: 'SEGUNDA LÍNEA EDITADA', exam: 'colono' }); EndoUI.rapido.renderAll(); });
    await q.click('#tplbar button:has-text("Guardar plantilla")'); await q.waitForTimeout(400);
    const saved = await q.evaluate(() => JSON.parse(localStorage.getItem('endoinforme.v1.templates')).find(t => /Formato Dr\. Prueba/.test(t.name)));
    ok(saved && JSON.stringify(saved.state).includes('SEGUNDA LÍNEA EDITADA'), 'la edición queda guardada en la misma plantilla');
    const n = await q.evaluate(() => JSON.parse(localStorage.getItem('endoinforme.v1.templates')).filter(t => /Formato Dr\. Prueba/.test(t.name)).length);
    ok(n === 1, 'no se duplica al editar', n);
  }
  console.log(res.join('\n')); console.log('errores', errs);
  await b.close();
})();
