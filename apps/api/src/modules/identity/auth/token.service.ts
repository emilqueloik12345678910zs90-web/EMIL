import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import { DomainErrors } from '../../../common/errors/app.exception';
import { generateOpaqueToken, sha256 } from '../../../common/utils/crypto.util';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { RedisService } from '../../../infra/redis/redis.service';
import { AuditService } from '../../audit/audit.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export interface SessionMeta {
  userAgent?: string;
  ip?: string;
}

const ROTATED_PREFIX = 'auth:rotated:';

/**
 * Emisión y rotación de tokens (ADR-0005).
 * Refresh opaco hasheado en BD; la reutilización de un refresh ya rotado
 * revoca la sesión completa (detección de robo).
 */
@Injectable()
export class TokenService {
  private readonly refreshTtlDays: number;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.refreshTtlDays = config.get<{ refreshTtlDays: number }>('jwt')!.refreshTtlDays;
  }

  async createSession(
    user: { id: string; role: UserRole },
    meta: SessionMeta,
  ): Promise<TokenPair> {
    const refreshToken = generateOpaqueToken();
    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: sha256(refreshToken),
        userAgent: meta.userAgent?.slice(0, 255),
        ip: meta.ip,
        deviceLabel: deviceLabel(meta.userAgent),
        expiresAt: new Date(Date.now() + this.refreshTtlDays * 86_400_000),
      },
    });
    return {
      accessToken: this.signAccess(user.id, user.role, session.id),
      refreshToken,
      sessionId: session.id,
    };
  }

  async rotate(refreshToken: string): Promise<TokenPair & { userId: string; role: UserRole }> {
    const hash = sha256(refreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: hash },
      include: { user: true },
    });

    if (!session) {
      // ¿Es un token ya rotado? → robo detectado: revocar la sesión afectada.
      const reusedSessionId = await this.redis.getAndDelete(`${ROTATED_PREFIX}${hash}`);
      if (reusedSessionId) {
        await this.prisma.session.updateMany({
          where: { id: reusedSessionId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await this.audit.log({
          action: 'auth.refresh_token_reused',
          entityType: 'Session',
          entityId: reusedSessionId,
        });
        throw DomainErrors.tokenReused();
      }
      throw DomainErrors.tokenInvalid();
    }

    if (session.revokedAt || session.expiresAt < new Date()) {
      throw DomainErrors.tokenInvalid();
    }
    if (session.user.status !== 'ACTIVE') {
      throw DomainErrors.accountSuspended();
    }

    const nextToken = generateOpaqueToken();
    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash: sha256(nextToken), lastUsedAt: new Date() },
    });
    await this.redis.setWithTtl(
      `${ROTATED_PREFIX}${hash}`,
      session.id,
      this.refreshTtlDays * 86_400,
    );

    return {
      accessToken: this.signAccess(session.userId, session.user.role, session.id),
      refreshToken: nextToken,
      sessionId: session.id,
      userId: session.userId,
      role: session.user.role,
    };
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  signAccess(userId: string, role: UserRole, sessionId: string): string {
    return this.jwt.sign({ sub: userId, role, sid: sessionId, typ: 'access' });
  }

  signMfaToken(userId: string): string {
    return this.jwt.sign({ sub: userId, typ: 'mfa' }, { expiresIn: '5m' });
  }

  verifyMfaToken(token: string): string {
    try {
      const payload = this.jwt.verify<{ sub: string; typ: string }>(token);
      if (payload.typ !== 'mfa') throw new Error('wrong type');
      return payload.sub;
    } catch {
      throw DomainErrors.tokenInvalid();
    }
  }
}

function deviceLabel(userAgent?: string): string {
  if (!userAgent) return 'Dispositivo desconocido';
  const ua = userAgent.toLowerCase();
  const os = ua.includes('windows')
    ? 'Windows'
    : ua.includes('mac os')
      ? 'macOS'
      : ua.includes('android')
        ? 'Android'
        : ua.includes('iphone') || ua.includes('ipad')
          ? 'iOS'
          : ua.includes('linux')
            ? 'Linux'
            : 'Otro';
  const browser = ua.includes('edg/')
    ? 'Edge'
    : ua.includes('chrome/')
      ? 'Chrome'
      : ua.includes('safari/') && !ua.includes('chrome/')
        ? 'Safari'
        : ua.includes('firefox/')
          ? 'Firefox'
          : 'Navegador';
  return `${browser} · ${os}`;
}
