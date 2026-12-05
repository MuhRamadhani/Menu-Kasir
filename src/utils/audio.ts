/**
 * Audio and Voice Notification System for Payment In.
 * Supports:
 * 1. Chime: bright, loud Web Audio API chime with DynamicsCompressor boost for mobile speakers
 * 2. Neural Voice: Natural Indonesian merchant voice via Gemini TTS (/api/tts) with AudioContext amplification
 * 3. Device Fallback Voice: Web Speech API when offline or explicitly selected
 * 4. Configurable volume (20% - 200% Booster) & voice persona persisted in localStorage
 */
import {
  TtsVoice,
  DEFAULT_TTS_VOICE,
  buildPaymentSpeechText,
  normalizeTtsVoice,
} from './ttsHelper.ts';

export type SoundMode = 'voice' | 'chime' | 'mute';
export type { TtsVoice };

export const SOUND_MODE_STORAGE_KEY = 'paymentIn.soundMode.v1';
export const SOUND_VOLUME_STORAGE_KEY = 'paymentIn.soundVolume.v1';
export const TTS_VOICE_STORAGE_KEY = 'paymentIn.ttsVoice.v1';
export const DEFAULT_SOUND_VOLUME = 1.5; // 150% nyaring default

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockRegistered = false;
let currentVoiceSource: AudioBufferSourceNode | null = null;

// Client-side cache of base64 WAV strings keyed by `${voice}:${text}`
const clientTtsAudioCache = new Map<string, string>();
const MAX_CLIENT_CACHE = 40;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }

  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }

  return sharedAudioCtx;
}

/**
 * Unlock AudioContext on first user interaction so incoming SSE chimes & voices play loudly on mobile.
 */
export function initAudioUnlock(): void {
  if (typeof window === 'undefined' || audioUnlockRegistered) return;
  audioUnlockRegistered = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

/**
 * Play a bright, loud payment confirmation chime via Web Audio API.
 */
export function playPaymentChime(volume: number = DEFAULT_SOUND_VOLUME): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clampedVol = Math.max(0.1, Math.min(2.2, volume));

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, now);
    compressor.knee.setValueAtTime(12, now);
    compressor.ratio.setValueAtTime(8, now);
    compressor.attack.setValueAtTime(0.002, now);
    compressor.release.setValueAtTime(0.18, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(clampedVol, now);

    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    const playTone = (freq: number, startTime: number, duration: number, level: number) => {
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const env = ctx.createGain();
      const harmGain = ctx.createGain();

      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(freq, startTime);

      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(freq * 2, startTime);
      harmGain.gain.setValueAtTime(0.45, startTime);

      env.gain.setValueAtTime(0.001, startTime);
      env.gain.linearRampToValueAtTime(level, startTime + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      oscMain.connect(env);
      oscHarm.connect(harmGain);
      harmGain.connect(env);
      env.connect(masterGain);

      oscMain.start(startTime);
      oscMain.stop(startTime + duration);
      oscHarm.start(startTime);
      oscHarm.stop(startTime + duration);
    };

    playTone(783.99, now, 0.28, 0.75);        // G5
    playTone(1046.5, now + 0.09, 0.35, 0.85); // C6
    playTone(1318.51, now + 0.18, 0.55, 0.95); // E6

    if ('vibrate' in navigator) {
      navigator.vibrate([120, 50, 140]);
    }
  } catch (err) {
    console.debug('Audio chime error:', err);
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

async function playWavBase64(base64Wav: string, volume: number): Promise<void> {
  const ctx = getAudioContext();
  if (ctx) {
    try {
      if (currentVoiceSource) {
        try {
          currentVoiceSource.stop();
        } catch {
          // ignore
        }
        currentVoiceSource = null;
      }

      const audioBuffer = await ctx.decodeAudioData(base64ToArrayBuffer(base64Wav));
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(12, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);

      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(Math.max(0.2, Math.min(2.2, volume)), ctx.currentTime);

      source.connect(gainNode);
      gainNode.connect(compressor);
      compressor.connect(ctx.destination);

      currentVoiceSource = source;
      source.onended = () => {
        if (currentVoiceSource === source) {
          currentVoiceSource = null;
        }
      };
      source.start(0);
      return;
    } catch (err) {
      console.debug('AudioContext WAV decode fallback to Audio element:', err);
    }
  }

  // Fallback to HTMLAudioElement
  const audio = new Audio(`data:audio/wav;base64,${base64Wav}`);
  audio.volume = Math.max(0.1, Math.min(1, volume));
  await audio.play();
}

function speakWithBrowserSpeech(text: string, volume: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 1.05;
    utterance.pitch = 1.04;
    utterance.volume = Math.max(0.1, Math.min(1, volume));

    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find(
      (v) => v.lang.toLowerCase().startsWith('id') || v.lang.toLowerCase().startsWith('in')
    );
    if (idVoice) {
      utterance.voice = idVoice;
    }
    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.debug('Browser speech synthesis error:', err);
  }
}

export interface VoicePlaybackOutcome {
  engine: 'neural' | 'device';
  fallbackReason?: string;
}

/**
 * Speak the payment confirmation in Indonesian using natural Gemini TTS by default,
 * with instant caching and automatic browser-voice fallback when offline or set to 'device'.
 */
export async function speakPaymentVoice(
  amount: number,
  volume: number = DEFAULT_SOUND_VOLUME,
  voicePreference: TtsVoice = DEFAULT_TTS_VOICE
): Promise<VoicePlaybackOutcome> {
  if (typeof window === 'undefined') {
    return { engine: 'device' };
  }

  const text = buildPaymentSpeechText(amount);
  const voice = normalizeTtsVoice(voicePreference);

  if (voice === 'device') {
    speakWithBrowserSpeech(text, volume);
    return { engine: 'device' };
  }

  const cacheKey = `${voice}:${text.toLowerCase()}`;
  const cachedBase64 = clientTtsAudioCache.get(cacheKey);
  if (cachedBase64) {
    await playWavBase64(cachedBase64, volume);
    return { engine: 'neural' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 9000);
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, text, voiceName: voice }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await res.json();
    if (!res.ok || !data?.success || !data?.audioBase64) {
      throw new Error(data?.error || 'Server suara neural tidak tersedia');
    }

    if (clientTtsAudioCache.size >= MAX_CLIENT_CACHE) {
      const oldest = clientTtsAudioCache.keys().next().value;
      if (oldest) clientTtsAudioCache.delete(oldest);
    }
    clientTtsAudioCache.set(cacheKey, data.audioBase64);

    await playWavBase64(data.audioBase64, volume);
    return { engine: 'neural' };
  } catch (err: any) {
    console.warn('Neural TTS unavailable, falling back to device speech:', err?.message || err);
    speakWithBrowserSpeech(text, volume);
    return {
      engine: 'device',
      fallbackReason: err?.message || 'Koneksi ke suara neural gagal, memakai suara bawaan perangkat.',
    };
  }
}

/**
 * Main payment notification dispatcher.
 * Plays the chosen sound mode at the configured volume & TTS voice.
 */
export function notifyPayment(
  amount: number,
  mode: SoundMode,
  volume: number = DEFAULT_SOUND_VOLUME,
  voice: TtsVoice = DEFAULT_TTS_VOICE
): Promise<VoicePlaybackOutcome | null> {
  if (mode === 'mute') return Promise.resolve(null);

  playPaymentChime(volume);

  if (mode === 'voice') {
    return new Promise((resolve) => {
      setTimeout(async () => {
        const outcome = await speakPaymentVoice(amount, volume, voice);
        resolve(outcome);
      }, 480);
    });
  }

  return Promise.resolve(null);
}
