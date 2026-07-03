import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthUser, CurrentUser } from '../../../common/decorators/current-user.decorator';
import { OrdersService } from '../application/orders.service';
import { ListOrdersDto, PlaceOrderDto } from './dto/orders.dto';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Colocar una orden (LIMIT o MARKET)' })
  place(@CurrentUser() user: AuthUser, @Body() dto: PlaceOrderDto) {
    return this.orders.placeOrder(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Órdenes del usuario (filtro por estado y mercado)' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListOrdersDto) {
    return this.orders.listUserOrders(
      user.id,
      { status: query.status, marketId: query.marketId },
      query.page,
      query.pageSize,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancelar una orden abierta' })
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.cancelOrder(user.id, id);
  }
}
