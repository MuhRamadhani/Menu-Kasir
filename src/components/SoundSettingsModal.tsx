import React, { useState } from 'react';
import { Volume2, Bell, VolumeX, Sparkles, X, Check, Volume1 } from 'lucide-react';
import { SoundMode, notifyPayment } from '../utils/audio.ts';
import { formatRupiah } from '../utils/parser.ts';

interface SoundSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  soundMode: SoundMode;
  onSelectSoundMode: (mode: SoundMode) => void;
  soundVolume: number;
  onChangeSoundVolume: (volume: number) => void;
}

const VOLUME_PRESETS = [
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1.0 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 },
];

export const SoundSettingsModal: React.FC<SoundSettingsModalProps> = ({
  isOpen,
  onClose,
  soundMode,
  onSelectSoundMode,
  soundVolume,
  onChangeSoundVolume,
}) => {
  const [testAmount, setTestAmount] = useState<number>(10000);
  const [isPlayingTest, setIsPlayingTest] = useState(false);

  if (!isOpen) return null;

  const volumePercent = Math.round(soundVolume * 100);

  const handleTestSound = (modeToTest: SoundMode, overrideVol?: number) => {
    setIsPlayingTest(true);
    notifyPayment(testAmount, modeToTest, overrideVol ?? soundVolume);
    setTimeout(() => {
      setIsPlayingTest(false);
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-sm border border-[#E1EAE2] shadow-xl overflow-hidden max-h-[92vh] flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-[#E1EAE2] flex justify-between items-center bg-[#F7FAF6] shrink-0">
          <div className="flex items-center gap-2">
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#E8F5EA] text-[#178348]">
              <Volume2 className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#14231A]">Suara Notifikasi</h2>
              <p className="text-[11px] text-[#617168]">Pilih tipe &amp; kekuatan volume suara</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {/* Option 1: Voice Merchant (Chime + Sebut Nominal) */}
          <div
            onClick={() => onSelectSoundMode('voice')}
            className={`p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 select-none ${
              soundMode === 'voice'
                ? 'border-[#178348] bg-[#F0F8F1] ring-1 ring-[#178348]'
                : 'border-[#E1EAE2] bg-white hover:bg-[#F9FCF9]'
            }`}
          >
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#178348] text-white shrink-0 mt-0.5">
              <Volume2 className="w-4 h-4" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#14231A]">
                  Sebut Nominal (Merchant)
                </span>
                {soundMode === 'voice' && (
                  <Check className="w-4 h-4 text-[#178348] shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                Notif nada awal, lalu bersuara: <strong className="text-[#084D2D] font-semibold">&ldquo;(Nominal) rupiah masuk!&rdquo;</strong>
              </p>
            </div>
          </div>

          {/* Option 2: Chime Only */}
          <div
            onClick={() => onSelectSoundMode('chime')}
            className={`p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 select-none ${
              soundMode === 'chime'
                ? 'border-[#178348] bg-[#F0F8F1] ring-1 ring-[#178348]'
                : 'border-[#E1EAE2] bg-white hover:bg-[#F9FCF9]'
            }`}
          >
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#E8F5EA] text-[#0C6539] shrink-0 mt-0.5">
              <Bell className="w-4 h-4" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#14231A]">
                  Hanya Nada (Chime)
                </span>
                {soundMode === 'chime' && (
                  <Check className="w-4 h-4 text-[#178348] shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                Hanya membunyikan nada lonceng nyaring saat ada transaksi masuk.
              </p>
            </div>
          </div>

          {/* Option 3: Mute */}
          <div
            onClick={() => onSelectSoundMode('mute')}
            className={`p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 select-none ${
              soundMode === 'mute'
                ? 'border-gray-400 bg-gray-50 ring-1 ring-gray-400'
                : 'border-[#E1EAE2] bg-white hover:bg-[#F9FCF9]'
            }`}
          >
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-gray-100 text-gray-500 shrink-0 mt-0.5">
              <VolumeX className="w-4 h-4" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#14231A]">Bisu / Mati</span>
                {soundMode === 'mute' && (
                  <Check className="w-4 h-4 text-gray-600 shrink-0" />
                )}
              </div>
              <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                Tidak ada suara ketika ada transaksi pembayaran masuk.
              </p>
            </div>
          </div>

          {/* Volume Control */}
          <div className="p-3 rounded-xl bg-[#F7FAF6] border border-[#E1EAE2] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#14231A] flex items-center gap-1.5">
                <Volume1 className="w-3.5 h-3.5 text-[#178348]" />
                Volume Notifikasi
              </span>
              <span className="text-[11px] font-[800] text-[#084D2D] bg-[#E8F5EA] px-2 py-0.5 rounded-md border border-[#D3E8D8]">
                {volumePercent}% {volumePercent >= 150 ? '· Nyaring' : volumePercent >= 100 ? '· Kuat' : ''}
              </span>
            </div>

            <input
              type="range"
              min={20}
              max={200}
              step={10}
              value={volumePercent}
              onChange={(e) => onChangeSoundVolume(Number(e.target.value) / 100)}
              aria-label="Pengaturan volume suara notifikasi"
              className="w-full accent-[#178348] cursor-pointer h-2 rounded-lg"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {VOLUME_PRESETS.map((preset) => {
                const isActive = Math.abs(soundVolume - preset.value) < 0.05;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeSoundVolume(preset.value)}
                    className={`text-[10.5px] py-1 rounded-md border font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#178348] text-white border-[#178348]'
                        : 'bg-white text-[#506158] border-[#D3E1D6] hover:bg-gray-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Test Sound Box */}
          <div className="p-3 rounded-xl bg-[#F7FAF6] border border-[#E1EAE2] space-y-2">
            <span className="text-[10px] font-bold text-[#617168] uppercase tracking-wider block">
              Tes Bunyi Suara
            </span>

            <div className="flex items-center gap-1.5">
              {[10000, 50000, 506000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setTestAmount(amt)}
                  className={`text-[10.5px] px-2 py-1 rounded-md border font-semibold transition cursor-pointer ${
                    testAmount === amt
                      ? 'bg-[#178348] text-white border-[#178348]'
                      : 'bg-white text-[#506158] border-[#D3E1D6] hover:bg-gray-50'
                  }`}
                >
                  {formatRupiah(amt)}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isPlayingTest}
              onClick={() => handleTestSound(soundMode === 'mute' ? 'voice' : soundMode)}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-[#178348] text-[#0C6539] hover:bg-[#E8F5EA] text-xs font-bold transition cursor-pointer active:scale-98 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isPlayingTest ? 'Memutar suara...' : `Dengarkan (${formatRupiah(testAmount)})`}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#E1EAE2] bg-[#F7FAF6] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-98 shadow-2xs cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
