# Copia de seguridad temporal

Esta carpeta es una **copia de seguridad** de Crónicas de las Tres Coronas mientras se crea su repositorio propio
(`cronicas-tres-coronas`). No forma parte de Meridian. Cuando el repositorio exista, el proyecto se sube allí con su
historial y esta carpeta se borra de esta rama.

## Cómo retomar en una sesión nueva

`historial.bundle` contiene el historial completo de git del proyecto. Para recuperarlo:

```bash
git clone cronicas-tres-coronas/historial.bundle /ruta/cronicas-tres-coronas && cd /ruta/cronicas-tres-coronas && npm ci
```

Última actualización: entrega 1b con correcciones de cierre (enemigos realistas, capas, cámara, noche), pendiente de la prueba de Emil en el S25. Los packs no van en git: ver la cabecera de `tools/heroes.ts` para volver a descargarlos en `assets-raw/quaternius/`.
