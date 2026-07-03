import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { PortfolioService } from '../application/portfolio.service';

@ApiTags('portfolio')
@ApiBearerAuth()
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolio: PortfolioService) {}

  @Get()
  @ApiOperation({ summary: 'Resumen del portafolio: balances, posiciones, P&L, ROI' })
  get(@CurrentUser() user: AuthUser) {
    return this.portfolio.getPortfolio(user.id);
  }

  @Get('history')
  @ApiOperation({ summary: 'Historial de operaciones del usuario' })
  history(@CurrentUser() user: AuthUser, @Query() { page, pageSize }: PaginationDto) {
    return this.portfolio.getHistory(user.id, page, pageSize);
  }
}
