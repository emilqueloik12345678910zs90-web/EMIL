import { decryptSecret, encryptSecret, generateOpaqueToken, sha256 } from './crypto.util';
import { slugify } from './slug.util';

const KEY = 'a'.repeat(64);

describe('crypto.util', () => {
  it('genera tokens opacos únicos y URL-safe', () => {
    const a = generateOpaqueToken();
    const b = generateOpaqueToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });

  it('sha256 es determinista', () => {
    expect(sha256('meridian')).toBe(sha256('meridian'));
    expect(sha256('meridian')).not.toBe(sha256('meridian2'));
    expect(sha256('x')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('cifra y descifra secretos (AES-256-GCM)', () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    const encrypted = encryptSecret(secret, KEY);
    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted, KEY)).toBe(secret);
  });

  it('el descifrado falla con clave incorrecta (autenticación GCM)', () => {
    const encrypted = encryptSecret('secreto', KEY);
    expect(() => decryptSecret(encrypted, 'b'.repeat(64))).toThrow();
  });

  it('cada cifrado usa IV distinto', () => {
    expect(encryptSecret('igual', KEY)).not.toBe(encryptSecret('igual', KEY));
  });
});

describe('slugify', () => {
  it('normaliza acentos y espacios del español', () => {
    expect(slugify('¿Habrá elecciones en España?')).toBe('habra-elecciones-en-espana');
  });

  it('elimina símbolos y colapsa separadores', () => {
    expect(slugify('Bitcoin > $150.000 — ¡ya!')).toBe('bitcoin-150-000-ya');
  });

  it('recorta a 80 caracteres', () => {
    expect(slugify('x'.repeat(200)).length).toBeLessThanOrEqual(80);
  });
});
