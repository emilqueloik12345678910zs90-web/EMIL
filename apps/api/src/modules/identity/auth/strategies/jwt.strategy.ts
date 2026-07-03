import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { UserRole } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../../../../common/decorators/current-user.decorator';

interface JwtPayload {
  sub: string;
  role: UserRole;
  sid: string;
  typ: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<{ secret: string }>('jwt')!.secret,
    });
  }

  validate(payload: JwtPayload): AuthUser | null {
    if (payload.typ !== 'access') return null;
    return { id: payload.sub, role: payload.role, sessionId: payload.sid };
  }
}
