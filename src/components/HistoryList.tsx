import React, { useState, useMemo } from 'react';
import { Calendar, Filter, RotateCcw, ChevronDown } from 'lucide-react';
import { Transaction } from '../types.ts';
import { formatRupiah } from '../utils/parser.ts';
import {
  toLocalDateString,
  filterTransactionsByDate,
  formatTransactionDateTime,
} from '../utils/dateFilter.ts';

interface HistoryListProps {
  transactions: Transaction[];
  totalTodayCount: number;
  onSelect: (t: Transaction) => void;
  onFilterChange?: (range: { startDate?: string; endDate?: string }) => void;
}

type PresetOption = 'all' | 'today' | '7days' | 'custom';

export const HistoryList: React.FC<HistoryListProps> = ({
  transactions,
  totalTodayCount,
  onSelect,
  onFilterChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [preset, setPreset] = useState<PresetOption>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  const initialLimit = 5;
  const todayStr = useMemo(() => toLocalDateString(new Date()), []);

  // Compute active date range based on preset or custom input
  const activeRange = useMemo(() => {
    if (preset === 'today') {
      return { startDate: todayStr, endDate: todayStr };
    }
    if (preset === '7days') {
      const past7 = new Date();
      past7.setDate(past7.getDate() - 6);
      return { startDate: toLocalDateString(past7), endDate: todayStr };
    }
    if (preset === 'custom') {
      return {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
    }
    return {};
  }, [preset, todayStr, startDate, endDate]);

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return filterTransactionsByDate(transactions, activeRange);
  }, [transactions, activeRange]);

  const filteredTotalAmount = useMemo(() => {
    return filteredTransactions.reduce((sum, item) => sum + item.amount, 0);
  }, [filteredTransactions]);

  const visibleTransactions = expanded
    ? filteredTransactions
    : filteredTransactions.slice(0, initialLimit);

  const handlePresetClick = (option: PresetOption) => {
    setPreset(option);
    if (option === 'custom') {
      setShowDatePicker(true);
      if (!startDate) {
        const past7 = new Date();
        past7.setDate(past7.getDate() - 7);
        setStartDate(toLocalDateString(past7));
        setEndDate(todayStr);
      }
    } else {
      setShowDatePicker(false);
      if (option === 'today') {
        onFilterChange?.({ startDate: todayStr, endDate: todayStr });
      } else if (option === '7days') {
        const past7 = new Date();
        past7.setDate(past7.getDate() - 6);
        onFilterChange?.({ startDate: toLocalDateString(past7), endDate: todayStr });
      } else {
        onFilterChange?.({});
      }
    }
  };

  const handleApplyCustomDate = () => {
    if (startDate && endDate && startDate > endDate) {
      alert('Tanggal mulai tidak boleh lebih besar dari tanggal akhir.');
      return;
    }
    onFilterChange?.({ startDate, endDate });
  };

  const handleResetFilter = () => {
    setPreset('all');
    setStartDate('');
    setEndDate('');
    setShowDatePicker(false);
    onFilterChange?.({});
  };

  const isFiltering = preset !== 'all' || Boolean(startDate || endDate);

  return (
    <section className="mt-7" aria-labelledby="history-title">
      {/* Heading */}
      <div className="flex items-center justify-between gap-2.5 mb-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid w-[30px] h-[30px] shrink-0 place-items-center text-[#0C6539]" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none" className="w-[25px] h-[25px]">
              <path
                d="M5.1 8.2A10.4 10.4 0 1 1 3.7 16"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M3.7 7.3v5.2h5.2M14 7.9v6.5l4.2 2.3"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-[770] tracking-[-0.045em] leading-tight text-[#14231A]" id="history-title">
              Riwayat transaksi
            </h2>
            <p className="mt-0.5 text-[10px] text-[#617168] leading-tight">
              {totalTodayCount} transaksi masuk hari ini
            </p>
          </div>
        </div>

        {/* Toggle Custom Picker if not already shown */}
        <button
          type="button"
          onClick={() => setShowDatePicker((prev) => !prev)}
          className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1 transition ${
            isFiltering || showDatePicker
              ? 'bg-[#E8F5EA] border-[#A8D6B3] text-[#084D2D]'
              : 'bg-white border-[#E1EAE2] text-[#617168] hover:bg-gray-50'
          }`}
          title="Filter Tanggal"
          aria-label="Filter Tanggal"
        >
          <Filter className="w-3.5 h-3.5" />
          <span className="text-[11px] font-medium hidden sm:inline">Filter</span>
        </button>
      </div>

      {/* Date Filter Chips / Quick Presets */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => handlePresetClick('all')}
          className={`px-3 py-1 rounded-full border transition shrink-0 ${
            preset === 'all'
              ? 'bg-[#178348] text-white border-[#178348]'
              : 'bg-white text-[#506158] border-[#E1EAE2] hover:bg-gray-50'
          }`}
        >
          Semua
        </button>

        <button
          type="button"
          onClick={() => handlePresetClick('today')}
          className={`px-3 py-1 rounded-full border transition shrink-0 ${
            preset === 'today'
              ? 'bg-[#178348] text-white border-[#178348]'
              : 'bg-white text-[#506158] border-[#E1EAE2] hover:bg-gray-50'
          }`}
        >
          Hari Ini
        </button>

        <button
          type="button"
          onClick={() => handlePresetClick('7days')}
          className={`px-3 py-1 rounded-full border transition shrink-0 ${
            preset === '7days'
              ? 'bg-[#178348] text-white border-[#178348]'
              : 'bg-white text-[#506158] border-[#E1EAE2] hover:bg-gray-50'
          }`}
        >
          7 Hari Terakhir
        </button>

        <button
          type="button"
          onClick={() => handlePresetClick('custom')}
          className={`px-3 py-1 rounded-full border transition shrink-0 flex items-center gap-1 ${
            preset === 'custom'
              ? 'bg-[#178348] text-white border-[#178348]'
              : 'bg-white text-[#506158] border-[#E1EAE2] hover:bg-gray-50'
          }`}
        >
          <Calendar className="w-3 h-3" />
          <span>Pilih Rentang</span>
        </button>
      </div>

      {/* Custom Date Range Picker Container */}
      {showDatePicker && (
        <div className="mt-2 mb-3 p-3 bg-white border border-[#E1EAE2] rounded-2xl shadow-xs animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPreset('custom');
                }}
                className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 font-medium focus:outline-none focus:border-[#178348]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPreset('custom');
                }}
                className="w-full px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-800 font-medium focus:outline-none focus:border-[#178348]"
              />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={handleResetFilter}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-800 transition"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>

            <button
              type="button"
              onClick={handleApplyCustomDate}
              className="px-3 py-1 bg-[#178348] text-white text-[11px] font-semibold rounded-lg hover:bg-[#0C6539] transition active:scale-95"
            >
              Terapkan
            </button>
          </div>
        </div>
      )}

      {/* Active Filter Summary Bar */}
      {isFiltering && (
        <div className="mb-2 px-3 py-1.5 bg-[#E8F5EA] border border-[#D9EFDE] rounded-xl flex items-center justify-between text-[11px] text-[#084D2D]">
          <span>
            Ditemukan <strong>{filteredTransactions.length} transaksi</strong> • Total: <strong>{formatRupiah(filteredTotalAmount)}</strong>
          </span>
          <button
            type="button"
            onClick={handleResetFilter}
            className="text-[10px] font-bold underline hover:opacity-80 ml-2"
          >
            Hapus Filter
          </button>
        </div>
      )}

      {/* Transactions List */}
      <ol
        className="m-0 p-[7px_12px_0] list-none border border-[#E1EAE2] rounded-[17px] bg-white shadow-sm divide-y divide-[#E1EAE2]"
        aria-label="Daftar transaksi masuk"
      >
        {visibleTransactions.map((item, index) => {
          const isLatest = index === 0 && !isFiltering;
          const displayDate = formatTransactionDateTime(item.createdAt, item.time);

          return (
            <li
              key={item.id}
              onClick={() => onSelect(item)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelect(item);
              }}
              className={`flex min-h-[59px] items-center gap-2.5 py-2 px-1 cursor-pointer transition-colors duration-150 active:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#178348] ${
                isLatest
                  ? '-mx-1.5 px-2 rounded-[11px] bg-[#E8F5EA] border-transparent'
                  : ''
              }`}
            >
              {/* Arrow mark */}
              <span
                className="grid w-[34px] h-[34px] shrink-0 place-items-center rounded-[11px] bg-[#F0F8F1] text-[#0C6539]"
                aria-hidden="true"
              >
                <svg viewBox="0 0 20 20" fill="none" className="w-[18px] h-[18px]">
                  <path
                    d="M5 5 15 15M7 15h8V7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>

              {/* Amount and Subtitle */}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-[15px] font-[730] tracking-[-0.035em] leading-tight whitespace-nowrap ${
                    isLatest ? 'text-[#084D2D]' : 'text-[#14231A]'
                  }`}
                >
                  {formatRupiah(item.amount)}
                </p>
                {item.title && item.title !== 'Pembayaran Masuk' && (
                  <p className="text-[11px] text-[#617168] truncate leading-tight mt-0.5">
                    {item.title} {item.sender ? `• ${item.sender}` : ''}
                  </p>
                )}
              </div>

              {/* Date & Time */}
              <time className="shrink-0 text-xs text-[#506158] leading-tight whitespace-nowrap font-medium">
                {displayDate}
              </time>
            </li>
          );
        })}

        {filteredTransactions.length === 0 && (
          <li className="py-7 text-center text-xs text-[#617168]">
            {isFiltering
              ? 'Tidak ada transaksi pada rentang tanggal yang dipilih'
              : 'Belum ada transaksi masuk hari ini'}
          </li>
        )}
      </ol>

      {/* Show more / Show less button */}
      {filteredTransactions.length > initialLimit && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="w-full min-h-[43px] flex items-center justify-center gap-2 my-2.5 border border-[#A8D6B3] rounded-xl bg-[#E8F5EA] text-[#084D2D] text-xs font-[720] hover:bg-[#D9EFDE] active:bg-[#D1EBD7] transition duration-150 cursor-pointer"
          aria-expanded={expanded}
        >
          <span>{expanded ? 'Tampilkan lebih sedikit' : 'Tampilkan lebih banyak'}</span>
          <ChevronDown
            className={`w-[15px] h-[15px] transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      )}
    </section>
  );
};
