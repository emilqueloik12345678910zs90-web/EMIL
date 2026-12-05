// Efectos visuales de combate (módulo 'vfx'): números de daño, chispas, ondas, proyectiles, estela del arma,
// anillo del objetivo fijado y aviso de ataque enemigo.
//
// Reglas de rendimiento (ENGINE_CONTRACT §6):
// - Todo se crea en init(): pools de tamaño fijo que NUNCA crecen; si se llenan, se recicla el más viejo.
// - render() no asigna memoria: vectores temporales del módulo, arrays tipados preasignados.
// - Materiales baratos (Basic/Points/Sprite o un ShaderMaterial mínimo), aditivos, depthWrite false.
// - Lo que no está vivo se oculta (visible = false) y no cuesta llamadas de dibujo.
//
// Números de daño: un único InstancedBufferGeometry de quads con un atlas de glifos (CanvasTexture) y un shader
// mínimo que los mantiene a tamaño de pantalla constante. Se eligió frente a elementos DOM porque:
//   1 llamada de dibujo para TODOS los números, cero asignaciones por fotograma (con DOM, cada style.transform
//   crea una cadena), y no hay que proyectar/escribir estilos ni forzar recomposición de la página.
//   El atlas se pinta a 64 px por glifo con contorno oscuro: se lee nítido a la altura de 20–35 px en pantalla.
import * as THREE from 'three';
import type { Services } from '../../core/modules';
import type { QualityManager } from '../../core/quality';
import { PoolFijo } from './pool';
import { ESTILOS_NUMERO, estadoNumero, textoNumero, type EstadoNumero, type EstiloNumero } from './numeros-logica';
import type { Efectos, TipoNumero } from './types';

export interface OpcionesEfectos {
  /** Posición actual de un actor por id (para efectos de eventos que no traen posición, como la esquiva). */
  posicionDe?: (id: string) => THREE.Vector3 | null;
}

export interface EstadisticasEfectos {
  numeros: number;
  chispas: number;
  ondas: number;
  proyectiles: number;
  estelas: number;
  /** Llamadas de dibujo que añaden ahora mismo los efectos. */
  llamadas: number;
}

export interface EfectosModulo extends Efectos {
  estadisticas(): EstadisticasEfectos;
}

// ---- Capacidades (fijas) ----
const MAX_NUMEROS = 24;
const GLIFOS_POR_NUMERO = 14;
const MAX_CHISPAS = 320;
const MAX_ONDAS = 8;
const MAX_PROYECTILES = 8;
const MAX_ESTELAS = 3;
const SEGMENTOS_ESTELA = 20;
const MAX_MARCAS = 4;
const MAX_DESTELLOS = 6;

const VIDA_ESTELA = 0.2;
const ANCHO_ESTELA = 0.16;
const LEJOS = -1e4;

// ---- Atlas de glifos ----
const CARACTERES =
  '0123456789+-!¡?.,:%ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzáéíóúñÁÉÍÓÚÑ';
const CELDA = 64;
const ATLAS_W = 1024;
const ATLAS_H = 512;
const COLUMNAS = ATLAS_W / CELDA;

interface Glifo {
  u0: number;
  v0: number;
  du: number;
  /** Avance en «em» (1 = alto de celda). */
  avance: number;
}

function crearAtlas(): { textura: THREE.CanvasTexture; glifos: Map<string, Glifo> } {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_W;
  canvas.height = ATLAS_H;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `700 ${Math.round(CELDA * 0.74)}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(20,14,8,0.95)';
  ctx.fillStyle = '#ffffff';
  const glifos = new Map<string, Glifo>();
  let i = 0;
  for (const c of CARACTERES) {
    const col = i % COLUMNAS;
    const fila = Math.floor(i / COLUMNAS);
    const cx = col * CELDA + CELDA / 2;
    const cy = fila * CELDA + CELDA / 2 + 2;
    ctx.strokeText(c, cx, cy);
    ctx.fillText(c, cx, cy);
    const ancho = Math.min(CELDA, ctx.measureText(c).width + 8);
    glifos.set(c, {
      u0: (cx - ancho / 2) / ATLAS_W,
      // CanvasTexture voltea en Y: la fila 0 del lienzo está arriba (v = 1).
      v0: 1 - ((fila + 1) * CELDA) / ATLAS_H,
      du: ancho / ATLAS_W,
      avance: ancho / CELDA,
    });
    i++;
  }
  const textura = new THREE.CanvasTexture(canvas);
  textura.generateMipmaps = true;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.magFilter = THREE.LinearFilter;
  return { textura, glifos };
}

/** Disco suave (chispas, halos, destellos). */
function texturaDisco(tam = 64): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const g = c.getContext('2d')!;
  const r = tam / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, tam, tam);
  return new THREE.CanvasTexture(c);
}

/** Anillo con borde brillante y caída suave (ondas, objetivo fijado). */
function texturaAnillo(tam = 128, grosor = 0.12): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const g = c.getContext('2d')!;
  const r = tam / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(Math.max(0, 0.9 - grosor * 3), 'rgba(255,255,255,0.05)');
  grad.addColorStop(0.9 - grosor, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.9, 'rgba(255,255,255,1)');
  grad.addColorStop(0.97, 'rgba(255,255,255,0.3)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, tam, tam);
  return new THREE.CanvasTexture(c);
}

/** Marcador de aviso: rombo brasa con «!». */
function texturaAviso(tam = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const g = c.getContext('2d')!;
  const m = tam / 2;
  const glow = g.createRadialGradient(m, m, 0, m, m, m);
  glow.addColorStop(0, 'rgba(255,120,40,0.55)');
  glow.addColorStop(1, 'rgba(255,60,20,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, tam, tam);
  g.beginPath();
  g.moveTo(m, m - 36);
  g.lineTo(m + 26, m);
  g.lineTo(m, m + 36);
  g.lineTo(m - 26, m);
  g.closePath();
  g.fillStyle = '#c0401f';
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = '#ffd27a';
  g.stroke();
  g.fillStyle = '#fff4d6';
  g.font = '700 44px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', m, m + 2);
  return new THREE.CanvasTexture(c);
}

const VERT_NUMEROS = /* glsl */ `
attribute vec4 iCentro; // xyz mundo, w = tamaño (fracción de media pantalla)
attribute vec4 iGlifo;  // u0, v0, du, desplazamiento x (em)
attribute vec4 iColor;  // rgb, alpha
uniform float uDv;
uniform float uAspectoAtlas; // ATLAS_W / CELDA
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vColor = iColor;
  if (iColor.a <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(iCentro.xyz, 1.0);
  float ancho = iGlifo.z * uAspectoAtlas;
  vec2 off = vec2(position.x * ancho + iGlifo.w, position.y) * iCentro.w;
  // Tamaño constante en pantalla: desplazamiento en espacio de recorte × w; corrige el aspecto con la proyección.
  clip.x += off.x * (projectionMatrix[0][0] / projectionMatrix[1][1]) * clip.w;
  clip.y += off.y * clip.w;
  gl_Position = clip;
  vUv = vec2(iGlifo.x + (position.x + 0.5) * iGlifo.z, iGlifo.y + (position.y + 0.5) * uDv);
}`;

const FRAG_NUMEROS = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  gl_FragColor = vec4(t.rgb * vColor.rgb, t.a * vColor.a);
}`;

interface Numero {
  edad: number;
  estilo: EstiloNumero;
  base: THREE.Vector3;
  nGlifos: number;
  r: number;
  g: number;
  b: number;
}

interface Onda {
  malla: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  edad: number;
  duracion: number;
  r0: number;
  r1: number;
  /** 'aviso': se cierra y se enciende hasta el golpe. */
  aviso: boolean;
}

type TipoProyectil = 'fuego' | 'flecha' | 'magia';

interface Proyectil {
  grupo: THREE.Group;
  nucleo: THREE.Mesh;
  flecha: THREE.Mesh;
  halo: THREE.Sprite;
  tipo: TipoProyectil;
  desde: THREE.Vector3;
  hasta: THREE.Vector3;
  t: number;
  duracion: number;
  arco: number;
  alLlegar: (() => void) | null;
}

interface Estela {
  id: string;
  malla: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  puntos: Float32Array;
  tiempos: Float32Array;
  /** Índice de la muestra más nueva en el anillo. */
  cabeza: number;
  n: number;
  activa: boolean;
  color: THREE.Color;
}

interface Marca {
  sprite: THREE.Sprite;
  edad: number;
  duracion: number;
}

interface Destello {
  sprite: THREE.Sprite;
  edad: number;
  duracion: number;
  tam: number;
}

export function crearEfectos(
  scene: THREE.Scene,
  camara: () => THREE.Camera,
  quality: QualityManager,
  opciones: OpcionesEfectos = {},
): EfectosModulo {
  const raiz = new THREE.Group();
  raiz.name = 'vfx';
  const quitar: (() => void)[] = [];
  const desechables: { dispose(): void }[] = [];

  // Temporales (nunca se crean en render).
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const tmp3 = new THREE.Vector3();
  const colTmp = new THREE.Color();
  const estadoTmp: EstadoNumero = { alpha: 0, altura: 0, escala: 1, caducado: false };

  let tiempo = 0;
  let baja = quality.nivel === 'low';

  // ---- Estado que se rellena en init ----
  let glifos = new Map<string, Glifo>();
  let numeros: PoolFijo<Numero>;
  let numerosMalla: THREE.Mesh;
  let attrCentro: THREE.InstancedBufferAttribute;
  let attrGlifo: THREE.InstancedBufferAttribute;
  let attrColor: THREE.InstancedBufferAttribute;

  let chispasPuntos: THREE.Points;
  const chPos = new Float32Array(MAX_CHISPAS * 3);
  const chCol = new Float32Array(MAX_CHISPAS * 3);
  const chVel = new Float32Array(MAX_CHISPAS * 3);
  const chBase = new Float32Array(MAX_CHISPAS * 3);
  const chEdad = new Float32Array(MAX_CHISPAS);
  const chVida = new Float32Array(MAX_CHISPAS);
  let chCursor = 0;
  let chVivas = 0;
  let attrChPos: THREE.BufferAttribute;
  let attrChCol: THREE.BufferAttribute;

  let ondas: PoolFijo<Onda>;
  let proyectiles: PoolFijo<Proyectil>;
  let estelas: PoolFijo<Estela>;
  let marcas: PoolFijo<Marca>;
  let destellos: PoolFijo<Destello>;
  let anillo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  let objetivo: THREE.Vector3 | null = null;

  const limiteChispas = (): number => (baja ? MAX_CHISPAS / 2 : MAX_CHISPAS);

  // ---------------------------------------------------------------------------------------------
  // Números
  // ---------------------------------------------------------------------------------------------
  function initNumeros(): void {
    const atlas = crearAtlas();
    glifos = atlas.glifos;
    const total = MAX_NUMEROS * GLIFOS_POR_NUMERO;
    const plano = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = plano.index;
    geo.setAttribute('position', plano.getAttribute('position'));
    attrCentro = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    attrGlifo = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    attrColor = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
    attrCentro.setUsage(THREE.DynamicDrawUsage);
    attrColor.setUsage(THREE.DynamicDrawUsage);
    attrGlifo.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iCentro', attrCentro);
    geo.setAttribute('iGlifo', attrGlifo);
    geo.setAttribute('iColor', attrColor);
    geo.instanceCount = total;
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT_NUMEROS,
      fragmentShader: FRAG_NUMEROS,
      uniforms: {
        uAtlas: { value: atlas.textura },
        uDv: { value: CELDA / ATLAS_H },
        uAspectoAtlas: { value: ATLAS_W / CELDA },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    numerosMalla = new THREE.Mesh(geo, mat);
    numerosMalla.frustumCulled = false;
    numerosMalla.renderOrder = 1000;
    numerosMalla.visible = false;
    raiz.add(numerosMalla);
    desechables.push(geo, mat, atlas.textura, plano);
    numeros = new PoolFijo<Numero>(MAX_NUMEROS, () => ({
      edad: 0,
      estilo: ESTILOS_NUMERO.dano,
      base: new THREE.Vector3(),
      nGlifos: 0,
      r: 1,
      g: 1,
      b: 1,
    }));
  }

  function lanzarNumero(pos: THREE.Vector3, valor: number | string, tipo: TipoNumero): void {
    const i = numeros.adquirir();
    const n = numeros.items[i]!;
    const estilo = ESTILOS_NUMERO[tipo];
    n.edad = 0;
    n.estilo = estilo;
    // Apilado: si hay números recientes cerca, este nace más arriba y alternando de lado (no se tapan).
    let recientes = 0;
    for (let j = 0; j < MAX_NUMEROS; j++) {
      if (j === i || !numeros.activo(j)) continue;
      const otro = numeros.items[j]!;
      if (otro.edad < 0.45 && otro.base.distanceToSquared(pos) < 4) recientes++;
    }
    const lado = recientes % 2 === 0 ? 1 : -1;
    n.base.set(
      pos.x + (Math.random() - 0.5) * 0.3 + (recientes > 0 ? lado * 0.22 : 0),
      pos.y + 0.15 + Math.random() * 0.1 + recientes * 0.34,
      pos.z + (Math.random() - 0.5) * 0.3,
    );
    colTmp.setHex(estilo.color, THREE.NoColorSpace);
    n.r = colTmp.r;
    n.g = colTmp.g;
    n.b = colTmp.b;
    // Maquetación: centrada, con un poco de apretado entre glifos.
    const texto = textoNumero(valor, tipo);
    const apretado = 0.86;
    let ancho = 0;
    let cuenta = 0;
    for (const c of texto) {
      if (cuenta >= GLIFOS_POR_NUMERO) break;
      const g = glifos.get(c);
      ancho += g ? g.avance * apretado : 0.32;
      cuenta++;
    }
    let x = -ancho / 2;
    let k = 0;
    const g0 = i * GLIFOS_POR_NUMERO;
    const ag = attrGlifo.array as Float32Array;
    const ac = attrColor.array as Float32Array;
    cuenta = 0;
    for (const c of texto) {
      if (cuenta >= GLIFOS_POR_NUMERO) break;
      cuenta++;
      const g = glifos.get(c);
      if (!g) {
        x += 0.32; // espacio o carácter sin glifo
        continue;
      }
      const avance = g.avance * apretado;
      const o = (g0 + k) * 4;
      ag[o] = g.u0;
      ag[o + 1] = g.v0;
      ag[o + 2] = g.du;
      ag[o + 3] = x + avance / 2;
      x += avance;
      k++;
    }
    n.nGlifos = k;
    // Los huecos sobrantes del número quedan transparentes.
    for (let j = k; j < GLIFOS_POR_NUMERO; j++) ac[(g0 + j) * 4 + 3] = 0;
    attrGlifo.needsUpdate = true;
  }

  function renderNumeros(dt: number): void {
    if (numeros.enUso === 0) {
      numerosMalla.visible = false;
      return;
    }
    numerosMalla.visible = true;
    const ac = attrCentro.array as Float32Array;
    const co = attrColor.array as Float32Array;
    for (let i = 0; i < MAX_NUMEROS; i++) {
      if (!numeros.activo(i)) continue;
      const n = numeros.items[i]!;
      n.edad += dt;
      const e = estadoNumero(n.edad, n.estilo, estadoTmp);
      const g0 = i * GLIFOS_POR_NUMERO;
      if (e.caducado) {
        for (let j = 0; j < GLIFOS_POR_NUMERO; j++) co[(g0 + j) * 4 + 3] = 0;
        numeros.liberar(i);
        continue;
      }
      const tam = n.estilo.tamano * e.escala;
      for (let j = 0; j < n.nGlifos; j++) {
        const o = (g0 + j) * 4;
        ac[o] = n.base.x;
        ac[o + 1] = n.base.y + e.altura;
        ac[o + 2] = n.base.z;
        ac[o + 3] = tam;
        co[o] = n.r;
        co[o + 1] = n.g;
        co[o + 2] = n.b;
        co[o + 3] = e.alpha;
      }
    }
    attrCentro.needsUpdate = true;
    attrColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------------------------
  // Chispas (un solo THREE.Points aditivo; el color se apaga hacia negro, que en aditivo es invisible)
  // ---------------------------------------------------------------------------------------------
  function initChispas(): void {
    for (let i = 0; i < MAX_CHISPAS; i++) chPos[i * 3 + 1] = LEJOS;
    const geo = new THREE.BufferGeometry();
    attrChPos = new THREE.BufferAttribute(chPos, 3);
    attrChCol = new THREE.BufferAttribute(chCol, 3);
    attrChPos.setUsage(THREE.DynamicDrawUsage);
    attrChCol.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attrChPos);
    geo.setAttribute('color', attrChCol);
    const tex = texturaDisco(32);
    const mat = new THREE.PointsMaterial({
      size: 0.17,
      map: tex,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    chispasPuntos = new THREE.Points(geo, mat);
    chispasPuntos.frustumCulled = false;
    chispasPuntos.visible = false;
    chispasPuntos.renderOrder = 10;
    raiz.add(chispasPuntos);
    desechables.push(geo, mat, tex);
  }

  function emitir(pos: THREE.Vector3, color: number, cantidad: number, velocidad: number, vidaMedia: number, arriba = 2.2): void {
    const limite = limiteChispas();
    colTmp.setHex(color);
    for (let k = 0; k < cantidad; k++) {
      if (chCursor >= limite) chCursor = 0;
      const i = chCursor++;
      const o = i * 3;
      chPos[o] = pos.x;
      chPos[o + 1] = pos.y;
      chPos[o + 2] = pos.z;
      // Dirección aleatoria en semiesfera, con sesgo hacia arriba.
      const a = Math.random() * Math.PI * 2;
      const y = Math.random() * 0.9 + 0.1;
      const r = Math.sqrt(1 - y * y);
      const v = velocidad * (0.45 + Math.random() * 0.75);
      chVel[o] = Math.cos(a) * r * v;
      chVel[o + 1] = y * v * 0.8 + arriba * Math.random();
      chVel[o + 2] = Math.sin(a) * r * v;
      const brillo = 0.75 + Math.random() * 0.5;
      chBase[o] = colTmp.r * brillo;
      chBase[o + 1] = colTmp.g * brillo;
      chBase[o + 2] = colTmp.b * brillo;
      chEdad[i] = 0;
      chVida[i] = vidaMedia * (0.6 + Math.random() * 0.8);
    }
    chispasPuntos.visible = true;
  }

  function renderChispas(dt: number): void {
    if (!chispasPuntos.visible) return;
    let vivas = 0;
    const g = 9.8 * dt;
    const freno = Math.max(0, 1 - 2.2 * dt);
    for (let i = 0; i < MAX_CHISPAS; i++) {
      const vida = chVida[i]!;
      if (vida <= 0) continue;
      const o = i * 3;
      const edad = chEdad[i]! + dt;
      if (edad >= vida) {
        chVida[i] = 0;
        chPos[o + 1] = LEJOS;
        chCol[o] = chCol[o + 1] = chCol[o + 2] = 0;
        continue;
      }
      chEdad[i] = edad;
      vivas++;
      chVel[o] = chVel[o]! * freno;
      chVel[o + 1] = chVel[o + 1]! * freno - g;
      chVel[o + 2] = chVel[o + 2]! * freno;
      chPos[o] = chPos[o]! + chVel[o]! * dt;
      chPos[o + 1] = Math.max(0.02, chPos[o + 1]! + chVel[o + 1]! * dt);
      chPos[o + 2] = chPos[o + 2]! + chVel[o + 2]! * dt;
      const f = 1 - edad / vida;
      const f2 = f * f;
      chCol[o] = chBase[o]! * f2;
      chCol[o + 1] = chBase[o + 1]! * f2;
      chCol[o + 2] = chBase[o + 2]! * f2;
    }
    chVivas = vivas;
    chispasPuntos.visible = vivas > 0;
    attrChPos.needsUpdate = true;
    attrChCol.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------------------------
  // Ondas en el suelo y aviso de ataque
  // ---------------------------------------------------------------------------------------------
  function initOndas(): void {
    const tex = texturaAnillo(128, 0.14);
    const geo = new THREE.PlaneGeometry(2, 2);
    geo.rotateX(-Math.PI / 2);
    desechables.push(tex, geo);
    ondas = new PoolFijo<Onda>(MAX_ONDAS, () => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      desechables.push(mat);
      const malla = new THREE.Mesh(geo, mat);
      malla.visible = false;
      malla.renderOrder = 5;
      raiz.add(malla);
      return { malla, edad: 0, duracion: 1, r0: 0, r1: 1, aviso: false };
    });
    // Anillo del objetivo fijado (fino, dorado).
    const texA = texturaAnillo(128, 0.06);
    const matA = new THREE.MeshBasicMaterial({
      map: texA,
      color: 0xd6b25e,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    anillo = new THREE.Mesh(geo, matA);
    anillo.visible = false;
    anillo.renderOrder = 5;
    raiz.add(anillo);
    desechables.push(texA, matA);
  }

  function lanzarOnda(pos: THREE.Vector3, r0: number, r1: number, color: number, duracion: number, aviso: boolean): void {
    const o = ondas.items[ondas.adquirir()]!;
    o.edad = 0;
    o.duracion = Math.max(0.05, duracion);
    o.r0 = r0;
    o.r1 = r1;
    o.aviso = aviso;
    o.malla.position.set(pos.x, Math.max(0, pos.y) + 0.04, pos.z);
    o.malla.material.color.setHex(color);
    o.malla.scale.setScalar(Math.max(0.01, r0));
    o.malla.visible = true;
  }

  function renderOndas(dt: number): void {
    for (let i = 0; i < MAX_ONDAS; i++) {
      if (!ondas.activo(i)) continue;
      const o = ondas.items[i]!;
      o.edad += dt;
      const t = o.edad / o.duracion;
      if (t >= 1) {
        o.malla.visible = false;
        ondas.liberar(i);
        continue;
      }
      if (o.aviso) {
        // Se cierra sobre el atacante y se enciende: cuando se cierra, llega el golpe.
        const r = o.r0 + (o.r1 - o.r0) * t;
        o.malla.scale.setScalar(r);
        o.malla.material.opacity = 0.35 + 0.65 * t * (0.75 + 0.25 * Math.sin(tiempo * 30));
      } else {
        const e = 1 - (1 - t) * (1 - t) * (1 - t);
        o.malla.scale.setScalar(o.r0 + (o.r1 - o.r0) * e);
        o.malla.material.opacity = 1 - t;
      }
    }
    if (anillo.visible && objetivo) {
      anillo.position.set(objetivo.x, objetivo.y + 0.05, objetivo.z);
      const pulso = 0.9 + 0.08 * Math.sin(tiempo * 5);
      anillo.scale.setScalar(pulso);
      anillo.rotation.y = tiempo * 0.8;
      anillo.material.opacity = 0.75 + 0.25 * Math.sin(tiempo * 5);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Destellos (sprite aditivo breve) y marcas de aviso sobre el atacante
  // ---------------------------------------------------------------------------------------------
  function initSprites(): void {
    const texD = texturaDisco(64);
    const texM = texturaAviso(128);
    desechables.push(texD, texM);
    destellos = new PoolFijo<Destello>(MAX_DESTELLOS, () => {
      const mat = new THREE.SpriteMaterial({
        map: texD,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      desechables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 11;
      raiz.add(sprite);
      return { sprite, edad: 0, duracion: 0.1, tam: 1 };
    });
    marcas = new PoolFijo<Marca>(MAX_MARCAS, () => {
      const mat = new THREE.SpriteMaterial({ map: texM, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
      desechables.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 900;
      raiz.add(sprite);
      return { sprite, edad: 0, duracion: 1 };
    });
  }

  function destello(pos: THREE.Vector3, color: number, tam: number, duracion: number): void {
    const d = destellos.items[destellos.adquirir()]!;
    d.edad = 0;
    d.duracion = duracion;
    d.tam = tam;
    d.sprite.position.copy(pos);
    d.sprite.material.color.setHex(color);
    d.sprite.scale.setScalar(tam * 0.4);
    d.sprite.visible = true;
  }

  function marcarAviso(pos: THREE.Vector3, duracion: number): void {
    const m = marcas.items[marcas.adquirir()]!;
    m.edad = 0;
    m.duracion = Math.max(0.2, duracion);
    m.sprite.position.set(pos.x, pos.y + 2.25, pos.z);
    m.sprite.scale.setScalar(0.01);
    m.sprite.visible = true;
  }

  function renderSprites(dt: number): void {
    for (let i = 0; i < MAX_DESTELLOS; i++) {
      if (!destellos.activo(i)) continue;
      const d = destellos.items[i]!;
      d.edad += dt;
      const t = d.edad / d.duracion;
      if (t >= 1) {
        d.sprite.visible = false;
        destellos.liberar(i);
        continue;
      }
      d.sprite.scale.setScalar(d.tam * (0.4 + 0.6 * Math.sqrt(t)));
      d.sprite.material.opacity = 1 - t;
    }
    for (let i = 0; i < MAX_MARCAS; i++) {
      if (!marcas.activo(i)) continue;
      const m = marcas.items[i]!;
      m.edad += dt;
      const fin = m.duracion + 0.15;
      if (m.edad >= fin) {
        m.sprite.visible = false;
        marcas.liberar(i);
        continue;
      }
      // Aparece con rebote, late cada vez más rápido y se apaga tras el golpe.
      const entrada = Math.min(1, m.edad / 0.12);
      const latido = 1 + 0.12 * Math.sin(m.edad * (10 + 16 * (m.edad / m.duracion)));
      const salida = m.edad > m.duracion ? 1 - (m.edad - m.duracion) / 0.15 : 1;
      m.sprite.scale.setScalar(0.95 * (entrada < 1 ? entrada * 1.25 : latido));
      m.sprite.material.opacity = salida;
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Proyectiles
  // ---------------------------------------------------------------------------------------------
  function initProyectiles(): void {
    const geoBola = new THREE.IcosahedronGeometry(0.16, 1);
    // Flecha: astil + punta, orientada a lo largo de +Z.
    const geoFlecha = new THREE.CylinderGeometry(0.018, 0.018, 0.75, 5);
    geoFlecha.rotateX(Math.PI / 2);
    const matFuego = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });
    const matMagia = new THREE.MeshBasicMaterial({ color: 0xd9b8ff, toneMapped: false });
    const matFlecha = new THREE.MeshBasicMaterial({ color: 0xe8dcc0, toneMapped: false });
    const texHalo = texturaDisco(64);
    desechables.push(geoBola, geoFlecha, matFuego, matMagia, matFlecha, texHalo);
    proyectiles = new PoolFijo<Proyectil>(MAX_PROYECTILES, () => {
      const grupo = new THREE.Group();
      const nucleo = new THREE.Mesh(geoBola, matFuego);
      const flecha = new THREE.Mesh(geoFlecha, matFlecha);
      const matHalo = new THREE.SpriteMaterial({
        map: texHalo,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      desechables.push(matHalo);
      const halo = new THREE.Sprite(matHalo);
      grupo.add(nucleo, flecha, halo);
      grupo.visible = false;
      raiz.add(grupo);
      return {
        grupo,
        nucleo,
        flecha,
        halo,
        tipo: 'fuego',
        desde: new THREE.Vector3(),
        hasta: new THREE.Vector3(),
        t: 0,
        duracion: 1,
        arco: 0,
        alLlegar: null,
      };
    });
    matsProyectil.fuego = matFuego;
    matsProyectil.magia = matMagia;
  }
  const matsProyectil: { fuego: THREE.Material | null; magia: THREE.Material | null } = { fuego: null, magia: null };

  const VELOCIDAD_PROYECTIL: Record<TipoProyectil, number> = { fuego: 13, flecha: 28, magia: 11 };

  function lanzarProyectil(desde: THREE.Vector3, hasta: THREE.Vector3, tipo: TipoProyectil, alLlegar?: () => void): void {
    const i = proyectiles.adquirir();
    const p = proyectiles.items[i]!;
    // Si se recicla uno en vuelo, su llegada se dispara ya (la lógica de daño no debe quedarse colgada).
    if (p.grupo.visible && p.alLlegar) p.alLlegar();
    p.tipo = tipo;
    p.desde.copy(desde);
    p.hasta.copy(hasta);
    const d = desde.distanceTo(hasta);
    p.duracion = Math.max(0.08, d / VELOCIDAD_PROYECTIL[tipo]);
    p.arco = tipo === 'flecha' ? d * 0.06 : tipo === 'fuego' ? d * 0.03 : 0;
    p.t = 0;
    p.alLlegar = alLlegar ?? null;
    p.nucleo.visible = tipo !== 'flecha';
    p.flecha.visible = tipo === 'flecha';
    p.halo.visible = tipo !== 'flecha';
    if (tipo === 'fuego') {
      p.nucleo.material = matsProyectil.fuego!;
      p.halo.material.color.setHex(0xff7a1f);
    } else if (tipo === 'magia') {
      p.nucleo.material = matsProyectil.magia!;
      p.halo.material.color.setHex(0x9a5cff);
    }
    p.grupo.position.copy(desde);
    p.grupo.visible = true;
  }

  function renderProyectiles(dt: number): void {
    for (let i = 0; i < MAX_PROYECTILES; i++) {
      if (!proyectiles.activo(i)) continue;
      const p = proyectiles.items[i]!;
      p.t += dt / p.duracion;
      if (p.t >= 1) {
        p.grupo.visible = false;
        proyectiles.liberar(i);
        const cb = p.alLlegar;
        p.alLlegar = null;
        if (p.tipo === 'fuego') {
          emitir(p.hasta, 0xff8a2a, 26, 5, 0.55, 2.5);
          destello(p.hasta, 0xffb04a, 2.4, 0.22);
          lanzarOnda(p.hasta, 0.3, 3, 0xff6a1a, 0.5, false);
        } else if (p.tipo === 'magia') {
          emitir(p.hasta, 0xb07cff, 16, 3.5, 0.45);
          destello(p.hasta, 0xb07cff, 1.6, 0.18);
        } else {
          emitir(p.hasta, 0xe8dcc0, 5, 2, 0.25, 0.6);
        }
        cb?.();
        continue;
      }
      tmp.lerpVectors(p.desde, p.hasta, p.t);
      tmp.y += Math.sin(p.t * Math.PI) * p.arco;
      if (p.tipo === 'flecha') {
        // Mira hacia donde va (un poco por delante en la trayectoria).
        const t2 = Math.min(1, p.t + 0.05);
        tmp2.lerpVectors(p.desde, p.hasta, t2);
        tmp2.y += Math.sin(t2 * Math.PI) * p.arco;
        p.grupo.position.copy(tmp);
        p.grupo.lookAt(tmp2);
      } else {
        p.grupo.position.copy(tmp);
        const pulso = 1 + 0.18 * Math.sin(tiempo * 40 + i);
        p.halo.scale.setScalar((p.tipo === 'fuego' ? 1.25 : 0.95) * pulso);
        p.nucleo.rotation.y += dt * 9;
        // Rastro: unas chispas por fotograma (menos en calidad baja).
        if (Math.random() < (baja ? 0.5 : 1)) {
          emitir(tmp, p.tipo === 'fuego' ? 0xff7a1f : 0x9a5cff, 1, 0.6, 0.35, 0.4);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Estela del arma: cinta orientada a cámara con SEGMENTOS_ESTELA muestras (buffer fijo, aditiva)
  // ---------------------------------------------------------------------------------------------
  function initEstelas(): void {
    const n = SEGMENTOS_ESTELA;
    const indices: number[] = [];
    for (let k = 0; k < n - 1; k++) {
      const a = k * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    estelas = new PoolFijo<Estela>(MAX_ESTELAS, () => {
      const geo = new THREE.BufferGeometry();
      const pos = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3);
      const col = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3);
      pos.setUsage(THREE.DynamicDrawUsage);
      col.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', pos);
      geo.setAttribute('color', col);
      geo.setIndex(indices);
      const mat = new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      desechables.push(geo, mat);
      const malla = new THREE.Mesh(geo, mat);
      malla.frustumCulled = false;
      malla.visible = false;
      malla.renderOrder = 12;
      raiz.add(malla);
      return {
        id: '',
        malla,
        puntos: new Float32Array(n * 3),
        tiempos: new Float32Array(n).fill(-1e9),
        cabeza: 0,
        n: 0,
        activa: false,
        color: new THREE.Color(0xfff0c8),
      };
    });
  }

  function buscarEstela(id: string): number {
    for (let i = 0; i < MAX_ESTELAS; i++) if (estelas.activo(i) && estelas.items[i]!.id === id) return i;
    return -1;
  }

  function estela(id: string, activa: boolean, punta?: THREE.Vector3, color?: number): void {
    if (baja) return;
    let i = buscarEstela(id);
    if (i < 0) {
      if (!activa) return;
      i = estelas.adquirir();
      const e = estelas.items[i]!;
      e.id = id;
      e.n = 0;
      e.tiempos.fill(-1e9);
    }
    const e = estelas.items[i]!;
    e.activa = activa;
    if (color !== undefined) e.color.setHex(color);
    if (!activa || !punta) return;
    e.cabeza = (e.cabeza + 1) % SEGMENTOS_ESTELA;
    const o = e.cabeza * 3;
    e.puntos[o] = punta.x;
    e.puntos[o + 1] = punta.y;
    e.puntos[o + 2] = punta.z;
    e.tiempos[e.cabeza] = tiempo;
    if (e.n < SEGMENTOS_ESTELA) e.n++;
    e.malla.visible = true;
  }

  function renderEstelas(): void {
    const cam = camara();
    cam.getWorldPosition(tmp3);
    for (let i = 0; i < MAX_ESTELAS; i++) {
      if (!estelas.activo(i)) continue;
      const e = estelas.items[i]!;
      const pos = e.malla.geometry.getAttribute('position') as THREE.BufferAttribute;
      const col = e.malla.geometry.getAttribute('color') as THREE.BufferAttribute;
      const pa = pos.array as Float32Array;
      const ca = col.array as Float32Array;
      let vivas = 0;
      const ultima = Math.max(0, e.n - 1);
      for (let k = 0; k < SEGMENTOS_ESTELA; k++) {
        // k = 0 es la muestra más nueva.
        const kk = Math.min(k, ultima);
        const idx = (e.cabeza - kk + SEGMENTOS_ESTELA) % SEGMENTOS_ESTELA;
        const edad = tiempo - e.tiempos[idx]!;
        const f = k > ultima ? 0 : Math.max(0, 1 - edad / VIDA_ESTELA);
        if (f > 0) vivas++;
        const o = idx * 3;
        const px = e.puntos[o]!;
        const py = e.puntos[o + 1]!;
        const pz = e.puntos[o + 2]!;
        // Tangente con las vecinas.
        const ia = (idx + 1) % SEGMENTOS_ESTELA;
        const ib = (idx - 1 + SEGMENTOS_ESTELA) % SEGMENTOS_ESTELA;
        const oa = (kk === 0 ? idx : ia) * 3;
        const ob = (kk >= ultima ? idx : ib) * 3;
        tmp.set(e.puntos[oa]! - e.puntos[ob]!, e.puntos[oa + 1]! - e.puntos[ob + 1]!, e.puntos[oa + 2]! - e.puntos[ob + 2]!);
        tmp2.set(tmp3.x - px, tmp3.y - py, tmp3.z - pz);
        tmp.cross(tmp2);
        if (tmp.lengthSq() < 1e-8) tmp.set(0, 1, 0);
        const ancho = ANCHO_ESTELA * (1 - k / SEGMENTOS_ESTELA) * (0.4 + 0.6 * f);
        tmp.normalize().multiplyScalar(ancho);
        const v = k * 6;
        pa[v] = px + tmp.x;
        pa[v + 1] = py + tmp.y;
        pa[v + 2] = pz + tmp.z;
        pa[v + 3] = px - tmp.x;
        pa[v + 4] = py - tmp.y;
        pa[v + 5] = pz - tmp.z;
        const b = f * f * (1 - k / SEGMENTOS_ESTELA);
        ca[v] = ca[v + 3] = e.color.r * b;
        ca[v + 1] = ca[v + 4] = e.color.g * b;
        ca[v + 2] = ca[v + 5] = e.color.b * b;
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      if (vivas === 0 && !e.activa) {
        e.malla.visible = false;
        estelas.liberar(i);
      } else if (vivas === 0) {
        e.malla.visible = false;
      }
    }
  }

  function apagarEstelas(): void {
    for (let i = 0; i < MAX_ESTELAS; i++) {
      if (!estelas.activo(i)) continue;
      estelas.items[i]!.malla.visible = false;
      estelas.liberar(i);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Módulo
  // ---------------------------------------------------------------------------------------------
  const ef: EfectosModulo = {
    id: 'vfx',
    init(s: Services) {
      initNumeros();
      initChispas();
      initOndas();
      initSprites();
      initProyectiles();
      initEstelas();
      scene.add(raiz);
      quitar.push(
        s.bus.on('golpeConectado', (g) => {
          tmp.set(g.posicion.x, g.posicion.y, g.posicion.z);
          if (g.tipo === 'esquiva') {
            ef.numero(tmp, 'Esquiva', 'esquiva');
            return;
          }
          if (g.tipo === 'bloqueo') {
            ef.chispas(tmp, 0x7fbfff, 14);
            destello(tmp, 0x9fd0ff, 1.1, 0.12);
            ef.numero(tmp, g.dano > 0 ? `Bloqueo ${Math.round(g.dano)}` : 'Bloqueo', 'bloqueo');
            return;
          }
          if (g.alJugador) {
            ef.chispas(tmp, 0xff5a3a, 10);
            ef.numero(tmp, g.dano, 'recibido');
            return;
          }
          if (g.critico) {
            ef.chispas(tmp, 0xffd27a, 26);
            destello(tmp, 0xffc060, 1.8, 0.16);
            ef.numero(tmp, g.dano, 'critico');
          } else {
            ef.chispas(tmp, 0xffb45a, 12);
            destello(tmp, 0xffd8a0, 0.9, 0.1);
            ef.numero(tmp, g.dano, 'dano');
          }
        }),
        s.bus.on('avisoAtaque', (a) => {
          tmp.set(a.posicion.x, a.posicion.y, a.posicion.z);
          marcarAviso(tmp, a.tiempo);
          lanzarOnda(tmp, 1.7, 0.55, 0xff4a1f, a.tiempo, true);
        }),
        s.bus.on('esquivaIniciada', (e) => {
          const p = opciones.posicionDe?.(e.quien);
          if (!p) return;
          tmp.copy(p);
          lanzarOnda(tmp, 0.2, 1.2, 0x9fb8d8, 0.35, false);
          tmp.y += 0.1;
          emitir(tmp, 0x6f7f96, baja ? 4 : 8, 1.6, 0.35, 0.3);
        }),
        s.bus.on('calidadCambiada', ({ nivel }) => {
          baja = nivel === 'low';
          if (baja) apagarEstelas();
        }),
      );
    },
    render(dt) {
      tiempo += dt;
      renderNumeros(dt);
      renderChispas(dt);
      renderOndas(dt);
      renderSprites(dt);
      renderProyectiles(dt);
      renderEstelas();
    },
    numero(posicion, valor, tipo) {
      lanzarNumero(posicion, valor, tipo);
    },
    chispas(posicion, color = 0xffb45a, cantidad = 12) {
      const n = baja ? Math.ceil(cantidad / 2) : cantidad;
      emitir(posicion, color, n, 4.2, 0.4);
    },
    onda(posicion, radio, color, duracion = 0.6) {
      lanzarOnda(posicion, radio * 0.15, radio, color, duracion, false);
    },
    proyectil(desde, hasta, tipo, alLlegar) {
      lanzarProyectil(desde, hasta, tipo, alLlegar);
    },
    estela(id, activa, punta, color) {
      estela(id, activa, punta, color);
    },
    marcarObjetivo(posicion) {
      // Se guarda la referencia: si se pasa el Vector3 vivo del enemigo, el anillo lo sigue solo.
      objetivo = posicion;
      anillo.visible = posicion !== null;
    },
    estadisticas() {
      let ond = 0;
      for (let i = 0; i < MAX_ONDAS; i++) if (ondas.activo(i)) ond++;
      const proy = proyectiles.enUso;
      let est = 0;
      for (let i = 0; i < MAX_ESTELAS; i++) if (estelas.activo(i) && estelas.items[i]!.malla.visible) est++;
      let proyLlamadas = 0;
      for (let i = 0; i < MAX_PROYECTILES; i++) if (proyectiles.activo(i)) proyLlamadas += proyectiles.items[i]!.tipo === 'flecha' ? 1 : 2;
      const llamadas =
        (numerosMalla.visible ? 1 : 0) +
        (chispasPuntos.visible ? 1 : 0) +
        ond +
        proyLlamadas +
        est +
        (anillo.visible ? 1 : 0) +
        marcas.enUso +
        destellos.enUso;
      return { numeros: numeros.enUso, chispas: chVivas, ondas: ond, proyectiles: proy, estelas: est, llamadas };
    },
    dispose() {
      for (const f of quitar) f();
      scene.remove(raiz);
      for (const d of desechables) d.dispose();
    },
  };
  return ef;
}
