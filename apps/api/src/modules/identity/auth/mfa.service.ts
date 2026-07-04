import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';
import { decryptSecret, encryptSecret } from '../../../common/utils/crypto.util';

/** TOTP (RFC 6238) con ventana ±1 y secreto cifrado AES-256-GCM en reposo. */
@Injectable()
export class MfaService {
  private readonly encryptionKey: string;

  constructor(config: ConfigService) {
    this.encryptionKey = config.get<string>('encryptionKey')!;
    authenticator.options = { window: 1 };
  }

  generateSecret(email: string): { secretEnc: string; otpauthUrl: string } {
    const secret = authenticator.generateSecret();
    return {
      secretEnc: encryptSecret(secret, this.encryptionKey),
      otpauthUrl: authenticator.keyuri(email, 'Meridian', secret),
    };
  }

  verify(code: string, secretEnc: string): boolean {
    try {
      const secret = decryptSecret(secretEnc, this.encryptionKey);
      return authenticator.verify({ token: code, secret });
    } catch {
      return false;
    }
  }
}
