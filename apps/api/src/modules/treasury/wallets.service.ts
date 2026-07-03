import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LedgerEntryType, Prisma } from '@prisma/client';
import { DomainErrors } from '../../common/errors/app.exception';
import { paginated, Paginated } from '../../common/dto/pagination.dto';
import { DomainEventBus } from '../../infra/events/domain-event-bus';
import { DomainEvent } from '../../infra/events/domain-events';
import { PrismaService, Tx } from '../../infra/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

export interface LedgerMutation {
  type: LedgerEntryType;
  availableDelta: bigint;
  lockedDelta: bigint;
  referenceType?: string;
  referenceId?: string;
  description?: string;
}

export interface WalletBalances {
  availableCents: bigint;
  lockedCents: bigint;
}

const MAX_DEMO_DEPOSIT_CENTS = 10_000_00n;

/**
 * Única puerta de entrada a mutaciones de saldo (docs/domain-model.md).
 * `applyEntry` es atómico y race-safe: el UPDATE condicional garantiza que
 * ningún balance quede negativo aunque dos transacciones compitan.
 */
@Injectable()
export class WalletsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly bus: DomainEventBus,
    private readonly notifications: NotificationsService,
  ) {}

  async getOrCreate(userId: string, tx: Tx = this.prisma) {
    const existing = await tx.wallet.findUnique({ where: { userId } });
    if (existing) return existing;
    return tx.wallet.create({ data: { userId } });
  }

  async getByUserId(userId: string) {
    return this.getOrCreate(userId);
  }

  /**
   * Aplica un asiento al ledger dentro de la transacción del llamador.
   * Lanza INSUFFICIENT_FUNDS si el resultado dejaría un balance negativo.
   */
  async applyEntry(tx: Tx, walletId: string, mutation: LedgerMutation): Promise<WalletBalances> {
    const rows = await tx.$queryRaw<{ availableCents: bigint; lockedCents: bigint }[]>(
      Prisma.sql`
        UPDATE "Wallet"
        SET "availableCents" = "availableCents" + ${mutation.availableDelta},
            "lockedCents"    = "lockedCents" + ${mutation.lockedDelta},
            "updatedAt"      = now()
        WHERE id = ${walletId}
          AND "availableCents" + ${mutation.availableDelta} >= 0
          AND "lockedCents" + ${mutation.lockedDelta} >= 0
        RETURNING "availableCents", "lockedCents"
      `,
    );
    if (rows.length === 0) {
      throw DomainErrors.insufficientFunds();
    }
    const balances = rows[0];
    await tx.ledgerEntry.create({
      data: {
        walletId,
        type: mutation.type,
        availableDelta: mutation.availableDelta,
        lockedDelta: mutation.lockedDelta,
        availableAfter: balances.availableCents,
        lockedAfter: balances.lockedCents,
        referenceType: mutation.referenceType,
        referenceId: mutation.referenceId,
        description: mutation.description,
      },
    });
    return balances;
  }

  async getLedger(userId: string, page: number, pageSize: number): Promise<Paginated<unknown>> {
    const wallet = await this.getOrCreate(userId);
    const [entries, total] = await Promise.all([
      this.prisma.ledgerEntry.findMany({
        where: { walletId: wallet.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.ledgerEntry.count({ where: { walletId: wallet.id } }),
    ]);
    return paginated(entries, total, page, pageSize);
  }

  /** Depósito de saldo de demostración (gated por ENABLE_DEMO_DEPOSITS). */
  async demoDeposit(userId: string, amountCents: bigint) {
    if (!this.config.get<boolean>('demoDepositsEnabled')) {
      throw DomainErrors.featureDisabled('El depósito de demostración');
    }
    if (amountCents <= 0n || amountCents > MAX_DEMO_DEPOSIT_CENTS) {
      throw DomainErrors.invalidOrder(
        `El depósito debe estar entre $0.01 y $${Number(MAX_DEMO_DEPOSIT_CENTS) / 100}`,
      );
    }
    const wallet = await this.getOrCreate(userId);
    const balances = await this.prisma.$transaction((tx) =>
      this.applyEntry(tx, wallet.id, {
        type: 'DEPOSIT',
        availableDelta: amountCents,
        lockedDelta: 0n,
        description: 'Depósito de demostración',
      }),
    );
    this.publishBalance(userId, balances);
    await this.notifications.create(userId, {
      type: 'DEPOSIT_CONFIRMED',
      title: 'Depósito confirmado',
      body: `Se acreditaron $${(Number(amountCents) / 100).toFixed(2)} en tu billetera.`,
    });
    return balances;
  }

  async withdraw(userId: string, amountCents: bigint) {
    if (amountCents <= 0n) {
      throw DomainErrors.invalidOrder('El monto del retiro debe ser positivo');
    }
    const wallet = await this.getOrCreate(userId);
    const balances = await this.prisma.$transaction((tx) =>
      this.applyEntry(tx, wallet.id, {
        type: 'WITHDRAWAL',
        availableDelta: -amountCents,
        lockedDelta: 0n,
        description: 'Retiro de fondos',
      }),
    );
    this.publishBalance(userId, balances);
    await this.notifications.create(userId, {
      type: 'WITHDRAWAL_PROCESSED',
      title: 'Retiro procesado',
      body: `Se retiraron $${(Number(amountCents) / 100).toFixed(2)} de tu billetera.`,
    });
    return balances;
  }

  publishBalance(userId: string, balances: WalletBalances): void {
    this.bus.publish(DomainEvent.WalletUpdated, {
      userId,
      availableCents: balances.availableCents,
      lockedCents: balances.lockedCents,
    });
  }
}
