// npm run smoke [-- --url https://...] — arranca la build sin pantalla, exige cero errores de consola y
// «AUTOTEST PASS arranque», y guarda capturas en docs/screenshots/.
// Sin --url, sirve ./dist con `vite preview` (hace falta `npm run build` antes).
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type ConsoleMessage, type Page } from '@playwright/test';

const RAIZ = join(import.meta.dirname, '..');
const SALIDA = join(RAIZ, 'docs', 'screenshots');
const arg = (n: string): string | undefined => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const urlExterna = arg('--url');
const PUERTO = 4173;
const URL_BASE = urlExterna ?? `http://localhost:${PUERTO}/cronicas-tres-coronas/`;
const prefijo = arg('--prefijo') ?? (urlExterna ? 'pages' : 'smoke');

const VISTAS = [
  { nombre: 'movil-horizontal', width: 915, height: 412, movil: true },
  { nombre: 'movil-vertical', width: 412, height: 915, movil: true },
  { nombre: 'escritorio', width: 1280, height: 720, movil: false },
] as const;

async function esperarServidor(url: string, ms = 30_000): Promise<void> {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      /* aún no */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`El servidor no respondió en ${url}`);
}

async function probarVista(browser: Browser, v: (typeof VISTAS)[number], errores: string[]): Promise<void> {
  const ctx = await browser.newContext({
    viewport: { width: v.width, height: v.height },
    deviceScaleFactor: 1,
    isMobile: v.movil,
    hasTouch: v.movil,
  });
  const page: Page = await ctx.newPage();
  const consola: string[] = [];
  page.on('console', (m: ConsoleMessage) => {
    const t = `[${v.nombre}] ${m.type()}: ${m.text()}`;
    consola.push(t);
    if (m.type() === 'error') errores.push(t);
  });
  page.on('pageerror', (e) => errores.push(`[${v.nombre}] excepción: ${e.message}`));
  page.on('requestfailed', (r) => errores.push(`[${v.nombre}] petición fallida: ${r.url()}`));
  page.on('response', (r) => {
    if (r.status() >= 400) errores.push(`[${v.nombre}] HTTP ${r.status()}: ${r.url()}`);
  });

  const t0 = Date.now();
  await page.goto(URL_BASE + (URL_BASE.includes('?') ? '&' : '?') + 'seed=1', { waitUntil: 'load' });
  if (v.nombre !== 'movil-vertical') {
    await page.waitForFunction(() => window.__dbg?.autotests['arranque'] !== undefined, null, { timeout: 20_000 });
    const res = await page.evaluate(() => window.__dbg!.autotests['arranque']);
    if (res !== 'PASS') errores.push(`[${v.nombre}] AUTOTEST FAIL arranque ${res}`);
    else console.log(`[${v.nombre}] AUTOTEST PASS arranque (${Date.now() - t0} ms)`);
    if (v.nombre === 'movil-horizontal') {
      for (const t of ['combate', 'esquiva'] as const) {
        const ok = await page.evaluate((n) => window.__dbg!.autotest(n), t);
        if (!ok) errores.push(`[${v.nombre}] AUTOTEST FAIL ${t} ${await page.evaluate((n) => window.__dbg!.autotests[n], t)}`);
        else console.log(`[${v.nombre}] AUTOTEST PASS ${t}`);
      }
    }
    // Encuadre estable para comparar capturas antes/después.
    await page.evaluate(() => {
      window.__dbg!.tp('robledo');
      window.__dbg!.setTime(10);
    });
    await page.waitForTimeout(800);
    const e = await page.evaluate(() => window.__dbg!.estado());
    console.log(`[${v.nombre}] fps ${(e.fps as number).toFixed(0)} · llamadas ${String(e.llamadas)} · módulos ${(e.modulos as string[]).join(',')}`);
  } else {
    await page.waitForTimeout(1500);
    const visible = await page.evaluate(() => getComputedStyle(document.getElementById('gira')!).display !== 'none');
    if (!visible) errores.push('[movil-vertical] no aparece el aviso «Gira el móvil»');
    else console.log('[movil-vertical] aviso «Gira el móvil» visible');
  }
  const archivo = join(SALIDA, `${prefijo}-${v.nombre}.png`);
  await page.screenshot({ path: archivo });
  console.log(`[${v.nombre}] captura: docs/screenshots/${prefijo}-${v.nombre}.png`);
  await ctx.close();
}

async function main(): Promise<void> {
  mkdirSync(SALIDA, { recursive: true });
  let servidor: ChildProcess | null = null;
  if (!urlExterna) {
    servidor = spawn('npx', ['vite', 'preview', '--port', String(PUERTO), '--strictPort'], {
      cwd: RAIZ,
      stdio: 'ignore',
      // Grupo de procesos propio: al acabar se cierra npx Y el vite que cuelga de él.
      detached: true,
    });
    await esperarServidor(URL_BASE);
  }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errores: string[] = [];
  try {
    for (const v of VISTAS) await probarVista(browser, v, errores);
  } finally {
    await browser.close();
    if (servidor?.pid) {
      try {
        process.kill(-servidor.pid, 'SIGTERM');
      } catch {
        servidor.kill();
      }
    }
  }
  if (errores.length > 0) {
    console.error(`\nSMOKE FALLA (${errores.length}):`);
    for (const e of errores) console.error('  ' + e);
    process.exit(1);
  }
  console.log(`\nSMOKE OK · ${URL_BASE} · 0 errores de consola`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
