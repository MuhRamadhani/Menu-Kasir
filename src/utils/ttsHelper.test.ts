import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaymentSpeechText,
  normalizeTtsVoice,
  normalizeGeminiVoice,
  TTS_VOICE_OPTIONS,
} from './ttsHelper.ts';

test('buildPaymentSpeechText formats Indonesian currency announcement cleanly', () => {
  assert.equal(buildPaymentSpeechText(10000), 'sepuluh ribu rupiah masuk!');
  assert.equal(buildPaymentSpeechText(506000), 'lima ratus enam ribu rupiah masuk!');
});

test('normalizeTtsVoice and normalizeGeminiVoice return safe defaults on invalid inputs', () => {
  assert.equal(normalizeTtsVoice('Zephyr'), 'Zephyr');
  assert.equal(normalizeTtsVoice('device'), 'device');
  assert.equal(normalizeTtsVoice('unknown-voice'), 'Kore');
  assert.equal(normalizeTtsVoice(null), 'Kore');

  assert.equal(normalizeGeminiVoice('Puck'), 'Puck');
  assert.equal(normalizeGeminiVoice('device'), 'Kore');
  assert.ok(TTS_VOICE_OPTIONS.some((v) => v.id === 'Kore'));
});
