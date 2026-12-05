import type { AuthenticatorTransport } from '@simplewebauthn/server';

export const WEBAUTHN_BROWSER_STORAGE_KEY = 'paymentIn.webauthn.credentials.v1';

export interface BrowserBiometricCredential {
  credentialId: string;
  publicKey: string; // base64url
  counter: number;
  transports?: AuthenticatorTransport[];
  deviceType?: string;
  backedUp?: boolean;
  name?: string;
  rpId?: string;
  createdAt: string;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(storage?: KeyValueStorage | null): KeyValueStorage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function isValidBrowserCredential(item: unknown): item is BrowserBiometricCredential {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.credentialId === 'string' &&
    candidate.credentialId.trim().length > 0 &&
    typeof candidate.publicKey === 'string' &&
    candidate.publicKey.trim().length > 0 &&
    typeof candidate.counter === 'number' &&
    Number.isFinite(candidate.counter) &&
    candidate.counter >= 0
  );
}

export function getStoredBrowserCredentials(
  storage?: KeyValueStorage | null
): BrowserBiometricCredential[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(WEBAUTHN_BROWSER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidBrowserCredential);
  } catch {
    return [];
  }
}

export function saveStoredBrowserCredential(
  cred: BrowserBiometricCredential,
  storage?: KeyValueStorage | null
): BrowserBiometricCredential[] {
  if (!isValidBrowserCredential(cred)) {
    return getStoredBrowserCredentials(storage);
  }
  const store = resolveStorage(storage);
  const existing = getStoredBrowserCredentials(store);
  const filtered = existing.filter((item) => item.credentialId !== cred.credentialId);
  const next = [cred, ...filtered].slice(0, 10);
  if (store) {
    try {
      store.setItem(WEBAUTHN_BROWSER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function updateStoredBrowserCredentialCounter(
  credentialId: string,
  newCounter: number,
  storage?: KeyValueStorage | null
): BrowserBiometricCredential[] {
  const store = resolveStorage(storage);
  const existing = getStoredBrowserCredentials(store);
  const next = existing.map((item) =>
    item.credentialId === credentialId && Number.isFinite(newCounter)
      ? { ...item, counter: Math.max(item.counter, newCounter) }
      : item
  );
  if (store) {
    try {
      store.setItem(WEBAUTHN_BROWSER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearStoredBrowserCredentials(storage?: KeyValueStorage | null): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(WEBAUTHN_BROWSER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function hasStoredBrowserBiometrics(storage?: KeyValueStorage | null): boolean {
  return getStoredBrowserCredentials(storage).length > 0;
}
