---
name: "blender-characters"
description: "Crear y reparar personajes 3D en Blender con Python: referencias de nueve vistas, flujo de cara y pelo, rig básico y validación visual."
---

# Personajes 3D en Blender

Inspirada en `awesome-astra-blender-characters` (icesixgod): creación y reparación de personajes con referencias de nueve vistas, flujos de cara y pelo y validación visual. Requiere Blender instalado (`blender --background --python script.py`); si no está disponible, usa en su lugar la skill de personajes 3D en Three.js.

## Flujo
1. **Referencias**: hoja de nueve vistas (frente, 3/4, perfil, espalda, etc.) coherentes entre sí. Alinear altura y proporciones.
2. **Bloqueo (blockout)**: formas primitivas para torso, cabeza, brazos y piernas con las proporciones correctas.
3. **Malla base**: topología limpia, bucles de aristas alrededor de ojos, boca y articulaciones. Modificador *Subdivision* y *Mirror*.
4. **Cara**: ojos, párpados, nariz, boca y orejas por separado; verificar simetría y expresiones con *shape keys*.
5. **Pelo**: tarjetas (planos con textura alfa) para juegos, o curvas/*particles* para render; separar el pelo del cuero cabelludo.
6. **Materiales**: Principled BSDF, mapas de color/normal/rugosidad; paleta coherente con el diseño.
7. **Rig**: armature con huesos de columna, brazos, piernas, dedos; pesos automáticos y limpieza manual en hombros, caderas y cuello.
8. **Validación visual**: renderizar las nueve vistas con el script, compararlas con las referencias, buscar interpenetraciones, normales invertidas y escala incorrecta.
9. **Exportar**: GLB/FBX con escala y ejes correctos (`bpy.ops.export_scene.gltf`).

## Reglas de scripts
- Trabajar siempre en una copia; nombrar objetos y huesos de forma consistente (`Hips`, `Spine`, `Head`, `Arm.L`...).
- Aplicar escala y rotación antes de riggear.
- Presupuesto móvil: 5-15k triángulos, texturas ≤ 1024.

## Reparación
Revisar normales, vértices duplicados (*merge by distance*), UVs superpuestas, pesos sin normalizar, huesos sin deform.