import React from 'react';
import { X, CheckCircle2, Clock, Landmark, User, FileText } from 'lucide-react';
import { Transaction } from '../types.ts';
import { formatRupiah } from '../utils/parser.ts';

interface TransactionModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({ transaction, onClose }) => {
  if (!transaction) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[500px] bg-white rounded-t-[24px] sm:rounded-[22px] p-6 shadow-xl border border-[#E1EAE2] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Handle for mobile */}
        <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-[#E1EAE2]">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-full bg-[#E8F5EA] text-[#178348]">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#14231A]">Detail Log Transaksi</h3>
              <p className="text-xs text-[#617168]">ID #{transaction.id}</p>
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

        {/* Big Amount */}
        <div className="my-5 text-center py-4 bg-[#F7FAF6] rounded-2xl border border-[#E1EAE2]">
          <p className="text-xs text-[#617168] mb-1 font-medium">Nominal Masuk</p>
          <p className="text-3xl font-[800] text-[#084D2D] tracking-tight">
            {formatRupiah(transaction.amount)}
          </p>
          <span className="inline-block mt-2 text-[10px] font-bold text-[#0C6539] bg-[#E8F5EA] px-2.5 py-0.5 rounded-full border border-[#D9EFDE]">
            BERHASIL DITERIMA
          </span>
        </div>

        {/* Info Grid */}
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-gray-100">
            <span className="text-gray-500 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-gray-400" />
              Waktu Transaksi
            </span>
            <span className="font-semibold text-gray-800">{transaction.time} WIB</span>
          </div>

          <div className="flex items-center justify-between py-2 border-b border-gray-100">
            <span className="text-gray-500 flex items-center gap-1.5">
              <Landmark className="w-4 h-4 text-gray-400" />
              Sumber / Bank
            </span>
            <span className="font-semibold text-gray-800">
              {transaction.source || 'AH Listener'}
            </span>
          </div>

          {transaction.sender && (
            <div className="flex items-center justify-between py-2 border-b border-gray-100">
              <span className="text-gray-500 flex items-center gap-1.5">
                <User className="w-4 h-4 text-gray-400" />
                Pengirim
              </span>
              <span className="font-semibold text-gray-800">{transaction.sender}</span>
            </div>
          )}

          {transaction.rawMessage && (
            <div className="pt-2">
              <span className="text-gray-500 flex items-center gap-1.5 mb-1.5">
                <FileText className="w-4 h-4 text-gray-400" />
                Pesan Notifikasi Asli (AH Listener)
              </span>
              <pre className="p-3 bg-gray-50 rounded-xl text-[11px] font-mono text-gray-700 whitespace-pre-wrap break-all border border-gray-200">
                {transaction.rawMessage}
              </pre>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-xl bg-[#178348] text-white font-semibold text-sm hover:bg-[#0C6539] transition active:scale-[0.98]"
        >
          Tutup
        </button>
      </div>
    </div>
  );
};
