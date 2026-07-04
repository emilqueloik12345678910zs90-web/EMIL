import { Injectable } from '@nestjs/common';
import { MarketStatus, Prisma } from '@prisma/client';
import { DomainErrors } from '../../common/errors/app.exception';
import { paginated, Paginated } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../infra/prisma/prisma.service';

export type MarketSort = 'volume' | 'newest' | 'closing' | 'activity';

export interface ListMarketsFilters {
  category?: string;
  status?: MarketStatus;
  search?: string;
  sort?: MarketSort;
  featured?: boolean;
}

const MARKET_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  question: true,
  imageUrl: true,
  status: true,
  featured: true,
  closesAt: true,
  resolvedAt: true,
  resolvedOutcomeId: true,
  totalVolumeCents: true,
  tradesCount: true,
  openInterest: true,
  createdAt: true,
  category: { select: { slug: true, name: true, icon: true } },
  outcomes: {
    orderBy: { index: 'asc' as const },
    select: { id: true, label: true, index: true, lastPriceCents: true },
  },
} satisfies Prisma.MarketSelect;

@Injectable()
export class MarketsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filters: ListMarketsFilters, page: number, pageSize: number): Promise<Paginated<unknown>> {
    const where: Prisma.MarketWhereInput = {
      status: filters.status ?? { in: ['OPEN', 'SUSPENDED', 'CLOSED', 'RESOLVED'] },
      featured: filters.featured ? true : undefined,
      category: filters.category ? { slug: filters.category } : undefined,
      ...(filters.search
        ? {
            OR: [
              { title: { contains: filters.search, mode: 'insensitive' } },
              { question: { contains: filters.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.MarketOrderByWithRelationInput[] =
      filters.sort === 'newest'
        ? [{ createdAt: 'desc' }]
        : filters.sort === 'closing'
          ? [{ closesAt: 'asc' }]
          : filters.sort === 'activity'
            ? [{ tradesCount: 'desc' }, { totalVolumeCents: 'desc' }]
            : [{ totalVolumeCents: 'desc' }, { createdAt: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.market.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: MARKET_CARD_SELECT,
      }),
      this.prisma.market.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  async getBySlug(slug: string) {
    const market = await this.prisma.market.findUnique({
      where: { slug },
      include: {
        category: { select: { slug: true, name: true, icon: true } },
        outcomes: { orderBy: { index: 'asc' } },
        tags: { include: { tag: true } },
        createdBy: { select: { profile: { select: { displayName: true, handle: true } } } },
        _count: { select: { comments: { where: { deletedAt: null } }, favorites: true } },
      },
    });
    if (!market || market.status === 'DRAFT') throw DomainErrors.notFound('Mercado');
    return {
      ...market,
      tags: market.tags.map((t) => t.tag),
      commentsCount: market._count.comments,
      favoritesCount: market._count.favorites,
      _count: undefined,
    };
  }

  // ────────────────────────────── Comentarios ───────────────────────────

  async listComments(marketId: string, page: number, pageSize: number): Promise<Paginated<unknown>> {
    const where = { marketId, deletedAt: null, parentId: null };
    const [rows, total] = await Promise.all([
      this.prisma.comment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { profile: { select: { displayName: true, handle: true, avatarUrl: true } } } },
          replies: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'asc' },
            take: 10,
            include: {
              user: {
                select: { profile: { select: { displayName: true, handle: true, avatarUrl: true } } },
              },
            },
          },
        },
      }),
      this.prisma.comment.count({ where }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  async addComment(userId: string, marketId: string, body: string, parentId?: string) {
    const market = await this.prisma.market.findUnique({ where: { id: marketId } });
    if (!market) throw DomainErrors.notFound('Mercado');
    if (parentId) {
      const parent = await this.prisma.comment.findFirst({
        where: { id: parentId, marketId, deletedAt: null },
      });
      if (!parent) throw DomainErrors.notFound('Comentario');
    }
    return this.prisma.comment.create({
      data: { userId, marketId, body, parentId },
      include: {
        user: { select: { profile: { select: { displayName: true, handle: true, avatarUrl: true } } } },
      },
    });
  }

  async deleteComment(userId: string, isModerator: boolean, commentId: string) {
    const comment = await this.prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.deletedAt) throw DomainErrors.notFound('Comentario');
    if (comment.userId !== userId && !isModerator) throw DomainErrors.forbidden();
    await this.prisma.comment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    });
    return { ok: true };
  }

  // ─────────────────────────────── Favoritos ────────────────────────────

  async addFavorite(userId: string, marketId: string) {
    const market = await this.prisma.market.findUnique({ where: { id: marketId } });
    if (!market) throw DomainErrors.notFound('Mercado');
    await this.prisma.favorite.upsert({
      where: { userId_marketId: { userId, marketId } },
      create: { userId, marketId },
      update: {},
    });
    return { ok: true };
  }

  async removeFavorite(userId: string, marketId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId, marketId } });
    return { ok: true };
  }

  async listFavorites(userId: string) {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { market: { select: MARKET_CARD_SELECT } },
    });
    return favorites.map((f) => f.market);
  }
}
