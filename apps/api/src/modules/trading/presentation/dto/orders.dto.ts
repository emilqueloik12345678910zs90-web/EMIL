import { OrderSide, OrderType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '../../../../common/dto/pagination.dto';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS } from '../../domain/types';

export class PlaceOrderDto {
  @IsString()
  marketId!: string;

  @IsString()
  outcomeId!: string;

  @IsEnum(OrderSide)
  side!: OrderSide;

  @IsEnum(OrderType)
  type!: OrderType;

  @ValidateIf((o) => o.type === 'LIMIT')
  @Type(() => Number)
  @IsInt()
  @Min(MIN_PRICE_CENTS)
  @Max(MAX_PRICE_CENTS)
  limitPriceCents?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  quantity!: number;
}

export class ListOrdersDto extends PaginationDto {
  @IsOptional()
  @IsIn(['open', 'closed'])
  status?: 'open' | 'closed';

  @IsOptional()
  @IsString()
  marketId?: string;
}

export class CandlesQueryDto {
  @IsString()
  outcomeId!: string;

  @IsOptional()
  @IsIn(['1m', '1h', '1d'])
  interval: '1m' | '1h' | '1d' = '1h';
}

export class TradesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 50;

  @IsOptional()
  @IsString()
  before?: string;
}
