import crypto from 'node:crypto';

export function hashCustomerPasswordServer(password: string): string {
  const clean = String(password || '');
  if (clean.length < 4 || clean.length > 128) {
    throw new Error('Mật khẩu phải có từ 4 đến 128 ký tự.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export function verifyCustomerPasswordServer(password: string, storedHash: string): boolean {
  const cleanPass = String(password || '');
  const cleanHash = String(storedHash || '');
  if (!cleanPass || !cleanHash.startsWith('scrypt:')) return false;

  const parts = cleanHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(cleanPass, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
