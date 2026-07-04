import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { DomainErrors } from '../../../common/errors/app.exception';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';

export interface UpdateProfileInput {
  displayName?: string;
  handle?: string;
  bio?: string;
  country?: string;
  timezone?: string;
  locale?: string;
  avatarUrl?: string;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerifiedAt: true,
        mfaEnabled: true,
        googleId: true,
        createdAt: true,
        profile: true,
      },
    });
    return { ...user, googleLinked: Boolean(user.googleId), googleId: undefined };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    if (input.handle) {
      const taken = await this.prisma.profile.findUnique({ where: { handle: input.handle } });
      if (taken && taken.userId !== userId) throw DomainErrors.handleTaken();
    }
    await this.prisma.profile.update({
      where: { userId },
      data: {
        displayName: input.displayName,
        handle: input.handle,
        bio: input.bio,
        country: input.country,
        timezone: input.timezone,
        locale: input.locale,
        avatarUrl: input.avatarUrl,
      },
    });
    return this.getMe(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const valid = user.passwordHash
      ? await argon2.verify(user.passwordHash, currentPassword).catch(() => false)
      : false;
    if (!valid) throw DomainErrors.invalidCredentials();

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await this.audit.log({
      actorId: userId,
      action: 'user.password_changed',
      entityType: 'User',
      entityId: userId,
    });
    return { ok: true };
  }
}
