// Cielo, sol/luna, ambiente, niebla y sombra del mundo abierto (entrega 2).
//
// Lee la tabla de luz de la Biblia (src/content/luz.ts) cada fotograma: hora del reloj + ajuste de la región en la que
// está el jugador + clima. Región y clima cambian con transición suave (eventos `regionCambiada` y `climaCambiado`).
//
// Se conserva lo de la 1b:
// - Luz de relleno que sigue al jugador desde el lado de la cámara: PointLight SIEMPRE en la escena (intensidad 0 de
//   día) para no recompilar los materiales al anochecer.
// - Noche azulada y legible: luna clara, ambiente alto; nunca negro sobre negro.
//
// Nuevo:
// - Niebla en dos tramos (ver `instalarNieblaLejana`): cierra rápido hasta la distancia de visión de la calidad y
//   luego sube despacio, para que el Pico Ceniciento (a ~1,5 km) se vea como silueta en el horizonte.
// - Cielo con degradado horizonte → cénit, bruma en el horizonte, disco del sol y de la luna, y estrellas.
// - Sombra de una cascada (~70 m de lado) que sigue al jugador, ajustada a la rejilla de texels (sin parpadeo).
// - Brillo rojo del Pico de noche: `pico.color` × `pico.intensidad` (contrato para el terreno, ver más abajo).
// - Luz de borde (rim) barata para personajes: `aplicarLuzBorde(raiz)`.
import * as THREE from 'three';
import {
  AJUSTE_NEUTRO,
  COLOR_PICO,
  FACTOR_DESPEJADO,
  INTENSIDAD_PICO,
  ajusteDeRegion,
  calcularLuz,
  crearEstadoLuz,
  factorDeClima,
  mezclarAjuste,
  mezclarClima,
  type AjusteRegion,
  type EstadoLuz,
  type FactorClima,
  type Rgb,
} from '../content/luz';
import type { GameModule, Services } from '../core/modules';
import type { Clima } from '../core/mundo';
import type { QualityManager } from '../core/quality';

// ---------------------------------------------------------------------------------------------------------------
// Niebla lejana

/** Parte de la niebla que se alcanza a la distancia de visión (fogFar). */
export const NIEBLA_CERCA = 0.6;
/** Parte extra que se suma despacio entre fogFar y fogFar × NIEBLA_LEJOS_MULT. Máximo total = 0,6 + 0,2 = 0,8. */
export const NIEBLA_COLA = 0.2;
export const NIEBLA_LEJOS_MULT = 8;

let nieblaInstalada = false;
/**
 * Cambia la niebla lineal de Three (global, una vez) por una curva en dos tramos: `NIEBLA_CERCA` entre fogNear y
 * fogFar (lo que tapa la aparición de objetos por streaming) y una cola lenta hasta fogFar × 8 que nunca llega a
 * tapar del todo: las montañas del borde y el Pico se leen como silueta atmosférica. La niebla exponencial (FogExp2)
 * no se toca.
 */
export function instalarNieblaLejana(): void {
  if (nieblaInstalada) return;
  nieblaInstalada = true;
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );',
    `float fogFactor = ${NIEBLA_CERCA.toFixed(3)} * smoothstep( fogNear, fogFar, vFogDepth )
			+ ${NIEBLA_COLA.toFixed(3)} * smoothstep( fogFar, fogFar * ${NIEBLA_LEJOS_MULT.toFixed(1)}, vFogDepth );`,
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Compensación del tonemapping ACES
//
// El renderer (y el ToneMappingEffect del bloom) aplican ACES, que desatura y oscurece: el cielo #F4A15A de la Biblia
// salía rosado y pálido. Para que cielo y niebla se vean en pantalla con el color exacto de la tabla, se les aplica la
// inversa de ACES (la misma fórmula de three) antes de pasarlos a la GPU. Supone toneMappingExposure = 1.

const M_ENTRADA_INV = new THREE.Matrix3()
  .set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777)
  .invert();
const M_SALIDA_INV = new THREE.Matrix3()
  .set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602)
  .invert();
const vAces = new THREE.Vector3();

/** Inversa de RRTAndODTFit (resuelve la cuadrática); limita a 0,97 para no irse a infinito. */
function ajusteInverso(y: number): number {
  const v = Math.min(0.97, Math.max(0, y));
  const a = 1 - 0.983729 * v;
  const b = 0.0245786 - 0.432951 * v;
  const c = -0.000090537 - 0.238081 * v;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

/** Convierte un color lineal «como quiero verlo en pantalla» en el que, tras ACES, da ese color. En el sitio. */
export function compensarAces(c: THREE.Color): THREE.Color {
  vAces.set(c.r, c.g, c.b).applyMatrix3(M_SALIDA_INV);
  vAces.set(ajusteInverso(vAces.x), ajusteInverso(vAces.y), ajusteInverso(vAces.z)).applyMatrix3(M_ENTRADA_INV).multiplyScalar(0.6);
  return c.setRGB(Math.max(0, vAces.x), Math.max(0, vAces.y), Math.max(0, vAces.z));
}

// ---------------------------------------------------------------------------------------------------------------
// Cúpula del cielo

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const frag = /* glsl */ `
uniform vec3 uCenit;
uniform vec3 uHorizonte;
uniform vec3 uNiebla;
uniform vec3 uSolDir;
uniform vec3 uSolColor;
uniform vec3 uLunaDir;
uniform float uLuna;
uniform float uDisco;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = mix(uHorizonte, uCenit, pow(clamp(h, 0.0, 1.0), 0.5));
  // Bruma junto al horizonte (del color de la niebla, para que el terreno lejano se funda con el cielo).
  c = mix(c, uNiebla, (1.0 - smoothstep(0.0, 0.16, h)) * 0.65);
  if (h < 0.0) c = mix(uNiebla, uNiebla * 0.85, clamp(-h * 3.0, 0.0, 1.0));
  // Sol: disco + halo; se esconde bajo el horizonte.
  float s = max(dot(d, uSolDir), 0.0);
  float sobre = smoothstep(-0.04, 0.02, uSolDir.y);
  c += uSolColor * (smoothstep(0.99935, 0.99965, s) * 5.0 * uDisco + pow(s, 10.0) * 0.28 * (0.35 + 0.65 * uDisco)) * sobre;
  // Luna y estrellas (de noche).
  float l = max(dot(d, uLunaDir), 0.0);
  c += vec3(0.86, 0.91, 1.0) * (smoothstep(0.99955, 0.9998, l) * 2.2 + pow(l, 60.0) * 0.1) * uLuna * uDisco;
  vec3 celda = floor(d * 260.0);
  float n = fract(sin(dot(celda, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  c += vec3(step(0.9975, n) * 0.7) * uLuna * uDisco * smoothstep(0.02, 0.3, h);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---------------------------------------------------------------------------------------------------------------
// Luz de borde

/** Uniformes compartidos de la luz de borde (los actualiza el cielo cada fotograma). */
export const luzBorde = {
  uBordeColor: { value: new THREE.Color(0xc8d6ff) },
  uBordeFuerza: { value: 0.3 },
};

/**
 * Añade luz de borde (fresnel) a los MeshStandardMaterial de un personaje. Coste: un `pow` por píxel del personaje,
 * sin luces nuevas. Todos los materiales parcheados comparten programa (misma clave). Idempotente.
 */
export function aplicarLuzBorde(raiz: THREE.Object3D): void {
  raiz.traverse((o) => {
    const malla = o as THREE.Mesh;
    if (!malla.isMesh) return;
    const mats = Array.isArray(malla.material) ? malla.material : [malla.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial || std.userData.luzBorde) continue;
      std.userData.luzBorde = true;
      const previo = std.onBeforeCompile.bind(std);
      std.onBeforeCompile = (sh, r) => {
        previo(sh, r);
        sh.uniforms.uBordeColor = luzBorde.uBordeColor;
        sh.uniforms.uBordeFuerza = luzBorde.uBordeFuerza;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uBordeColor;\nuniform float uBordeFuerza;')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
	{
		float fres = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
		totalEmissiveRadiance += uBordeColor * ( uBordeFuerza * fres * fres * fres );
	}`,
          );
      };
      const clave = std.customProgramCacheKey.bind(std);
      std.customProgramCacheKey = () => `${clave()}|borde`;
      std.needsUpdate = true;
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Niebla del Pico

/**
 * El Pico Ceniciento es la referencia visual del mapa: su material lleva menos niebla que el resto (`factor` × la
 * niebla normal), para que su silueta y su brillo rojo se vean también al atardecer, con la niebla dorada. Idempotente.
 */
export function aplicarNieblaPico(material: THREE.Material, factor = 0.5): void {
  if (material.userData.nieblaPico) return;
  material.userData.nieblaPico = true;
  const previo = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (sh, r) => {
    previo(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <fog_fragment>',
      THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix(', `fogFactor *= ${factor.toFixed(3)};\n\tgl_FragColor.rgb = mix(`),
    );
  };
  const clave = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${clave()}|nieblaPico${factor}`;
  material.needsUpdate = true;
}

// ---------------------------------------------------------------------------------------------------------------
// Módulo

/** Lado del área de sombra alrededor del jugador (m). */
export const LADO_SOMBRA = 70;

/**
 * Contrato del brillo del Pico Ceniciento para el terreno: cada fotograma,
 * `material.emissive.copy(cielo.pico.color); material.emissiveIntensity = cielo.pico.intensidad;`
 * con un `emissiveMap` (o color de vértice) que marque solo cráter y ríos de lava. `pico.brillo` es el valor 0..1.
 * La intensidad pasa de 1 con brillo ≥ 0,35, así que el bloom la recoge (umbral de luminancia 1).
 */
export interface BrilloPico {
  readonly color: THREE.Color;
  /** Intensidad emisiva sugerida (= brillo × INTENSIDAD_PICO). */
  intensidad: number;
  /** 0..1 (0 de día, 1 de noche; mínimo de la región: en la Marca nunca baja de 0,3). */
  brillo: number;
}

export interface Cielo extends GameModule {
  sol: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  relleno: THREE.PointLight;
  /** Punto que debe seguir la sombra (posición del jugador). */
  objetivo: THREE.Vector3;
  /** Luz calculada del fotograma (colores sRGB 0..1); solo lectura. */
  readonly luz: Readonly<EstadoLuz>;
  /** Brillo del Pico Ceniciento (ver contrato arriba). */
  readonly pico: BrilloPico;
  /** Cambia la región de luz con transición (o al instante). Ids desconocidos = Valle. */
  fijarRegion(region: string, inmediato?: boolean): void;
  /** Cambia el clima con transición (o al instante). `intensidad` 0..1. */
  fijarClima(clima: Clima, intensidad?: number, inmediato?: boolean): void;
  readonly region: string;
  readonly clima: Clima;
  /** Fuerza la hora (bancos y capturas); null = la del reloj. */
  horaFija: number | null;
}

/** Segundos de transición (constante de tiempo) para región y clima. */
const TAU_REGION = 1.2;
const TAU_CLIMA = 2.5;
/** Componente vertical mínima de la dirección de la luz principal. */
const ELEVACION_MIN_LUZ = 0.45;

export function crearCielo(scene: THREE.Scene, quality: QualityManager, camara?: () => THREE.Camera | null | undefined): Cielo {
  instalarNieblaLejana();
  const objetivo = new THREE.Vector3();
  const sol = new THREE.DirectionalLight(0xffffff, 2.5);
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a4a30, 0.6);
  // Relleno nocturno: puntual, corto alcance, sin sombras; de día queda a 0 (siempre presente: encender y apagar
  // luces obliga a recompilar los materiales).
  const relleno = new THREE.PointLight(0xc8d6ff, 0, 12, 1.2);
  const uniforms = {
    uCenit: { value: new THREE.Color() },
    uHorizonte: { value: new THREE.Color() },
    uNiebla: { value: new THREE.Color() },
    uSolDir: { value: new THREE.Vector3(0, 1, 0) },
    uSolColor: { value: new THREE.Color() },
    uLunaDir: { value: new THREE.Vector3() },
    uLuna: { value: 0 },
    uDisco: { value: 1 },
  };
  const domo = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  domo.frustumCulled = false;
  domo.renderOrder = -1;
  const niebla = new THREE.Fog(0xcfe0ea, 40, 200);
  // Luna algo baja (≈ 33°) al oeste-sur: se ve en el cielo con la cámara en tercera persona y da sombras con forma.
  const LUNA = new THREE.Vector3(-0.5, 0.55, 0.65).normalize();
  uniforms.uLunaDir.value.copy(LUNA);
  const RELLENO_COLOR = new THREE.Color(0xc8d6ff);

  // Estado de transición.
  const luz = crearEstadoLuz();
  const ajuste: AjusteRegion = { ...AJUSTE_NEUTRO };
  let ajusteDestino: Readonly<AjusteRegion> = AJUSTE_NEUTRO;
  const factor: FactorClima = { ...FACTOR_DESPEJADO };
  let factorDestino: Readonly<FactorClima> = FACTOR_DESPEJADO;
  let intensidadClima = 1;
  let intensidadDestino = 1;
  let regionActual = 'valle';
  let climaActual: Clima = 'despejado';

  const pico: BrilloPico = { color: new THREE.Color(COLOR_PICO), intensidad: 0, brillo: 0 };

  // Temporales (sin `new` por fotograma).
  const hacia = new THREE.Vector3();
  const dirSol = new THREE.Vector3();
  const dirLuz = new THREE.Vector3();
  const derecha = new THREE.Vector3();
  const arriba = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const ARRIBA = new THREE.Vector3(0, 1, 0);
  let s: Services | null = null;
  let ultimo = performance.now();
  const desuscribir: (() => void)[] = [];

  const aRgb = (c: THREE.Color, v: Rgb): THREE.Color => c.setRGB(v.r, v.g, v.b, THREE.SRGBColorSpace);

  const aplicarSombras = (): void => {
    const a = quality.ajustes;
    sol.castShadow = a.sombras;
    if (sol.shadow.mapSize.x !== a.tamanoSombra) {
      sol.shadow.mapSize.set(a.tamanoSombra, a.tamanoSombra);
      sol.shadow.map?.dispose();
      sol.shadow.map = null;
    }
  };

  const cielo: Cielo = {
    id: 'sky',
    esencial: true,
    sol,
    hemi,
    relleno,
    objetivo,
    luz,
    pico,
    horaFija: null,
    get region() {
      return regionActual;
    },
    get clima() {
      return climaActual;
    },
    fijarRegion(region, inmediato = false) {
      regionActual = region;
      ajusteDestino = ajusteDeRegion(region);
      if (inmediato) Object.assign(ajuste, ajusteDestino);
    },
    fijarClima(clima, intensidad = 1, inmediato = false) {
      climaActual = clima;
      factorDestino = factorDeClima(clima);
      intensidadDestino = Math.min(1, Math.max(0, intensidad));
      if (inmediato) {
        Object.assign(factor, factorDestino);
        intensidadClima = intensidadDestino;
      }
    },
    init(serv) {
      s = serv;
      const cam = sol.shadow.camera;
      const m = LADO_SOMBRA / 2;
      cam.left = -m;
      cam.right = m;
      cam.top = m;
      cam.bottom = -m;
      cam.near = 1;
      cam.far = 220;
      sol.shadow.bias = -0.0005;
      sol.shadow.normalBias = 0.04;
      scene.add(sol, sol.target, hemi, domo, relleno);
      scene.fog = niebla;
      aplicarSombras();
      desuscribir.push(
        serv.bus.on('calidadCambiada', aplicarSombras),
        serv.bus.on('regionCambiada', (e) => cielo.fijarRegion(e.region)),
        serv.bus.on('climaCambiado', (e) => cielo.fijarClima(e.clima as Clima, e.intensidad)),
      );
    },
    render(dt) {
      const ahora = performance.now();
      const paso = dt > 0 ? dt : Math.min(0.1, (ahora - ultimo) / 1000);
      ultimo = ahora;
      // Transiciones suaves hacia la región y el clima destino.
      mezclarAjuste(ajuste, ajusteDestino, 1 - Math.exp(-paso / TAU_REGION), ajuste);
      mezclarClima(factor, factorDestino, 1 - Math.exp(-paso / TAU_CLIMA), factor);
      intensidadClima += (intensidadDestino - intensidadClima) * (1 - Math.exp(-paso / TAU_CLIMA));

      const h = cielo.horaFija ?? s?.clock.hora ?? 12;
      calcularLuz(h, ajuste, factor, intensidadClima, luz);

      // Colores.
      compensarAces(aRgb(uniforms.uCenit.value, luz.cieloCenit));
      compensarAces(aRgb(uniforms.uHorizonte.value, luz.cieloHorizonte));
      compensarAces(aRgb(niebla.color, luz.niebla));
      uniforms.uNiebla.value.copy(niebla.color);
      aRgb(sol.color, luz.sol);
      uniforms.uSolColor.value.copy(sol.color);
      sol.intensity = luz.intensidadSol;
      // Con nubes, lluvia o niebla la sombra se difumina (sin cambiar de programa: solo un uniforme).
      sol.shadow.intensity = 0.4 + 0.6 * luz.disco;
      aRgb(hemi.color, luz.ambienteCielo);
      aRgb(hemi.groundColor, luz.ambienteSuelo);
      hemi.intensity = luz.intensidadAmbiente;
      uniforms.uLuna.value = luz.luna;
      uniforms.uDisco.value = luz.disco;

      // Niebla: distancia de visión de la calidad, cerrada según la densidad de la hora, región y clima.
      const vision = quality.ajustes.distanciaVision;
      const dens = Math.max(0.3, luz.densidadNiebla);
      niebla.far = vision / dens;
      niebla.near = (vision * 0.12) / dens;

      // Relleno sobre el jugador, desde el lado de la cámara, algo por encima del pecho.
      relleno.intensity = luz.relleno;
      relleno.color.copy(RELLENO_COLOR).lerp(sol.color, 0.25);
      const cam = camara?.();
      if (cam) hacia.set(cam.position.x - objetivo.x, 0, cam.position.z - objetivo.z);
      else hacia.set(0, 0, 1);
      if (hacia.lengthSq() < 1e-6) hacia.set(0, 0, 1);
      hacia.normalize();
      relleno.position.copy(objetivo).addScaledVector(hacia, 2.2).setY(objetivo.y + 2.4);

      // Luz de borde: tibia de día, azul de luna de noche.
      luzBorde.uBordeColor.value.copy(sol.color).lerp(RELLENO_COLOR, luz.luna);
      luzBorde.uBordeFuerza.value = luz.borde;

      // Pico Ceniciento.
      pico.brillo = luz.brilloPico;
      pico.intensidad = luz.brilloPico * INTENSIDAD_PICO;

      // Sol: sale por el este (+X) hacia las 6:30 y se pone por el oeste hacia las 19:30; elevación de la tabla.
      const ang = ((h - 6.5) / 13) * Math.PI;
      const e = THREE.MathUtils.degToRad(luz.elevacionSol);
      const cx = Math.cos(ang);
      const cz = 0.45;
      const lh = Math.hypot(cx, cz);
      dirSol.set((cx / lh) * Math.cos(e), Math.sin(e), (cz / lh) * Math.cos(e));
      uniforms.uSolDir.value.copy(dirSol);
      // Dirección de la luz: el sol (nunca rasante: como mínimo ≈ 27°, para que el suelo reciba luz al amanecer y al
      // atardecer; el disco del cielo sí baja hasta el horizonte) mezclado con la luna sin saltos.
      dirLuz.copy(dirSol);
      if (dirLuz.y < ELEVACION_MIN_LUZ) dirLuz.setY(ELEVACION_MIN_LUZ);
      dirLuz.normalize().lerp(LUNA, luz.luna).normalize();

      // Sombra centrada en el jugador y ajustada a la rejilla de texels de la luz (sin parpadeo al moverse).
      derecha.crossVectors(ARRIBA, dirLuz);
      if (derecha.lengthSq() < 1e-6) derecha.set(1, 0, 0);
      derecha.normalize();
      arriba.crossVectors(dirLuz, derecha);
      const texel = LADO_SOMBRA / sol.shadow.mapSize.x;
      const px = Math.round(objetivo.dot(derecha) / texel) * texel;
      const py = Math.round(objetivo.dot(arriba) / texel) * texel;
      const pz = objetivo.dot(dirLuz);
      centro.copy(derecha).multiplyScalar(px).addScaledVector(arriba, py).addScaledVector(dirLuz, pz);
      sol.target.position.copy(centro);
      sol.position.copy(centro).addScaledVector(dirLuz, 100);

      if (cam) domo.position.copy(cam.position);
      else domo.position.copy(objetivo);
    },
    dispose() {
      for (const d of desuscribir) d();
      scene.remove(sol, sol.target, hemi, domo, relleno);
      if (scene.fog === niebla) scene.fog = null;
      domo.geometry.dispose();
      (domo.material as THREE.Material).dispose();
    },
  };
  return cielo;
}
