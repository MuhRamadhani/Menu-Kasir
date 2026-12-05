import React, { useState, useEffect } from 'react';
import { X, Fingerprint, ShieldCheck, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import {
  fetchAuthStatus,
  registerBiometricPasskey,
  authenticateWithBiometrics,
  BiometricStatus,
} from '../utils/webauthnClient.ts';

interface BiometricModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const BiometricModal: React.FC<BiometricModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [status, setStatus] = useState<BiometricStatus>({
    supported: false,
    platformAuthenticator: false,
    hasRegisteredBiometrics: false,
    storedInBrowser: false,
    authenticated: false,
  });
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const loadStatus = async () => {
    const s = await fetchAuthStatus();
    setStatus(s);
  };

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
      loadStatus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRegister = async () => {
    setLoading(true);
    setFeedback({ text: 'Menunggu sentuhan sidik jari pada sensor perangkat...', type: 'info' });
    try {
      const res = await registerBiometricPasskey();
      if (res.success) {
        setFeedback({ text: 'Sidik jari perangkat berhasil didaftarkan!', type: 'success' });
        await loadStatus();
        if (onSuccess) onSuccess();
      } else {
        setFeedback({ text: res.error || 'Pendaftaran sidik jari dibatalkan atau gagal.', type: 'error' });
      }
    } catch (err: any) {
      setFeedback({ text: err.message || 'Terjadi kesalahan.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleTestAuth = async () => {
    setLoading(true);
    setFeedback({ text: 'Pindai sidik jari kamu untuk menguji...', type: 'info' });
    try {
      const res = await authenticateWithBiometrics();
      if (res.success) {
        setFeedback({ text: 'Uji sukses! Sidik jari cocok dan terverifikasi di server.', type: 'success' });
      } else {
        setFeedback({ text: res.error || 'Uji sidik jari gagal.', type: 'error' });
      }
    } catch (err: any) {
      setFeedback({ text: err.message || 'Gagal memproses uji sidik jari.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Hapus pendaftaran sidik jari perangkat ini?')) return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/webauthn/reset', { method: 'POST' });
      if (res.ok) {
        setFeedback({ text: 'Sidik jari berhasil dihapus. Kamu dapat mendaftarkannya kembali.', type: 'info' });
        await loadStatus();
      } else {
        setFeedback({ text: 'Gagal menghapus sidik jari.', type: 'error' });
      }
    } catch {
      setFeedback({ text: 'Gagal terhubung ke server.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-[#E1EAE2] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#E1EAE2]">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-[#E8F5EA] text-[#0C6539] rounded-lg">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#14231A]">Autentikasi Sidik Jari</h3>
              <p className="text-[11px] text-[#617168]">Biometrik & Passkey Perangkat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 rounded-lg transition"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3.5">
          {/* Status Badge */}
          <div className="p-3 rounded-xl border border-[#E1EAE2] bg-[#F7FAF6] flex items-center justify-between">
            <div className="flex items-center gap-2">
              {status.hasRegisteredBiometrics ? (
                <CheckCircle2 className="w-4 h-4 text-[#178348]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-gray-400" />
              )}
              <span className="text-xs font-semibold text-[#14231A]">
                {status.hasRegisteredBiometrics ? 'Sidik Jari Aktif' : 'Belum Didaftarkan'}
              </span>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                status.hasRegisteredBiometrics
                  ? 'bg-[#E8F5EA] text-[#0C6539]'
                  : 'bg-gray-100 text-gray-500'
              }`}
            >
              {status.hasRegisteredBiometrics ? 'Siap Digunakan' : 'Perlu Setup'}
            </span>
          </div>

          {/* Description */}
          <p className="text-xs text-[#506158] leading-relaxed">
            {status.hasRegisteredBiometrics
              ? 'Sidik jari pada perangkat ini sudah terdaftar. Kamu dapat membuka Payment In langsung dengan sidik jari atau PIN 6 digit.'
              : 'Daftarkan sidik jari atau kunci layar perangkat kamu (Android Biometrics / Touch ID / Windows Hello) agar bisa membuka Payment In secara instan tanpa mengetik PIN.'}
          </p>

          {/* Feedback alert */}
          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs font-medium flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : feedback.type === 'error'
                  ? 'bg-red-50 text-red-800 border border-red-200'
                  : 'bg-blue-50 text-blue-800 border border-blue-200'
              }`}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Primary Action Button */}
          {!status.hasRegisteredBiometrics ? (
            <button
              type="button"
              onClick={handleRegister}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#178348] hover:bg-[#0C6539] active:scale-98 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Fingerprint className="w-4 h-4" />
              {loading ? 'Menyiapkan...' : 'Daftarkan Sidik Jari Sekarang'}
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleTestAuth}
                disabled={loading}
                className="w-full py-2 px-4 bg-[#E8F5EA] hover:bg-[#D9EFDE] active:scale-98 text-[#0C6539] rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 border border-[#8CC69A] disabled:opacity-50 cursor-pointer"
              >
                <Fingerprint className="w-4 h-4 text-[#178348]" />
                {loading ? 'Memverifikasi...' : 'Uji Sidik Jari Perangkat'}
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="w-full py-1.5 px-3 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg text-[11px] font-semibold transition cursor-pointer"
              >
                Hapus Sidik Jari Perangkat
              </button>
            </div>
          )}

          {/* Privacy Note */}
          <div className="pt-2 border-t border-[#E1EAE2]">
            <p className="text-[10px] text-[#7A887E] leading-normal">
              🔒 <strong>Privasi & Keamanan:</strong> Website tidak pernah menerima atau menyimpan foto sidik jari. Verifikasi dilakukan sepenuhnya di dalam perangkat keras perangkat Anda menggunakan standar WebAuthn.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
