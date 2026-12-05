import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStoredBrowserCredentials,
  saveStoredBrowserCredential,
  updateStoredBrowserCredentialCounter,
  clearStoredBrowserCredentials,
  hasStoredBrowserBiometrics,
  KeyValueStorage,
} from './webauthnStorage.ts';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('saves, reads, updates counter, and clears browser WebAuthn credentials', () => {
  const storage = createMemoryStorage();
  assert.equal(hasStoredBrowserBiometrics(storage), false);

  saveStoredBrowserCredential(
    {
      credentialId: 'cred-abc-123',
      publicKey: 'cHVibGljLWtleS1iYXNlNjQ',
      counter: 0,
      transports: ['internal'],
      deviceType: 'singleDevice',
      backedUp: false,
      name: 'Sidik Jari HP',
      createdAt: '2026-12-05T00:00:00.000Z',
    },
    storage
  );

  assert.equal(hasStoredBrowserBiometrics(storage), true);
  const creds = getStoredBrowserCredentials(storage);
  assert.equal(creds.length, 1);
  assert.equal(creds[0].credentialId, 'cred-abc-123');
  assert.equal(creds[0].counter, 0);

  updateStoredBrowserCredentialCounter('cred-abc-123', 3, storage);
  const updated = getStoredBrowserCredentials(storage);
  assert.equal(updated[0].counter, 3);

  clearStoredBrowserCredentials(storage);
  assert.equal(hasStoredBrowserBiometrics(storage), false);
  assert.deepEqual(getStoredBrowserCredentials(storage), []);
});

test('deduplicates credentials by credentialId and ignores invalid records', () => {
  const storage = createMemoryStorage();
  saveStoredBrowserCredential(
    {
      credentialId: 'cred-1',
      publicKey: 'pk-1',
      counter: 1,
      createdAt: '2026-12-05T00:00:00.000Z',
    },
    storage
  );
  saveStoredBrowserCredential(
    {
      credentialId: 'cred-1',
      publicKey: 'pk-1-updated',
      counter: 5,
      createdAt: '2026-12-05T00:01:00.000Z',
    },
    storage
  );

  const creds = getStoredBrowserCredentials(storage);
  assert.equal(creds.length, 1);
  assert.equal(creds[0].publicKey, 'pk-1-updated');
  assert.equal(creds[0].counter, 5);
});
