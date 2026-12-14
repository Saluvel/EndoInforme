const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/dist/index.html');
  await p.waitForTimeout(400);
  const steps = (process.env.STEPS || '').split(';').filter(Boolean);
  for (const s of steps) { await eval('(async()=>{' + s + '})()'); await p.waitForTimeout(250); }
  await p.screenshot({ path: process.env.OUT || 'shot.png', fullPage: !!process.env.FULL });
  console.log('ERRS', JSON.stringify(errs));
  if (process.env.TEXT) console.log(await p.evaluate(() => EndoUI.toText()));
  await b.close();
})();
