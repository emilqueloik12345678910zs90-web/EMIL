import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { AppConfig } from '../../config/configuration';

/**
 * Envío de correo transaccional. Con SMTP_HOST configurado usa SMTP real;
 * sin él (desarrollo) usa jsonTransport y registra el contenido en el log.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly webUrl: string;

  constructor(config: ConfigService) {
    const mail = config.get<AppConfig['mail']>('mail')!;
    this.from = mail.from;
    this.webUrl = config.get<string>('webUrl')!;
    this.transporter = mail.host
      ? createTransport({
          host: mail.host,
          port: mail.port,
          secure: mail.port === 465,
          auth: mail.user ? { user: mail.user, pass: mail.pass } : undefined,
        })
      : createTransport({ jsonTransport: true });
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    const info = await this.transporter.sendMail({ from: this.from, to, subject, html });
    if (info.message) {
      this.logger.log(`[dev-mail] ${subject} → ${to}`);
    }
  }

  async sendEmailVerification(to: string, token: string): Promise<void> {
    const url = `${this.webUrl}/auth/verify-email?token=${token}`;
    await this.send(
      to,
      'Verifica tu cuenta de Meridian',
      layout(
        'Confirma tu dirección de correo',
        `Gracias por unirte a Meridian. Confirma tu correo para activar todas las funciones de tu cuenta.`,
        url,
        'Verificar correo',
      ),
    );
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    const url = `${this.webUrl}/auth/reset-password?token=${token}`;
    await this.send(
      to,
      'Restablece tu contraseña de Meridian',
      layout(
        'Restablecer contraseña',
        `Recibimos una solicitud para restablecer tu contraseña. Si no fuiste tú, ignora este mensaje: tu cuenta sigue segura.`,
        url,
        'Elegir nueva contraseña',
      ),
    );
  }

  async sendSecurityAlert(to: string, detail: string): Promise<void> {
    await this.send(
      to,
      'Alerta de seguridad en tu cuenta',
      layout('Alerta de seguridad', detail, `${this.webUrl}/settings`, 'Revisar sesiones'),
    );
  }
}

function layout(title: string, body: string, url: string, cta: string): string {
  return `<!doctype html><html><body style="margin:0;background:#0b0e14;font-family:Helvetica,Arial,sans-serif;padding:40px 16px">
  <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#12151d;border:1px solid #232838;border-radius:12px">
    <tr><td style="padding:32px">
      <p style="margin:0 0 24px;font-size:15px;letter-spacing:2px;color:#7c8db5;text-transform:uppercase">Meridian</p>
      <h1 style="margin:0 0 12px;font-size:20px;color:#f4f6fb">${title}</h1>
      <p style="margin:0 0 28px;font-size:14px;line-height:1.6;color:#9aa5bd">${body}</p>
      <a href="${url}" style="display:inline-block;background:#4f7cff;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px">${cta}</a>
      <p style="margin:28px 0 0;font-size:12px;color:#5b6478">Si el botón no funciona, copia este enlace:<br>${url}</p>
    </td></tr>
  </table>
</body></html>`;
}
