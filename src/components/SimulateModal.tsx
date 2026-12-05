import React, { useState } from 'react';
import { X, Sparkles, Send, Loader2 } from 'lucide-react';

interface SimulateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const SimulateModal: React.FC<SimulateModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [amount, setAmount] = useState('250000');
  const [source, setSource] = useState('BCA');
  const [sender, setSender] = useState('SULTAN ANDARA');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const presets = [
    { label: 'BCA Rp 500rb', source: 'BCA', amount: '500000' },
    { label: 'QRIS Rp 250rb', source: 'QRIS', amount: '250000' },
    { label: 'DANA Rp 75rb', source: 'DANA', amount: '75000' },
    { label: 'Mandiri Rp 1jt', source: 'Mandiri', amount: '1000000' },
  ];

  const handleSimulate = async (customAmt?: string, customSrc?: string) => {
    setLoading(true);
    try {
      const amtVal = Number(customAmt || amount);
      const srcVal = customSrc || source;

      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amtVal,
          source: srcVal,
          title: `Transfer Masuk ${srcVal}`,
          sender: sender || 'PENGIRIM SIMULASI',
        }),
      });

      if (res.ok) {
        onSuccess();
        onClose();
      }
    } catch (err) {
      console.error('Simulate error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[500px] bg-white rounded-t-[24px] sm:rounded-[22px] p-6 shadow-xl border border-[#E1EAE2] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-[#E1EAE2]">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-full bg-[#E8F5EA] text-[#178348]">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#14231A]">Uji Coba Real-Time AH Listener</h3>
              <p className="text-xs text-[#617168]">Simulasi pengiriman notifikasi transaksi</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Presets */}
        <div className="mt-4">
          <label className="block text-xs font-semibold text-gray-700 mb-2">
            Pilihan Cepat (1-Klik)
          </label>
          <div className="grid grid-cols-2 gap-2">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={loading}
                onClick={() => handleSimulate(p.amount, p.source)}
                className="py-2 px-3 text-xs font-semibold rounded-xl border border-[#A8D6B3] bg-[#E8F5EA] text-[#084D2D] hover:bg-[#D9EFDE] active:scale-95 transition text-left flex items-center justify-between"
              >
                <span>{p.label}</span>
                <Send className="w-3.5 h-3.5 opacity-60" />
              </button>
            ))}
          </div>
        </div>

        {/* Custom Input */}
        <div className="mt-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Nominal (Rp)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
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
                value={source}
                onChange={(e) => setSource(e.target.value)}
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
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:border-[#178348]"
                placeholder="Nama Pengirim"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || !amount}
          onClick={() => handleSimulate()}
          className="mt-6 w-full py-2.5 rounded-xl bg-[#178348] text-white font-semibold text-sm hover:bg-[#0C6539] transition active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {loading ? (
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
    </div>
  );
};
