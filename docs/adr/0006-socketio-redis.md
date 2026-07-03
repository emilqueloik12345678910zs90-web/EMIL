# ADR-0006 — Socket.IO con adaptador Redis

**Estado:** Aceptada · 2026-07

## Contexto
WebSocket puro exige implementar rooms, reconexión, heartbeats y fan-out multi-nodo a mano.

## Decisión
Socket.IO (namespace `/ws`) con `@socket.io/redis-adapter`. Salas públicas por mercado y
privadas por usuario (JWT en el handshake). Eventos emitidos sólo post-commit.

## Consecuencias
- (+) Escala horizontal inmediata de tiempo real; reconexión y fallback gratis.
- (+) Camino de extracción: el gateway puede moverse a un servicio dedicado sin tocar el
  dominio (sólo consume el bus de eventos).
- (−) Overhead de protocolo frente a WS crudo (irrelevante a estas frecuencias de emisión).
