export interface ParsedTransaction {
  amount: number;
  title: string;
  source: string;
  sender?: string;
  rawMessage?: string;
  time: string;
}

/**
 * Clean and parse nominal currency strings like "Rp 506.000", "506.000", "506,000.00", "506000"
 */
export function parseAmount(val: unknown): number {
  if (typeof val === 'number') {
    return Math.round(val);
  }
  if (!val || typeof val !== 'string') {
    return 0;
  }

  // Remove currency prefixes
  let cleaned = val.replace(/^(Rp|IDR)\.?\s*/i, '').trim();

  // Handle formats like "506.000,00" (Indonesian comma as decimal) or "506,000.00"
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      // 506.000,00 -> 506000
      cleaned = cleaned.replace(/\./g, '').split(',')[0];
    } else {
      // 506,000.00 -> 506000
      cleaned = cleaned.replace(/,/g, '').split('.')[0];
    }
  } else if (cleaned.includes('.')) {
    // Check if dot is thousand separator or decimal
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      // 506.000 or 1.500.000
      cleaned = cleaned.replace(/\./g, '');
    } else {
      // 506.50
      cleaned = parts[0];
    }
  } else if (cleaned.includes(',')) {
    // 506,000 (thousand) or 506,50
    const parts = cleaned.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = parts[0];
    }
  }

  // Extract digits
  const num = parseInt(cleaned.replace(/\D/g, ''), 10);
  return isNaN(num) ? 0 : num;
}

/**
 * Parse an incoming payload from AH Listener (webhook / SMS / notification)
 */
export function parseListenerPayload(payload: Record<string, unknown>): ParsedTransaction {
  const rawText = String(
    payload.rawMessage ||
    payload.message ||
    payload.body ||
    payload.text ||
    payload.pesan ||
    payload.content ||
    ''
  ).trim();

  const titleRaw = String(payload.title || payload.judul || payload.app || payload.source || 'Pembayaran Masuk').trim();

  let amount = parseAmount(payload.amount || payload.nominal || payload.jumlah || payload.value);

  // If amount wasn't explicitly given in a separate field, extract from rawText
  if (amount <= 0 && rawText) {
    // Match patterns like "Rp 506.000", "Rp. 506.000", "sebesar 506.000", "sebesar Rp 506.000"
    const match = rawText.match(/(?:Rp\.?|sebesar|masuk|kredit|CR|idr)\s*[:.]?\s*([0-9.,]+)/i);
    if (match && match[1]) {
      amount = parseAmount(match[1]);
    }
  }

  // Detect bank/wallet source from title or text
  let source = String(payload.source || payload.bank || '').trim();
  if (!source) {
    const combined = `${titleRaw} ${rawText}`.toLowerCase();
    if (combined.includes('qris')) source = 'QRIS';
    else if (combined.includes('bca')) source = 'BCA';
    else if (combined.includes('mandiri') || combined.includes('livin')) source = 'Mandiri';
    else if (combined.includes('bri') || combined.includes('brimo')) source = 'BRI';
    else if (combined.includes('bni')) source = 'BNI';
    else if (combined.includes('dana')) source = 'DANA';
    else if (combined.includes('gopay')) source = 'GoPay';
    else if (combined.includes('ovo')) source = 'OVO';
    else if (combined.includes('shopee') || combined.includes('spay')) source = 'ShopeePay';
    else source = 'AH Listener';
  }

  // Extract sender if present
  let sender = String(payload.sender || payload.pengirim || payload.from || '').trim() || undefined;
  if (!sender && rawText) {
    const senderMatch = rawText.match(/(?:dari|from)\s+([A-Za-z0-9\s.]+?)(?:(?:\s+ke|\s+pada|\s+sebesar|\s+saldo|\.|$))/i);
    if (senderMatch && senderMatch[1]) {
      const extracted = senderMatch[1].trim();
      if (extracted.length < 40 && !extracted.toLowerCase().startsWith('rp')) {
        sender = extracted;
      }
    }
  }

  // Format time (HH:mm)
  let timeStr = String(payload.time || payload.waktu || payload.timestamp || '').trim();
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) {
    const now = new Date();
    // Default to current time formatted as HH:mm
    timeStr = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).replace('.', ':');
  }

  return {
    amount,
    title: titleRaw || `${source} Masuk`,
    source,
    sender,
    rawMessage: rawText || undefined,
    time: timeStr,
  };
}

/**
 * Format number into Indonesian Rupiah currency format "Rp 506.000"
 */
export function formatRupiah(amount: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID').format(amount)}`;
}
