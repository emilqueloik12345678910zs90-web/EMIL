import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

async function abrir(page: Page, query = ''): Promise<string[]> {
  const errores: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push(m.text());
  });
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`./${query}`);
  await page.waitForFunction(() => window.__dbg?.autotests['arranque'] !== undefined, null, { timeout: 20_000 });
  return errores;
}

test('arranca sin errores y pasa el autotest', async ({ page }) => {
  const errores = await abrir(page);
  expect(await page.evaluate(() => window.__dbg!.autotests['arranque'])).toBe('PASS');
  await expect(page.locator('.hud-objetivo')).toHaveText('Habla con la alcaldesa Marta en Robledo');
  expect(errores).toEqual([]);
});

test('el joystick táctil mueve al héroe', async ({ page }) => {
  // Sin el mundo abierto: se prueba la entrada táctil (con SwiftShader el mundo entero va a 2–3 fps).
  await abrir(page, '?systems=physics,combat,camera,sfx,vfx,ui,barras,botones');
  const antes = await page.evaluate(() => (window.__dbg!.estado().jugador as { recorrido: number }).recorrido);
  // Toque en la mitad izquierda arrastrando hacia arriba (= adelante).
  const cdp = await page.context().newCDPSession(page);
  const punto = (y: number) => [{ x: 150, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: punto(300) });
  for (let y = 300; y >= 240; y -= 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: punto(y) });
  await page.waitForTimeout(800);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const despues = await page.evaluate(() => (window.__dbg!.estado().jugador as { recorrido: number }).recorrido);
  expect(despues - antes).toBeGreaterThan(1.5);
});

test('?q=low arranca en calidad baja', async ({ page }) => {
  await abrir(page, '?q=low');
  const e = await page.evaluate(() => window.__dbg!.estado());
  expect(e.calidad).toBe('low');
});

test('?systems= carga solo los módulos pedidos y los esenciales', async ({ page }) => {
  await abrir(page, '?systems=world');
  const mods = await page.evaluate(() => window.__dbg!.estado().modulos as string[]);
  expect(mods).toContain('world');
  expect(mods).not.toContain('player');
  expect(mods).toContain('render');
});

test('__dbg permite jugar misiones', async ({ page }) => {
  await abrir(page);
  const acciones = await page.evaluate(() => window.__dbg!.talkTo('marta'));
  expect(acciones[0]).toContain('Vi el humo');
  await page.evaluate(() => window.__dbg!.advance('main1'));
  await expect(page.locator('.hud-objetivo')).toContainText('Capitán Rodrik');
});
