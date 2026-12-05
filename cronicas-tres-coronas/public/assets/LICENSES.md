# Licencias de recursos

Cada recurso de terceros que entre en `public/assets/` se anota aquí **antes** de hacer commit.

| Recurso | Ruta | Origen (URL) | Autor | Licencia | Fecha | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| KayKit Character Pack: Adventurers 1.0 (Knight, Barbarian, Mage, Rogue, Rogue_Hooded) | `personajes/{caballero,barbaro,maga,picaro,encapuchado}.glb`, `personajes/animaciones.glb` | https://kaylousberg.itch.io/kaykit-adventurers | Kay Lousberg (www.kaylousberg.com) | CC0 1.0 | 2026-12-05 | Optimizados con `npm run assets` (sin animaciones, meshopt). Animaciones: subconjunto de 41 clips. |
| KayKit Character Pack: Skeletons 1.0 (Warrior, Rogue, Mage, Minion + armas) | `personajes/esqueleto-*.glb`, `personajes/armas-esqueleto.glb`, `personajes/animaciones.glb` | https://kaylousberg.itch.io/kaykit-skeletons | Kay Lousberg (www.kaylousberg.com) | CC0 1.0 | 2026-12-05 | 8 clips propios de esqueleto añadidos a `animaciones.glb`. Crédito no obligatorio, pero se da en los créditos del juego. |
| Quaternius: Universal Base Characters [Standard] (cabezas, ojos, cejas, pelo) | `personajes/heroes/*.glb` | https://quaternius.itch.io/universal-base-characters | Quaternius (quaternius.com) | CC0 1.0 | 2026-12-05 | Montados con `npm run assets:heroes` (cabeza del cuerpo «superhéroe», atlas WebP). |
| Quaternius: Modular Character Outfits – Fantasy [Standard] (trajes Explorador y Campesino) | `personajes/heroes/*.glb` | https://quaternius.itch.io/modular-character-outfits-fantasy | Quaternius | CC0 1.0 | 2026-12-05 | La versión gratuita solo trae 2 trajes; tintes por receta. |
| Quaternius: Universal Animation Library 1 y 2 [Standard] | `personajes/heroes/animaciones-heroicas.glb` | https://quaternius.itch.io/universal-animation-library · https://quaternius.itch.io/universal-animation-library-2 | Quaternius | CC0 1.0 | 2026-12-05 | Subconjunto de 35 clips, solo rotaciones + pelvis. |
| Armas KayKit Adventurers (sacadas de los héroes KayKit) | `personajes/heroes/armas-heroicas.glb` | https://kaylousberg.itch.io/kaykit-adventurers | Kay Lousberg | CC0 1.0 | 2026-12-05 | 21 armas, escala 0,6 en manos realistas. |

Reglas:
- Solo licencias libres compatibles (CC0, CC-BY con atribución aquí, OFL para fuentes, MIT).
- Base de arte: **KayKit** (CC0). Mixamo solo según su licencia y sin redistribuir archivos sueltos.
- Nada de modelos de repos sin licencia (p. ej. los modelos de Tripo y Mixamo de Long Wind no son MIT).
