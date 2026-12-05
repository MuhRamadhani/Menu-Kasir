import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  Settings,
  X,
  ArrowLeft,
  ChevronRight,
  Volume2,
  Bell,
  VolumeX,
  Volume1,
  Fingerprint,
  Link2,
  Sparkles,
  Cloud,
  CloudOff,
  Lock,
  Check,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Globe,
  Copy,
  HelpCircle,
  Send,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Mic,
} from 'lucide-react';
import { SoundMode, TtsVoice, notifyPayment } from '../utils/audio.ts';
import { TTS_VOICE_OPTIONS } from '../utils/ttsHelper.ts';
import { formatRupiah } from '../utils/parser.ts';
import {
  fetchAuthStatus,
  registerBiometricPasskey,
  authenticateWithBiometrics,
  resetBiometricPasskey,
  BiometricStatus,
} from '../utils/webauthnClient.ts';
import { hasStoredBrowserBiometrics } from '../utils/webauthnStorage.ts';

export type SettingsSection = 'menu' | 'sound' | 'biometric' | 'webhook' | 'simulate' | 'cloud';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  soundMode: SoundMode;
  onSelectSoundMode: (mode: SoundMode) => void;
  soundVolume: number;
  onChangeSoundVolume: (volume: number) => void;
  ttsVoice: TtsVoice;
  onSelectTtsVoice: (voice: TtsVoice) => void;
  firebaseUser: User | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onManualCloudSync: () => Promise<void>;
  onSimulateSuccess: () => void;
  onLock: () => void;
}

const VOLUME_PRESETS = [
  { label: '50%', value: 0.5 },
  { label: '100%', value: 1.0 },
  { label: '150%', value: 1.5 },
  { label: '200%', value: 2.0 },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  soundMode,
  onSelectSoundMode,
  soundVolume,
  onChangeSoundVolume,
  ttsVoice,
  onSelectTtsVoice,
  firebaseUser,
  onGoogleSignIn,
  onGoogleSignOut,
  onManualCloudSync,
  onSimulateSuccess,
  onLock,
}) => {
  const [section, setSection] = useState<SettingsSection>('menu');

  // Sound test state
  const [testAmount, setTestAmount] = useState<number>(10000);
  const [isPlayingTest, setIsPlayingTest] = useState(false);
  const [soundTestNote, setSoundTestNote] = useState<string | null>(null);

  // Biometric state
  const [bioStatus, setBioStatus] = useState<BiometricStatus>(() => {
    const stored = hasStoredBrowserBiometrics();
    return {
      supported: false,
      platformAuthenticator: stored,
      hasRegisteredBiometrics: stored,
      storedInBrowser: stored,
      authenticated: false,
    };
  });
  const [bioLoading, setBioLoading] = useState(false);
  const [bioFeedback, setBioFeedback] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [confirmBioReset, setConfirmBioReset] = useState(false);

  // Webhook state
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);

  // Simulate state
  const [simAmount, setSimAmount] = useState('250000');
  const [simSource, setSimSource] = useState('BCA');
  const [simSender, setSimSender] = useState('SULTAN ANDARA');
  const [simLoading, setSimLoading] = useState(false);

  // Cloud state
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const loadBiometricStatus = async () => {
    const s = await fetchAuthStatus();
    setBioStatus(s);
  };

  useEffect(() => {
    if (isOpen) {
      setSection('menu');
      setSoundTestNote(null);
      setBioFeedback(null);
      setConfirmBioReset(false);
      setConfirmClearLogs(false);
      setCloudFeedback(null);
      loadBiometricStatus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && (section === 'biometric' || section === 'menu')) {
      loadBiometricStatus();
    }
  }, [isOpen, section]);

  if (!isOpen) return null;

  const volumePercent = Math.round(soundVolume * 100);
  const isCloudActive = Boolean(firebaseUser && firebaseUser.emailVerified);
  const selectedVoiceMeta = TTS_VOICE_OPTIONS.find((v) => v.id === ttsVoice) || TTS_VOICE_OPTIONS[0];
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const webhookUrl = `${currentOrigin}/api/webhook`;

  const handleTestSound = async (modeToTest: SoundMode) => {
    setIsPlayingTest(true);
    setSoundTestNote(null);
    try {
      const outcome = await notifyPayment(testAmount, modeToTest, soundVolume, ttsVoice);
      if (outcome?.fallbackReason) {
        setSoundTestNote('Suara neural sedang tidak terjangkau, memutar suara cadangan perangkat.');
      } else if (outcome?.engine === 'neural') {
        setSoundTestNote(`Suara neural "${selectedVoiceMeta.id}" diputar.`);
      }
    } finally {
      setTimeout(() => {
        setIsPlayingTest(false);
      }, 1500);
    }
  };

  const handleRegisterBio = async () => {
    setBioLoading(true);
    setConfirmBioReset(false);
    setBioFeedback({ text: 'Menunggu sentuhan sidik jari pada sensor perangkat...', type: 'info' });
    try {
      const res = await registerBiometricPasskey();
      if (res.success) {
        setBioFeedback({
          text: res.message || 'Sidik jari berhasil didaftarkan & disimpan di browser ini!',
          type: 'success',
        });
        await loadBiometricStatus();
      } else {
        setBioFeedback({ text: res.error || 'Pendaftaran sidik jari dibatalkan atau gagal.', type: 'error' });
      }
    } catch (err: any) {
      setBioFeedback({ text: err?.message || 'Terjadi kesalahan.', type: 'error' });
    } finally {
      setBioLoading(false);
    }
  };

  const handleTestBio = async () => {
    setBioLoading(true);
    setBioFeedback({ text: 'Pindai sidik jari kamu untuk menguji...', type: 'info' });
    try {
      const res = await authenticateWithBiometrics();
      if (res.success) {
        setBioFeedback({ text: 'Uji sukses! Sidik jari cocok dan tersimpan di browser ini.', type: 'success' });
      } else {
        setBioFeedback({ text: res.error || 'Uji sidik jari gagal.', type: 'error' });
      }
    } catch (err: any) {
      setBioFeedback({ text: err?.message || 'Gagal memproses uji sidik jari.', type: 'error' });
    } finally {
      setBioLoading(false);
    }
  };

  const handleResetBio = async () => {
    setBioLoading(true);
    try {
      const res = await resetBiometricPasskey();
      setConfirmBioReset(false);
      if (res.success) {
        setBioFeedback({ text: 'Sidik jari dihapus dari browser dan server.', type: 'info' });
      } else {
        setBioFeedback({
          text: 'Sidik jari dihapus dari browser ini (sinkronisasi server tertunda).',
          type: 'info',
        });
      }
      await loadBiometricStatus();
    } finally {
      setBioLoading(false);
    }
  };

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const handleClearTransactions = async () => {
    setClearingLogs(true);
    try {
      await fetch('/api/clear', { method: 'POST' });
      setConfirmClearLogs(false);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setClearingLogs(false);
    }
  };

  const handleSimulate = async (customAmt?: string, customSrc?: string) => {
    setSimLoading(true);
    try {
      const amtVal = Number(customAmt || simAmount);
      const srcVal = customSrc || simSource;
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amtVal,
          source: srcVal,
          title: `Transfer Masuk ${srcVal}`,
          sender: simSender || 'PENGIRIM SIMULASI',
        }),
      });
      if (res.ok) {
        onSimulateSuccess();
        onClose();
      }
    } catch (err) {
      console.error('Simulate error:', err);
    } finally {
      setSimLoading(false);
    }
  };

  const handleCloudSignIn = async () => {
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      await onGoogleSignIn();
      setCloudFeedback({ text: 'Akun Google terhubung. Sinkronisasi Firestore aktif!', type: 'success' });
    } catch (err: any) {
      setCloudFeedback({
        text: err?.message || 'Gagal masuk dengan Google. Pastikan pop-up diizinkan.',
        type: 'error',
      });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudSync = async () => {
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      await onManualCloudSync();
      setCloudFeedback({ text: 'Menu, penjualan, dan transaksi berhasil disinkronkan ke Firestore.', type: 'success' });
    } catch (err: any) {
      setCloudFeedback({ text: err?.message || 'Sinkronisasi gagal.', type: 'error' });
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudSignOut = async () => {
    setCloudBusy(true);
    setCloudFeedback(null);
    try {
      await onGoogleSignOut();
      setCloudFeedback({ text: 'Keluar dari akun sinkronisasi Google.', type: 'success' });
    } catch (err: any) {
      setCloudFeedback({ text: err?.message || 'Gagal keluar.', type: 'error' });
    } finally {
      setCloudBusy(false);
    }
  };

  const sectionHeaderMap: Record<SettingsSection, { title: string; subtitle: string }> = {
    menu: { title: 'Setting', subtitle: 'Suara TTS, sidik jari, webhook, simulasi & cloud' },
    sound: { title: 'Suara & TTS', subtitle: 'Pilih tipe suara natural & volume notifikasi' },
    biometric: { title: 'Sidik Jari (Biometrik)', subtitle: 'Tersimpan otomatis di browser ini' },
    webhook: { title: 'Webhook AH Listener', subtitle: 'URL endpoint & panduan koneksi' },
    simulate: { title: 'Simulasi Transaksi', subtitle: 'Uji coba notifikasi pembayaran masuk' },
    cloud: { title: 'Cloud Firestore', subtitle: 'Cadangkan & sinkronkan antar perangkat' },
  };

  const headerInfo = sectionHeaderMap[section];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="w-full max-w-[460px] bg-white rounded-t-[24px] sm:rounded-[20px] border border-[#E1EAE2] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in slide-in-from-bottom-4 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3.5 border-b border-[#E1EAE2] flex items-center justify-between gap-2 bg-[#F7FAF6] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {section !== 'menu' ? (
              <button
                type="button"
                onClick={() => setSection('menu')}
                aria-label="Kembali ke menu Setting"
                className="grid place-items-center w-8 h-8 rounded-lg border border-[#D3E1D6] bg-white text-[#0C6539] hover:bg-[#E8F5EA] transition cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#E8F5EA] text-[#178348] shrink-0">
                <Settings className="w-4 h-4" />
              </span>
            )}
            <div className="min-w-0">
              <h2 id="settings-modal-title" className="text-sm font-bold text-[#14231A] truncate">
                {headerInfo.title}
              </h2>
              <p className="text-[11px] text-[#617168] truncate">{headerInfo.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Setting"
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto space-y-2.5">
          {/* MAIN SETTINGS MENU */}
          {section === 'menu' && (
            <>
              <button
                type="button"
                onClick={() => setSection('sound')}
                className="w-full p-3 rounded-xl border border-[#E1EAE2] bg-white hover:bg-[#F7FAF6] transition flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[#E8F5EA] text-[#178348] shrink-0">
                  <Volume2 className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#14231A]">Suara &amp; TTS</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E8F5EA] text-[#0C6539] shrink-0">
                      {soundMode === 'voice'
                        ? `${selectedVoiceMeta.id} · ${volumePercent}%`
                        : soundMode === 'chime'
                        ? `Nada · ${volumePercent}%`
                        : 'Bisu'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#617168] mt-0.5 truncate">
                    Atur suara natural pembaca nominal &amp; volume
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#86968B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setSection('biometric')}
                className="w-full p-3 rounded-xl border border-[#E1EAE2] bg-white hover:bg-[#F7FAF6] transition flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[#E8F5EA] text-[#178348] shrink-0">
                  <Fingerprint className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#14231A]">Sidik Jari (Biometrik)</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        bioStatus.hasRegisteredBiometrics
                          ? 'bg-[#E8F5EA] text-[#0C6539]'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {bioStatus.hasRegisteredBiometrics ? 'Tersimpan' : 'Belum aktif'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#617168] mt-0.5 truncate">
                    Simpan sidik jari di browser ini untuk login cepat
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#86968B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setSection('webhook')}
                className="w-full p-3 rounded-xl border border-[#E1EAE2] bg-white hover:bg-[#F7FAF6] transition flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[#E8F5EA] text-[#178348] shrink-0">
                  <Link2 className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-[#14231A] block">Webhook AH Listener</span>
                  <p className="text-[11px] text-[#617168] mt-0.5 truncate">
                    Salin URL listener HP &amp; kelola log transaksi
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#86968B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setSection('simulate')}
                className="w-full p-3 rounded-xl border border-[#E1EAE2] bg-white hover:bg-[#F7FAF6] transition flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[#E8F5EA] text-[#178348] shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-[#14231A] block">Simulasi Transaksi</span>
                  <p className="text-[11px] text-[#617168] mt-0.5 truncate">
                    Tes pembayaran masuk beserta suara notifikasi
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#86968B] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setSection('cloud')}
                className="w-full p-3 rounded-xl border border-[#E1EAE2] bg-white hover:bg-[#F7FAF6] transition flex items-center gap-3 text-left cursor-pointer"
              >
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-[#E8F5EA] text-[#178348] shrink-0">
                  {isCloudActive ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4 text-gray-500" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#14231A]">Sinkronisasi Cloud Firestore</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isCloudActive ? 'bg-[#E8F5EA] text-[#0C6539]' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {isCloudActive ? 'Aktif' : 'Belum masuk'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#617168] mt-0.5 truncate">
                    {isCloudActive ? firebaseUser?.email : 'Hubungkan akun Google untuk sync database'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#86968B] shrink-0" />
              </button>

              <div className="pt-1.5 border-t border-[#E1EAE2]">
                <button
                  type="button"
                  id="lock-now"
                  onClick={() => {
                    onClose();
                    onLock();
                  }}
                  className="w-full p-3 rounded-xl border border-[#F1DDDA] bg-[#FFF8F7] hover:bg-[#FDEEEC] transition flex items-center gap-3 text-left cursor-pointer"
                >
                  <span className="grid place-items-center w-9 h-9 rounded-xl bg-white border border-[#F1DDDA] text-[#AE4A41] shrink-0">
                    <Lock className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-[#AE4A41] block">Kunci Dashboard</span>
                    <p className="text-[11px] text-[#8E5B55] mt-0.5 truncate">
                      Tutup akses sementara ke layar PIN &amp; sidik jari
                    </p>
                  </div>
                </button>
              </div>
            </>
          )}

          {/* SUB-SECTION 1: SOUND & TTS */}
          {section === 'sound' && (
            <div className="space-y-3">
              {/* Sound Mode */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => onSelectSoundMode('voice')}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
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
                      <span className="text-xs font-bold text-[#14231A]">Sebut Nominal (Merchant)</span>
                      {soundMode === 'voice' && <Check className="w-4 h-4 text-[#178348] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                      Nada lonceng diikuti suara: <strong className="text-[#084D2D]">&ldquo;(Nominal) rupiah masuk!&rdquo;</strong>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectSoundMode('chime')}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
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
                      <span className="text-xs font-bold text-[#14231A]">Hanya Nada (Chime)</span>
                      {soundMode === 'chime' && <Check className="w-4 h-4 text-[#178348] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                      Hanya membunyikan nada lonceng saat transaksi masuk.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectSoundMode('mute')}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-start gap-3 ${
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
                      {soundMode === 'mute' && <Check className="w-4 h-4 text-gray-600 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[#506158] mt-0.5 leading-snug">
                      Tanpa suara saat pembayaran masuk.
                    </p>
                  </div>
                </button>
              </div>

              {/* Neural TTS Voice Picker */}
              <div className="p-3 rounded-xl bg-[#F7FAF6] border border-[#E1EAE2] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#14231A] flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-[#178348]" />
                    Karakter Suara TTS
                  </span>
                  <span className="text-[10px] font-bold text-[#0C6539] bg-[#E8F5EA] px-2 py-0.5 rounded-md">
                    {ttsVoice === 'device' ? 'Offline' : 'Neural AI'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-1.5">
                  {TTS_VOICE_OPTIONS.map((opt) => {
                    const active = ttsVoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSelectTtsVoice(opt.id);
                          setSoundTestNote(null);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-center justify-between gap-2 cursor-pointer ${
                          active
                            ? 'border-[#178348] bg-white ring-1 ring-[#178348]'
                            : 'border-[#E1EAE2] bg-white/80 hover:bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11.5px] font-bold text-[#14231A] truncate">{opt.label}</span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                opt.id === 'device'
                                  ? 'bg-gray-100 text-gray-600'
                                  : 'bg-[#E8F5EA] text-[#0C6539]'
                              }`}
                            >
                              {opt.tag}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#617168] truncate">{opt.subtitle}</p>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#178348] shrink-0" />}
                      </button>
                    );
                  })}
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
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-[#178348] text-[#0C6539] hover:bg-[#E8F5EA] text-xs font-bold transition cursor-pointer active:scale-98 shadow-2xs disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isPlayingTest ? 'Memutar suara...' : `Dengarkan (${formatRupiah(testAmount)})`}</span>
                </button>

                {soundTestNote && (
                  <p className="text-[10.5px] text-[#506158] leading-snug">{soundTestNote}</p>
                )}
              </div>
            </div>
          )}

          {/* SUB-SECTION 2: BIOMETRIC */}
          {section === 'biometric' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl border border-[#E1EAE2] bg-[#F7FAF6] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {bioStatus.hasRegisteredBiometrics ? (
                    <CheckCircle2 className="w-4 h-4 text-[#178348]" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-gray-400" />
                  )}
                  <div>
                    <span className="text-xs font-semibold text-[#14231A] block">
                      {bioStatus.hasRegisteredBiometrics ? 'Sidik Jari Aktif' : 'Belum Didaftarkan'}
                    </span>
                    {bioStatus.storedInBrowser && (
                      <span className="text-[10px] text-[#0C6539]">Tersimpan permanen di browser ini</span>
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    bioStatus.hasRegisteredBiometrics
                      ? 'bg-[#E8F5EA] text-[#0C6539]'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {bioStatus.hasRegisteredBiometrics ? 'Siap Digunakan' : 'Perlu Setup'}
                </span>
              </div>

              <p className="text-xs text-[#506158] leading-relaxed">
                {bioStatus.hasRegisteredBiometrics
                  ? 'Sidik jari tersimpan di browser ini dan tetap aktif saat aplikasi dibuka kembali. Kamu dapat langsung membuka Payment In dengan sidik jari.'
                  : 'Daftarkan sidik jari atau kunci layar perangkat kamu (Android Biometrics / Touch ID / Windows Hello). Data pendaftaran akan disimpan di browser ini agar tidak hilang.'}
              </p>

              {bioFeedback && (
                <div
                  className={`p-2.5 rounded-lg text-xs font-medium flex items-start gap-2 ${
                    bioFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : bioFeedback.type === 'error'
                      ? 'bg-red-50 text-red-800 border border-red-200'
                      : 'bg-blue-50 text-blue-800 border border-blue-200'
                  }`}
                >
                  {bioFeedback.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{bioFeedback.text}</span>
                </div>
              )}

              {!bioStatus.hasRegisteredBiometrics ? (
                <button
                  type="button"
                  onClick={handleRegisterBio}
                  disabled={bioLoading}
                  className="w-full py-2.5 px-4 bg-[#178348] hover:bg-[#0C6539] active:scale-98 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4" />
                  {bioLoading ? 'Menyiapkan...' : 'Daftarkan Sidik Jari Sekarang'}
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleTestBio}
                    disabled={bioLoading}
                    className="w-full py-2.5 px-4 bg-[#E8F5EA] hover:bg-[#D9EFDE] active:scale-98 text-[#0C6539] rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 border border-[#8CC69A] disabled:opacity-50 cursor-pointer"
                  >
                    <Fingerprint className="w-4 h-4 text-[#178348]" />
                    {bioLoading ? 'Memverifikasi...' : 'Uji Sidik Jari Perangkat'}
                  </button>

                  {!confirmBioReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmBioReset(true)}
                      disabled={bioLoading}
                      className="w-full py-2 px-3 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                    >
                      Hapus Sidik Jari Perangkat
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl border border-red-200 bg-red-50 space-y-2">
                      <p className="text-[11px] font-semibold text-red-800">
                        Hapus pendaftaran sidik jari dari browser ini?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmBioReset(false)}
                          disabled={bioLoading}
                          className="flex-1 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-[11px] font-bold cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleResetBio}
                          disabled={bioLoading}
                          className="flex-1 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Ya, Hapus
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-[#E1EAE2]">
                <p className="text-[10px] text-[#7A887E] leading-normal">
                  Verifikasi dilakukan di perangkat keras perangkat Anda memakai standar WebAuthn; browser hanya menyimpan ID kredensial &amp; kunci publik untuk membuka akses.
                </p>
              </div>
            </div>
          )}

          {/* SUB-SECTION 3: WEBHOOK */}
          {section === 'webhook' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Endpoint URL (Method: POST)
                </label>
                <div className="flex items-center gap-2 p-2.5 bg-gray-50 border border-gray-300 rounded-xl">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="bg-transparent text-xs font-mono text-gray-800 flex-1 outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#178348] text-white text-xs font-semibold rounded-lg hover:bg-[#0C6539] transition active:scale-95 cursor-pointer"
                  >
                    {copiedWebhook ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Tersalin!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Salin
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-3 text-xs text-gray-600 bg-[#F7FAF6] p-3.5 rounded-xl border border-[#E1EAE2]">
                <div className="flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-[#178348] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-gray-900 mb-1">
                      Cara Pasang di AH Listener (Android):
                    </p>
                    <ol className="list-decimal list-inside space-y-1 text-gray-600 leading-relaxed">
                      <li>Buka aplikasi AH Listener di ponsel Android Anda.</li>
                      <li>Pilih menu <strong>Webhook / Forwarder URL</strong>.</li>
                      <li>Tempelkan URL webhook di atas.</li>
                      <li>Pilih Method: <strong>POST</strong> (Content-Type: JSON) lalu simpan.</li>
                    </ol>
                  </div>
                </div>

                <div className="pt-2 border-t border-gray-200">
                  <p className="font-semibold text-gray-800 mb-1 flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#178348]" />
                    Format JSON Payload:
                  </p>
                  <pre className="p-2.5 bg-white border border-gray-200 rounded-lg text-[10px] font-mono text-gray-700 overflow-x-auto">
{`{
  "amount": 506000,
  "title": "Transfer Masuk BCA",
  "source": "BCA",
  "sender": "AHMAD",
  "message": "06/11 21:46 Transfer Masuk Rp 506.000"
}`}
                  </pre>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-gray-700">Database Log</p>
                    <p className="text-[11px] text-gray-500">Hapus semua riwayat transaksi</p>
                  </div>
                  {!confirmClearLogs && (
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(true)}
                      className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition active:scale-95 cursor-pointer"
                    >
                      Kosongkan Data
                    </button>
                  )}
                </div>

                {confirmClearLogs && (
                  <div className="p-2.5 rounded-xl border border-red-200 bg-red-50 space-y-2">
                    <p className="text-[11px] font-semibold text-red-800">
                      Yakin ingin menghapus semua riwayat transaksi dari database?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogs(false)}
                        disabled={clearingLogs}
                        className="flex-1 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-[11px] font-bold cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleClearTransactions}
                        disabled={clearingLogs}
                        className="flex-1 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        {clearingLogs ? 'Menghapus...' : 'Ya, Kosongkan'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUB-SECTION 4: SIMULATE */}
          {section === 'simulate' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">
                  Pilihan Cepat (1-Klik)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'BCA Rp 500rb', source: 'BCA', amount: '500000' },
                    { label: 'QRIS Rp 250rb', source: 'QRIS', amount: '250000' },
                    { label: 'DANA Rp 75rb', source: 'DANA', amount: '75000' },
                    { label: 'Mandiri Rp 1jt', source: 'Mandiri', amount: '1000000' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      disabled={simLoading}
                      onClick={() => handleSimulate(p.amount, p.source)}
                      className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#A8D6B3] bg-[#E8F5EA] text-[#084D2D] hover:bg-[#D9EFDE] active:scale-95 transition text-left flex items-center justify-between cursor-pointer"
                    >
                      <span>{p.label}</span>
                      <Send className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    value={simAmount}
                    onChange={(e) => setSimAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-sm font-semibold text-gray-800 outline-none focus:border-[#178348]"
                    placeholder="Contoh: 250000"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Bank / Sumber
                    </label>
                    <select
                      value={simSource}
                      onChange={(e) => setSimSource(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:border-[#178348]"
                    >
                      <option value="BCA">BCA</option>
                      <option value="QRIS">QRIS</option>
                      <option value="DANA">DANA</option>
                      <option value="Mandiri">Mandiri</option>
                      <option value="BRI">BRI</option>
                      <option value="BNI">BNI</option>
                      <option value="GoPay">GoPay</option>
                      <option value="OVO">OVO</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Nama Pengirim
                    </label>
                    <input
                      type="text"
                      value={simSender}
                      onChange={(e) => setSimSender(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:border-[#178348]"
                      placeholder="Nama Pengirim"
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={simLoading || !simAmount}
                onClick={() => handleSimulate()}
                className="w-full py-2.5 rounded-xl bg-[#178348] text-white font-semibold text-xs hover:bg-[#0C6539] transition active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                {simLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengirim Transaksi...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Kirim Notifikasi Masuk
                  </>
                )}
              </button>
            </div>
          )}

          {/* SUB-SECTION 5: CLOUD SYNC */}
          {section === 'cloud' && (
            <div className="space-y-3.5">
              {firebaseUser ? (
                <div className="p-3 rounded-xl border border-[#D9EFDE] bg-[#F7FAF6] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#14231A] truncate">
                      {firebaseUser.displayName || 'Merchant'}
                    </p>
                    <p className="text-[11px] text-[#617168] truncate">{firebaseUser.email}</p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#E8F5EA] text-[#0C6539] text-[10px] font-bold">
                    Aktif
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-[#E1EAE2] bg-[#F7FAF6] text-xs text-[#506158] leading-relaxed">
                  Masuk dengan akun Google Anda untuk menyinkronkan daftar menu, penjualan harian, dan log transaksi ke Firebase Firestore secara otomatis.
                </div>
              )}

              {cloudFeedback && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-medium flex items-start gap-2 ${
                    cloudFeedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {cloudFeedback.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{cloudFeedback.text}</span>
                </div>
              )}

              {!firebaseUser ? (
                <button
                  type="button"
                  onClick={handleCloudSignIn}
                  disabled={cloudBusy}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{cloudBusy ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleCloudSync}
                    disabled={cloudBusy}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${cloudBusy ? 'animate-spin' : ''}`} />
                    <span>{cloudBusy ? 'Menyinkronkan...' : 'Sinkronkan Data Sekarang'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCloudSignOut}
                    disabled={cloudBusy}
                    className="w-full py-2 px-4 rounded-xl border border-[#E1EAE2] bg-white text-[#506158] text-xs font-semibold hover:bg-gray-50 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar Akun Google</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 border-t border-[#E1EAE2] bg-[#F7FAF6] flex gap-2 shrink-0">
          {section !== 'menu' && (
            <button
              type="button"
              onClick={() => setSection('menu')}
              className="flex-1 py-2 px-4 rounded-xl border border-[#D3E1D6] bg-white text-[#506158] text-xs font-bold hover:bg-[#F7FAF6] transition cursor-pointer"
            >
              Menu Setting
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-98 shadow-2xs cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
