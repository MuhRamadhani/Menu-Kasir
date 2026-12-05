import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPin,
  createStoredPin,
  verifyPinCandidate,
  constantTimeCompare,
  bytesToHex,
  hexToBytes,
} from './pinSecurity.ts';

test('bytesToHex and hexToBytes roundtrip correctly', () => {
  const original = new Uint8Array([0, 15, 255, 128, 42]);
  const hex = bytesToHex(original);
  assert.equal(hex, '000fff802a');
  const restored = hexToBytes(hex);
  assert.deepEqual(restored, original);
});

test('constantTimeCompare detects equality and differences', () => {
  assert.equal(constantTimeCompare('abcdef', 'abcdef'), true);
  assert.equal(constantTimeCompare('abcdef', 'abcdeg'), false);
  assert.equal(constantTimeCompare('abcdef', 'abcde'), false);
  assert.equal(constantTimeCompare('', ''), true);
});

test('hashPin produces deterministic 256-bit hex hash', async () => {
  const salt = '0123456789abcdef0123456789abcdef';
  const hash1 = await hashPin('123456', salt, 1000);
  const hash2 = await hashPin('123456', salt, 1000);
  const hashDiff = await hashPin('654321', salt, 1000);

  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, hashDiff);
});

test('createStoredPin and verifyPinCandidate verify correct PIN and reject incorrect PIN', async () => {
  const pin = '892147';
  const stored = await createStoredPin(pin);

  assert.equal(stored.version, 1);
  assert.equal(stored.salt.length, 32);
  assert.equal(stored.hash.length, 64);

  const isValid = await verifyPinCandidate(pin, stored);
  assert.equal(isValid, true);

  const isInvalid = await verifyPinCandidate('000000', stored);
  assert.equal(isInvalid, false);

  const isInvalidLength = await verifyPinCandidate('89214', stored);
  assert.equal(isInvalidLength, false);
});
