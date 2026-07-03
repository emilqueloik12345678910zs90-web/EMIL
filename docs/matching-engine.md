# Motor de matching

## Objetivos

1. **Corrección financiera absoluta** — ni un centavo creado o destruido (invariante verificada en el smoke test: Σ depósitos = Σ balances + escrow + comisiones).
2. **Prioridad precio-tiempo** estricta (estándar de mercados regulados).
3. **Rendimiento**: matching in-memory, persistencia como único coste (> 1.000 órdenes/s/nodo).
4. **Pureza**: el núcleo no hace I/O; es determinista y 100% testeable.

## Diseño en tres capas

```
┌──────────────────────────────────────────────────────────┐
│ OrdersService (application)                              │
│  1. valida DTO + estado del mercado                      │
│  2. encola en MarketSequencer (FIFO por mercado)         │
│  3. dentro de tx: advisory lock → hidratar libros →      │
│     fondos/shares → matchIncoming() → persistir plan     │
│  4. publica eventos post-commit                          │
├──────────────────────────────────────────────────────────┤
│ OrderBook (domain, in-memory, sólo lectura en el match)  │
│  · bids: niveles desc · asks: asc · FIFO por nivel       │
│  · hidratado desde Postgres dentro del lock (frescura    │
│    garantizada incluso multi-réplica)                    │
├──────────────────────────────────────────────────────────┤
│ matchIncoming() (domain, función pura)                   │
│  (orden entrante, libro, libro complementario) → fills   │
│  sin mutar los libros; el resultado se persiste atómico  │
└──────────────────────────────────────────────────────────┘
```

## Fuentes de liquidez: DIRECT y MINT

Un mercado binario sin ventas en corto no puede arrancar sólo con transferencias: nadie posee
shares al inicio. Por eso el motor soporta **dos fuentes de liquidez** para un BUY entrante
del outcome A (precio límite L):

| Fuente | Contrapartida | Precio efectivo | Efecto |
|--------|---------------|-----------------|--------|
| **DIRECT** | SELL de A en reposo a `p ≤ L` | `p` | Transferencia de shares; el vendedor cobra `p·q` |
| **MINT** | BUY del outcome complementario B a `m ≥ 100−L` | `100 − m` | Se **acuña** un par A/B: el taker paga `(100−m)·q`, el maker paga `m·q` desde su lock; los `100·q` quedan en **escrow** respaldando el payout |

El matcher fusiona ambas fuentes en orden de precio efectivo ascendente; en empate gana
DIRECT (menos estado). Un SELL entrante sólo cruza BUYs del mismo outcome (el *burn* de pares
es una optimización futura documentada — la salida de posiciones ya está cubierta por DIRECT).

La profundidad **visible** de cada outcome fusiona la liquidez sintética (`mergedDepth`):
un bid de NO a 19¢ aparece como ask de SÍ a 81¢.

## Reglas de matching

- **Precio de ejecución**: siempre el del **maker** — mejora de precio para el taker.
- **Prioridad**: mejor precio efectivo primero; a igual precio, orden más antigua (FIFO).
- **Órdenes de mercado**: semántica IOC; el remanente sin liquidez se cancela. Un MARKET BUY
  recibe un tope de efectivo pre-ajustado por comisión (`available·10000/(10000+feeBps)`),
  de modo que coste + fee jamás supera el disponible (fills parciales por cash).
- **Fills parciales**: soportados en ambos lados.
- **Anti auto-cruce**: las órdenes propias del taker se **saltan** (permanecen en el libro) y
  se continúa con el siguiente maker — previene wash trading accidental.

## Flujo financiero por fill (precio p, cantidad q, maker a precio m)

| Caso | Taker | Maker |
|------|-------|-------|
| BUY vs SELL (DIRECT) | `TRADE_DEBIT` available −p·q; posición +q | `TRADE_CREDIT` available +p·q; shares desde `lockedQuantity` −q; P&L realizado |
| BUY vs BUY-complemento (MINT) | `TRADE_DEBIT` available −p·q; posición A +q | `TRADE_DEBIT` locked −m·q; posición B +q; escrow +100·q |
| SELL vs BUY (DIRECT) | `TRADE_CREDIT` available +p·q; posición −q; P&L | `TRADE_DEBIT` locked −p·q; posición +q |

- BUY límite en reposo bloquea `remaining × L` (`ORDER_LOCK`); la parte que cruza como taker
  se debita directamente del disponible (sin lock intermedio).
- SELL límite en reposo bloquea shares (`Position.lockedQuantity`).
- Comisión (`TRADING_FEE_BPS`): sólo el taker, asiento `FEE`, registrada por trade.
- Todas las filas afectadas (órdenes, trade, wallets, asientos, posiciones, proyecciones del
  mercado, velas de ambos outcomes) se escriben en **una transacción**; los eventos se
  publican **después** del commit.

## Precios y velas

Cada fill actualiza `lastPrice` y la vela 1m de **ambos** outcomes (el complementario cotiza
a `100 − p`), manteniendo los gráficos consistentes. Las velas 1h/1d se agregan on-read.

## Concurrencia

1. **MarketSequencer**: cola FIFO por `marketId` in-process.
2. **`pg_advisory_xact_lock(hashtext(marketId))`** + hidratación del libro **dentro** del
   lock: con varias réplicas, cada matching ve siempre el estado real de las órdenes.
3. **Etapa 3 de escala**: Kafka particionado por `marketId` sustituye ambos mecanismos sin
   cambiar el motor (ADR-0007).

## Recuperación

El libro es una caché derivada: la fuente de verdad son las órdenes `OPEN|PARTIALLY_FILLED`
en Postgres. No hay estado que respaldar fuera de la base de datos.

## Casos límite cubiertos por tests (37 tests, >95% cobertura del dominio)

- Market order contra libro vacío → cancelación total, sin efectos.
- MARKET BUY con efectivo insuficiente para la profundidad → fill parcial exacto al cash.
- Limit BUY cruzando varios niveles con mejora de precio.
- Selección de fuente más barata entre DIRECT y MINT; empate → DIRECT.
- Límite aplicado sobre el precio efectivo sintético.
- Auto-cruce en fuente directa y sintética → orden propia saltada.
- Validaciones: cantidad no positiva/fraccionaria, precio fuera de 1–99.
- FIFO estricto a igual precio; profundidad agregada y fusionada (`mergedDepth`).
