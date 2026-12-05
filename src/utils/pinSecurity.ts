export interface StoredPinData {
  version: number;
  salt: string;
  hash: string;
  iterations: number;
  updatedAt: string;
}

export const PIN_LENGTH = 6;
export const DEFAULT_ITERATIONS = 180000;
export const LOCK_AFTER_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30 * 1000;

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const parts = hex.match(/.{1,2}/g);
  if (!parts) throw new Error('Invalid hex string');
  const buffer = new Uint8Array(parts.length);
  for (let i = 0; i < parts.length; i++) {
    buffer[i] = parseInt(parts[i], 16);
  }
  return buffer;
}

export async function hashPin(
  value: string,
  saltHex: string,
  iterations = DEFAULT_ITERATIONS,
  subtleCrypto: SubtleCrypto = crypto.subtle
): Promise<string> {
  const encoder = new TextEncoder();
  const salt = hexToBytes(saltHex);
  const material = await subtleCrypto.importKey(
    'raw',
    encoder.encode(value),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await subtleCrypto.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    material,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPinCandidate(
  candidatePin: string,
  stored: StoredPinData,
  subtleCrypto: SubtleCrypto = crypto.subtle
): Promise<boolean> {
  if (!stored || !stored.salt || !stored.hash) return false;
  const candidateHash = await hashPin(
    candidatePin,
    stored.salt,
    stored.iterations || DEFAULT_ITERATIONS,
    subtleCrypto
  );
  return constantTimeCompare(candidateHash, stored.hash);
}

export async function createStoredPin(
  pin: string,
  subtleCrypto: SubtleCrypto = crypto.subtle
): Promise<StoredPinData> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = bytesToHex(salt);
  const hash = await hashPin(pin, saltHex, DEFAULT_ITERATIONS, subtleCrypto);
  return {
    version: 1,
    salt: saltHex,
    hash,
    iterations: DEFAULT_ITERATIONS,
    updatedAt: new Date().toISOString(),
  };
}
