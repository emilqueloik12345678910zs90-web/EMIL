/**
 * Tubería de recursos: convierte los personajes KayKit (CC0) en archivos ligeros para el móvil.
 *
 *   npm run assets            (lee assets-raw/kaykit/, escribe public/assets/personajes/)
 *
 * assets-raw/ no se sube al repo (37 MB). Para regenerar: copiar los .glb de Characters/gltf/ de los packs
 * KayKit Adventurers 1.0 y Skeletons 1.0 a assets-raw/kaykit/personajes/, y las armas de esqueleto
 * (Assets/gltf/Skeleton_*.gltf/.bin + skeleton_texture.png) a assets-raw/kaykit/armas/.
 *
 * - Cada personaje sale SIN animaciones (malla + esqueleto + armas en los huesos de las manos).
 * - Todas las animaciones que usa el juego van en un único `animaciones.glb`, porque héroes y esqueletos
 *   comparten el mismo esqueleto de 41 huesos (mismos nombres). Three las enlaza por nombre de hueso.
 * - Compresión: dedup, prune, weld, resample de animaciones, cuantización y EXT_meshopt_compression.
 * - Las texturas son atlas de gradientes de 14 KB: no se tocan.
 */
import { NodeIO, Document, type Animation, type Node as GNode, type Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, unpartition, dedup, prune, weld, resample, quantize, reorder, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ENTRADA = 'assets-raw/kaykit/personajes';
const SALIDA = 'public/assets/personajes';

/** Personajes que se exportan: nombre de archivo de entrada → nombre de salida. */
const PERSONAJES: Record<string, string> = {
  Knight: 'caballero',
  Barbarian: 'barbaro',
  Mage: 'maga',
  Rogue: 'picaro',
  Rogue_Hooded: 'encapuchado',
  Skeleton_Warrior: 'esqueleto-guerrero',
  Skeleton_Rogue: 'esqueleto-picaro',
  Skeleton_Mage: 'esqueleto-mago',
  Skeleton_Minion: 'esqueleto-esbirro',
};

/** Subconjunto de animaciones que usa el juego (el resto se descarta). */
export const CLIPS_AVENTURERO = [
  'Idle', '2H_Melee_Idle', 'Unarmed_Idle',
  'Walking_A', 'Walking_Backwards', 'Running_A', 'Running_Strafe_Left', 'Running_Strafe_Right',
  '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Stab',
  '2H_Melee_Attack_Chop', '2H_Melee_Attack_Slice', '2H_Melee_Attack_Spin',
  'Dualwield_Melee_Attack_Chop', 'Dualwield_Melee_Attack_Slice', 'Dualwield_Melee_Attack_Stab',
  '1H_Ranged_Shoot', '2H_Ranged_Shoot', '2H_Ranged_Aiming',
  'Spellcast_Shoot', 'Spellcast_Long', 'Spellcast_Raise',
  'Block', 'Blocking', 'Block_Hit',
  'Dodge_Forward', 'Dodge_Backward', 'Dodge_Left', 'Dodge_Right',
  'Hit_A', 'Hit_B', 'Death_A', 'Death_A_Pose', 'Death_B', 'Death_B_Pose',
  'Use_Item', 'Cheer', 'Interact', 'Jump_Full_Short',
];
export const CLIPS_ESQUELETO = [
  'Skeletons_Awaken_Standing', 'Idle_Combat', 'Walking_D_Skeletons', 'Running_C', 'Taunt',
  '1H_Melee_Attack_Jump_Chop', 'Death_C_Skeletons', 'Spawn_Ground',
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

/** Borra un clip con sus canales y muestreadores (si no, sus datos no se podan). */
function borrarAnimacion(a: Animation): void {
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}

async function comprimir(doc: Document): Promise<void> {
  await MeshoptEncoder.ready;
  await doc.transform(
    dedup(),
    weld(),
    resample({ tolerance: 1e-4 }),
    prune({ keepLeaves: true, keepAttributes: false }),
    reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
}

/** Copia un clip de otro documento enlazando los canales por nombre de nodo. */
function copiarAnimacion(origen: Animation, destino: Document, nodos: Map<string, GNode>): void {
  const buf = destino.getRoot().listBuffers()[0] ?? destino.createBuffer();
  const copia = (a: Accessor): Accessor =>
    destino.createAccessor(a.getName()).setType(a.getType()).setArray(a.getArray()!.slice()).setBuffer(buf);
  const anim = destino.createAnimation(origen.getName());
  for (const canal of origen.listChannels()) {
    const nodo = canal.getTargetNode();
    const destinoNodo = nodo ? nodos.get(nodo.getName()) : undefined;
    const sampler = canal.getSampler();
    const ruta = canal.getTargetPath();
    if (!destinoNodo || !sampler || !ruta) continue;
    const s = destino
      .createAnimationSampler()
      .setInterpolation(sampler.getInterpolation())
      .setInput(copia(sampler.getInput()!))
      .setOutput(copia(sampler.getOutput()!));
    anim.addSampler(s);
    anim.addChannel(destino.createAnimationChannel().setTargetNode(destinoNodo).setTargetPath(ruta).setSampler(s));
  }
}

async function exportarPersonaje(entrada: string, salida: string): Promise<void> {
  const doc = await io.read(join(ENTRADA, `${entrada}.glb`));
  for (const a of doc.getRoot().listAnimations()) borrarAnimacion(a);
  await comprimir(doc);
  await io.write(join(SALIDA, `${salida}.glb`), doc);
}

async function exportarAnimaciones(): Promise<void> {
  // Base: el caballero (tiene todas las de aventurero). Se quitan mallas y pieles: solo quedan los huesos.
  const doc = await io.read(join(ENTRADA, 'Knight.glb'));
  const root = doc.getRoot();
  const quiero = new Set(CLIPS_AVENTURERO);
  for (const a of root.listAnimations()) if (!quiero.has(a.getName())) borrarAnimacion(a);
  for (const n of root.listNodes()) {
    n.setMesh(null);
    n.setSkin(null);
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const t of root.listTextures()) t.dispose();
  for (const m of root.listMaterials()) m.dispose();

  const nodos = new Map(root.listNodes().map((n) => [n.getName(), n] as const));
  const esq = await io.read(join(ENTRADA, 'Skeleton_Warrior.glb'));
  const quieroEsq = new Set(CLIPS_ESQUELETO);
  for (const a of esq.getRoot().listAnimations()) if (quieroEsq.has(a.getName())) copiarAnimacion(a, doc, nodos);

  const faltan = [...CLIPS_AVENTURERO, ...CLIPS_ESQUELETO].filter((c) => !root.listAnimations().some((a) => a.getName() === c));
  if (faltan.length) throw new Error(`Faltan clips: ${faltan.join(', ')}`);

  await comprimir(doc);
  await io.write(join(SALIDA, 'animaciones.glb'), doc);
}

/** Armas de los esqueletos en un solo archivo; cada arma es un nodo raíz con su nombre (p. ej. `Skeleton_Blade`). */
const ARMAS_ESQUELETO = ['Skeleton_Blade', 'Skeleton_Axe', 'Skeleton_Crossbow', 'Skeleton_Staff', 'Skeleton_Shield_Small_A', 'Skeleton_Shield_Large_A', 'Skeleton_Arrow'];

async function exportarArmas(): Promise<void> {
  const doc = new Document();
  const escena = doc.createScene('armas');
  for (const nombre of ARMAS_ESQUELETO) {
    const otro = await io.read(join('assets-raw/kaykit/armas', `${nombre}.gltf`));
    const mapa = mergeDocuments(doc, otro);
    for (const s of otro.getRoot().listScenes()) {
      const copia = mapa.get(s);
      if (!copia || !('listChildren' in copia)) continue;
      for (const n of (copia as typeof escena).listChildren()) {
        n.setName(nombre);
        escena.addChild(n);
      }
      copia.dispose();
    }
  }
  doc.getRoot().setDefaultScene(escena);
  await doc.transform(unpartition());
  await comprimir(doc);
  await io.write(join(SALIDA, 'armas-esqueleto.glb'), doc);
}

async function main(): Promise<void> {
  mkdirSync(SALIDA, { recursive: true });
  for (const [entrada, salida] of Object.entries(PERSONAJES)) await exportarPersonaje(entrada, salida);
  await exportarAnimaciones();
  await exportarArmas();

  let total = 0;
  const filas = readdirSync(SALIDA)
    .filter((f) => f.endsWith('.glb'))
    .map((f) => {
      const b = statSync(join(SALIDA, f)).size;
      total += b;
      return `  ${f.padEnd(26)} ${(b / 1024).toFixed(0).padStart(6)} KB`;
    });
  const resumen = `${filas.join('\n')}\n  ${'TOTAL'.padEnd(26)} ${(total / 1024).toFixed(0).padStart(6)} KB`;
  console.log(resumen);
  writeFileSync(join(SALIDA, 'TAMANOS.txt'), `${resumen}\n`);
  if (total > 4 * 1024 * 1024) {
    console.error('Supera el presupuesto de 4 MB para personajes');
    process.exit(1);
  }
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
