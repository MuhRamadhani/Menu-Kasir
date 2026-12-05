import { Transaction } from '../types.ts';

export type DateFilterPreset = 'all' | 'today' | '7days' | '30days' | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

/**
 * Get date string in YYYY-MM-DD local format
 */
export function toLocalDateString(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Filter transactions by date range or preset
 */
export function filterTransactionsByDate(
  transactions: Transaction[],
  range: { startDate?: string; endDate?: string }
): Transaction[] {
  if (!range.startDate && !range.endDate) {
    return transactions;
  }

  return transactions.filter((tx) => {
    if (!tx.createdAt) return true;
    const txDate = new Date(tx.createdAt);
    if (isNaN(txDate.getTime())) return true;

    const txDateStr = toLocalDateString(txDate);

    if (range.startDate && txDateStr < range.startDate) {
      return false;
    }
    if (range.endDate && txDateStr > range.endDate) {
      return false;
    }

    return true;
  });
}

/**
 * Format timestamp into user-friendly Indonesian date & time
 * e.g. "Hari ini, 21:46", "Kemarin, 14:09", or "05 Nov, 08:30"
 */
export function formatTransactionDateTime(isoString: string, fallbackTime?: string): string {
  if (!isoString) return fallbackTime || '';

  const txDate = new Date(isoString);
  if (isNaN(txDate.getTime())) return fallbackTime || '';

  const now = new Date();
  const todayStr = toLocalDateString(now);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = toLocalDateString(yesterday);

  const txDateStr = toLocalDateString(txDate);
  const timeStr = txDate.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).replace('.', ':');

  if (txDateStr === todayStr) {
    return timeStr;
  } else if (txDateStr === yesterdayStr) {
    return `Kemarin ${timeStr}`;
  } else {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const formattedDate = `${txDate.getDate()} ${monthNames[txDate.getMonth()]}`;
    return `${formattedDate}, ${timeStr}`;
  }
}
