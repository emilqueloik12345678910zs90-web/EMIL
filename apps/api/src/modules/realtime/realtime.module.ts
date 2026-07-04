import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { AppConfig } from '../../config/configuration';
import { RealtimeGateway } from './realtime.gateway';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const jwt = config.get<AppConfig['jwt']>('jwt')!;
        return { secret: jwt.secret, signOptions: { expiresIn: jwt.accessTtl } } as JwtModuleOptions;
      },
    }),
  ],
  providers: [RealtimeGateway],
})
export class RealtimeModule {}
