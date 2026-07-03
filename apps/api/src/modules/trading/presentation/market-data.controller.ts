import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { BookPublisher } from '../application/book-publisher.service';
import { CandlesService } from '../application/candles.service';
import { CandlesQueryDto, TradesQueryDto } from './dto/orders.dto';

@ApiTags('market-data')
@Controller('markets')
export class MarketDataController {
  constructor(
    private readonly bookPublisher: BookPublisher,
    private readonly candles: CandlesService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Get(':marketId/book')
  @ApiOperation({ summary: 'Libro de órdenes agregado (liquidez directa + sintética)' })
  book(@Param('marketId') marketId: string) {
    return this.bookPublisher.snapshotMarket(marketId);
  }

  @Public()
  @Get(':marketId/trades')
  @ApiOperation({ summary: 'Operaciones recientes (cursor por id)' })
  async trades(@Param('marketId') marketId: string, @Query() query: TradesQueryDto) {
    const rows = await this.prisma.trade.findMany({
      where: { marketId },
      orderBy: { createdAt: 'desc' },
      take: query.limit,
      ...(query.before ? { cursor: { id: query.before }, skip: 1 } : {}),
      select: {
        id: true,
        outcomeId: true,
        kind: true,
        priceCents: true,
        quantity: true,
        takerSide: true,
        createdAt: true,
      },
    });
    return { data: rows, nextCursor: rows.length === query.limit ? rows[rows.length - 1].id : null };
  }

  @Public()
  @Get(':marketId/candles')
  @ApiOperation({ summary: 'Velas OHLCV de un outcome (1m, 1h, 1d)' })
  async getCandles(@Param('marketId') marketId: string, @Query() query: CandlesQueryDto) {
    const outcome = await this.prisma.marketOutcome.findFirst({
      where: { id: query.outcomeId, marketId },
      select: { id: true },
    });
    if (!outcome) return [];
    return this.candles.getCandles(query.outcomeId, query.interval);
  }
}
