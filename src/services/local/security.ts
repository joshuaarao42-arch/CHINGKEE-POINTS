const ITERATIONS = 120000;
const PREFIX = 'pbkdf2';
const encoder = new TextEncoder();

const toHex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

const fromHex = (hex: string): Uint8Array => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
};

const hasCrypto = (): boolean => typeof crypto !== 'undefined' && !!crypto.subtle;

const derive = async (password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> => {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return new Uint8Array(bits);
};

const safeEqual = (a: string, b: string): boolean => {
  const length = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < length; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};

const isHashed = (stored: string): boolean => stored.startsWith(`${PREFIX}$`);

export const hashPassword = async (password: string): Promise<string> => {
  if (!hasCrypto()) return password;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, ITERATIONS);
  return `${PREFIX}$${ITERATIONS}$${toHex(salt)}$${toHex(hash)}`;
};

export const verifyPassword = async (password: string, stored: string): Promise<boolean> => {
  if (!isHashed(stored)) return safeEqual(password, stored);
  if (!hasCrypto()) return false;
  const [, rounds, saltHex, hashHex] = stored.split('$');
  const iterations = Number(rounds);
  if (!Number.isInteger(iterations) || iterations < 1 || !saltHex || !hashHex) return false;
  const hash = await derive(password, fromHex(saltHex), iterations);
  return safeEqual(toHex(hash), hashHex);
};

export const needsRehash = (stored: string): boolean => {
  if (!hasCrypto()) return false;
  if (!isHashed(stored)) return true;
  return Number(stored.split('$')[1]) < ITERATIONS;
};

export const burnVerification = async (password: string): Promise<void> => {
  if (!hasCrypto()) return;
  await derive(password, new Uint8Array(16), ITERATIONS);
};
