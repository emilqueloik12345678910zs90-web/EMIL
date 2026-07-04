export interface AppConfig {
  env: string;
  port: number;
  apiUrl: string;
  webUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string;
  jwt: { secret: string; accessTtl: string; refreshTtlDays: number };
  encryptionKey: string;
  trading: { feeBps: number };
  demoDepositsEnabled: boolean;
  mail: { host: string; port: number; user: string; pass: string; from: string };
  google: { clientId: string; clientSecret: string; callbackUrl: string };
}

export default (): AppConfig => {
  const env = process.env.NODE_ENV ?? 'development';
  const jwtSecret = process.env.JWT_SECRET ?? '';
  const encryptionKey = process.env.ENCRYPTION_KEY ?? '';

  if (env === 'production') {
    if (jwtSecret.length < 32) {
      throw new Error('JWT_SECRET debe tener al menos 32 caracteres en producción');
    }
    if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
      throw new Error('ENCRYPTION_KEY debe ser 32 bytes en hexadecimal en producción');
    }
  }

  return {
    env,
    port: parseInt(process.env.API_PORT ?? '4000', 10),
    apiUrl: process.env.API_URL ?? 'http://localhost:4000',
    webUrl: process.env.WEB_URL ?? 'http://localhost:3000',
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    databaseUrl: process.env.DATABASE_URL ?? '',
    redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
    jwt: {
      secret: jwtSecret || 'dev-only-secret-never-use-in-production',
      accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
      refreshTtlDays: parseInt(process.env.REFRESH_TTL_DAYS ?? '30', 10),
    },
    encryptionKey: /^[0-9a-f]{64}$/i.test(encryptionKey)
      ? encryptionKey
      : '00'.repeat(32),
    trading: { feeBps: parseInt(process.env.TRADING_FEE_BPS ?? '0', 10) },
    demoDepositsEnabled: (process.env.ENABLE_DEMO_DEPOSITS ?? 'true') === 'true',
    mail: {
      host: process.env.SMTP_HOST ?? '',
      port: parseInt(process.env.SMTP_PORT ?? '587', 10),
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
      from: process.env.MAIL_FROM ?? 'Meridian <no-reply@meridian.local>',
    },
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      callbackUrl:
        process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:4000/api/v1/auth/google/callback',
    },
  };
};
