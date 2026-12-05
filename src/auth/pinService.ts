import crypto from 'node:crypto';
import { db, isSqlConfigured } from '../db/index.ts';
import { securitySettings } from '../db/schema.ts';
import { localStore } from '../db/localStore.ts';
import { eq } from 'drizzle-orm';

const MASTER_PIN_KEY = 'master_pin';
const DEFAULT_ITERATIONS = 180000;
const KEY_LEN = 32;
const DIGEST = 'sha256';

// In-memory fallback in case SQL connection drops
let inMemoryPin: {
  hash: string;
  salt: string;
  iterations: number;
} | null = null;

// Track failed PIN attempts in memory per IP/session
interface AttemptRecord {
  count: number;
  lockedUntil: number;
}
const pinAttempts = new Map<string, AttemptRecord>();

function computeHash(pin: string, saltHex: string, iterations: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = Buffer.from(saltHex, 'hex');
    crypto.pbkdf2(pin, salt, iterations, KEY_LEN, DIGEST, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(derivedKey.toString('hex'));
    });
  });
}

export async function getMasterPinRecord() {
  if (!isSqlConfigured()) {
    const stored = localStore.getSecuritySetting(MASTER_PIN_KEY);
    if (stored) {
      inMemoryPin = {
        hash: stored.hash,
        salt: stored.salt,
        iterations: stored.iterations,
      };
      return inMemoryPin;
    }
    return inMemoryPin;
  }

  try {
    const rows = await db
      .select()
      .from(securitySettings)
      .where(eq(securitySettings.key, MASTER_PIN_KEY))
      .limit(1);

    if (rows.length > 0) {
      const row = rows[0];
      inMemoryPin = {
        hash: row.hash,
        salt: row.salt,
        iterations: row.iterations,
      };
      return inMemoryPin;
    }
    inMemoryPin = null;
    return null;
  } catch (err) {
    console.warn('Failed to query securitySettings from PostgreSQL, using localStore fallback:', err);
    const stored = localStore.getSecuritySetting(MASTER_PIN_KEY);
    return stored
      ? { hash: stored.hash, salt: stored.salt, iterations: stored.iterations }
      : inMemoryPin;
  }
}

export async function resetMasterPin() {
  inMemoryPin = null;
  pinAttempts.clear();
  localStore.deleteSecuritySetting(MASTER_PIN_KEY);
  if (isSqlConfigured()) {
    try {
      await db
        .delete(securitySettings)
        .where(eq(securitySettings.key, MASTER_PIN_KEY));
    } catch (err) {
      console.warn('Failed to delete master PIN from PostgreSQL:', err);
    }
  }
  return { success: true };
}

export async function hasMasterPin(): Promise<boolean> {
  const record = await getMasterPinRecord();
  return Boolean(record && record.hash && record.salt);
}

export async function setMasterPin(pin: string) {
  const existing = await hasMasterPin();
  if (existing) {
    throw new Error('PIN sudah pernah dibuat sebelumnya. Gunakan PIN yang sudah terdaftar.');
  }

  if (!/^\d{6}$/.test(pin)) {
    throw new Error('PIN harus terdiri dari 6 angka.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await computeHash(pin, salt, DEFAULT_ITERATIONS);

  inMemoryPin = {
    hash,
    salt,
    iterations: DEFAULT_ITERATIONS,
  };

  localStore.setSecuritySetting({
    key: MASTER_PIN_KEY,
    hash,
    salt,
    iterations: DEFAULT_ITERATIONS,
    updatedAt: new Date().toISOString(),
  });

  if (isSqlConfigured()) {
    try {
      await db
        .insert(securitySettings)
        .values({
          key: MASTER_PIN_KEY,
          hash,
          salt,
          iterations: DEFAULT_ITERATIONS,
        })
        .onConflictDoUpdate({
          target: securitySettings.key,
          set: {
            hash,
            salt,
            iterations: DEFAULT_ITERATIONS,
            updatedAt: new Date(),
          },
        });
    } catch (err) {
      console.warn('Failed to insert master PIN in PostgreSQL, stored in localStore:', err);
    }
  }

  return { success: true };
}

export async function verifyMasterPin(pin: string, clientIdentifier: string): Promise<{
  valid: boolean;
  locked?: boolean;
  lockRemainingSeconds?: number;
  remainingAttempts?: number;
}> {
  const now = Date.now();
  const attempt = pinAttempts.get(clientIdentifier) || { count: 0, lockedUntil: 0 };
  if (attempt.lockedUntil > now) {
    const remainingSeconds = Math.ceil((attempt.lockedUntil - now) / 1000);
    return { valid: false, locked: true, lockRemainingSeconds: remainingSeconds };
  }

  const record = await getMasterPinRecord();
  if (!record) {
    return { valid: false };
  }

  const computed = await computeHash(pin, record.salt, record.iterations || DEFAULT_ITERATIONS);
  const bufA = Buffer.from(computed, 'hex');
  const bufB = Buffer.from(record.hash, 'hex');

  let match = false;
  if (bufA.length === bufB.length) {
    match = crypto.timingSafeEqual(bufA, bufB);
  }

  if (match) {
    pinAttempts.delete(clientIdentifier);
    return { valid: true };
  } else {
    attempt.count += 1;
    if (attempt.count >= 5) {
      attempt.lockedUntil = now + 30 * 1000;
      attempt.count = 0;
      pinAttempts.set(clientIdentifier, attempt);
      return { valid: false, locked: true, lockRemainingSeconds: 30 };
    }
    pinAttempts.set(clientIdentifier, attempt);
    return { valid: false, remainingAttempts: 5 - attempt.count };
  }
}

export async function changeMasterPin(currentPin: string, newPin: string, clientIdentifier: string) {
  const verifyResult = await verifyMasterPin(currentPin, clientIdentifier);
  if (!verifyResult.valid) {
    throw new Error('PIN saat ini salah.');
  }

  if (!/^\d{6}$/.test(newPin)) {
    throw new Error('PIN baru harus terdiri dari 6 angka.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await computeHash(newPin, salt, DEFAULT_ITERATIONS);

  inMemoryPin = {
    hash,
    salt,
    iterations: DEFAULT_ITERATIONS,
  };

  localStore.setSecuritySetting({
    key: MASTER_PIN_KEY,
    hash,
    salt,
    iterations: DEFAULT_ITERATIONS,
    updatedAt: new Date().toISOString(),
  });

  if (isSqlConfigured()) {
    try {
      await db
        .update(securitySettings)
        .set({
          hash,
          salt,
          iterations: DEFAULT_ITERATIONS,
          updatedAt: new Date(),
        })
        .where(eq(securitySettings.key, MASTER_PIN_KEY));
    } catch (err) {
      console.warn('Failed to update master PIN in PostgreSQL, updated in localStore:', err);
    }
  }

  return { success: true };
}
