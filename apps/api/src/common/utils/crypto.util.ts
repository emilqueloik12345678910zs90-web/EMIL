import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

/** Token opaco de 256 bits, URL-safe. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Hash SHA-256 (para almacenar refresh/verification tokens sin exponerlos). */
export function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

/** Cifrado AES-256-GCM para secretos en reposo (p. ej. secreto TOTP). */
export function encryptSecret(plaintext: string, hexKey: string): string {
  const key = Buffer.from(hexKey, 'hex');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join('.');
}

export function decryptSecret(payload: string, hexKey: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  const key = Buffer.from(hexKey, 'hex');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}
