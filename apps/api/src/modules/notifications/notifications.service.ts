import { Injectable } from '@nestjs/common';
import { NotificationType, Prisma } from '@prisma/client';
import { paginated, Paginated } from '../../common/dto/pagination.dto';
import { DomainEventBus } from '../../infra/events/domain-event-bus';
import { DomainEvent } from '../../infra/events/domain-events';
import { PrismaService, Tx } from '../../infra/prisma/prisma.service';

export interface NotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  data?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bus: DomainEventBus,
  ) {}

  /** Crea y publica inmediatamente (para operaciones fuera de transacciones largas). */
  async create(userId: string, input: NotificationInput) {
    const notification = await this.prisma.notification.create({
      data: { userId, ...input },
    });
    this.publish(userId, notification);
    return notification;
  }

  /**
   * Crea dentro de la transacción del llamador y devuelve un callback para
   * publicar el evento DESPUÉS del commit (regla de docs/domain-model.md).
   */
  async createInTx(tx: Tx, userId: string, input: NotificationInput): Promise<() => void> {
    const notification = await tx.notification.create({ data: { userId, ...input } });
    return () => this.publish(userId, notification);
  }

  private publish(
    userId: string,
    notification: {
      id: string;
      type: NotificationType;
      title: string;
      body: string;
      data: Prisma.JsonValue;
      createdAt: Date;
    },
  ): void {
    this.bus.publish(DomainEvent.NotificationCreated, {
      userId,
      notification: {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        createdAt: notification.createdAt.toISOString(),
      },
    });
  }

  async list(userId: string, page: number, pageSize: number): Promise<Paginated<unknown>> {
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return paginated(rows, total, page, pageSize);
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    const count = await this.prisma.notification.count({ where: { userId, readAt: null } });
    return { count };
  }

  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }
}
