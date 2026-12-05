import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Fingerprint, ShieldCheck, KeyRound } from 'lucide-react';
import { PIN_SECURITY_ART } from '../assets/pinArt.ts';
import { PIN_LENGTH } from '../utils/pinSecurity.ts';
import {
  fetchPinStatus,
  setupPinOnServer,
  verifyPinOnServer,
  changePinOnServer,
  resetPinOnServer,
} from '../utils/pinClient.ts';
import {
  fetchAuthStatus,
  authenticateWithBiometrics,
  BiometricStatus,
} from '../utils/webauthnClient.ts';
import { hasStoredBrowserBiometrics } from '../utils/webauthnStorage.ts';

interface PinGateProps {
  onUnlock: () => void;
}

type Stage = 'setup' | 'confirm' | 'unlock' | 'change-current' | 'change-new' | 'change-confirm';

export const PinGate: React.FC<PinGateProps> = ({ onUnlock }) => {
  const [pin, setPin] = useState<string>('');
  const [stage, setStage] = useState<Stage>('unlock');
  const [pendingPin, setPendingPin] = useState<string>('');
  const [oldPinToChange, setOldPinToChange] = useState<string>('');
  const [message, setMessage] = useState<{ text: string; kind?: 'error' | 'success' }>({
    text: 'Memeriksa status keamanan...',
  });
  const [hasStoredPin, setHasStoredPin] = useState<boolean>(true);
  const [shaking, setShaking] = useState<boolean>(false);
  const [isLockedOut, setIsLockedOut] = useState<boolean>(false);
  const [lockCountdown, setLockCountdown] = useState<number>(0);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Biometrics state (initialized immediately from browser localStorage if enrolled)
  const [bioStatus, setBioStatus] = useState<BiometricStatus>(() => {
    const stored = hasStoredBrowserBiometrics();
    return {
      supported: typeof window !== 'undefined' && 'PublicKeyCredential' in window,
      platformAuthenticator: stored,
      hasRegisteredBiometrics: stored,
      storedInBrowser: stored,
      authenticated: false,
    };
  });
  const [isBioLoading, setIsBioLoading] = useState<boolean>(false);

  const pinRef = useRef(pin);
  pinRef.current = pin;

  const stageRef = useRef(stage);
  stageRef.current = stage;

  const pendingPinRef = useRef(pendingPin);
  pendingPinRef.current = pendingPin;

  const oldPinRef = useRef(oldPinToChange);
  oldPinRef.current = oldPinToChange;

  // Countdown timer for lockout
  useEffect(() => {
    if (lockCountdown <= 0) {
      if (isLockedOut) {
        setIsLockedOut(false);
        setMessage({ text: 'Kamu bisa mencoba memasukkan PIN kembali.' });
      }
      return;
    }
    const timer = setInterval(() => {
      setLockCountdown((prev) => {
        if (prev <= 1) {
          setIsLockedOut(false);
          setMessage({ text: 'Kamu bisa mencoba memasukkan PIN kembali.' });
          return 0;
        }
        setMessage({
          text: `Terlalu banyak percobaan. Coba lagi dalam ${prev - 1} detik.`,
          kind: 'error',
        });
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockCountdown, isLockedOut]);

  // Check server PIN status and biometric capability on mount
  useEffect(() => {
    let active = true;

    async function initAuth() {
      try {
        const [pinStatus, bStatus] = await Promise.all([
          fetchPinStatus(),
          fetchAuthStatus(),
        ]);

        if (!active) return;
        setBioStatus(bStatus);

        if (pinStatus.hasMasterPin) {
          // Master PIN exists on the server!
          // Every device/browser must use the existing PIN (cannot setup a new PIN).
          setHasStoredPin(true);
          setStage('unlock');
          if (bStatus.hasRegisteredBiometrics) {
            setMessage({ text: 'Buka dengan sidik jari atau masukkan PIN 6 digit.' });
          } else {
            setMessage({ text: 'Masukkan PIN 6 digit untuk membuka.' });
          }
        } else {
          // No PIN has ever been set on server
          setHasStoredPin(false);
          setStage('setup');
          setMessage({ text: 'Buat PIN 6 digit pertama kali menggunakan keypad.' });
        }
      } catch (err: any) {
        console.error('Failed to init PIN gate:', err);
        if (active) {
          setStage('unlock');
          setMessage({ text: 'Masukkan PIN 6 digit untuk melanjutkan.' });
        }
      }
    }

    initAuth();
    return () => {
      active = false;
    };
  }, []);

  const triggerShake = () => {
    setShaking(true);
    setTimeout(() => setShaking(false), 300);
  };

  const switchStage = (next: Stage) => {
    setStage(next);
    setPin('');
    if (next === 'setup') {
      setMessage({ text: 'Masukkan 6 angka menggunakan keypad.' });
    } else if (next === 'confirm') {
      setMessage({ text: 'Pastikan PIN yang dimasukkan sama.' });
    } else if (next === 'unlock') {
      setMessage({
        text: bioStatus.hasRegisteredBiometrics
          ? 'Buka dengan sidik jari atau masukkan PIN 6 digit.'
          : 'Masukkan PIN 6 digit untuk membuka dashboard transaksi.',
      });
    } else if (next === 'change-current') {
      setMessage({ text: 'Verifikasi PIN lama kamu terlebih dahulu.' });
    } else if (next === 'change-new') {
      setMessage({ text: 'Pilih 6 angka untuk PIN baru.' });
    } else if (next === 'change-confirm') {
      setMessage({ text: 'Konfirmasi kembali PIN baru kamu.' });
    }
  };

  // Handler: Authenticate via Biometrics (Fingerprint)
  const handleBiometricAuth = async () => {
    if (isBioLoading || isLockedOut) return;
    setIsBioLoading(true);
    setMessage({ text: 'Pindai sidik jari pada sensor perangkat kamu...' });

    try {
      const result = await authenticateWithBiometrics();
      if (result.success) {
        setMessage({ text: 'Sidik jari berhasil diverifikasi!', kind: 'success' });
        setTimeout(() => {
          onUnlock();
        }, 200);
      } else {
        setMessage({
          text: result.error || 'Sidik jari tidak cocok. Silakan gunakan PIN.',
          kind: 'error',
        });
        triggerShake();
      }
    } catch (err: any) {
      setMessage({
        text: err?.message || 'Gagal memproses sidik jari. Gunakan PIN.',
        kind: 'error',
      });
    } finally {
      setIsBioLoading(false);
    }
  };

  const submitPin = useCallback(
    async (enteredPin: string) => {
      if (isLockedOut || isVerifying) return;
      setIsVerifying(true);
      setPin('');

      const currentStage = stageRef.current;
      const currentPending = pendingPinRef.current;

      try {
        if (currentStage === 'setup') {
          setPendingPin(enteredPin);
          switchStage('confirm');
          setIsVerifying(false);
          return;
        }

        if (currentStage === 'confirm') {
          if (enteredPin !== currentPending) {
            setPendingPin('');
            switchStage('setup');
            setMessage({
              text: 'PIN tidak sama. Silakan ulangi pembuatan PIN.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          // Save PIN globally to server PostgreSQL
          setMessage({ text: 'Menyimpan PIN ke server...' });
          const setupRes = await setupPinOnServer(enteredPin);
          if (!setupRes.success) {
            setMessage({
              text: setupRes.error || 'Gagal menyimpan PIN di server.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          setPendingPin('');
          setHasStoredPin(true);
          setMessage({ text: 'PIN berhasil dibuat untuk semua perangkat!', kind: 'success' });
          setTimeout(() => {
            onUnlock();
          }, 300);
          return;
        }

        if (currentStage === 'unlock') {
          // Verify PIN against server PostgreSQL
          setMessage({ text: 'Memverifikasi PIN...' });
          const verifyRes = await verifyPinOnServer(enteredPin);

          if (verifyRes.locked) {
            setIsLockedOut(true);
            setLockCountdown(verifyRes.lockRemainingSeconds || 30);
            setMessage({
              text: verifyRes.error || 'Akses dikunci sementara selama 30 detik.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          if (!verifyRes.verified) {
            setMessage({
              text: verifyRes.error || 'PIN tidak cocok.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          setMessage({ text: 'PIN cocok. Membuka dashboard...', kind: 'success' });
          setTimeout(() => {
            onUnlock();
          }, 200);
          return;
        }

        if (currentStage === 'change-current') {
          // Verify current PIN on server first
          setMessage({ text: 'Memverifikasi PIN lama...' });
          const verifyRes = await verifyPinOnServer(enteredPin);
          if (!verifyRes.verified) {
            setMessage({
              text: verifyRes.error || 'PIN lama salah.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          setOldPinToChange(enteredPin);
          switchStage('change-new');
          setIsVerifying(false);
          return;
        }

        if (currentStage === 'change-new') {
          setPendingPin(enteredPin);
          switchStage('change-confirm');
          setIsVerifying(false);
          return;
        }

        if (currentStage === 'change-confirm') {
          if (enteredPin !== currentPending) {
            setPendingPin('');
            switchStage('change-new');
            setMessage({
              text: 'PIN baru tidak cocok. Masukkan kembali PIN baru.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          setMessage({ text: 'Mengubah PIN di server...' });
          const changeRes = await changePinOnServer(oldPinRef.current, enteredPin);
          if (!changeRes.success) {
            setMessage({
              text: changeRes.error || 'Gagal mengubah PIN.',
              kind: 'error',
            });
            triggerShake();
            setIsVerifying(false);
            return;
          }

          setPendingPin('');
          setOldPinToChange('');
          setMessage({ text: 'PIN berhasil diubah untuk semua perangkat!', kind: 'success' });
          setTimeout(() => {
            onUnlock();
          }, 300);
          return;
        }
      } catch (err: any) {
        setMessage({
          text: err?.message || 'Terjadi kesalahan sistem.',
          kind: 'error',
        });
      } finally {
        setIsVerifying(false);
      }
    },
    [isLockedOut, isVerifying, onUnlock]
  );

  const addDigit = useCallback(
    (digit: string) => {
      if (isLockedOut || isVerifying) return;
      if (pinRef.current.length >= PIN_LENGTH) return;
      const nextPin = pinRef.current + digit;
      setPin(nextPin);
      if (nextPin.length === PIN_LENGTH) {
        setTimeout(() => {
          submitPin(nextPin);
        }, 120);
      }
    },
    [isLockedOut, isVerifying, submitPin]
  );

  const deleteDigit = useCallback(() => {
    if (isLockedOut || isVerifying) return;
    setPin((prev) => prev.slice(0, -1));
  }, [isLockedOut, isVerifying]);

  // Physical keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        addDigit(e.key);
      } else if (e.key === 'Backspace') {
        deleteDigit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addDigit, deleteDigit]);

  // Copy text definitions based on stage
  let eyebrowText = 'PENGATURAN KEAMANAN';
  let titleText = 'Buat PIN keamanan';
  let descriptionText = 'Buat PIN 6 digit untuk melindungi riwayat transaksi kamu.';

  if (stage === 'confirm') {
    eyebrowText = 'KONFIRMASI PIN';
    titleText = 'Ulangi PIN kamu';
    descriptionText = 'Masukkan kembali 6 digit PIN yang sama untuk konfirmasi.';
  } else if (stage === 'unlock') {
    eyebrowText = 'PAYMENT IN SECURITY';
    titleText = 'Keamanan akses';
    descriptionText = bioStatus.hasRegisteredBiometrics
      ? 'Gunakan sidik jari atau PIN 6 digit untuk membuka transaksi.'
      : 'Masukkan PIN 6 digit yang sudah dibuat untuk membuka transaksi.';
  } else if (stage === 'change-current') {
    eyebrowText = 'UBAH PIN';
    titleText = 'Verifikasi PIN lama';
    descriptionText = 'Masukkan PIN saat ini sebelum membuat PIN baru.';
  } else if (stage === 'change-new') {
    eyebrowText = 'UBAH PIN';
    titleText = 'Buat PIN baru';
    descriptionText = 'Pilih PIN 6 digit yang baru untuk semua perangkat.';
  } else if (stage === 'change-confirm') {
    eyebrowText = 'KONFIRMASI PIN BARU';
    titleText = 'Konfirmasi PIN baru';
    descriptionText = 'Masukkan kembali PIN baru untuk menyimpan perubahan.';
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_50%_17%,rgba(216,237,218,0.75),transparent_42%),#F4F7F2] p-3 sm:p-5">
      <div className="w-full max-w-[430px] my-auto">
        {/* Brand row matching index (2).html */}
        <div className="flex items-center gap-2.5 mx-1 mb-3">
          <div
            className="grid w-11 h-11 shrink-0 place-items-center rounded-[14px] bg-[#178348] text-white shadow-xs"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" fill="none" className="w-[27px] h-[27px]">
              <path
                d="M5 10.2 23.1 5.7a2.4 2.4 0 0 1 2.9 1.8l.7 2.7"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M5.1 10.4h20.1a2.8 2.8 0 0 1 2.8 2.8v11a2.8 2.8 0 0 1-2.8 2.8H6.8A3.8 3.8 0 0 1 3 23.2v-9a3.8 3.8 0 0 1 2.1-3.8Z"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <path
                d="M20.6 16.3h7.2v5.2h-7.2a2.6 2.6 0 0 1 0-5.2Z"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
              <circle cx="22" cy="18.9" r=".9" fill="currentColor" />
            </svg>
          </div>
          <div>
            <p className="m-0 text-[19px] font-[790] tracking-[-0.05em] text-[#14231A]">
              Payment In
            </p>
            <p className="mt-0.5 text-[11px] text-[#617168]">
              Akses transaksi merchant
            </p>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[#D9EBDD] bg-[#EDF7EE] text-[#0C6539] text-[10px] font-bold whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#20A35A]" />
            Secure access
          </span>
        </div>

        {/* Security Card */}
        <div
          className={`p-[13px_18px_16px] border border-[#E1EAE2] rounded-[24px] bg-white/95 shadow-[0_12px_32px_rgba(30,68,43,0.075),0_2px_4px_rgba(30,68,43,0.035)] text-center transition-transform ${
            shaking ? 'pin-shake' : ''
          }`}
        >
          {/* 3D Shield & Lock Art */}
          <img
            src={PIN_SECURITY_ART}
            alt="Ilustrasi perisai dan gembok keamanan transaksi"
            className="block w-full max-w-[230px] h-[130px] -mt-0.5 mx-auto object-contain rounded-[17px] pointer-events-none select-none"
          />

          {/* Eyebrow & Title */}
          <div className="mx-auto mt-0.5">
            <p className="mb-1 text-[9px] font-[780] tracking-[0.12em] text-[#178348] uppercase">
              {eyebrowText}
            </p>
            <h2 className="m-0 text-[22px] font-[790] tracking-[-0.055em] leading-[1.12] text-[#14231A]">
              {titleText}
            </h2>
            <p className="max-w-[300px] mt-1 mx-auto text-xs text-[#617168] leading-[1.4]">
              {descriptionText}
            </p>
          </div>

          {/* Biometric Quick Unlock (Only shown if already registered on this device) */}
          {stage === 'unlock' && bioStatus.hasRegisteredBiometrics && (
            <div className="mt-3.5 mb-1">
              <button
                type="button"
                id="btn-fingerprint-login"
                onClick={handleBiometricAuth}
                disabled={isBioLoading || isLockedOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 border border-[#8CC69A] rounded-xl bg-[#E8F5EA] text-[#0C6539] hover:bg-[#D9EFDE] active:scale-98 transition font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Fingerprint className={`w-4 h-4 text-[#178348] ${isBioLoading ? 'animate-pulse' : ''}`} />
                {isBioLoading ? 'Menunggu Sidik Jari...' : 'Buka dengan Sidik Jari'}
              </button>

              <div className="flex items-center gap-2 my-2 text-[10px] text-[#86968B] uppercase tracking-wider font-semibold">
                <span className="flex-1 h-px bg-[#E1EAE2]" />
                <span>atau masukkan PIN</span>
                <span className="flex-1 h-px bg-[#E1EAE2]" />
              </div>
            </div>
          )}

          {/* 6 Digit PIN Dots */}
          <div
            className="flex justify-center items-center gap-2 mt-2"
            aria-label="6 digit PIN"
          >
            {Array.from({ length: PIN_LENGTH }).map((_, index) => {
              const isFilled = index < pin.length;
              return (
                <div
                  key={index}
                  className={`grid w-8 h-[36px] place-items-center rounded-[10px] border transition-all duration-120 ${
                    isFilled
                      ? 'border-[#8CC69A] bg-[#EDF7EE]'
                      : 'border-[#D7E8DA] bg-[#F7FBF7]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full transition-all duration-120 ${
                      isFilled
                        ? 'bg-[#178348] scale-125'
                        : 'bg-[#D3E1D6] scale-100'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Feedback message */}
          <p
            className={`min-h-[18px] my-2 text-[11px] leading-[1.4] transition-colors ${
              message.kind === 'error'
                ? 'text-[#B5473D] font-semibold'
                : message.kind === 'success'
                ? 'text-[#0C6539] font-semibold'
                : 'text-[#617168]'
            }`}
            role="status"
          >
            {message.text}
          </p>

          {/* 3x4 Numeric Keypad */}
          <div className="grid grid-cols-3 gap-2 w-full max-w-[294px] mx-auto">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={pin.length >= PIN_LENGTH || isLockedOut || isVerifying}
                onClick={() => addDigit(digit)}
                className="grid h-11 place-items-center border border-[#E0E9E1] rounded-[13px] bg-[#FBFDFC] text-[#173D29] text-[20px] font-semibold shadow-[0_2px_5px_rgba(29,67,42,0.035)] active:scale-95 active:bg-[#E8F5EA] active:border-[#A8D6B3] transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
              >
                {digit}
              </button>
            ))}

            {/* Biometric Shortcut / Spacer */}
            {bioStatus.hasRegisteredBiometrics && stage === 'unlock' ? (
              <button
                type="button"
                onClick={handleBiometricAuth}
                disabled={isBioLoading || isLockedOut}
                title="Buka dengan Sidik Jari"
                aria-label="Buka dengan Sidik Jari"
                className="grid h-11 place-items-center border border-[#D9EFDE] rounded-[13px] bg-[#E8F5EA] text-[#178348] shadow-[0_2px_5px_rgba(29,67,42,0.035)] active:scale-95 active:bg-[#D9EFDE] transition cursor-pointer disabled:opacity-40 select-none"
              >
                <Fingerprint className="w-5 h-5 text-[#178348]" />
              </button>
            ) : (
              <span className="block" aria-hidden="true" />
            )}

            {/* 0 Key */}
            <button
              type="button"
              disabled={pin.length >= PIN_LENGTH || isLockedOut || isVerifying}
              onClick={() => addDigit('0')}
              className="grid h-11 place-items-center border border-[#E0E9E1] rounded-[13px] bg-[#FBFDFC] text-[#173D29] text-[20px] font-semibold shadow-[0_2px_5px_rgba(29,67,42,0.035)] active:scale-95 active:bg-[#E8F5EA] active:border-[#A8D6B3] transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed select-none"
            >
              0
            </button>

            {/* Backspace Key */}
            <button
              type="button"
              disabled={isLockedOut || isVerifying || pin.length === 0}
              onClick={deleteDigit}
              aria-label="Hapus angka terakhir"
              className="grid h-11 place-items-center border border-[#E0E9E1] rounded-[13px] bg-[#FBFDFC] text-[#173D29] shadow-[0_2px_5px_rgba(29,67,42,0.035)] active:scale-95 active:bg-[#E8F5EA] active:border-[#A8D6B3] transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed select-none"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path
                  d="M9 5H20a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H9l-6-7 6-7Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="m13 9 5 6m0-6-5 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          {/* Bottom Controls Row */}
          <div className="flex items-center justify-between gap-2 mt-3 pt-1 border-t border-[#F0F4F1]">
            <span className="inline-flex items-center gap-1.5 text-[9px] text-[#617168] text-left">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#178348]" />
              PIN tersimpan aman untuk semua perangkat
            </span>

            <div className="flex items-center gap-2">
              {hasStoredPin && stage === 'unlock' && (
                <>
                  <button
                    type="button"
                    onClick={() => switchStage('change-current')}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0C6539] hover:underline cursor-pointer py-1 px-1"
                  >
                    <KeyRound className="w-3 h-3 text-[#178348]" />
                    Ubah PIN
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      if (confirm('Lupa PIN? Reset PIN lama dan buat PIN baru?')) {
                        await resetPinOnServer();
                        setHasStoredPin(false);
                        switchStage('setup');
                        setMessage({ text: 'PIN telah direset. Silakan buat PIN baru 6 digit.' });
                      }
                    }}
                    className="text-[10px] font-semibold text-gray-500 hover:text-red-600 hover:underline cursor-pointer py-1 px-1"
                  >
                    Lupa PIN?
                  </button>
                </>
              )}

              {stage.startsWith('change-') && (
                <button
                  type="button"
                  onClick={() => switchStage('unlock')}
                  className="text-[10px] font-bold text-gray-500 hover:underline cursor-pointer py-1 px-1"
                >
                  Batal
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Security Footnote */}
        <p className="max-w-[360px] mt-2.5 mx-auto text-[#7A887E] text-[9px] leading-[1.5] text-center">
          PIN tersimpan aman secara terenkripsi di server. Buka di perangkat atau browser mana pun menggunakan PIN yang sama.
        </p>
      </div>
    </div>
  );
};
