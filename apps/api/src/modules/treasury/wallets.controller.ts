import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { WalletsService } from './wallets.service';

class AmountDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountCents!: number;
}

@ApiTags('wallets')
@ApiBearerAuth()
@Controller('wallets')
export class WalletsController {
  constructor(private readonly wallets: WalletsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Billetera del usuario autenticado' })
  getMine(@CurrentUser() user: AuthUser) {
    return this.wallets.getByUserId(user.id);
  }

  @Get('me/ledger')
  @ApiOperation({ summary: 'Movimientos del libro mayor (paginado)' })
  getLedger(@CurrentUser() user: AuthUser, @Query() { page, pageSize }: PaginationDto) {
    return this.wallets.getLedger(user.id, page, pageSize);
  }

  @Post('me/deposit')
  @ApiOperation({ summary: 'Depósito de demostración' })
  deposit(@CurrentUser() user: AuthUser, @Body() dto: AmountDto) {
    return this.wallets.demoDeposit(user.id, BigInt(dto.amountCents));
  }

  @Post('me/withdraw')
  @ApiOperation({ summary: 'Retiro de fondos' })
  withdraw(@CurrentUser() user: AuthUser, @Body() dto: AmountDto) {
    return this.wallets.withdraw(user.id, BigInt(dto.amountCents));
  }
}
