/**
 * npm run paquete — genera `paquete/cronicas-tres-coronas.html`: el juego entero en UN archivo (código, estilos,
 * modelos y animaciones dentro), que se abre sin servidor, y `paquete/cronicas-tres-coronas.zip` con ese HTML,
 * la build normal y el código fuente.
 *
 * Cómo funciona: build con base relativa → se incrustan el JS y el CSS en el HTML → los .glb van en base64 y un
 * pequeño guion previo sustituye `fetch` solo para esos nombres (GLTFLoader los pide con fetch).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RAIZ = join(import.meta.dirname, '..');
const BUILD = join(RAIZ, 'dist-unico');
const SALIDA = join(RAIZ, 'paquete');
const NOMBRE = 'cronicas-tres-coronas';

rmSync(BUILD, { recursive: true, force: true });
execFileSync('npx', ['vite', 'build', '--base', './', '--outDir', 'dist-unico', '--sourcemap', 'false'], { cwd: RAIZ, stdio: 'inherit' });

let html = readFileSync(join(BUILD, 'index.html'), 'utf8');
const assets = join(BUILD, 'assets');

// CSS en línea.
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+\.css)"[^>]*>/g, (_m, f: string) => {
  return `<style>${readFileSync(join(assets, f), 'utf8')}</style>`;
});

// Modelos en base64 + fetch sustituto (solo para estos nombres; el resto va a la red como siempre).
const personajes = join(assets, 'personajes');
const modelos: Record<string, string> = {};
// Solo lo que carga el juego: esqueletos KayKit (+ sus animaciones y armas) y, desde la entrega 1b, los héroes
// heroicos de Quaternius. Los héroes KayKit y las muestras de raza solo los usan los bancos.
const NO_USADOS = new Set(['caballero.glb', 'barbaro.glb', 'maga.glb', 'picaro.glb', 'encapuchado.glb']);
for (const f of readdirSync(personajes))
  if (f.endsWith('.glb') && !NO_USADOS.has(f)) modelos[f] = readFileSync(join(personajes, f)).toString('base64');
const heroes = join(personajes, 'heroes');
for (const f of readdirSync(heroes))
  if (f.endsWith('.glb') && !f.startsWith('raza-')) modelos[f] = readFileSync(join(heroes, f)).toString('base64');
const previo = `<script>
(() => {
  const M = ${JSON.stringify(modelos)};
  const original = window.fetch.bind(window);
  window.fetch = (entrada, opciones) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const nombre = url.split('?')[0].split('/').pop();
    const b64 = M[nombre];
    if (b64 === undefined) return original(entrada, opciones);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return Promise.resolve(new Response(bytes, { status: 200, headers: { 'Content-Type': 'model/gltf-binary' } }));
  };
})();
</script>`;

// JS en línea (sin romper el HTML si el código contiene «</script»).
html = html.replace(/<script type="module" crossorigin src="\.\/assets\/([^"]+\.js)"><\/script>/, (_m, f: string) => {
  const js = readFileSync(join(assets, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `${previo}\n<script type="module">${js}</script>`;
});
if (/src="\.\/assets\//.test(html)) throw new Error('Quedó algún recurso sin incrustar en el HTML');

mkdirSync(SALIDA, { recursive: true });
const archivoHtml = join(SALIDA, `${NOMBRE}.html`);
writeFileSync(archivoHtml, html);

// ZIP: el HTML único, la build normal (para un servidor) y el código fuente del commit actual.
const zip = join(SALIDA, `${NOMBRE}.zip`);
rmSync(zip, { force: true });
const tmp = join(SALIDA, 'tmp');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(join(tmp, NOMBRE), { recursive: true });
execFileSync('cp', [archivoHtml, join(tmp, NOMBRE, 'JUGAR.html')]);
execFileSync('cp', ['-r', BUILD, join(tmp, NOMBRE, 'build-servidor')]);
execFileSync('sh', ['-c', `git archive --format=tar --prefix=${NOMBRE}/codigo-fuente/ HEAD | tar -x -C "${tmp}"`], { cwd: RAIZ });
writeFileSync(
  join(tmp, NOMBRE, 'LEEME.txt'),
  [
    'Crónicas de las Tres Coronas',
    '',
    'JUGAR.html          El juego en un solo archivo. Ábrelo con Chrome (en el móvil, en horizontal).',
    'build-servidor/     La misma versión para subir a un servidor web (GitHub Pages, etc.).',
    'codigo-fuente/      El proyecto completo (npm ci && npm run dev). Ver README.md y CLAUDE.md.',
    '',
    'Modelos: héroes de Quaternius (CC0) y esqueletos y armas KayKit de Kay Lousberg (CC0).',
    'Ver codigo-fuente/public/assets/LICENSES.md.',
    '',
  ].join('\n'),
);
execFileSync('zip', ['-qr', zip, NOMBRE], { cwd: tmp });
rmSync(tmp, { recursive: true, force: true });
rmSync(BUILD, { recursive: true, force: true });

const mb = (f: string): string => `${(readFileSync(f).length / 1048576).toFixed(1)} MB`;
console.log(`HTML único: paquete/${NOMBRE}.html (${mb(archivoHtml)})`);
console.log(`ZIP:        paquete/${NOMBRE}.zip (${mb(zip)})`);
if (!existsSync(zip)) process.exit(1);
