const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) errs.push('RED ' + r.url()); });
  await p.goto('file://' + process.argv[2]);
  await p.waitForFunction(() => window.__dbg && window.__dbg.autotests && window.__dbg.autotests.arranque === 'PASS', null, { timeout: 120000 });
  await p.evaluate(([t,h]) => { window.__dbg.tp(t); window.__dbg.setTime(h); }, [process.env.TP || 'robledo', Number(process.env.HORA || 8)]);
  await p.waitForTimeout(6000);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: process.argv[3] });
  console.log('arranque PASS · errores', errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
