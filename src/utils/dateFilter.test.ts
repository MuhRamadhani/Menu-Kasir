import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toLocalDateString,
  filterTransactionsByDate,
  formatTransactionDateTime,
} from './dateFilter.ts';
import { Transaction } from '../types.ts';

const sampleTransactions: Transaction[] = [
  {
    id: 1,
    amount: 100000,
    title: 'QRIS',
    sender: 'A',
    source: 'QRIS',
    rawMessage: null,
    status: 'SUCCESS',
    time: '10:00',
    createdAt: '2026-11-01T10:00:00.000Z',
  },
  {
    id: 2,
    amount: 250000,
    title: 'BCA',
    sender: 'B',
    source: 'BCA',
    rawMessage: null,
    status: 'SUCCESS',
    time: '14:30',
    createdAt: '2026-11-03T14:30:00.000Z',
  },
  {
    id: 3,
    amount: 500000,
    title: 'Mandiri',
    sender: 'C',
    source: 'Mandiri',
    rawMessage: null,
    status: 'SUCCESS',
    time: '20:15',
    createdAt: '2026-11-05T20:15:00.000Z',
  },
];

test('toLocalDateString formats Date into YYYY-MM-DD', () => {
  const d = new Date(2026, 10, 5); // month 10 is Nov (0-indexed)
  assert.equal(toLocalDateString(d), '2026-11-05');
});

test('filterTransactionsByDate filters exact single day', () => {
  const filtered = filterTransactionsByDate(sampleTransactions, {
    startDate: '2026-11-03',
    endDate: '2026-11-03',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 2);
});

test('filterTransactionsByDate filters range of days', () => {
  const filtered = filterTransactionsByDate(sampleTransactions, {
    startDate: '2026-11-02',
    endDate: '2026-11-06',
  });
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].id, 2);
  assert.equal(filtered[1].id, 3);
});

test('filterTransactionsByDate returns all if no range given', () => {
  const filtered = filterTransactionsByDate(sampleTransactions, {});
  assert.equal(filtered.length, 3);
});

test('formatTransactionDateTime formats older dates with day and month abbreviation', () => {
  const formatted = formatTransactionDateTime('2026-10-15T08:30:00.000Z', '08:30');
  assert.match(formatted, /15\s+Okt/i);
});
