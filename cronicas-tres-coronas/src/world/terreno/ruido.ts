// Ruido determinista con semilla (puro: sin three, sin DOM, sin Math.random). Lo usan las alturas, los pesos del
// suelo y la colocación de vegetación. Misma semilla → mismo mundo en todos los dispositivos.

/** Hash entero 2D → [0, 1). */
export function hash2(i: number, j: number, semilla: number): number {
  let h = (Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(semilla | 0, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

/** Hash 3D (celda + índice) → [0, 1). */
export function hash3(i: number, j: number, k: number, semilla: number): number {
  return hash2(i, Math.imul(j | 0, 0x3c6ef372) ^ (k | 0), semilla);
}

const quintica = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Ruido de valor 2D suave en [0, 1) (interpolación quíntica: continuo en valor y derivada). */
export function valor2(x: number, z: number, semilla: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const tx = quintica(x - xi);
  const tz = quintica(z - zi);
  const a = hash2(xi, zi, semilla);
  const b = hash2(xi + 1, zi, semilla);
  const c = hash2(xi, zi + 1, semilla);
  const d = hash2(xi + 1, zi + 1, semilla);
  const ab = a + (b - a) * tx;
  const cd = c + (d - c) * tx;
  return ab + (cd - ab) * tz;
}

/** fBm centrado en 0 (≈ −1..1) con `octavas` capas. */
export function fbm(x: number, z: number, semilla: number, octavas: number): number {
  let suma = 0;
  let amp = 1;
  let norma = 0;
  let f = 1;
  for (let o = 0; o < octavas; o++) {
    // Giro de ~37° por octava para que las capas no se alineen con la rejilla.
    const rx = x * f * 0.8 - z * f * 0.6;
    const rz = x * f * 0.6 + z * f * 0.8;
    suma += amp * (valor2(rx + o * 17.3, rz - o * 9.1, semilla + o * 131) * 2 - 1);
    norma += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return suma / norma;
}

/** Ruido de crestas (≈ 0..1): picos afilados para laderas rocosas y barrancos. */
export function crestas(x: number, z: number, semilla: number, octavas: number): number {
  let suma = 0;
  let amp = 1;
  let norma = 0;
  let f = 1;
  for (let o = 0; o < octavas; o++) {
    const n = 1 - Math.abs(valor2(x * f + o * 5.7, z * f - o * 3.3, semilla + 977 + o * 71) * 2 - 1);
    suma += amp * n * n;
    norma += amp;
    amp *= 0.5;
    f *= 2.1;
  }
  return suma / norma;
}

/** smoothstep de a a b. */
export function suave(a: number, b: number, v: number): number {
  if (b === a) return v < a ? 0 : 1;
  let t = (v - a) / (b - a);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}
