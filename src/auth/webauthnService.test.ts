import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRP, createSession, verifySessionToken } from './webauthnService.ts';

test('resolveRP extracts hostname and expected origins accurately', () => {
  const fakeReq: any = {
    get: (header: string) => {
      if (header === 'host') return 'agar-listener.ai.studio';
      return null;
    },
    secure: true,
  };
  const rp = resolveRP(fakeReq);
  assert.equal(rp.rpID, 'agar-listener.ai.studio');
  assert.equal(rp.rpName, 'Payment In');
  assert.equal(rp.origin, 'https://agar-listener.ai.studio');
  assert.ok(rp.expectedOrigins.includes('https://agar-listener.ai.studio'));
});

test('createSession generates valid session token with verification', () => {
  const session = createSession('webauthn');
  assert.ok(session.token.length >= 32);
  assert.equal(verifySessionToken(session.token), true);
  assert.equal(verifySessionToken('invalid-token'), false);
  assert.equal(verifySessionToken(null), false);
});
