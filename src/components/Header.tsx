import React from 'react';
import { Settings } from 'lucide-react';

interface HeaderProps {
  isConnected: boolean;
  isCloudSynced?: boolean;
  onOpenSettingsModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isConnected,
  isCloudSynced = false,
  onOpenSettingsModal,
}) => {
  return (
    <header className="mb-3.5">
      {/* Brand row with status */}
      <div className="flex items-center gap-2.5">
        {/* Brand Mark */}
        <div
          className="grid w-10 h-10 shrink-0 place-items-center rounded-xl bg-[#178348] text-white shadow-2xs"
          aria-hidden="true"
        >
          <svg viewBox="0 0 32 32" fill="none" className="w-6 h-6">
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

        {/* Brand Copy */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[21px] font-[800] tracking-[-0.045em] leading-tight text-[#14231A]">
              Payment In
            </h1>
            {isConnected ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-[700] text-[#0C6539] bg-[#E8F5EA] px-2 py-0.5 rounded-full border border-[#D9EFDE]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#20A35A] animate-pulse-dot" />
                Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-[700] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                Menghubungkan
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#617168] leading-tight">
            Monitoring transaksi masuk
          </p>
        </div>
      </div>

      {/* Consolidated Single Setting Button Bar */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-b border-[#E1EAE2] pb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-[750] tracking-wider text-[#617168] uppercase">
            LIVE SYNC LISTENER
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettingsModal}
          aria-label="Setting"
          className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] border border-[#D9EFDE] bg-[#E8F5EA] text-[#0C6539] hover:bg-[#D4EBD9] text-xs font-bold transition active:scale-95 shadow-2xs cursor-pointer shrink-0"
        >
          <Settings className="w-3.5 h-3.5 text-[#178348]" />
          <span>Setting</span>
          {isCloudSynced && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#20A35A]"
              aria-hidden="true"
            />
          )}
        </button>
      </div>
    </header>
  );
};
