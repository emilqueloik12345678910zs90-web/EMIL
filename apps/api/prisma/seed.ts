/**
 * Seed de demostración de Meridian.
 *
 * Genera datos financieramente consistentes: cada trade histórico es una
 * acuñación (MINT) real — compra de SÍ por el usuario demo y compra de NO por
 * el market maker — con asientos de ledger cuyo running balance es exacto,
 * posiciones acumuladas, velas OHLCV y libros con liquidez en reposo
 * (bids en ambos outcomes → asks sintéticos vía mergedDepth).
 *
 * ⚠ Destructivo: trunca todas las tablas. Sólo para entornos de desarrollo.
 */
import { LedgerEntryType, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

const PASSWORD = 'Meridian2026!';
const PAYOUT = 100;
const DAY = 86_400_000;

interface SimTrade {
  marketIndex: number;
  price: number;
  quantity: number;
  at: Date;
}

interface WalletState {
  id: string;
  available: bigint;
  locked: bigint;
  entries: {
    type: LedgerEntryType;
    availableDelta: bigint;
    lockedDelta: bigint;
    availableAfter: bigint;
    lockedAfter: bigint;
    referenceType?: string;
    referenceId?: string;
    description?: string;
    createdAt: Date;
  }[];
}

function applyEntry(
  wallet: WalletState,
  type: LedgerEntryType,
  availableDelta: bigint,
  lockedDelta: bigint,
  at: Date,
  description?: string,
  referenceType?: string,
  referenceId?: string,
) {
  wallet.available += availableDelta;
  wallet.locked += lockedDelta;
  if (wallet.available < 0n || wallet.locked < 0n) {
    throw new Error(`Seed inconsistente: balance negativo (${description})`);
  }
  wallet.entries.push({
    type,
    availableDelta,
    lockedDelta,
    availableAfter: wallet.available,
    lockedAfter: wallet.locked,
    referenceType,
    referenceId,
    description,
    createdAt: at,
  });
}

const MARKET_DEFS = [
  { title: '¿Habrá recorte de tipos de la Fed antes de septiembre de 2026?', category: 'economia', p0: 62, closesInDays: 60, featured: true },
  { title: '¿Superará Bitcoin los $150.000 antes de fin de año?', category: 'cripto', p0: 38, closesInDays: 180, featured: true },
  { title: '¿Alcanzará la inflación de la eurozona el 2% este trimestre?', category: 'economia', p0: 45, closesInDays: 45, featured: false },
  { title: '¿Lanzará OpenAI un modelo GPT-6 antes de 2027?', category: 'tecnologia', p0: 55, closesInDays: 150, featured: true },
  { title: '¿Ganará el equipo local la final de la Champions League?', category: 'deportes', p0: 48, closesInDays: 30, featured: false },
  { title: '¿Habrá elecciones anticipadas en España este año?', category: 'politica', p0: 22, closesInDays: 120, featured: false },
  { title: '¿Aprobará la SEC un ETF de Solana antes de octubre?', category: 'cripto', p0: 58, closesInDays: 90, featured: true },
  { title: '¿Será 2026 el año más cálido registrado a nivel global?', category: 'ciencia', p0: 71, closesInDays: 170, featured: false },
  { title: '¿Superará la película más taquillera del año los $2.000M?', category: 'cultura', p0: 33, closesInDays: 140, featured: false },
  { title: '¿Anunciará Apple gafas de realidad aumentada este año?', category: 'tecnologia', p0: 41, closesInDays: 110, featured: false },
  { title: '¿Habrá acuerdo comercial UE–Mercosur ratificado en 2026?', category: 'politica', p0: 29, closesInDays: 160, featured: false },
  { title: '¿Terminará el S&P 500 el año por encima de 7.000 puntos?', category: 'economia', p0: 52, closesInDays: 175, featured: false },
];

const CATEGORY_DEFS = [
  { slug: 'politica', name: 'Política', icon: 'landmark', description: 'Elecciones, legislación y geopolítica' },
  { slug: 'economia', name: 'Economía', icon: 'trending-up', description: 'Tipos, inflación, índices y macro' },
  { slug: 'cripto', name: 'Cripto', icon: 'bitcoin', description: 'Precios, ETFs y regulación de criptoactivos' },
  { slug: 'deportes', name: 'Deportes', icon: 'trophy', description: 'Resultados y competiciones' },
  { slug: 'tecnologia', name: 'Tecnología', icon: 'cpu', description: 'Lanzamientos, IA y empresas tech' },
  { slug: 'cultura', name: 'Cultura', icon: 'clapperboard', description: 'Cine, música y entretenimiento' },
  { slug: 'ciencia', name: 'Ciencia', icon: 'flask-conical', description: 'Clima, espacio e investigación' },
];

function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

async function main() {
  console.log('→ Limpiando base de datos…');
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE "Trade","Order","Position","PriceCandle","LedgerEntry","Wallet",
      "Comment","Favorite","MarketTag","Tag","MarketOutcome","Market","Category",
      "Notification","AuditLog","VerificationToken","Session","Profile","User"
    RESTART IDENTITY CASCADE
  `);

  console.log('→ Usuarios…');
  const passwordHash = await argon2.hash(PASSWORD, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin@meridian.dev',
      passwordHash,
      role: 'ADMIN',
      emailVerifiedAt: new Date(),
      profile: { create: { displayName: 'Administración Meridian', handle: 'meridian_admin' } },
    },
  });
  const maker = await prisma.user.create({
    data: {
      email: 'maker@meridian.dev',
      passwordHash,
      emailVerifiedAt: new Date(),
      profile: { create: { displayName: 'Atlas Liquidity', handle: 'atlas_liquidity' } },
    },
  });
  const demo = await prisma.user.create({
    data: {
      email: 'demo@meridian.dev',
      passwordHash,
      emailVerifiedAt: new Date(),
      profile: { create: { displayName: 'Trader Demo', handle: 'trader_demo' } },
    },
  });

  const start = new Date(Date.now() - 14 * DAY);
  const wallets = new Map<string, WalletState>();
  for (const [user, deposit] of [
    [admin, 10_000_00n],
    [maker, 1_000_000_00n],
    [demo, 100_000_00n],
  ] as const) {
    const wallet = await prisma.wallet.create({ data: { userId: user.id } });
    const state: WalletState = { id: wallet.id, available: 0n, locked: 0n, entries: [] };
    applyEntry(state, 'DEPOSIT', deposit, 0n, start, 'Depósito inicial de demostración');
    wallets.set(user.id, state);
  }

  console.log('→ Categorías y mercados…');
  const categories = new Map<string, string>();
  for (const [i, def] of CATEGORY_DEFS.entries()) {
    const category = await prisma.category.create({
      data: { ...def, sortOrder: i },
    });
    categories.set(def.slug, category.id);
  }

  const markets: { id: string; yesId: string; noId: string; def: (typeof MARKET_DEFS)[number] }[] = [];
  for (const def of MARKET_DEFS) {
    const market = await prisma.market.create({
      data: {
        slug: slugify(def.title),
        title: def.title,
        question: def.title,
        description:
          `Mercado binario sobre: ${def.title} ` +
          'Cada contrato del resultado ganador paga $1.00 (100¢) al resolverse; el resto expira sin valor. ' +
          'El precio de mercado refleja la probabilidad implícita que asignan los participantes.',
        resolutionRules:
          'El mercado se resuelve "Sí" si el evento descrito ocurre de forma verificable mediante fuentes ' +
          'oficiales o de referencia (organismos públicos, medios de registro y datos primarios) antes de la ' +
          'fecha de cierre. En ausencia de confirmación verificable al cierre, se resuelve "No". ' +
          'Las disputas se revisan por el comité de resolución dentro de las 48 horas siguientes.',
        status: 'OPEN',
        featured: def.featured,
        categoryId: categories.get(def.category)!,
        createdById: admin.id,
        closesAt: new Date(Date.now() + def.closesInDays * DAY),
        createdAt: start,
        outcomes: {
          create: [
            { label: 'Sí', index: 0, lastPriceCents: def.p0 },
            { label: 'No', index: 1, lastPriceCents: PAYOUT - def.p0 },
          ],
        },
      },
      include: { outcomes: true },
    });
    markets.push({
      id: market.id,
      yesId: market.outcomes.find((o) => o.index === 0)!.id,
      noId: market.outcomes.find((o) => o.index === 1)!.id,
      def,
    });
  }

  console.log('→ Historial de trades (acuñaciones consistentes)…');
  // Paseo aleatorio de precios por mercado, fusionado cronológicamente.
  const sim: SimTrade[] = [];
  const lastPrice: number[] = [];
  for (const [index, market] of markets.entries()) {
    let price = market.def.p0;
    const steps = 40;
    for (let s = 0; s < steps; s++) {
      price = Math.min(95, Math.max(5, price + Math.round((Math.random() - 0.5) * 8)));
      const at = new Date(start.getTime() + ((s + 1) / steps) * 13.5 * DAY + Math.random() * 3_600_000);
      sim.push({ marketIndex: index, price, quantity: 10 + Math.floor(Math.random() * 50), at });
    }
    lastPrice[index] = price;
  }
  sim.sort((a, b) => a.at.getTime() - b.at.getTime());

  const demoWallet = wallets.get(demo.id)!;
  const makerWallet = wallets.get(maker.id)!;
  const positions = new Map<string, { userId: string; marketId: string; outcomeId: string; qty: number; cost: bigint }>();
  const candles = new Map<string, { outcomeId: string; bucket: Date; o: number; h: number; l: number; c: number; v: number }>();
  const marketStats = markets.map(() => ({ volume: 0n, trades: 0, oi: 0 }));

  const addPosition = (userId: string, marketId: string, outcomeId: string, qty: number, cost: bigint) => {
    const key = `${userId}:${outcomeId}`;
    const existing = positions.get(key) ?? { userId, marketId, outcomeId, qty: 0, cost: 0n };
    existing.qty += qty;
    existing.cost += cost;
    positions.set(key, existing);
  };

  const addCandle = (outcomeId: string, at: Date, price: number, volume: number) => {
    const bucket = new Date(Math.floor(at.getTime() / 60_000) * 60_000);
    const key = `${outcomeId}:${bucket.getTime()}`;
    const candle = candles.get(key);
    if (!candle) {
      candles.set(key, { outcomeId, bucket, o: price, h: price, l: price, c: price, v: volume });
    } else {
      candle.h = Math.max(candle.h, price);
      candle.l = Math.min(candle.l, price);
      candle.c = price;
      candle.v += volume;
    }
  };

  const orderRows: any[] = [];
  const tradeRows: any[] = [];

  for (const t of sim) {
    const market = markets[t.marketIndex];
    const yesCost = BigInt(t.price * t.quantity);
    const noCost = BigInt((PAYOUT - t.price) * t.quantity);

    const takerOrderId = randomUUID();
    const makerOrderId = randomUUID();
    orderRows.push(
      {
        id: takerOrderId,
        userId: demo.id,
        marketId: market.id,
        outcomeId: market.yesId,
        side: 'BUY',
        type: 'LIMIT',
        status: 'FILLED',
        limitPriceCents: t.price,
        quantity: t.quantity,
        filledQuantity: t.quantity,
        remainingQuantity: 0,
        avgFillPriceCents: t.price,
        createdAt: t.at,
        updatedAt: t.at,
        closedAt: t.at,
      },
      {
        id: makerOrderId,
        userId: maker.id,
        marketId: market.id,
        outcomeId: market.noId,
        side: 'BUY',
        type: 'LIMIT',
        status: 'FILLED',
        limitPriceCents: PAYOUT - t.price,
        quantity: t.quantity,
        filledQuantity: t.quantity,
        remainingQuantity: 0,
        avgFillPriceCents: PAYOUT - t.price,
        createdAt: new Date(t.at.getTime() - 1000),
        updatedAt: t.at,
        closedAt: t.at,
      },
    );

    const tradeId = randomUUID();
    tradeRows.push({
      id: tradeId,
      marketId: market.id,
      outcomeId: market.yesId,
      kind: 'MINT',
      priceCents: t.price,
      quantity: t.quantity,
      takerSide: 'BUY',
      makerOrderId,
      takerOrderId,
      makerUserId: maker.id,
      takerUserId: demo.id,
      feeCents: 0n,
      createdAt: t.at,
    });

    applyEntry(demoWallet, 'TRADE_DEBIT', -yesCost, 0n, t.at, `Compra ${t.quantity} × ${t.price}¢`, 'Trade', tradeId);
    applyEntry(makerWallet, 'TRADE_DEBIT', -noCost, 0n, t.at, `Compra (acuñación) ${t.quantity} × ${PAYOUT - t.price}¢`, 'Trade', tradeId);

    addPosition(demo.id, market.id, market.yesId, t.quantity, yesCost);
    addPosition(maker.id, market.id, market.noId, t.quantity, noCost);
    addCandle(market.yesId, t.at, t.price, t.quantity);
    addCandle(market.noId, t.at, PAYOUT - t.price, t.quantity);

    const stats = marketStats[t.marketIndex];
    stats.volume += yesCost;
    stats.trades += 1;
    stats.oi += t.quantity;
  }

  console.log('→ Liquidez en reposo (libros de órdenes)…');
  const now = new Date();
  for (const [index, market] of markets.entries()) {
    const price = lastPrice[index];
    for (const [outcomeId, base] of [
      [market.yesId, price],
      [market.noId, PAYOUT - price],
    ] as const) {
      for (const offset of [3, 6, 9]) {
        const bid = base - offset;
        if (bid < 1) continue;
        const quantity = 150 + Math.floor(Math.random() * 250);
        const lock = BigInt(bid * quantity);
        const orderId = randomUUID();
        orderRows.push({
          id: orderId,
          userId: maker.id,
          marketId: market.id,
          outcomeId,
          side: 'BUY',
          type: 'LIMIT',
          status: 'OPEN',
          limitPriceCents: bid,
          quantity,
          filledQuantity: 0,
          remainingQuantity: quantity,
          lockedCents: lock,
          createdAt: now,
          updatedAt: now,
        });
        applyEntry(makerWallet, 'ORDER_LOCK', -lock, lock, now, `Bloqueo por orden límite (${quantity} × ${bid}¢)`, 'Order', orderId);
      }
    }
  }

  console.log('→ Persistiendo…');
  await prisma.order.createMany({ data: orderRows });
  await prisma.trade.createMany({ data: tradeRows });
  await prisma.position.createMany({
    data: [...positions.values()].map((p) => ({
      userId: p.userId,
      marketId: p.marketId,
      outcomeId: p.outcomeId,
      quantity: p.qty,
      costBasisCents: p.cost,
    })),
  });
  await prisma.priceCandle.createMany({
    data: [...candles.values()].map((c) => ({
      outcomeId: c.outcomeId,
      interval: '1m',
      bucketStart: c.bucket,
      openCents: c.o,
      highCents: c.h,
      lowCents: c.l,
      closeCents: c.c,
      volume: c.v,
    })),
  });

  for (const [userId, state] of wallets) {
    await prisma.wallet.update({
      where: { userId },
      data: { availableCents: state.available, lockedCents: state.locked },
    });
    await prisma.ledgerEntry.createMany({
      data: state.entries.map((e) => ({ walletId: state.id, ...e })),
    });
  }

  for (const [index, market] of markets.entries()) {
    const stats = marketStats[index];
    await prisma.market.update({
      where: { id: market.id },
      data: {
        totalVolumeCents: stats.volume,
        tradesCount: stats.trades,
        openInterest: stats.oi,
      },
    });
    await prisma.marketOutcome.update({
      where: { id: market.yesId },
      data: { lastPriceCents: lastPrice[index] },
    });
    await prisma.marketOutcome.update({
      where: { id: market.noId },
      data: { lastPriceCents: PAYOUT - lastPrice[index] },
    });
  }

  console.log('→ Comentarios de ejemplo…');
  await prisma.comment.createMany({
    data: [
      {
        marketId: markets[0].id,
        userId: demo.id,
        body: 'El último dato de empleo hace mucho más probable el recorte. Estoy acumulando SÍ por debajo de 60¢.',
      },
      {
        marketId: markets[0].id,
        userId: maker.id,
        body: 'La curva de futuros ya descuenta dos recortes; este mercado sigue barato en mi opinión.',
      },
      {
        marketId: markets[1].id,
        userId: demo.id,
        body: 'Los flujos de los ETF llevan tres semanas en positivo. El techo anterior no significa nada aquí.',
      },
    ],
  });
  await prisma.favorite.createMany({
    data: [
      { userId: demo.id, marketId: markets[0].id },
      { userId: demo.id, marketId: markets[1].id },
      { userId: demo.id, marketId: markets[3].id },
    ],
  });

  console.log('\n✔ Seed completado.');
  console.log('  Cuentas (contraseña: Meridian2026!):');
  console.log('   · admin@meridian.dev  (ADMIN)');
  console.log('   · demo@meridian.dev   (USER, con posiciones e historial)');
  console.log('   · maker@meridian.dev  (USER, market maker con liquidez en reposo)');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
