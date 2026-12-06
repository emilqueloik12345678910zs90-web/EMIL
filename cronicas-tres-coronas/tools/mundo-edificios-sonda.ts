// Sonda (desarrollo): triángulos por material de un .glb generado.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
await MeshoptDecoder.ready;
for (const f of process.argv.slice(2)) {
  const d = await io.read(f);
  console.log(f.replace(/.*\//, ''), d.getRoot().listMeshes().map((m) => `${m.getName()}:${m.listPrimitives()[0]!.getIndices()!.getCount() / 3}`).join(' '));
}
