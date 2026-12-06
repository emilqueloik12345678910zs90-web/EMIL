/**
 * Tubería de edificios, muralla y objetos del mundo (entrega 2).
 *
 *   npm run assets:edificios [id…]     (sin ids: todo)
 *
 * Lee los packs CC0 de Quaternius en assets-raw/quaternius/ (Medieval Village MegaKit y Fantasy Props MegaKit; la
 * estatua usa Universal Base Characters + Universal Animation Library) y escribe:
 *   public/assets/mundo/edificios/<id>.glb   (EDIFICIOS de src/core/catalogo-mundo.ts)
 *   public/assets/mundo/muralla/<id>.glb     (MURALLA)
 *   public/assets/mundo/objetos/<id>.glb     (OBJETOS)
 *   public/assets/mundo/texturas/*.webp      (texturas compartidas por URI desde todos los .glb)
 *   public/assets/mundo/edificios/MEDIDAS.txt (triángulos, pesos, plantas)
 *
 * Recetas: tools/mundo-edificios-recetas.ts (casas y edificios) y tools/mundo-edificios-objetos.ts (muralla y
 * objetos). Bloques de montaje: tools/mundo-edificios-piezas.ts. Geometría y .glb: tools/mundo-edificios-geo.ts.
 */
import { mkdirSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { EDIFICIOS, MURALLA, OBJETOS } from '../src/core/catalogo-mundo';
import { Constructor, compresorListo, escribirGLB, simplificar, soldar } from './mundo-edificios-geo';
import { cargarKit } from './mundo-edificios-piezas';
import { MATERIALES, prepararTexturas } from './mundo-edificios-texturas';
import { RECETAS_EDIFICIOS } from './mundo-edificios-recetas';
import { RECETAS_MURALLA, RECETAS_OBJETOS } from './mundo-edificios-objetos';

const RAIZ = 'public/assets/mundo';

export type Receta = (c: Constructor) => void | Promise<void>;

/** Presupuestos de triángulos (entrega 2): casa instanciada ≤ 6.000; edificio con nombre ≤ 40.000. */
const PRESUPUESTO_CASA = 5800;
const PRESUPUESTO_NOMBRE = 40000;
/** Objetivo real de los edificios con nombre (más bajo que el tope para no pasar de 15 MB en total). */
const OBJETIVO_NOMBRE: Record<string, number> = { palacio: 30000, templo: 20000, cuartel: 18000, 'grifo-dorado': 16000, 'casa-consejo': 16000 };
const OBJETIVO_NOMBRE_DEFECTO = 12000;
const PRESUPUESTO_OBJETO = 4000;
const PRESUPUESTO_MURALLA = 8000;

/** Materiales con mucho detalle geométrico, los primeros en simplificarse. */
const PESADOS = ['RoundTiles', 'RoundTiles_Verdin', 'RockTrim', 'MetalOrnaments', 'Trim_Metal', 'Trim_Props', 'WoodTrim', 'Trim_Furniture', 'Trim_Cloth', 'Estatua', 'Plaster', 'UnevenBrick', 'Caliza', 'RedBrick', 'Brick', 'Ventana'];

/** Materiales de muro que la segunda pasada no toca. */
const MUROS_FIJOS = ['Plaster', 'UnevenBrick', 'Caliza', 'RedBrick', 'Brick', 'Ventana'];

async function reducir(c: Constructor, presupuesto: number, suelo = 0.45, pesados = PESADOS): Promise<void> {
  for (const m of c.mallas.values()) soldar(m);
  const originales = new Map([...c.mallas].map(([k, m]) => [k, m.triangulos]));
  for (let ronda = 0; ronda < 10 && c.triangulos > presupuesto; ronda++) {
    const exceso = c.triangulos - presupuesto;
    const candidatas = [...c.mallas.entries()].filter(([k]) => pesados.includes(k)).sort((a, b) => b[1].triangulos - a[1].triangulos);
    const total = candidatas.reduce((s, [, m]) => s + m.triangulos, 0);
    if (total === 0) break;
    for (const [k, m] of candidatas) {
      const quitar = Math.ceil((exceso * m.triangulos) / total) + 4;
      // Nunca por debajo del 45 % de lo que tenía al empezar (los tejados se romperían).
      const minimo = Math.ceil((originales.get(k) ?? m.triangulos) * suelo);
      await simplificar(m, Math.max(12, minimo, m.triangulos - quitar), 0.01 * 2 ** ronda);
    }
  }
}

interface Fila {
  id: string;
  carpeta: string;
  tris: number;
  kb: number;
  mallas: number;
  tam: string;
}

async function construir(id: string, carpeta: string, receta: Receta, presupuesto: number, suelo = 0.45): Promise<Fila> {
  const c = new Constructor();
  await receta(c);
  if (process.env.DETALLE) console.log(id, c.triangulos, [...c.porPieza].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}:${v}`).join(' '));
  await reducir(c, presupuesto, suelo);
  // Si el suelo por material no dejó llegar al presupuesto, una segunda pasada permite bajar otro 30 % a tejados y
  // adornos (los muros se dejan: al simplificarlos más se abren huecos en las fachadas).
  if (c.triangulos > presupuesto) await reducir(c, presupuesto, 0.7, PESADOS.filter((k) => !MUROS_FIJOS.includes(k)));
  const r = escribirGLB(join(RAIZ, carpeta, `${id}.glb`), id, c, MATERIALES);
  const b = c.caja3();
  const tam = `${(b.max.x - b.min.x).toFixed(1)}×${(b.max.z - b.min.z).toFixed(1)}×${b.max.y.toFixed(1)}`;
  return { id, carpeta, tris: r.triangulos, kb: Math.round(r.bytes / 1024), mallas: r.mallas, tam };
}

async function main(): Promise<void> {
  const pedidos = process.argv.slice(2);
  const quiere = (id: string): boolean => pedidos.length === 0 || pedidos.includes(id) || pedidos.includes('todo');
  const t0 = Date.now();
  await compresorListo;
  if (pedidos.length === 0 || pedidos.includes('texturas')) {
    const t = await prepararTexturas();
    console.log(`texturas: ${t.archivos} archivos, ${t.kb} KB`);
  }
  console.log(`kit: ${await cargarKit()} piezas`);
  const filas: Fila[] = [];
  for (const [id, def] of Object.entries(EDIFICIOS)) {
    if (!quiere(id)) continue;
    const receta = RECETAS_EDIFICIOS[id as keyof typeof EDIFICIOS];
    filas.push(await construir(def.archivo, 'edificios', receta, def.instanciado ? PRESUPUESTO_CASA : Math.min(PRESUPUESTO_NOMBRE, OBJETIVO_NOMBRE[id] ?? OBJETIVO_NOMBRE_DEFECTO), def.instanciado ? 0.3 : 0.45));
    console.log(filas.at(-1));
  }
  for (const [id, def] of Object.entries(MURALLA)) {
    if (!quiere(id)) continue;
    filas.push(await construir(def.archivo, 'muralla', RECETAS_MURALLA[id as keyof typeof MURALLA], PRESUPUESTO_MURALLA));
    console.log(filas.at(-1));
  }
  for (const id of OBJETOS) {
    if (!quiere(id)) continue;
    filas.push(await construir(id, 'objetos', RECETAS_OBJETOS[id], id === 'fuente' ? 12000 : PRESUPUESTO_OBJETO));
    console.log(filas.at(-1));
  }
  if (pedidos.length === 0) {
    const peso = (d: string): number => readdirSync(join(RAIZ, d)).reduce((s, f) => s + statSync(join(RAIZ, d, f)).size, 0) / 1024;
    const lineas = [
      'Medidas de edificios, muralla y objetos (npm run assets:edificios). Tamaño = caja X×Z×alto en metros.',
      '',
      ...filas.map((f) => `${f.carpeta.padEnd(10)} ${f.id.padEnd(22)} ${String(f.tris).padStart(6)} tri  ${String(f.kb).padStart(5)} KB  ${f.mallas} mallas  ${f.tam}`),
      '',
      `Total triángulos: ${filas.reduce((s, f) => s + f.tris, 0)}`,
      ...['edificios', 'muralla', 'objetos', 'texturas'].map((d) => `Peso ${d}: ${Math.round(peso(d))} KB`),
    ];
    mkdirSync(join(RAIZ, 'edificios'), { recursive: true });
    writeFileSync(join(RAIZ, 'edificios', 'MEDIDAS.txt'), lineas.join('\n') + '\n');
    console.log(lineas.slice(-6).join('\n'));
  }
  console.log(`hecho en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
