---
name: "vfx-explosions-3d"
description: "Efectos especiales 3D de combate para Three.js: explosiones, humo, fuego, destellos, trazadoras, ondas de choque, escombros y decals, con capas y presupuesto móvil."
---

# Efectos especiales de combate en 3D

Inspirada en los paquetes de explosiones 3D de Phaser (efectos con nombre, en capas, que se autodestruyen) y en sistemas de partículas GPU para juegos. Versión propia para Three.js.

## Una explosión real se lee en capas
1. **Destello** (0-0.08 s): esfera/sprite blanco-amarillo con blending aditivo, escala rápida, luz puntual breve (intensidad alta, decae en 0.15 s).
2. **Bola de fuego** (0-0.6 s): 10-30 sprites naranja→rojo→negro, crecen y se desvanecen; ruido en el movimiento.
3. **Onda de choque**: anillo en el suelo (`RingGeometry`) que se expande y se desvanece; en el shader, distorsión ligera.
4. **Humo** (0.3-3 s): sprites gris oscuro, `NormalBlending`, suben y se ensanchan, rotación aleatoria.
5. **Escombros**: 8-20 fragmentos (`InstancedMesh` de cajas) lanzados con gravedad, rebotan una vez, se asientan y desaparecen.
6. **Chispas/brasas**: puntos aditivos con velocidad alta y vida corta.
7. **Marca en el suelo (decal)**: disco oscuro que se desvanece en 10-20 s.
8. **Sacudida de cámara**: 80-200 ms, intensidad decreciente y proporcional a la distancia.

## API sugerida
`fx.spawn('explosion'|'bigBoom'|'muzzle'|'impact'|'smoke'|'fire'|'tracer', { x, y, z, scale, timeScale })`: cada efecto se reproduce una vez y se retira solo; nada que limpiar a mano.

## Implementación eficiente
- **Partículas con pool**: arrays preasignados; cada partícula `{pos, vel, life, maxLife, size, color}`; sin `new` por frame.
- **Render**: un `Points` o `InstancedMesh` de quads (billboard) por capa/blending; atlas de textura procedural generado en `Canvas 2D` (círculos con degradado, humo con ruido) para evitar imágenes externas.
- **Curvas por vida**: color, tamaño y opacidad como función de `t = 1 - life/maxLife` (gradiente fuego: blanco→amarillo→naranja→rojo→gris oscuro).
- `depthWrite = false` en transparentes; orden fijo de capas.
- Luces: nunca más de 4 `PointLight` dinámicas; reutiliza un pool de luces.

## Trazadoras y disparos
Línea corta con degradado (cabeza brillante), velocidad 80-200 u/s, destello en el cañón (sprite de 2-3 frames), humo de cañón pequeño.

## Fuego y humo continuos
Emisor continuo de tasa fija mientras la unidad/provincia está dañada; bajar la tasa con la distancia a cámara.

## Efectos en el mapa de estrategia
- **Batalla en provincia**: nube de polvo + chispazos + icono animado; intensidad según el tamaño de los ejércitos.
- **Bombardeo aéreo**: línea de explosiones espaciadas en el suelo.
- **Asedio**: fuego y humo sobre la ciudad, escombros ocasionales.
- **Artillería**: arco balístico (parábola) del proyectil, impacto con explosión.

## Presupuesto móvil
≤ 3000 partículas vivas, ≤ 8 explosiones grandes simultáneas, reducir cantidad con la distancia, desactivar efectos sutiles (chispas, decals) si FPS < 40.

## Accesibilidad
Respeta `prefers-reduced-motion`: sin sacudida de cámara ni parpadeos intensos; reducir destellos.

## Verificación
Previsualiza cada efecto aislado (página de prueba), comprueba que termina y se libera, mide FPS con 10 explosiones a la vez.