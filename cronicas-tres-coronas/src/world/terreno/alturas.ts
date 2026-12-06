// Consultas puras del mundo abierto: altura (guía de mundo.ts + detalle de ruido con semilla), bioma, región y agua.
// La altura es la del suelo VISUAL y FÍSICO: las mallas y el heightfield de cada celda se muestrean de aquí.
import type { ConsultaMundo, IdBioma } from '../../core/mundo';
import { LIMITES_MUNDO } from '../../core/mundo';
import { LAGO, PICO_CENICIENTO, aguaEn, alturaBase, biomaEn, distanciaAgua, regionEn } from '../../content/mundo';
import { crestas, fbm, suave } from './ruido';
import { firme, libreDeExplanadas } from './zonas';

export interface ConsultaTerreno extends ConsultaMundo {
  readonly semilla: number;
  /** Solo el detalle de ruido (m) que se suma a `alturaBase` en (x, z). */
  detalle(x: number, z: number): number;
  /** 0..1: cuánto ruido se deja (0 en explanadas, firmes y orillas). */
  atenuacion(x: number, z: number): number;
}

const L = LIMITES_MUNDO;
const P = PICO_CENICIENTO;

export function crearConsulta(semilla = 1): ConsultaTerreno {
  const s = semilla | 0;

  const atenuacion = (x: number, z: number): number => {
    let w = libreDeExplanadas(x, z);
    if (w <= 0) return 0;
    const f = firme(x, z);
    if (f.exceso < 10) w *= suave(0.3, 10, f.exceso);
    if (w <= 0) return 0;
    const da = distanciaAgua(x, z);
    if (da < 14) w *= suave(1, 14, da);
    return w;
  };

  const detalle = (x: number, z: number): number => {
    const w = atenuacion(x, z);
    if (w <= 0) return 0;
    // Ondulación suave (±1,8 m en ~85 m) + microrelieve (±0,3 m en ~11 m): el suelo nunca se ve plano.
    let h = fbm(x / 85, z / 85, s, 4) * 1.8 + fbm(x / 11, z / 11, s + 7, 2) * 0.3;
    // Fuera de la zona caminable: crestas rocosas en las montañas del borde.
    const fuera = Math.max(L.xMin - x, x - L.xMax, L.zMin - z, z - L.zMax);
    if (fuera > -40) h += (crestas(x / 150, z / 150, s + 3, 4) - 0.42) * 55 * suave(-40, 140, fuera);
    // Barrancos radiales en las laderas del Pico (sin tocar el cráter).
    const dx = x - P.x;
    const dz = z - P.z;
    const dp = Math.sqrt(dx * dx + dz * dz);
    if (dp < 760) {
      const th = Math.atan2(dz, dx);
      const g = crestas(Math.cos(th) * 7 + dp / 260, Math.sin(th) * 7 - dp / 260, s + 11, 3);
      h += (g - 0.4) * 26 * suave(760, 260, dp) * suave(P.crater.radio + 10, P.crater.radio + 70, dp);
    }
    return h * w;
  };

  return {
    semilla: s,
    detalle,
    atenuacion,
    altura: (x, z) => {
      const h = alturaBase(x, z) + detalle(x, z);
      // Junto al Lago Espejo la orilla nunca baja del nivel del agua (sin charcos falsos tras la orilla). Continuo:
      // en la línea de orilla el suelo ya está al nivel del agua.
      const dl = Math.hypot(x - LAGO.x, z - LAGO.z);
      if (dl < LAGO.radio + 130 && h < LAGO.nivel + 0.35) {
        const da = distanciaAgua(x, z);
        if (da > 0) return Math.max(h, LAGO.nivel + 0.35 * suave(0, 6, da));
      }
      return h;
    },
    bioma: (x, z): IdBioma => biomaEn(x, z),
    region: (x, z) => regionEn(x, z),
    agua: (x, z) => aguaEn(x, z),
  };
}
