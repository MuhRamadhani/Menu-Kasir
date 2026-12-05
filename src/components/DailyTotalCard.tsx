import React from 'react';
import { formatRupiah } from '../utils/parser.ts';

interface DailyTotalCardProps {
  totalAmount: number;
  count: number;
}

export const DailyTotalCard: React.FC<DailyTotalCardProps> = ({ totalAmount, count }) => {
  return (
    <section
      className="flex min-h-[130px] items-center gap-4 p-5 border border-[#E1EAE2] rounded-[22px] bg-white shadow-sm"
      aria-labelledby="daily-total-label"
    >
      <div
        className="grid w-[54px] h-[54px] shrink-0 place-items-center rounded-2xl bg-[#E8F5EA] text-[#178348]"
        aria-hidden="true"
      >
        <svg viewBox="0 0 28 28" fill="none" className="w-[27px] h-[27px]">
          <rect x="3" y="14" width="5" height="11" rx="1.5" fill="currentColor" />
          <rect x="11.5" y="8" width="5" height="17" rx="1.5" fill="currentColor" />
          <rect x="20" y="3" width="5" height="22" rx="1.5" fill="currentColor" />
        </svg>
      </div>

      <div className="min-w-0">
        <p className="text-[11px] font-[650] text-[#617168] leading-tight" id="daily-total-label">
          Total transaksi hari ini
        </p>
        <p className="my-1.5 text-[#084D2D] text-[clamp(26px,7.8vw,35px)] font-[790] tracking-[-0.065em] leading-[1.05] whitespace-nowrap">
          {formatRupiah(totalAmount)}
        </p>
        <p className="text-xs text-[#617168] leading-tight">
          {count} transaksi masuk
        </p>
      </div>
    </section>
  );
};
