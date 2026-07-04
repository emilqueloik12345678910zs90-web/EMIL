import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MarketStatus, UserRole, UserStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { SettlementService } from '../trading/application/settlement.service';
import { AdminService } from './admin.service';

class CreateMarketDto {
  @IsString()
  @Length(8, 160)
  title!: string;

  @IsString()
  @Length(8, 300)
  question!: string;

  @IsString()
  @Length(10, 10_000)
  description!: string;

  @IsString()
  @Length(10, 10_000)
  resolutionRules!: string;

  @IsString()
  categoryId!: string;

  @Type(() => Date)
  @IsDate()
  closesAt!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  tags?: string[];
}

class UpdateMarketDto {
  @IsOptional()
  @IsString()
  @Length(8, 160)
  title?: string;

  @IsOptional()
  @IsString()
  @Length(8, 300)
  question?: string;

  @IsOptional()
  @IsString()
  @Length(10, 10_000)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(10, 10_000)
  resolutionRules?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  closesAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}

class ResolveMarketDto {
  @IsString()
  winningOutcomeId!: string;
}

class CategoryDto {
  @IsString()
  @Length(2, 60)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @Length(2, 60)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

class SearchDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

class UpdateRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;
}

class UpdateStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status!: UserStatus;
}

class AuditQueryDto extends PaginationDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  entityType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  action?: string;
}

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly settlement: SettlementService,
  ) {}

  // ─────────────────────────────── Mercados ─────────────────────────────

  @Get('markets')
  listMarkets(@Query() { page, pageSize, search }: SearchDto) {
    return this.admin.listMarkets(page, pageSize, search);
  }

  @Post('markets')
  @ApiOperation({ summary: 'Crear mercado (nace en DRAFT)' })
  createMarket(@CurrentUser() user: AuthUser, @Body() dto: CreateMarketDto) {
    return this.admin.createMarket(user.id, dto);
  }

  @Patch('markets/:id')
  updateMarket(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateMarketDto) {
    return this.admin.updateMarket(user.id, id, dto);
  }

  @Post('markets/:id/open')
  open(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.settlement.transition(id, MarketStatus.OPEN, user.id);
  }

  @Post('markets/:id/suspend')
  suspend(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.settlement.transition(id, MarketStatus.SUSPENDED, user.id);
  }

  @Post('markets/:id/close')
  @ApiOperation({ summary: 'Cerrar: cancela órdenes abiertas y libera locks' })
  close(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.settlement.transition(id, MarketStatus.CLOSED, user.id);
  }

  @Post('markets/:id/resolve')
  @ApiOperation({ summary: 'Resolver un mercado cerrado y pagar 100¢/share al ganador' })
  resolve(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ResolveMarketDto) {
    return this.settlement.resolve(id, dto.winningOutcomeId, user.id);
  }

  @Post('markets/:id/cancel')
  @ApiOperation({ summary: 'Cancelar: reembolsa posiciones a coste medio' })
  cancelMarket(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.settlement.transition(id, MarketStatus.CANCELLED, user.id);
  }

  // ────────────────────────────── Categorías ────────────────────────────

  @Post('categories')
  createCategory(@CurrentUser() user: AuthUser, @Body() dto: CategoryDto) {
    return this.admin.createCategory(user.id, dto);
  }

  @Patch('categories/:id')
  updateCategory(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.admin.updateCategory(user.id, id, dto);
  }

  @Delete('categories/:id')
  deleteCategory(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.admin.deleteCategory(user.id, id);
  }

  // ─────────────────────────────── Usuarios ─────────────────────────────

  @Get('users')
  listUsers(@Query() { page, pageSize, search }: SearchDto) {
    return this.admin.listUsers(page, pageSize, search);
  }

  @Patch('users/:id/role')
  updateRole(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    return this.admin.updateUserRole(user.id, id, dto.role);
  }

  @Patch('users/:id/status')
  updateStatus(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.admin.updateUserStatus(user.id, id, dto.status);
  }

  // ─────────────────────────── Auditoría y métricas ─────────────────────

  @Get('audit-logs')
  auditLogs(@Query() query: AuditQueryDto) {
    return this.admin.listAuditLogs(query.page, query.pageSize, {
      entityType: query.entityType,
      action: query.action,
    });
  }

  @Get('metrics')
  metrics() {
    return this.admin.getMetrics();
  }
}
