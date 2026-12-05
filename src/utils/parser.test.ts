import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, parseListenerPayload, formatRupiah } from './parser.ts';

test('parseAmount handles standard number and numeric strings', () => {
  assert.equal(parseAmount(506000), 506000);
  assert.equal(parseAmount('506000'), 506000);
  assert.equal(parseAmount('Rp 506.000'), 506000);
  assert.equal(parseAmount('Rp. 4.090.495'), 4090495);
  assert.equal(parseAmount('506.000,00'), 506000);
  assert.equal(parseAmount('75.000'), 75000);
});

test('parseListenerPayload parses structured webhook object', () => {
  const payload = {
    amount: 150000,
    title: 'Transfer Mandiri',
    source: 'Mandiri',
    sender: 'BUDI SANTOSO',
    time: '16:27',
  };
  const parsed = parseListenerPayload(payload);
  assert.equal(parsed.amount, 150000);
  assert.equal(parsed.title, 'Transfer Mandiri');
  assert.equal(parsed.source, 'Mandiri');
  assert.equal(parsed.sender, 'BUDI SANTOSO');
  assert.equal(parsed.time, '16:27');
});

test('parseListenerPayload extracts amount and source from raw Indonesian notification message', () => {
  const payload = {
    message: 'BCA: 06/11 21:46 Transfer Masuk Rp 506.000 dari BUDI ANDUK ke REK 12345678',
  };
  const parsed = parseListenerPayload(payload);
  assert.equal(parsed.amount, 506000);
  assert.equal(parsed.source, 'BCA');
  assert.equal(parsed.sender, 'BUDI ANDUK');
});

test('parseListenerPayload detects QRIS and Dana payments', () => {
  const qrisPayload = {
    title: 'QRIS Merchant',
    text: 'Pembayaran QRIS sebesar Rp 409.495 berhasil diterima',
  };
  const parsedQris = parseListenerPayload(qrisPayload);
  assert.equal(parsedQris.amount, 409495);
  assert.equal(parsedQris.source, 'QRIS');

  const danaPayload = {
    message: 'Kamu menerima saldo DANA Rp 75.000 dari SITI',
  };
  const parsedDana = parseListenerPayload(danaPayload);
  assert.equal(parsedDana.amount, 75000);
  assert.equal(parsedDana.source, 'DANA');
});

test('formatRupiah formats correctly with IDR conventions', () => {
  assert.equal(formatRupiah(506000), 'Rp 506.000');
  assert.equal(formatRupiah(4090495), 'Rp 4.090.495');
  assert.equal(formatRupiah(0), 'Rp 0');
});
