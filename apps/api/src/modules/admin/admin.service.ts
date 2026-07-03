import { Injectable } from '@nestjs/common';
import { Prisma, UserRole, UserStatus } from '@prisma/client';
import { DomainErrors } from '../../common/errors/app.exception';
import { paginated, Paginated } from '../../common/dto/pagination.dto';
import { slugify } from '../../common/utils/slug.util';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface CreateMarketInput {
  title: string;
  question: string;
  description: string;
  resolutionRules: string;
  categoryId: string;
  closesAt: Date;
  imageUrl?: string;
  featured?: boolean;
  outcomes?: [string, string];
  tags?: string[];
}

export interface UpdateMarketInput {
  title?: string;
  question?: string;
  description?: string;
  resolutionRules?: string;
  categoryId?: string;
  closesAt?: Date;
  imageUrl?: string;
  featured?: boolean;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ─────────────────────────────── Mercados ─────────────────────────────

  async createMarket(actorId: string, input: CreateMarketInput) {
    const category = await this.prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw DomainErrors.notFound('Categoría');
    if (input.closesAt <= new Date()) {
      throw DomainErrors.invalidOrder('La fecha de cierre debe ser futura');
    }

    const slug = await this.uniqueSlug(input.title);
    const [yesLabel, noLabel] = input.outcomes ?? ['Sí', 'No'];

    const market = await this.prisma.market.create({
      data: {
        slug,
        title: input.title,
        question: input.question,
        description: input.description,
        resolutionRules: input.resolutionRules,
        categoryId: input.categoryId,
        createdById: actorId,
        closesAt: input.closesAt,
        imageUrl: input.imageUrl,
        featured: input.featured ?? false,
        outcomes: {
          create: [
            { label: yesLabel, index: 0 },
            { label: noLabel, index: 1 },
          ],
        },
        ...(input.tags?.length
          ? {
              tags: {
                create: input.tags.map((name) => ({
                  tag: {
                    connectOrCreate: {
                      where: { slug: slugify(name) },
                      create: { slug: slugify(name), name },
                    },
                  },
                })),
              },
            }
          : {}),
      },
      include: { outcomes: true, category: true },
    });

    await this.audit.log({
      actorId,
      action: 'market.created',
      entityType: 'Market',
      entityId: market.id,
      metadata: { title: market.title },
    });
    return market;
  }

  async updateMarket(actorId: string, marketId: string, input: UpdateMarketInput) {
    const market = await this.prisma.market.findUnique({ where: { id: marketId } });
    if (!market) throw DomainErrors.notFound('Mercado');
    if (market.status === 'RESOLVED' || market.status === 'CANCELLED') {
      throw DomainErrors.invalidTransition(market.status, 'editar');
    }
    if (input.closesAt && input.closesAt <= new Date()) {
      throw DomainErrors.invalidOrder('La fecha de cierre debe ser futura');
    }

    const updated = await this.prisma.market.update({
      where: { id: marketId },
      data: input,
      include: { outcomes: true, category: true },
    });
    await this.audit.log({
      actorId,
      action: 'market.updated',
      entityType: 'Market',
      entityId: marketId,
      metadata: { fields: Object.keys(input) },
    });
    return updated;
  }

  async listMarkets(page: number, pageSize: number, search?: string): Promise<Paginated<unknown>> {
    const where: Prisma.MarketWhereInput = search
      ? { title: { contains: search, mode: 'insensitive' } }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.market.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { category: true, outcomes: { orderBy: { index: 'asc' } } },
      }),
      this.prisma.market.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  // ────────────────────────────── Categorías ────────────────────────────

  async createCategory(actorId: string, input: { name: string; description?: string; icon?: string; sortOrder?: number }) {
    const slug = slugify(input.name);
    const existing = await this.prisma.category.findUnique({ where: { slug } });
    if (existing) throw DomainErrors.invalidOrder('Ya existe una categoría con ese nombre');
    const category = await this.prisma.category.create({ data: { ...input, slug } });
    await this.audit.log({
      actorId,
      action: 'category.created',
      entityType: 'Category',
      entityId: category.id,
    });
    return category;
  }

  async updateCategory(
    actorId: string,
    id: string,
    input: { name?: string; description?: string; icon?: string; sortOrder?: number },
  ) {
    const category = await this.prisma.category.update({ where: { id }, data: input });
    await this.audit.log({
      actorId,
      action: 'category.updated',
      entityType: 'Category',
      entityId: id,
    });
    return category;
  }

  async deleteCategory(actorId: string, id: string) {
    const marketsCount = await this.prisma.market.count({ where: { categoryId: id } });
    if (marketsCount > 0) {
      throw DomainErrors.invalidOrder('No se puede eliminar una categoría con mercados asociados');
    }
    await this.prisma.category.delete({ where: { id } });
    await this.audit.log({
      actorId,
      action: 'category.deleted',
      entityType: 'Category',
      entityId: id,
    });
    return { ok: true };
  }

  // ─────────────────────────────── Usuarios ─────────────────────────────

  async listUsers(page: number, pageSize: number, search?: string): Promise<Paginated<unknown>> {
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { profile: { displayName: { contains: search, mode: 'insensitive' } } },
            { profile: { handle: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          mfaEnabled: true,
          createdAt: true,
          profile: { select: { displayName: true, handle: true } },
          wallet: { select: { availableCents: true, lockedCents: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  async updateUserRole(actorId: string, userId: string, role: UserRole) {
    if (actorId === userId) {
      throw DomainErrors.invalidOrder('No puedes cambiar tu propio rol');
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data: { role } });
    await this.audit.log({
      actorId,
      action: 'user.role_changed',
      entityType: 'User',
      entityId: userId,
      metadata: { role },
    });
    return { id: user.id, role: user.role };
  }

  async updateUserStatus(actorId: string, userId: string, status: UserStatus) {
    if (actorId === userId) {
      throw DomainErrors.invalidOrder('No puedes cambiar tu propio estado');
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data: { status } });
    if (status !== 'ACTIVE') {
      await this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.log({
      actorId,
      action: 'user.status_changed',
      entityType: 'User',
      entityId: userId,
      metadata: { status },
    });
    return { id: user.id, status: user.status };
  }

  // ─────────────────────────── Auditoría y métricas ─────────────────────

  async listAuditLogs(
    page: number,
    pageSize: number,
    filters: { entityType?: string; action?: string },
  ): Promise<Paginated<unknown>> {
    const where: Prisma.AuditLogWhereInput = {
      entityType: filters.entityType,
      action: filters.action ? { contains: filters.action } : undefined,
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          actor: { select: { email: true, profile: { select: { displayName: true } } } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  async getMetrics() {
    const dayAgo = new Date(Date.now() - 86_400_000);
    const [
      usersTotal,
      usersToday,
      marketsByStatus,
      volumeAgg,
      tradesTotal,
      volume24hRows,
      trades24h,
      openInterestAgg,
      topMarkets,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { createdAt: { gte: dayAgo } } }),
      this.prisma.market.groupBy({ by: ['status'], _count: true }),
      this.prisma.market.aggregate({ _sum: { totalVolumeCents: true } }),
      this.prisma.trade.count(),
      this.prisma.$queryRaw<{ volume: bigint | null }[]>(Prisma.sql`
        SELECT SUM("priceCents"::bigint * quantity)::bigint AS volume
        FROM "Trade" WHERE "createdAt" >= ${dayAgo}
      `),
      this.prisma.trade.count({ where: { createdAt: { gte: dayAgo } } }),
      this.prisma.market.aggregate({ _sum: { openInterest: true } }),
      this.prisma.market.findMany({
        orderBy: { totalVolumeCents: 'desc' },
        take: 5,
        select: { id: true, slug: true, title: true, totalVolumeCents: true, tradesCount: true },
      }),
    ]);

    return {
      users: { total: usersTotal, last24h: usersToday },
      markets: Object.fromEntries(marketsByStatus.map((m) => [m.status, m._count])),
      volume: {
        totalCents: volumeAgg._sum.totalVolumeCents ?? 0n,
        last24hCents: volume24hRows[0]?.volume ?? 0n,
      },
      trades: { total: tradesTotal, last24h: trades24h },
      openInterest: openInterestAgg._sum.openInterest ?? 0,
      topMarkets,
    };
  }

  private async uniqueSlug(title: string): Promise<string> {
    const base = slugify(title);
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
      const taken = await this.prisma.market.findUnique({ where: { slug: candidate } });
      if (!taken) return candidate;
    }
    return `${base}-${Date.now().toString(36)}`;
  }
}
