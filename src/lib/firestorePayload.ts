export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  idMaxLength: 128,
  emailMaxLength: 200,
  displayNameMaxLength: 120,
  productNameMaxLength: 60,
  productPriceMax: 100_000_000,
  productImageMaxLength: 300_000,
  sortOrderMax: 100_000,
  saleTimeMaxLength: 16,
  txAmountMax: 1_000_000_000,
  txTitleMaxLength: 120,
  txSenderMaxLength: 120,
  txSourceMaxLength: 40,
  txRawMessageMaxLength: 1000,
  txStatusMaxLength: 20,
  txTimeMaxLength: 16,
  txCreatedAtIsoMaxLength: 40,
} as const;

export function sanitizeFirestoreDocId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = (raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.idMaxLength);
  if (cleaned.length > 0 && BLUEPRINT_LIMITS.idPattern.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function isValidFirestoreId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.idMaxLength &&
    BLUEPRINT_LIMITS.idPattern.test(id)
  );
}

export function sanitizeProductPayload(
  ownerId: string,
  input: { name: string; price: number; image: string; sortOrder: number }
) {
  const safeName = (input.name || 'Menu').trim().slice(0, BLUEPRINT_LIMITS.productNameMaxLength) || 'Menu';
  const safePrice = Math.min(
    BLUEPRINT_LIMITS.productPriceMax,
    Math.max(0, Math.round(Number(input.price) || 0))
  );
  const safeImage = (input.image || '/assets/aistudio/image_f4c8dacb.png').slice(
    0,
    BLUEPRINT_LIMITS.productImageMaxLength
  );
  const safeSortOrder = Math.min(
    BLUEPRINT_LIMITS.sortOrderMax,
    Math.max(0, Math.round(Number(input.sortOrder) || 0))
  );

  return {
    ownerId,
    name: safeName,
    price: safePrice,
    image: safeImage,
    sortOrder: safeSortOrder,
  };
}

export function sanitizeSalePayload(
  ownerId: string,
  input: { product: string; date: string; time: string; created: number }
) {
  const safeProduct = sanitizeFirestoreDocId(input.product, 'prod');
  const safeDate = BLUEPRINT_LIMITS.datePattern.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  const safeTime = (input.time || '00:00').trim().slice(0, BLUEPRINT_LIMITS.saleTimeMaxLength).padEnd(4, '0');
  const safeCreated = Number.isFinite(input.created) && input.created > 0 ? input.created : Date.now();

  return {
    ownerId,
    product: safeProduct,
    date: safeDate,
    time: safeTime,
    created: safeCreated,
  };
}

export function sanitizeTransactionPayload(
  ownerId: string,
  input: {
    id: number;
    amount: number;
    title: string | null;
    sender: string | null;
    source: string | null;
    rawMessage: string | null;
    status: string | null;
    time: string;
    createdAt: string;
  }
) {
  const safeClientTxId = Math.max(1, Math.round(Number(input.id) || Date.now()));
  const safeAmount = Math.min(
    BLUEPRINT_LIMITS.txAmountMax,
    Math.max(1, Math.round(Number(input.amount) || 1))
  );
  const safeTitle = (input.title || 'Pembayaran Masuk').trim().slice(0, BLUEPRINT_LIMITS.txTitleMaxLength) || 'Pembayaran Masuk';
  const safeSender = (input.sender || '').trim().slice(0, BLUEPRINT_LIMITS.txSenderMaxLength);
  const safeSource = (input.source || 'AH Listener').trim().slice(0, BLUEPRINT_LIMITS.txSourceMaxLength) || 'AH Listener';
  const safeRawMessage = (input.rawMessage || '').slice(0, BLUEPRINT_LIMITS.txRawMessageMaxLength);
  const safeStatus = input.status === 'PENDING' ? 'PENDING' : 'SUCCESS';
  const safeTime = (input.time || '00:00').trim().slice(0, BLUEPRINT_LIMITS.txTimeMaxLength).padEnd(4, '0');
  const safeCreatedAtIso = (input.createdAt || new Date().toISOString()).slice(0, BLUEPRINT_LIMITS.txCreatedAtIsoMaxLength);

  return {
    ownerId,
    clientTxId: safeClientTxId,
    amount: safeAmount,
    title: safeTitle,
    sender: safeSender,
    source: safeSource,
    rawMessage: safeRawMessage,
    status: safeStatus,
    time: safeTime,
    createdAtIso: safeCreatedAtIso,
  };
}
