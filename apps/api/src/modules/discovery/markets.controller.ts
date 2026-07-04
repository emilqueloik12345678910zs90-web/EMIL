import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { MarketStatus } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { MarketsService, MarketSort } from './markets.service';

class ListMarketsDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsEnum(MarketStatus)
  status?: MarketStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(['volume', 'newest', 'closing', 'activity'])
  sort?: MarketSort;
}

class AddCommentDto {
  @IsString()
  @Length(1, 2000)
  body!: string;

  @IsOptional()
  @IsString()
  parentId?: string;
}

@ApiTags('markets')
@Controller()
export class MarketsController {
  constructor(private readonly markets: MarketsService) {}

  @Public()
  @Get('markets')
  @ApiOperation({ summary: 'Explorador de mercados con filtros y ordenamiento' })
  list(@Query() query: ListMarketsDto) {
    return this.markets.list(
      {
        category: query.category,
        status: query.status,
        search: query.search,
        sort: query.sort,
      },
      query.page,
      query.pageSize,
    );
  }

  @Public()
  @Get('markets/:slug')
  @ApiOperation({ summary: 'Detalle de un mercado por slug' })
  detail(@Param('slug') slug: string) {
    return this.markets.getBySlug(slug);
  }

  @Public()
  @Get('markets/:marketId/comments')
  comments(@Param('marketId') marketId: string, @Query() { page, pageSize }: PaginationDto) {
    return this.markets.listComments(marketId, page, pageSize);
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('markets/:marketId/comments')
  addComment(
    @CurrentUser() user: AuthUser,
    @Param('marketId') marketId: string,
    @Body() dto: AddCommentDto,
  ) {
    return this.markets.addComment(user.id, marketId, dto.body, dto.parentId);
  }

  @ApiBearerAuth()
  @Delete('comments/:id')
  deleteComment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const isModerator = user.role === 'MODERATOR' || user.role === 'ADMIN';
    return this.markets.deleteComment(user.id, isModerator, id);
  }

  @ApiBearerAuth()
  @Put('markets/:marketId/favorite')
  addFavorite(@CurrentUser() user: AuthUser, @Param('marketId') marketId: string) {
    return this.markets.addFavorite(user.id, marketId);
  }

  @ApiBearerAuth()
  @Delete('markets/:marketId/favorite')
  removeFavorite(@CurrentUser() user: AuthUser, @Param('marketId') marketId: string) {
    return this.markets.removeFavorite(user.id, marketId);
  }

  @ApiBearerAuth()
  @Get('favorites')
  favorites(@CurrentUser() user: AuthUser) {
    return this.markets.listFavorites(user.id);
  }
}
