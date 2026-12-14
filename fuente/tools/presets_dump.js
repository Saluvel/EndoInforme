const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/dist/index.html');
  const out = await p.evaluate(() => EndoApp._R.presets.map(pr => { const st = JSON.parse(JSON.stringify(pr.state)); st.exam = pr.exam; EndoUI.loadState(st, pr.label); return '##### ' + pr.label + '\n' + EndoUI.toText(); }));
  console.log(out.join('\n\n')); console.log('ERRS', errs); await b.close(); })();
