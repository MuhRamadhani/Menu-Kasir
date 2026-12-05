import { numberToIndonesianWords } from './terbilang.ts';

export type GeminiVoiceName = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
export type TtsVoice = GeminiVoiceName | 'device';

export interface TtsVoiceOption {
  id: TtsVoice;
  label: string;
  subtitle: string;
  tag: string;
}

export const TTS_VOICE_OPTIONS: TtsVoiceOption[] = [
  {
    id: 'Kore',
    label: 'Kore — Natural Wanita',
    subtitle: 'Ramah, jernih & tidak kaku',
    tag: 'Rekomendasi',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr — Ceria & Hangat',
    subtitle: 'Suara wanita ringan & bersahabat',
    tag: 'Natural',
  },
  {
    id: 'Puck',
    label: 'Puck — Lugas Pria',
    subtitle: 'Cepat, jelas & bertenaga',
    tag: 'Natural',
  },
  {
    id: 'Charon',
    label: 'Charon — Tenang Pria',
    subtitle: 'Berwibawa, santai & mantap',
    tag: 'Natural',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir — Tegas Pria',
    subtitle: 'Dalam, nyaring & tegas',
    tag: 'Natural',
  },
  {
    id: 'device',
    label: 'Suara Bawaan Browser',
    subtitle: 'Mode offline tanpa koneksi server',
    tag: 'Offline',
  },
];

export const GEMINI_VOICE_NAMES: GeminiVoiceName[] = [
  'Kore',
  'Zephyr',
  'Puck',
  'Charon',
  'Fenrir',
];

export const DEFAULT_TTS_VOICE: TtsVoice = 'Kore';

export function normalizeTtsVoice(value: unknown): TtsVoice {
  if (typeof value === 'string') {
    const valid = TTS_VOICE_OPTIONS.find((v) => v.id === value);
    if (valid) return valid.id;
  }
  return DEFAULT_TTS_VOICE;
}

export function normalizeGeminiVoice(value: unknown): GeminiVoiceName {
  if (typeof value === 'string' && GEMINI_VOICE_NAMES.includes(value as GeminiVoiceName)) {
    return value as GeminiVoiceName;
  }
  return 'Kore';
}

export function buildPaymentSpeechText(amount: number): string {
  const words = numberToIndonesianWords(amount);
  return `${words} rupiah masuk!`;
}
