const { chromium } = require('playwright');
const [,, game, out] = process.argv;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  await p.goto(`https://quaternius.itch.io/${game}`);
  await p.click('a.download_btn, .buy_btn');
  // lightbox "No thanks, just take me to the downloads"
  const link = p.locator('a.direct_download_btn');
  await link.waitFor({ timeout: 15000 }); await link.click();
  await p.waitForURL(/download/, { timeout: 20000 });
  const rows = p.locator('.upload');
  const n = await rows.count(); let btn;
  for (let i = 0; i < n; i++) { const t = await rows.nth(i).innerText(); if (t.includes('[Standard]')) btn = rows.nth(i).locator('a.download_btn'); }
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), btn.click()]);
  console.log('url', d.url().slice(0, 80)); await d.saveAs(out); console.log('ok', out);
  await b.close();
})().catch(e => { console.error(e.message.split('\n')[0]); process.exit(1); });
