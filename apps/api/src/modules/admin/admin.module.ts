import { Module } from '@nestjs/common';
import { TradingModule } from '../trading/trading.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [TradingModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
