import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AppConfig } from '../../config/configuration';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { MfaService } from './auth/mfa.service';
import { GoogleOauthGuard } from './auth/strategies/google-oauth.guard';
import { GoogleStrategy } from './auth/strategies/google.strategy';
import { JwtStrategy } from './auth/strategies/jwt.strategy';
import { TokenService } from './auth/token.service';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const jwt = config.get<AppConfig['jwt']>('jwt')!;
        return { secret: jwt.secret, signOptions: { expiresIn: jwt.accessTtl } } as JwtModuleOptions;
      },
    }),
  ],
  controllers: [AuthController, UsersController],
  providers: [
    AuthService,
    TokenService,
    MfaService,
    UsersService,
    JwtStrategy,
    GoogleOauthGuard,
    // La estrategia de Google sólo se registra si hay credenciales configuradas.
    {
      provide: GoogleStrategy,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const google = config.get<AppConfig['google']>('google')!;
        return google.clientId && google.clientSecret ? new GoogleStrategy(config) : null;
      },
    },
  ],
  exports: [AuthService, TokenService],
})
export class IdentityModule {}
