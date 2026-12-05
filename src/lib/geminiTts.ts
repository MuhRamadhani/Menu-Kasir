import { GoogleGenAI } from '@google/genai';
import { GeminiVoiceName, normalizeGeminiVoice } from '../utils/ttsHelper.ts';

let ttsAiClient: GoogleGenAI | null = null;

function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!ttsAiClient) {
    // speechMetadata and speechConfig require v1beta
    ttsAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return ttsAiClient;
}

const MAX_CACHE_ENTRIES = 60;
const audioCache = new Map<string, string>();

function setCachedAudio(key: string, base64Wav: string) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  }
  audioCache.set(key, base64Wav);
  if (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
}

export interface SynthesizeSpeechResult {
  audioBase64: string;
  mimeType: string;
  voiceName: GeminiVoiceName;
  cached: boolean;
}

export async function synthesizeIndonesianSpeech(
  rawText: string,
  requestedVoice?: unknown
): Promise<SynthesizeSpeechResult> {
  const text = rawText.trim().slice(0, 240);
  if (!text) {
    throw new Error('Teks suara tidak boleh kosong.');
  }

  const voiceName = normalizeGeminiVoice(requestedVoice);
  const cacheKey = `${voiceName}:${text.toLowerCase()}`;
  const cached = audioCache.get(cacheKey);
  if (cached) {
    return {
      audioBase64: cached,
      mimeType: 'audio/wav',
      voiceName,
      cached: true,
    };
  }

  const client = getTtsClient();
  if (!client) {
    const err = new Error('GEMINI_API_KEY belum tersedia di server.');
    (err as any).statusCode = 503;
    throw err;
  }

  const response = await client.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text,
            speechMetadata: {
              style: 'Warm, natural, friendly Indonesian cashier voice announcing a received payment clearly and briskly, never robotic.',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName,
          },
        },
      },
    },
  });

  const part = response.candidates?.[0]?.content?.parts?.find(
    (p) => Boolean(p.inlineData?.data)
  );
  const audioBase64 = part?.inlineData?.data;
  const mimeType = part?.inlineData?.mimeType || 'audio/wav';

  if (!audioBase64) {
    throw new Error('Model suara tidak mengembalikan data audio.');
  }

  setCachedAudio(cacheKey, audioBase64);

  return {
    audioBase64,
    mimeType,
    voiceName,
    cached: false,
  };
}
