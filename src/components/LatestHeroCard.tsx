import React, { useEffect, useState } from 'react';
import { Transaction } from '../types.ts';
import { formatRupiah } from '../utils/parser.ts';
import { PAYMENT_HERO_ART } from '../assets/paymentArt.ts';

interface LatestHeroCardProps {
  transaction: Transaction | null;
  onSelect: (t: Transaction) => void;
}

export const LatestHeroCard: React.FC<LatestHeroCardProps> = ({ transaction, onSelect }) => {
  const [isHighlighted, setIsHighlighted] = useState(false);

  // Pulse effect whenever transaction updates
  useEffect(() => {
    if (transaction) {
      setIsHighlighted(true);
      const timer = setTimeout(() => setIsHighlighted(false), 2400);
      return () => clearTimeout(timer);
    }
  }, [transaction?.id, transaction?.amount]);

  if (!transaction) {
    return (
      <section
        className="relative overflow-hidden mt-4 p-[21px_20px_19px] rounded-[21px] text-white min-h-[190px]"
        style={{
          background: 'linear-gradient(116deg, #0D6D3D 0%, #168047 62%, #208D4C 100%)',
          isolation: 'isolate',
        }}
        aria-labelledby="latest-heading"
      >
        <img
          src={PAYMENT_HERO_ART}
          alt="Payment receipt illustration"
          className="absolute -right-[7px] -bottom-[2px] w-[52%] max-w-[238px] h-full object-contain object-right-bottom pointer-events-none z-0 opacity-85"
          loading="eager"
        />

        <div className="relative z-10 w-[72%] max-w-[285px]">
          <div className="flex items-center gap-2">
            <span
              className="grid w-[31px] h-[31px] shrink-0 place-items-center rounded-[10px] bg-white/15 text-white"
              aria-hidden="true"
            >
              <svg viewBox="0 0 20 20" fill="none" className="w-[17px] h-[17px]">
                <path
                  d="M11.3 1.8 3.8 10.7a.8.8 0 0 0 .6 1.3h4l-.5 6.2 8.3-10a.8.8 0 0 0-.6-1.3h-4.1l-.2-5.1Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <h2 className="text-sm font-[720] tracking-[-0.015em] text-white" id="latest-heading">
              Transaksi terbaru
            </h2>
          </div>

          <div className="inline-flex items-center gap-1.5 mt-3 text-[#E8F7EC] text-[10px] font-[680] whitespace-nowrap">
            <span className="w-[7px] h-[7px] rounded-full bg-[#B8F0C6] inline-block animate-pulse" />
            <span>Standby</span>
          </div>

          <p
            className="my-2.5 text-white text-[clamp(30px,9vw,40px)] font-[810] tracking-[-0.075em] leading-none whitespace-nowrap"
            id="latest-amount"
          >
            Rp 0
          </p>

          <p className="flex items-center gap-1.5 text-xs text-[#E2F3E7] leading-tight">
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="w-[15px] h-[15px] shrink-0"
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="7.4" stroke="currentColor" strokeWidth="1.7" />
              <path
                d="M10 5.8v4.5l3 1.7"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Menunggu webhook masuk...</span>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      onClick={() => onSelect(transaction)}
      className={`relative overflow-hidden mt-4 p-[21px_20px_19px] rounded-[21px] text-white cursor-pointer select-none transition-transform duration-200 active:scale-[0.99] ${
        isHighlighted ? 'ring-4 ring-emerald-300 ring-offset-2 ring-offset-[#F4F7F2]' : ''
      }`}
      style={{
        background: 'linear-gradient(116deg, #0D6D3D 0%, #168047 62%, #208D4C 100%)',
        isolation: 'isolate',
      }}
      aria-labelledby="latest-heading"
    >
      {/* 3D Payment Illustration Art */}
      <img
        src={PAYMENT_HERO_ART}
        alt="Payment receipt illustration"
        className="absolute -right-[7px] -bottom-[2px] w-[52%] max-w-[238px] h-full object-contain object-right-bottom pointer-events-none z-0"
        loading="eager"
      />

      <div className="relative z-10 w-[72%] max-w-[285px]">
        {/* Top Header */}
        <div className="flex items-center gap-2">
          <span
            className="grid w-[31px] h-[31px] shrink-0 place-items-center rounded-[10px] bg-white/15 text-white"
            aria-hidden="true"
          >
            <svg viewBox="0 0 20 20" fill="none" className="w-[17px] h-[17px]">
              <path
                d="M11.3 1.8 3.8 10.7a.8.8 0 0 0 .6 1.3h4l-.5 6.2 8.3-10a.8.8 0 0 0-.6-1.3h-4.1l-.2-5.1Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <h2 className="text-sm font-[720] tracking-[-0.015em] text-white" id="latest-heading">
            Transaksi terbaru
          </h2>
        </div>

        {/* Status Pill */}
        <div className="inline-flex items-center gap-1.5 mt-3 text-[#E8F7EC] text-[10px] font-[680] whitespace-nowrap">
          <span className="w-[7px] h-[7px] rounded-full bg-[#B8F0C6] inline-block animate-pulse" />
          <span>Baru masuk</span>
          {transaction.source && (
            <span className="bg-white/20 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider text-white">
              {transaction.source}
            </span>
          )}
        </div>

        {/* Amount */}
        <p
          className="my-2.5 text-white text-[clamp(33px,9.8vw,44px)] font-[810] tracking-[-0.075em] leading-none whitespace-nowrap"
          id="latest-amount"
        >
          {formatRupiah(transaction.amount)}
        </p>

        {/* Time */}
        <p className="flex items-center gap-1.5 text-xs text-[#E2F3E7] leading-tight">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="w-[15px] h-[15px] shrink-0"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7.4" stroke="currentColor" strokeWidth="1.7" />
            <path
              d="M10 5.8v4.5l3 1.7"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Hari ini, {transaction.time}</span>
        </p>
      </div>
    </section>
  );
};
