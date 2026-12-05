import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PRODUCTS as DEFAULT_PRODUCTS, Product } from '../data/products.ts';
import { SaleEntry } from '../types.ts';

export interface StoredTransaction {
  id: number;
  amount: number;
  title: string | null;
  sender: string | null;
  source: string | null;
  rawMessage: string | null;
  status: string | null;
  time: string;
  createdAt: Date;
}

export interface StoredPinSetting {
  key: string;
  hash: string;
  salt: string;
  iterations: number;
  updatedAt: string;
}

export interface StoredWebAuthnRow {
  credentialId: string;
  publicKey: string;
  counter: number;
  transports: string | null;
  deviceType: string;
  backedUp: number;
  name: string;
  createdAt: string;
}

interface LocalStoreData {
  nextTransactionId: number;
  transactions: Array<Omit<StoredTransaction, 'createdAt'> & { createdAt: string }>;
  sales: SaleEntry[];
  products: Array<Product & { sortOrder: number; createdAt: string }>;
  productsSeeded: boolean;
  securitySettings: Record<string, StoredPinSetting>;
  webauthnCredentials: StoredWebAuthnRow[];
}

declare global {
  var _kasirLocalStore: LocalStoreData | undefined;
}

function resolveStorePath(): string {
  const dir = process.env.VERCEL
    ? path.join(os.tmpdir(), 'kasir-menu')
    : path.resolve(process.cwd(), '.data');
  return path.join(dir, 'store.json');
}

function createInitialStore(): LocalStoreData {
  return {
    nextTransactionId: 1,
    transactions: [],
    sales: [],
    products: DEFAULT_PRODUCTS.map((p, idx) => ({
      ...p,
      sortOrder: idx + 1,
      createdAt: new Date().toISOString(),
    })),
    productsSeeded: true,
    securitySettings: {},
    webauthnCredentials: [],
  };
}

function loadStore(): LocalStoreData {
  if (global._kasirLocalStore) {
    return global._kasirLocalStore;
  }

  const filePath = resolveStorePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
      const initial = createInitialStore();
      global._kasirLocalStore = {
        nextTransactionId: parsed.nextTransactionId || 1,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        sales: Array.isArray(parsed.sales) ? parsed.sales : [],
        products: Array.isArray(parsed.products)
          ? parsed.products
          : parsed.productsSeeded
            ? []
            : initial.products,
        productsSeeded: parsed.productsSeeded ?? true,
        securitySettings: parsed.securitySettings && typeof parsed.securitySettings === 'object'
          ? parsed.securitySettings
          : {},
        webauthnCredentials: Array.isArray(parsed.webauthnCredentials)
          ? parsed.webauthnCredentials
          : [],
      };
      return global._kasirLocalStore;
    }
  } catch (err) {
    console.warn('Could not read local store file, starting fresh:', err);
  }

  global._kasirLocalStore = createInitialStore();
  persistStore();
  return global._kasirLocalStore;
}

function persistStore() {
  if (!global._kasirLocalStore) return;
  const filePath = resolveStorePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(global._kasirLocalStore), 'utf-8');
  } catch (err) {
    console.warn('Could not persist local store file:', err);
  }
}

export const localStore = {
  getTransactions(limitCount = 100, filter?: { startDate?: string; endDate?: string }): StoredTransaction[] {
    const store = loadStore();
    const startMs = filter?.startDate ? new Date(`${filter.startDate}T00:00:00`).getTime() : null;
    const endMs = filter?.endDate ? new Date(`${filter.endDate}T23:59:59.999`).getTime() : null;

    return store.transactions
      .filter((tx) => {
        const ms = new Date(tx.createdAt).getTime();
        if (startMs !== null && ms < startMs) return false;
        if (endMs !== null && ms > endMs) return false;
        return true;
      })
      .sort((a, b) => b.id - a.id)
      .slice(0, limitCount)
      .map((tx) => ({
        ...tx,
        createdAt: new Date(tx.createdAt),
      }));
  },

  addTransaction(input: {
    amount: number;
    title?: string;
    sender?: string;
    source?: string;
    rawMessage?: string;
    time: string;
  }): StoredTransaction {
    const store = loadStore();
    const id = store.nextTransactionId++;
    const createdAtIso = new Date().toISOString();
    const row = {
      id,
      amount: Math.round(Number(input.amount) || 0),
      title: input.title || 'Pembayaran Masuk',
      sender: input.sender || null,
      source: input.source || 'AH Listener',
      rawMessage: input.rawMessage || null,
      status: 'SUCCESS',
      time: input.time,
      createdAt: createdAtIso,
    };
    store.transactions.unshift(row);
    persistStore();
    return {
      ...row,
      createdAt: new Date(createdAtIso),
    };
  },

  clearTransactions() {
    const store = loadStore();
    store.transactions = [];
    persistStore();
  },

  getTransactionStats() {
    const store = loadStore();
    const totalAmount = store.transactions.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
    return {
      totalAmount,
      count: store.transactions.length,
    };
  },

  getSales(dateFilter?: string): SaleEntry[] {
    const store = loadStore();
    const rows = dateFilter
      ? store.sales.filter((s) => s.date === dateFilter)
      : store.sales;
    return [...rows].sort((a, b) => b.created - a.created);
  },

  addSale(entry: SaleEntry): SaleEntry {
    const store = loadStore();
    if (!store.sales.some((s) => s.id === entry.id)) {
      store.sales.unshift({ ...entry });
      persistStore();
    }
    return { ...entry };
  },

  addSalesBatch(entries: SaleEntry[]): SaleEntry[] {
    const store = loadStore();
    const existingIds = new Set(store.sales.map((s) => s.id));
    for (const entry of entries) {
      if (!existingIds.has(entry.id)) {
        store.sales.unshift({ ...entry });
        existingIds.add(entry.id);
      }
    }
    persistStore();
    return entries;
  },

  deleteSale(id: string): boolean {
    const store = loadStore();
    const before = store.sales.length;
    store.sales = store.sales.filter((s) => s.id !== id);
    if (store.sales.length !== before) {
      persistStore();
      return true;
    }
    return false;
  },

  getProducts(): Product[] {
    const store = loadStore();
    return [...store.products]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        image: p.image,
      }));
  },

  createProduct(input: { name: string; price: number; image: string }): Product {
    const store = loadStore();
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20);
    const id = `${slug || 'menu'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const maxSort = store.products.reduce((max, p) => Math.max(max, p.sortOrder || 0), 0);
    const created = {
      id,
      name: input.name.trim(),
      price: Math.max(0, Math.round(input.price)),
      image: input.image,
      sortOrder: maxSort + 1,
      createdAt: new Date().toISOString(),
    };
    store.products.push(created);
    store.productsSeeded = true;
    persistStore();
    return {
      id: created.id,
      name: created.name,
      price: created.price,
      image: created.image,
    };
  },

  updateProduct(id: string, input: { name: string; price: number; image: string }): Product | null {
    const store = loadStore();
    const idx = store.products.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    store.products[idx] = {
      ...store.products[idx],
      name: input.name.trim(),
      price: Math.max(0, Math.round(input.price)),
      image: input.image,
    };
    persistStore();
    return {
      id: store.products[idx].id,
      name: store.products[idx].name,
      price: store.products[idx].price,
      image: store.products[idx].image,
    };
  },

  deleteProduct(id: string): boolean {
    const store = loadStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length !== before) {
      persistStore();
      return true;
    }
    return false;
  },

  getSecuritySetting(key: string): StoredPinSetting | null {
    const store = loadStore();
    return store.securitySettings[key] || null;
  },

  setSecuritySetting(setting: StoredPinSetting) {
    const store = loadStore();
    store.securitySettings[setting.key] = setting;
    persistStore();
  },

  deleteSecuritySetting(key: string) {
    const store = loadStore();
    delete store.securitySettings[key];
    persistStore();
  },

  getWebAuthnCredentials(): StoredWebAuthnRow[] {
    const store = loadStore();
    return [...store.webauthnCredentials];
  },

  upsertWebAuthnCredential(row: StoredWebAuthnRow) {
    const store = loadStore();
    const idx = store.webauthnCredentials.findIndex((c) => c.credentialId === row.credentialId);
    if (idx >= 0) {
      store.webauthnCredentials[idx] = row;
    } else {
      store.webauthnCredentials.unshift(row);
    }
    persistStore();
  },

  updateWebAuthnCounter(credentialId: string, counter: number) {
    const store = loadStore();
    const row = store.webauthnCredentials.find((c) => c.credentialId === credentialId);
    if (row) {
      row.counter = counter;
      persistStore();
    }
  },

  clearWebAuthnCredentials() {
    const store = loadStore();
    store.webauthnCredentials = [];
    persistStore();
  },
};
