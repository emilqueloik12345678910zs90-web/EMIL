// Cielo degradado, sol direccional con una sombra que sigue al jugador, luz ambiental y niebla.
// El color cambia con la hora del reloj de juego.
import * as THREE from 'three';
import type { GameModule, Services } from '../core/modules';
import type { QualityManager } from '../core/quality';

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const frag = /* glsl */ `
uniform vec3 uCenit;
uniform vec3 uHorizonte;
uniform vec3 uSolDir;
uniform vec3 uSolColor;
varying vec3 vDir;
void main() {
  float h = clamp(vDir.y, -0.2, 1.0);
  vec3 c = mix(uHorizonte, uCenit, pow(max(h, 0.0), 0.55));
  float s = max(dot(normalize(vDir), uSolDir), 0.0);
  c += uSolColor * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.25);
  gl_FragColor = vec4(c, 1.0);
}`;

interface Clave {
  h: number;
  cenit: number;
  horizonte: number;
  sol: number;
  intensidad: number;
  ambiente: number;
}

// Colores por hora del día (se interpolan).
const CLAVES: Clave[] = [
  { h: 0, cenit: 0x0b1226, horizonte: 0x1d2640, sol: 0x8090c0, intensidad: 0.15, ambiente: 0.25 },
  { h: 5.5, cenit: 0x24304f, horizonte: 0xc98a6a, sol: 0xffb070, intensidad: 0.5, ambiente: 0.35 },
  { h: 8, cenit: 0x4a7fc0, horizonte: 0xcfe0ea, sol: 0xfff1d6, intensidad: 2.6, ambiente: 0.6 },
  { h: 13, cenit: 0x3f78c4, horizonte: 0xd6e6f0, sol: 0xfffaf0, intensidad: 3.0, ambiente: 0.7 },
  { h: 18, cenit: 0x4a6aa8, horizonte: 0xf0b080, sol: 0xffc080, intensidad: 2.0, ambiente: 0.55 },
  { h: 20, cenit: 0x1e2850, horizonte: 0x8a5a60, sol: 0xff8a60, intensidad: 0.5, ambiente: 0.35 },
  { h: 24, cenit: 0x0b1226, horizonte: 0x1d2640, sol: 0x8090c0, intensidad: 0.15, ambiente: 0.25 },
];

export interface Cielo extends GameModule {
  sol: THREE.DirectionalLight;
  /** Punto que debe seguir la sombra (posición del jugador). */
  objetivo: THREE.Vector3;
}

export function crearCielo(scene: THREE.Scene, quality: QualityManager): Cielo {
  const objetivo = new THREE.Vector3();
  const sol = new THREE.DirectionalLight(0xffffff, 2.5);
  const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a4a30, 0.6);
  const uniforms = {
    uCenit: { value: new THREE.Color() },
    uHorizonte: { value: new THREE.Color() },
    uSolDir: { value: new THREE.Vector3(0, 1, 0) },
    uSolColor: { value: new THREE.Color() },
  };
  const domo = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, side: THREE.BackSide, depthWrite: false }),
  );
  domo.frustumCulled = false;
  domo.renderOrder = -1;
  const niebla = new THREE.Fog(0xcfe0ea, 40, 200);
  const LUNA = new THREE.Vector3(-0.3, 0.9, 0.3).normalize();
  const tmpA = new THREE.Color();
  const tmpB = new THREE.Color();
  let s: Services;

  const aplicarSombras = (): void => {
    const a = quality.ajustes;
    sol.castShadow = a.sombras;
    if (sol.shadow.mapSize.x !== a.tamanoSombra) {
      sol.shadow.mapSize.set(a.tamanoSombra, a.tamanoSombra);
      sol.shadow.map?.dispose();
      sol.shadow.map = null;
    }
    niebla.far = a.distanciaVision;
    niebla.near = a.distanciaVision * 0.25;
  };

  return {
    id: 'sky',
    esencial: true,
    sol,
    objetivo,
    init(serv) {
      s = serv;
      const cam = sol.shadow.camera;
      cam.left = -30;
      cam.right = 30;
      cam.top = 30;
      cam.bottom = -30;
      cam.near = 1;
      cam.far = 160;
      sol.shadow.bias = -0.0005;
      sol.shadow.normalBias = 0.04;
      scene.add(sol, sol.target, hemi, domo);
      scene.fog = niebla;
      aplicarSombras();
      s.bus.on('calidadCambiada', aplicarSombras);
    },
    render() {
      const h = s.clock.hora;
      let i = 0;
      while (i < CLAVES.length - 2 && CLAVES[i + 1]!.h <= h) i++;
      const a = CLAVES[i]!;
      const b = CLAVES[i + 1]!;
      const t = (h - a.h) / (b.h - a.h);
      uniforms.uCenit.value.copy(tmpA.setHex(a.cenit)).lerp(tmpB.setHex(b.cenit), t);
      uniforms.uHorizonte.value.copy(tmpA.setHex(a.horizonte)).lerp(tmpB.setHex(b.horizonte), t);
      sol.color.copy(tmpA.setHex(a.sol)).lerp(tmpB.setHex(b.sol), t);
      uniforms.uSolColor.value.copy(sol.color);
      sol.intensity = THREE.MathUtils.lerp(a.intensidad, b.intensidad, t);
      hemi.intensity = THREE.MathUtils.lerp(a.ambiente, b.ambiente, t);
      niebla.color.copy(uniforms.uHorizonte.value);

      // Recorrido del sol: sale por el este a las 6 y se pone por el oeste a las 18.
      const ang = ((h - 6) / 12) * Math.PI;
      const dir = uniforms.uSolDir.value.set(Math.cos(ang), Math.max(Math.sin(ang), -0.3), 0.35).normalize();
      // De noche la luz principal es la luna, desde arriba.
      const luz = dir.y > 0.05 ? dir : LUNA;
      sol.position.copy(objetivo).addScaledVector(luz, 80);
      sol.target.position.copy(objetivo);
      domo.position.copy(objetivo);
    },
    dispose() {
      scene.remove(sol, sol.target, hemi, domo);
      domo.geometry.dispose();
      (domo.material as THREE.Material).dispose();
    },
  };
}
