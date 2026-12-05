import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, CloudOff, LogIn, LogOut, RefreshCw, X, CheckCircle2, AlertCircle } from 'lucide-react';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  isOpen,
  onClose,
  user,
  onSignIn,
  onSignOut,
  onManualSync,
}) => {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSignIn();
      setFeedback({ text: 'Akun Google terhubung. Sinkronisasi Firestore aktif!', type: 'success' });
    } catch (err: any) {
      setFeedback({
        text: err?.message || 'Gagal masuk dengan Google. Pastikan pop-up diizinkan.',
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onManualSync();
      setFeedback({ text: 'Menu, penjualan, dan transaksi berhasil disinkronkan ke Firestore.', type: 'success' });
    } catch (err: any) {
      setFeedback({
        text: err?.message || 'Sinkronisasi gagal.',
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSignOut();
      setFeedback({ text: 'Keluar dari akun sinkronisasi Google.', type: 'success' });
    } catch (err: any) {
      setFeedback({ text: err?.message || 'Gagal keluar.', type: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] bg-white rounded-t-[24px] sm:rounded-[20px] p-5 shadow-xl border border-[#E1EAE2]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#E1EAE2]">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#E8F5EA] text-[#178348]">
              {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
            </span>
            <div>
              <h3 className="text-sm font-bold text-[#14231A]">Sinkronisasi Cloud Firestore</h3>
              <p className="text-[11px] text-[#617168]">Cadangkan & sinkronkan antar perangkat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          {user ? (
            <div className="p-3 rounded-xl border border-[#D9EFDE] bg-[#F7FAF6] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#14231A] truncate">
                  {user.displayName || 'Merchant'}
                </p>
                <p className="text-[11px] text-[#617168] truncate">{user.email}</p>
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

          {feedback && (
            <div
              className={`p-2.5 rounded-xl text-xs font-medium flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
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

          {!user ? (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              <span>{busy ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleSync}
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                <span>{busy ? 'Menyinkronkan...' : 'Sinkronkan Data Sekarang'}</span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={busy}
                className="w-full py-2 px-4 rounded-xl border border-[#E1EAE2] bg-white text-[#506158] text-xs font-semibold hover:bg-gray-50 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar Akun Google</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
