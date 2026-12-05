import React, { useState } from 'react';
import { X, Copy, Check, Globe, HelpCircle } from 'lucide-react';

interface WebhookModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WebhookModal: React.FC<WebhookModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const webhookUrl = `${currentOrigin}/api/webhook`;

  const handleCopy = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
              <Globe className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#14231A]">URL Webhook AH Listener</h3>
              <p className="text-xs text-[#617168]">Hubungkan listener hp ke website ini</p>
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

        {/* Webhook Endpoint Box */}
        <div className="mt-4">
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
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#178348] text-white text-xs font-semibold rounded-lg hover:bg-[#0C6539] transition active:scale-95"
            >
              {copied ? (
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

        {/* Setup guide */}
        <div className="mt-5 space-y-3.5 text-xs text-gray-600 bg-[#F7FAF6] p-4 rounded-xl border border-[#E1EAE2]">
          <div className="flex items-start gap-2">
            <HelpCircle className="w-4 h-4 text-[#178348] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gray-900 mb-1">
                Cara Pasang di Aplikasi AH Listener (Android):
              </p>
              <ol className="list-decimal list-inside space-y-1 text-gray-600 leading-relaxed">
                <li>Buka aplikasi AH Listener di ponsel Android Anda.</li>
                <li>Pilih menu <strong>Webhook / Forwarder URL</strong>.</li>
                <li>Tempelkan (Paste) URL webhook di atas.</li>
                <li>Pilih Method: <strong>POST</strong> (Content-Type: JSON).</li>
                <li>Simpan. Setiap ada pembayaran masuk, log akan langsung muncul di sini secara real-time!</li>
              </ol>
            </div>
          </div>

          <div className="pt-2 border-t border-gray-200">
            <p className="font-semibold text-gray-800 mb-1">Format JSON Payload:</p>
            <pre className="p-2.5 bg-white border border-gray-200 rounded-lg text-[10px] font-mono text-gray-700 overflow-x-auto">
{`{
  "amount": 506000,
  "title": "Transfer Masuk BCA",
  "source": "BCA",
  "sender": "AHMAD",
  "message": "06/11 21:46 Transfer Masuk Rp 506.000"
}`}
            </pre>
            <p className="mt-1 text-[11px] text-gray-500">
              *Jika listener hanya mengirim teks mentah (raw SMS/notif), sistem otomatis membaca nominal dari pesan.
            </p>
          </div>
        </div>

        {/* Clear Data Action */}
        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-gray-700">Database Log</p>
            <p className="text-[11px] text-gray-500">Hapus semua riwayat transaksi</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (confirm('Yakin ingin menghapus semua riwayat transaksi dari database?')) {
                try {
                  await fetch('/api/clear', { method: 'POST' });
                  onClose();
                } catch (e) {
                  console.error(e);
                }
              }
            }}
            className="px-3 py-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg border border-red-200 transition active:scale-95"
          >
            Kosongkan Data
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full py-2.5 rounded-xl bg-gray-100 text-gray-700 font-semibold text-xs hover:bg-gray-200 transition"
        >
          Selesai
        </button>
      </div>
    </div>
  );
};
