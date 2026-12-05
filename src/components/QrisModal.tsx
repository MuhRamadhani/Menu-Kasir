import React from 'react';
import { X, QrCode } from 'lucide-react';

interface QrisModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QrisModal: React.FC<QrisModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[400px] bg-white rounded-2xl border border-[#E1EAE2] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E1EAE2] flex items-center justify-between bg-[#F7FAF6]">
          <div className="flex items-center gap-2">
            <span className="grid place-items-center w-8 h-8 rounded-lg bg-[#E8F5EA] text-[#178348]">
              <QrCode className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#14231A]">QRIS Pembayaran</h2>
              <p className="text-[11px] text-[#617168]">Tunjukkan ke pelanggan untuk scan</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition cursor-pointer"
            aria-label="Tutup QRIS"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 bg-white flex justify-center">
          <img
            src="/assets/aistudio/IMG-20261110-WA0007_e50b78a9.jpg"
            alt="QRIS Pembayaran ES AGAR AGAR"
            className="w-full h-auto max-h-[75vh] object-contain rounded-xl border border-[#E1EAE2]"
          />
        </div>

        <div className="p-3 border-t border-[#E1EAE2] bg-[#F7FAF6]">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-98 shadow-2xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
