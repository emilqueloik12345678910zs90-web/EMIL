import { ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { DomainErrors } from '../../../../common/errors/app.exception';
import { AppConfig } from '../../../../config/configuration';

/** Guard de Google OAuth: responde 503 con código estable si no está configurado. */
@Injectable()
export class GoogleOauthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const google = this.config.get<AppConfig['google']>('google')!;
    if (!google.clientId || !google.clientSecret) {
      throw DomainErrors.featureDisabled('El inicio de sesión con Google');
    }
    return super.canActivate(context);
  }
}
