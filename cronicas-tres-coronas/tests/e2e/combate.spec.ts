import { expect, test, type Page } from '@playwright/test';

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } });

interface EstadoCombate {
  accion: string;
  enemigos: { id: string; vida: number; estado: string }[];
  registro: { golpesDados: number; golpesRecibidos: number; esquivas: number };
}

async function abrir(page: Page): Promise<string[]> {
  const errores: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errores.push(m.text());
  });
  page.on('pageerror', (e) => errores.push(e.message));
  // Sin el mundo abierto (terreno, pueblos, clima): estas pruebas miden la entrada táctil y el combate, y con
  // SwiftShader el mundo entero deja el navegador a 2–3 fps.
  await page.goto('./?seed=5&systems=physics,combat,camera,sfx,vfx,ui,barras,botones');
  await page.waitForFunction(() => window.__dbg?.autotests['arranque'] !== undefined, null, { timeout: 30_000 });
  return errores;
}

const combate = (page: Page): Promise<EstadoCombate> =>
  page.evaluate(() => window.__dbg!.estado().combate as EstadoCombate);

test('tocar «Atacar» cerca de un esqueleto le quita vida', async ({ page }) => {
  const errores = await abrir(page);
  const id = await page.evaluate(() => {
    const d = window.__dbg!;
    d.tp(460, 660);
    return d.spawn('guerrero', 460, 658.5);
  });
  const vida0 = (await combate(page)).enemigos.find((e) => e.id === id)!.vida;
  const boton = page.locator('.bc-atacar');
  for (let i = 0; i < 4; i++) {
    await boton.tap();
    await page.waitForTimeout(350);
  }
  const e = (await combate(page)).enemigos.find((x) => x.id === id);
  expect(e === undefined || e.vida < vida0).toBe(true);
  expect(errores).toEqual([]);
});

test('el autotest de combate mata a un esqueleto y el de esquiva evita el daño', async ({ page }) => {
  await abrir(page);
  expect(await page.evaluate(() => window.__dbg!.autotest('combate'))).toBe(true);
  expect(await page.evaluate(() => window.__dbg!.autotest('esquiva'))).toBe(true);
});

test('tocar un botón de combate no gira la cámara', async ({ page }) => {
  await abrir(page);
  const yaw = (): Promise<number> => page.evaluate(() => (window.__dbg!.estado().camaraYaw as number) ?? 0);
  const antes = await yaw();
  // (Fijar sí gira la cámara a propósito, hacia el objetivo: aquí se prueban los demás botones.)
  await page.locator('.bc-esquivar').tap();
  await page.locator('.bc-atacar').tap();
  await page.locator('.bc-pocion').tap();
  await page.waitForTimeout(300);
  expect(Math.abs((await yaw()) - antes)).toBeLessThan(0.01);
});
