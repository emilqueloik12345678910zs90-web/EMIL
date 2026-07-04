import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { serialize } from '../../common/interceptors/serialize.interceptor';
import {
  BookChangedEvent,
  DomainEvent,
  MarketStatusChangedEvent,
  NotificationCreatedEvent,
  OrderUpdatedEvent,
  TradeExecutedEvent,
  WalletUpdatedEvent,
} from '../../infra/events/domain-events';

/**
 * Puente eventos de dominio → WebSocket (docs/realtime.md).
 * Salas públicas `market:{id}` y privadas `user:{id}` (JWT en el handshake).
 * Los eventos llegan aquí sólo después del commit de sus transacciones.
 */
@WebSocketGateway({ namespace: '/ws' })
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  handleConnection(socket: Socket): void {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return;
    try {
      const payload = this.jwt.verify<{ sub: string; typ: string }>(token);
      if (payload.typ === 'access') {
        void socket.join(`user:${payload.sub}`);
      }
    } catch {
      // Token inválido: la conexión sigue viva sólo para salas públicas.
    }
  }

  @SubscribeMessage('market:subscribe')
  subscribeMarket(@ConnectedSocket() socket: Socket, @MessageBody() body: { marketId?: string }) {
    if (typeof body?.marketId === 'string' && body.marketId.length <= 64) {
      void socket.join(`market:${body.marketId}`);
    }
  }

  @SubscribeMessage('market:unsubscribe')
  unsubscribeMarket(@ConnectedSocket() socket: Socket, @MessageBody() body: { marketId?: string }) {
    if (typeof body?.marketId === 'string') {
      void socket.leave(`market:${body.marketId}`);
    }
  }

  // ───────────────────── Eventos de dominio → emisión ───────────────────

  @OnEvent(DomainEvent.TradeExecuted)
  onTrade(event: TradeExecutedEvent): void {
    this.emitToMarket(event.marketId, 'market:trade', event);
    this.emitToMarket(event.marketId, 'market:price', {
      marketId: event.marketId,
      lastPrices: event.lastPrices,
    });
  }

  @OnEvent(DomainEvent.BookChanged)
  onBook(event: BookChangedEvent): void {
    this.emitToMarket(event.marketId, 'market:book', event);
  }

  @OnEvent(DomainEvent.MarketStatusChanged)
  onMarketStatus(event: MarketStatusChangedEvent): void {
    this.emitToMarket(event.marketId, 'market:status', event);
  }

  @OnEvent(DomainEvent.OrderUpdated)
  onOrder(event: OrderUpdatedEvent): void {
    this.emitToUser(event.userId, 'order:update', event);
  }

  @OnEvent(DomainEvent.WalletUpdated)
  onWallet(event: WalletUpdatedEvent): void {
    this.emitToUser(event.userId, 'wallet:update', {
      availableCents: event.availableCents,
      lockedCents: event.lockedCents,
    });
  }

  @OnEvent(DomainEvent.NotificationCreated)
  onNotification(event: NotificationCreatedEvent): void {
    this.emitToUser(event.userId, 'notification:new', event.notification);
  }

  private emitToMarket(marketId: string, name: string, payload: unknown): void {
    this.safeEmit(`market:${marketId}`, name, payload);
  }

  private emitToUser(userId: string, name: string, payload: unknown): void {
    this.safeEmit(`user:${userId}`, name, payload);
  }

  private safeEmit(room: string, name: string, payload: unknown): void {
    try {
      this.server.to(room).emit(name, serialize(payload));
    } catch (err) {
      this.logger.warn(`Fallo emitiendo ${name}: ${(err as Error).message}`);
    }
  }
}
