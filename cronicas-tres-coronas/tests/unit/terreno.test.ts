import { it } from 'vitest';
import { crearFisica } from '../../src/physics/world';
it('diagonal', async () => {
  const f = crearFisica({ terrenoDePrueba: false, altura: () => -99 });
  await f.init({} as never);
  // 1 cuadro: alturas idx = fila + col*2 ; filas en Z, cols en X
  const h = new Float32Array(4);
  // (col1,fila1) = x0+tam, z0+tam -> 1
  h[1 + 1 * 2] = 1;
  f.anadirTerrenoCelda('c', 0, 0, 10, 1, h);
  f.sincronizar();
  for (const [x, z] of [[2.5, 7.5], [7.5, 2.5], [5, 5], [2,2],[8,8]]) process.stderr.write(`P ${x} ${z} ${f.alturaSuelo(x!, z!).toFixed(3)}\n`);
});
