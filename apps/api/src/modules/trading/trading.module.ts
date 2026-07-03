import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { TreasuryModule } from '../treasury/treasury.module';
import { BookHydrator } from './application/book-hydrator.service';
import { BookPublisher } from './application/book-publisher.service';
import { CandlesService } from './application/candles.service';
import { MarketSequencer } from './application/market-sequencer';
import { OrdersService } from './application/orders.service';
import { PortfolioService } from './application/portfolio.service';
import { SettlementService } from './application/settlement.service';
import { MarketDataController } from './presentation/market-data.controller';
import { OrdersController } from './presentation/orders.controller';
import { PortfolioController } from './presentation/portfolio.controller';

@Module({
  imports: [TreasuryModule, NotificationsModule],
  controllers: [OrdersController, PortfolioController, MarketDataController],
  providers: [
    MarketSequencer,
    BookHydrator,
    BookPublisher,
    CandlesService,
    OrdersService,
    PortfolioService,
    SettlementService,
  ],
  exports: [SettlementService, BookPublisher],
})
export class TradingModule {}
