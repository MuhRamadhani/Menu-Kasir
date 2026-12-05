import test from 'node:test';
import assert from 'node:assert/strict';
import { numberToIndonesianWords } from './terbilang.ts';

test('numberToIndonesianWords converts standard Indonesian currency amounts', () => {
  assert.equal(numberToIndonesianWords(0), 'nol');
  assert.equal(numberToIndonesianWords(7000), 'tujuh ribu');
  assert.equal(numberToIndonesianWords(8000), 'delapan ribu');
  assert.equal(numberToIndonesianWords(10000), 'sepuluh ribu');
  assert.equal(numberToIndonesianWords(14000), 'empat belas ribu');
  assert.equal(numberToIndonesianWords(25000), 'dua puluh lima ribu');
  assert.equal(numberToIndonesianWords(50000), 'lima puluh ribu');
  assert.equal(numberToIndonesianWords(100000), 'seratus ribu');
  assert.equal(numberToIndonesianWords(506000), 'lima ratus enam ribu');
  assert.equal(numberToIndonesianWords(1250000), 'satu juta dua ratus lima puluh ribu');
});
