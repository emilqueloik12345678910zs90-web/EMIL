import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../infra/prisma/prisma.service';

export interface CandlePoint {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

const WINDOWS: Record<string, number> = {
  '1m': 24 * 3600 * 1000,
  '1h': 30 * 86_400_000,
  '1d': 365 * 86_400_000,
};

/**
 * Lecturas de velas: 1m se sirve directo; 1h y 1d se agregan on-read desde
 * las velas de 1m (suficiente hasta la etapa 3 de escala — ADR-0004).
 */
@Injectable()
export class CandlesService {
  constructor(private readonly prisma: PrismaService) {}

  async getCandles(outcomeId: string, interval: '1m' | '1h' | '1d'): Promise<CandlePoint[]> {
    const from = new Date(Date.now() - WINDOWS[interval]);

    if (interval === '1m') {
      const rows = await this.prisma.priceCandle.findMany({
        where: { outcomeId, interval: '1m', bucketStart: { gte: from } },
        orderBy: { bucketStart: 'asc' },
      });
      return rows.map((r) => ({
        t: r.bucketStart.toISOString(),
        o: r.openCents,
        h: r.highCents,
        l: r.lowCents,
        c: r.closeCents,
        v: r.volume,
      }));
    }

    const unit = interval === '1h' ? 'hour' : 'day';
    const rows = await this.prisma.$queryRaw<
      { bucket: Date; o: number; h: number; l: number; c: number; v: number }[]
    >(Prisma.sql`
      SELECT date_trunc(${unit}, "bucketStart")                              AS bucket,
             (array_agg("openCents" ORDER BY "bucketStart" ASC))[1]          AS o,
             MAX("highCents")                                                AS h,
             MIN("lowCents")                                                 AS l,
             (array_agg("closeCents" ORDER BY "bucketStart" DESC))[1]        AS c,
             SUM(volume)::int                                                AS v
      FROM "PriceCandle"
      WHERE "outcomeId" = ${outcomeId} AND interval = '1m' AND "bucketStart" >= ${from}
      GROUP BY bucket
      ORDER BY bucket ASC
    `);
    return rows.map((r) => ({
      t: r.bucket.toISOString(),
      o: r.o,
      h: r.h,
      l: r.l,
      c: r.c,
      v: r.v,
    }));
  }
}
