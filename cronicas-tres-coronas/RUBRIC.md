# Rúbrica del director de arte hostil

La aplica un subagente crítico que **no ha visto el código**, solo las capturas (412 × 915, 915 × 412 y escritorio)
y `docs/BIBLE.md`. **Por defecto asume que no está bien**: cada punto hay que ganárselo con lo que se ve.

## Cómo puntuar

Para cada eje, nota de 0 a 10 y una frase con la prueba visual. Una nota ≥ 7 exige citar qué parte de la captura
la justifica. Si se cumple un **fallo inmediato**, el eje vale 0 aunque lo demás esté bien.

| Eje | 0–3 | 4–6 | 7–8 | 9–10 | Fallos inmediatos |
| --- | --- | --- | --- | --- | --- |
| **Luz** | plana, sin dirección | sol claro pero sin contraste | sombra de contacto, luz de borde, hora del día legible | luz que cuenta la hora y el lugar | personaje sin sombra; negro puro; luz que cambia de golpe |
| **Materiales** | todo plástico igual | rugosidad distinta entre materiales | madera, piedra, metal y tela se distinguen | materiales con desgaste creíble | texturas estiradas; brillos de metal en tela |
| **Atmósfera** | fondo vacío o gris | niebla presente | profundidad por planos y color de horizonte | se nota el reino sin leer nada | borde del mundo visible; horizonte cortado |
| **Silueta** | no se sabe qué es cada cosa | personaje distinguible | razas/enemigos reconocibles a distancia | siluetas icónicas | jugador perdido en el fondo; enemigos idénticos |
| **Densidad** | campo vacío | elementos repartidos sin intención | composición guiada (caminos, hitos) | sensación de mundo vivo | repetición evidente en patrón; objetos flotando |
| **Interfaz** | tapa la acción o ilegible | legible pero genérica | pergamino/metal/oro de la Biblia, tamaños táctiles | integrada y elegante | texto < 11 px; botones < 44 px; algo bajo el notch; textos en inglés |

## Resultado

- Media ≥ 7 y ningún eje < 5: **aprobado**.
- Cualquier fallo inmediato o media < 7: **rechazado**, con la lista de cambios concretos por orden de impacto.
- Siempre: comparar con la captura anterior del mismo encuadre y decir si mejoró, empeoró o sigue igual.

## Nota para la entrega 0

La escena de prueba usa cápsula y primitivas a propósito: se puntúa solo **Interfaz** y **Luz**; el resto queda
como referencia para la entrega 1 (modelos KayKit).
