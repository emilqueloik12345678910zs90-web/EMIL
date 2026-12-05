# Licencias de recursos

Cada recurso de terceros que entre en `public/assets/` se anota aquí **antes** de hacer commit.

| Recurso | Ruta | Origen (URL) | Autor | Licencia | Fecha | Notas |
| --- | --- | --- | --- | --- | --- | --- |
| KayKit Character Pack: Adventurers 1.0 (Knight, Barbarian, Mage, Rogue, Rogue_Hooded) | `personajes/{caballero,barbaro,maga,picaro,encapuchado}.glb`, `personajes/animaciones.glb` | https://kaylousberg.itch.io/kaykit-adventurers | Kay Lousberg (www.kaylousberg.com) | CC0 1.0 | 2026-12-05 | Optimizados con `npm run assets` (sin animaciones, meshopt). Animaciones: subconjunto de 41 clips. |
| KayKit Character Pack: Skeletons 1.0 (Warrior, Rogue, Mage, Minion + armas) | `personajes/esqueleto-*.glb`, `personajes/armas-esqueleto.glb`, `personajes/animaciones.glb` | https://kaylousberg.itch.io/kaykit-skeletons | Kay Lousberg (www.kaylousberg.com) | CC0 1.0 | 2026-12-05 | 8 clips propios de esqueleto añadidos a `animaciones.glb`. Crédito no obligatorio, pero se da en los créditos del juego. |

Reglas:
- Solo licencias libres compatibles (CC0, CC-BY con atribución aquí, OFL para fuentes, MIT).
- Base de arte: **KayKit** (CC0). Mixamo solo según su licencia y sin redistribuir archivos sueltos.
- Nada de modelos de repos sin licencia (p. ej. los modelos de Tripo y Mixamo de Long Wind no son MIT).
