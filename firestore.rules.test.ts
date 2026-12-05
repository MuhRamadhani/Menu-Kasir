import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BLUEPRINT_LIMITS,
  isValidFirestoreId,
  sanitizeFirestoreDocId,
  sanitizeProductPayload,
  sanitizeSalePayload,
  sanitizeTransactionPayload,
} from './src/lib/firestorePayload.ts';

test('firestore.rules includes all mandatory security pillars and blueprint collections', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf-8');

  assert.match(rules, /rules_version = '2';/);
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/products\/\{productId\}/);
  assert.match(rules, /match \/sales\/\{saleId\}/);
  assert.match(rules, /match \/transactions\/\{transactionId\}/);
  assert.match(rules, /resource\.data\.ownerId == request\.auth\.uid/);
  assert.match(rules, /existing\(\)\.status != 'SUCCESS'/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /parentUserExists\(userId\)/);
});

test('Dirty Dozen boundary & ID hardening checks reject malformed IDs and sanitize payloads', () => {
  // ID poisoning checks
  assert.equal(isValidFirestoreId('valid-id_123'), true);
  assert.equal(isValidFirestoreId('bad..id/slash'), false);
  assert.equal(isValidFirestoreId('x'.repeat(129)), false);
  assert.equal(isValidFirestoreId(''), false);

  const sanitizedId = sanitizeFirestoreDocId('prod..with spaces/123');
  assert.equal(isValidFirestoreId(sanitizedId), true);

  // Oversized string truncation & numeric clamping
  const prod = sanitizeProductPayload('user123', {
    name: 'A'.repeat(200),
    price: -500,
    image: 'img'.repeat(200_000),
    sortOrder: 999_999,
  });
  assert.equal(prod.name.length, BLUEPRINT_LIMITS.productNameMaxLength);
  assert.equal(prod.price, 0);
  assert.equal(prod.image.length, BLUEPRINT_LIMITS.productImageMaxLength);
  assert.equal(prod.sortOrder, BLUEPRINT_LIMITS.sortOrderMax);

  const sale = sanitizeSalePayload('user123', {
    product: 'es.teh/manis',
    date: 'invalid-date',
    time: '12:30',
    created: -10,
  });
  assert.equal(isValidFirestoreId(sale.product), true);
  assert.equal(BLUEPRINT_LIMITS.datePattern.test(sale.date), true);
  assert.equal(sale.created > 0, true);

  const tx = sanitizeTransactionPayload('user123', {
    id: 0,
    amount: -100,
    title: 'T'.repeat(250),
    sender: 'S'.repeat(250),
    source: 'BCA',
    rawMessage: 'M'.repeat(2000),
    status: 'INVALID_STATUS',
    time: '12:00',
    createdAt: new Date().toISOString(),
  });
  assert.equal(tx.clientTxId >= 1, true);
  assert.equal(tx.amount >= 1, true);
  assert.equal(tx.title.length, BLUEPRINT_LIMITS.txTitleMaxLength);
  assert.equal(tx.sender.length, BLUEPRINT_LIMITS.txSenderMaxLength);
  assert.equal(tx.rawMessage.length, BLUEPRINT_LIMITS.txRawMessageMaxLength);
  assert.equal(tx.status, 'SUCCESS');
});
