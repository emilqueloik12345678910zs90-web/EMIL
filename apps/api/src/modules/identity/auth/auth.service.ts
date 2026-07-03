import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { DomainErrors } from '../../../common/errors/app.exception';
import { generateOpaqueToken, sha256 } from '../../../common/utils/crypto.util';
import { slugify } from '../../../common/utils/slug.util';
import { MailerService } from '../../../infra/mailer/mailer.service';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { RedisService } from '../../../infra/redis/redis.service';
import { AuditService } from '../../audit/audit.service';
import { MfaService } from './mfa.service';
import { SessionMeta, TokenService } from './token.service';

// Parámetros Argon2id según recomendación OWASP (2024).
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
};

const OAUTH_CODE_PREFIX = 'auth:oauth:';
const TOKEN_TTL_MS = 60 * 60 * 1000; // verificación / reset: 1 hora

export interface GoogleProfile {
  googleId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mfa: MfaService,
    private readonly mailer: MailerService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  // ────────────────────────── Registro / login ──────────────────────────

  async register(input: { email: string; password: string; displayName: string }, meta: SessionMeta) {
    const email = input.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw DomainErrors.emailTaken();

    const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);
    const handle = await this.uniqueHandle(input.displayName || email.split('@')[0]);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        profile: { create: { displayName: input.displayName.trim(), handle } },
        wallet: { create: {} },
      },
    });

    await this.audit.log({ actorId: user.id, action: 'auth.register', entityType: 'User', entityId: user.id, ip: meta.ip });
    await this.sendVerificationEmail(user.id, email);

    const pair = await this.tokens.createSession(user, meta);
    return { user: await this.publicUser(user.id), ...pair };
  }

  async login(input: { email: string; password: string }, meta: SessionMeta) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email.toLowerCase().trim() } });
    if (!user?.passwordHash) throw DomainErrors.invalidCredentials();

    const valid = await argon2.verify(user.passwordHash, input.password).catch(() => false);
    if (!valid) throw DomainErrors.invalidCredentials();
    if (user.status === 'SUSPENDED') throw DomainErrors.accountSuspended();
    if (user.status === 'DELETED') throw DomainErrors.invalidCredentials();

    if (user.mfaEnabled) {
      return { mfaRequired: true as const, mfaToken: this.tokens.signMfaToken(user.id) };
    }
    return this.completeLogin(user, meta);
  }

  async verifyMfaLogin(mfaToken: string, code: string, meta: SessionMeta) {
    const userId = this.tokens.verifyMfaToken(mfaToken);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaEnabled || !user.mfaSecretEnc) throw DomainErrors.tokenInvalid();
    if (!this.mfa.verify(code, user.mfaSecretEnc)) throw DomainErrors.mfaInvalid();
    return this.completeLogin(user, meta);
  }

  private async completeLogin(user: { id: string; role: any }, meta: SessionMeta) {
    const pair = await this.tokens.createSession(user, meta);
    await this.audit.log({ actorId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ip: meta.ip });
    return { user: await this.publicUser(user.id), ...pair };
  }

  async refresh(refreshToken: string) {
    const rotated = await this.tokens.rotate(refreshToken);
    return {
      accessToken: rotated.accessToken,
      refreshToken: rotated.refreshToken,
      user: await this.publicUser(rotated.userId),
    };
  }

  async logout(sessionId: string) {
    await this.tokens.revokeSession(sessionId);
    return { ok: true };
  }

  // ─────────────────────── Verificación de email ────────────────────────

  async sendVerificationEmail(userId: string, email: string): Promise<void> {
    const token = generateOpaqueToken();
    await this.prisma.verificationToken.create({
      data: {
        userId,
        type: 'EMAIL_VERIFY',
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + TOKEN_TTL_MS * 24),
      },
    });
    await this.mailer
      .sendEmailVerification(email, token)
      .catch((err) => this.logger.warn(`No se pudo enviar email de verificación: ${err.message}`));
  }

  async verifyEmail(token: string) {
    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!record || record.type !== 'EMAIL_VERIFY' || record.usedAt || record.expiresAt < new Date()) {
      throw DomainErrors.tokenInvalid();
    }
    await this.prisma.$transaction([
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
    ]);
    return { ok: true };
  }

  // ───────────────────── Recuperación de contraseña ─────────────────────

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    // Respuesta idéntica exista o no la cuenta (anti-enumeración).
    if (user && user.status === 'ACTIVE') {
      const token = generateOpaqueToken();
      await this.prisma.verificationToken.create({
        data: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
        },
      });
      await this.mailer
        .sendPasswordReset(user.email, token)
        .catch((err) => this.logger.warn(`No se pudo enviar email de reset: ${err.message}`));
    }
    return { ok: true };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!record || record.type !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt < new Date()) {
      throw DomainErrors.tokenInvalid();
    }
    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);
    await this.prisma.$transaction([
      this.prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      // Toda sesión previa queda revocada: el atacante pierde acceso.
      this.prisma.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.audit.log({
      actorId: record.userId,
      action: 'auth.password_reset',
      entityType: 'User',
      entityId: record.userId,
    });
    return { ok: true };
  }

  // ─────────────────────────────── MFA ──────────────────────────────────

  async mfaSetup(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const { secretEnc, otpauthUrl } = this.mfa.generateSecret(user.email);
    await this.prisma.user.update({ where: { id: userId }, data: { mfaSecretEnc: secretEnc, mfaEnabled: false } });
    return { otpauthUrl };
  }

  async mfaEnable(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.mfaSecretEnc || !this.mfa.verify(code, user.mfaSecretEnc)) {
      throw DomainErrors.mfaInvalid();
    }
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
    await this.audit.log({ actorId: userId, action: 'auth.mfa_enabled', entityType: 'User', entityId: userId });
    return { ok: true };
  }

  async mfaDisable(userId: string, password: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const validPassword = user.passwordHash
      ? await argon2.verify(user.passwordHash, password).catch(() => false)
      : false;
    if (!validPassword) throw DomainErrors.invalidCredentials();
    if (!user.mfaSecretEnc || !this.mfa.verify(code, user.mfaSecretEnc)) {
      throw DomainErrors.mfaInvalid();
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { mfaEnabled: false, mfaSecretEnc: null },
    });
    await this.audit.log({ actorId: userId, action: 'auth.mfa_disabled', entityType: 'User', entityId: userId });
    return { ok: true };
  }

  // ─────────────────────────── OAuth Google ─────────────────────────────

  async handleGoogleCallback(profile: GoogleProfile, meta: SessionMeta): Promise<string> {
    let user = await this.prisma.user.findUnique({ where: { googleId: profile.googleId } });
    if (!user) {
      const byEmail = await this.prisma.user.findUnique({ where: { email: profile.email.toLowerCase() } });
      if (byEmail) {
        user = await this.prisma.user.update({
          where: { id: byEmail.id },
          data: { googleId: profile.googleId, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() },
        });
      } else {
        const handle = await this.uniqueHandle(profile.displayName || profile.email.split('@')[0]);
        user = await this.prisma.user.create({
          data: {
            email: profile.email.toLowerCase(),
            googleId: profile.googleId,
            emailVerifiedAt: new Date(),
            profile: {
              create: { displayName: profile.displayName, handle, avatarUrl: profile.avatarUrl },
            },
            wallet: { create: {} },
          },
        });
      }
    }
    if (user.status !== 'ACTIVE') throw DomainErrors.accountSuspended();

    const pair = await this.tokens.createSession(user, meta);
    await this.audit.log({ actorId: user.id, action: 'auth.login_google', entityType: 'User', entityId: user.id, ip: meta.ip });

    // Código de un solo uso (60 s) para entregar tokens al frontend sin exponerlos en la URL.
    const code = generateOpaqueToken();
    await this.redis.setJson(`${OAUTH_CODE_PREFIX}${code}`, pair, 60);
    return code;
  }

  async exchangeOAuthCode(code: string) {
    const raw = await this.redis.getAndDelete(`${OAUTH_CODE_PREFIX}${code}`);
    if (!raw) throw DomainErrors.tokenInvalid();
    const pair = JSON.parse(raw) as { accessToken: string; refreshToken: string; sessionId: string };
    const session = await this.prisma.session.findUnique({ where: { id: pair.sessionId } });
    if (!session) throw DomainErrors.tokenInvalid();
    return { ...pair, user: await this.publicUser(session.userId) };
  }

  // ────────────────────────────── Sesiones ──────────────────────────────

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
      select: { id: true, deviceLabel: true, ip: true, lastUsedAt: true, createdAt: true },
    });
    return sessions.map((s) => ({ ...s, current: s.id === currentSessionId }));
  }

  async revokeUserSession(userId: string, sessionId: string) {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) throw DomainErrors.notFound('Sesión');
    return { ok: true };
  }

  async revokeOtherSessions(userId: string, currentSessionId: string) {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null, id: { not: currentSessionId } },
      data: { revokedAt: new Date() },
    });
    return { ok: true };
  }

  // ────────────────────────────── Helpers ───────────────────────────────

  async publicUser(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
        mfaEnabled: true,
        createdAt: true,
        profile: true,
      },
    });
    return user;
  }

  private async uniqueHandle(base: string): Promise<string> {
    const root = slugify(base).replace(/-/g, '_').slice(0, 24) || 'trader';
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = attempt === 0 ? root : `${root}_${Math.random().toString(36).slice(2, 6)}`;
      const taken = await this.prisma.profile.findUnique({ where: { handle: candidate } });
      if (!taken) return candidate;
    }
    return `${root}_${Date.now().toString(36)}`;
  }
}
