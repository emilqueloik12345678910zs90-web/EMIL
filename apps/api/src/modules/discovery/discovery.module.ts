import { Module } from '@nestjs/common';
import { CategoriesController } from './categories.controller';
import { MarketsController } from './markets.controller';
import { MarketsService } from './markets.service';

@Module({
  controllers: [MarketsController, CategoriesController],
  providers: [MarketsService],
  exports: [MarketsService],
})
export class DiscoveryModule {}
