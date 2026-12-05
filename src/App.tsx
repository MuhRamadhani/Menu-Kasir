/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { QrCode } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { Header } from './components/Header.tsx';
import { DailyTotalCard } from './components/DailyTotalCard.tsx';
import { LatestHeroCard } from './components/LatestHeroCard.tsx';
import { HistoryList } from './components/HistoryList.tsx';
import { TransactionModal } from './components/TransactionModal.tsx';
import { QrisModal } from './components/QrisModal.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { NavigationTabs, AppTab } from './components/NavigationTabs.tsx';
import { SalesTab, getLocalDateString } from './components/SalesTab.tsx';
import { CalculatorTab } from './components/CalculatorTab.tsx';
import { MenuManagerTab } from './components/MenuManagerTab.tsx';
import { PinGate } from './components/PinGate.tsx';
import { PRODUCTS as DEFAULT_PRODUCTS, Product } from './data/products.ts';
import { Transaction, Stats, SaleEntry } from './types.ts';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { testFirestoreConnection } from './lib/firestoreErrors.ts';
import {
  ensureUserProfile,
  subscribeUserProducts,
  subscribeUserSales,
  subscribeUserTransactions,
  syncProductToFirestore,
  deleteProductFromFirestore,
  saveSaleToFirestore,
  saveSalesBatchToFirestore,
  deleteSaleFromFirestore,
  saveTransactionToFirestore,
  syncLocalDataToFirestore,
} from './lib/firestoreSync.ts';
import { sanitizeFirestoreDocId } from './lib/firestorePayload.ts';
import {
  SoundMode,
  TtsVoice,
  SOUND_MODE_STORAGE_KEY,
  SOUND_VOLUME_STORAGE_KEY,
  TTS_VOICE_STORAGE_KEY,
  DEFAULT_SOUND_VOLUME,
  initAudioUnlock,
  notifyPayment,
} from './utils/audio.ts';
import { DEFAULT_TTS_VOICE, normalizeTtsVoice } from './utils/ttsHelper.ts';
import { formatRupiah } from './utils/parser.ts';

const SALES_STORAGE_KEY = 'paymentIn.sales.v1';
const PRODUCTS_STORAGE_KEY = 'paymentIn.products.v1';

export default function App() {
  const [isLocked, setIsLocked] = useState(true);
  const [currentTab, setCurrentTab] = useState<AppTab>('listener');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<Stats>({ totalAmount: 0, count: 0 });
  const [isConnected, setIsConnected] = useState(false);
  const [soundMode, setSoundMode] = useState<SoundMode>(() => {
    try {
      const saved = localStorage.getItem(SOUND_MODE_STORAGE_KEY) as SoundMode;
      return saved === 'voice' || saved === 'chime' || saved === 'mute' ? saved : 'voice';
    } catch {
      return 'voice';
    }
  });
  const [soundVolume, setSoundVolume] = useState<number>(() => {
    try {
      const saved = parseFloat(localStorage.getItem(SOUND_VOLUME_STORAGE_KEY) || '');
      return !isNaN(saved) && saved >= 0.2 && saved <= 2.0 ? saved : DEFAULT_SOUND_VOLUME;
    } catch {
      return DEFAULT_SOUND_VOLUME;
    }
  });
  const [ttsVoice, setTtsVoice] = useState<TtsVoice>(() => {
    try {
      return normalizeTtsVoice(localStorage.getItem(TTS_VOICE_STORAGE_KEY));
    } catch {
      return DEFAULT_TTS_VOICE;
    }
  });
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const firebaseUserRef = useRef<User | null>(null);
  firebaseUserRef.current = firebaseUser;

  // Menu / Products State
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PRODUCTS_STORAGE_KEY) || 'null');
      return Array.isArray(saved) ? saved : DEFAULT_PRODUCTS;
    } catch {
      return DEFAULT_PRODUCTS;
    }
  });

  // Sales State
  const [selectedSalesDate, setSelectedSalesDate] = useState<string>(() => getLocalDateString());
  const [salesEntries, setSalesEntries] = useState<SaleEntry[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SALES_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  // Fetch products from PostgreSQL database
  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.products)) {
          setProducts(data.products);
          try {
            localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(data.products));
          } catch {
            // ignore localStorage quota error
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch products from server:', err);
    }
  }, []);

  // Fetch sales from PostgreSQL database
  const fetchSales = useCallback(async () => {
    try {
      const res = await fetch('/api/sales', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.sales)) {
          setSalesEntries(data.sales);
          try {
            localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(data.sales));
          } catch (e) {
            // ignore localStorage quota error
          }
        }
      }
    } catch (err) {
      console.error('Failed to fetch sales from server:', err);
    }
  }, []);

  // Initial load of products & sales from server and Firestore connection validation
  useEffect(() => {
    fetchProducts();
    fetchSales();
    testFirestoreConnection();

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        try {
          await ensureUserProfile(user);
        } catch (err) {
          console.error('Failed to ensure Firestore user profile:', err);
        }
      }
    });

    return () => unsubAuth();
  }, [fetchProducts, fetchSales]);

  // Live Firestore subscriptions when signed in with Google
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const uid = firebaseUser.uid;

    const unsubProducts = subscribeUserProducts(uid, (remoteProducts) => {
      if (remoteProducts.length > 0) {
        setProducts(remoteProducts);
        try {
          localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(remoteProducts));
        } catch {
          // ignore
        }
      }
    });

    const unsubSales = subscribeUserSales(uid, (remoteSales) => {
      if (remoteSales.length > 0) {
        setSalesEntries(remoteSales);
      }
    });

    const unsubTx = subscribeUserTransactions(uid, (remoteTxs) => {
      if (remoteTxs.length > 0) {
        setTransactions(remoteTxs);
        setStats({
          totalAmount: remoteTxs.reduce((sum, tx) => sum + tx.amount, 0),
          count: remoteTxs.length,
        });
      }
    });

    return () => {
      unsubProducts();
      unsubSales();
      unsubTx();
    };
  }, [authReady, firebaseUser]);

  // Persist sales entries in localStorage as cache
  useEffect(() => {
    try {
      localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(salesEntries));
    } catch (err) {
      console.warn('Failed to save sales entries to localStorage:', err);
    }
  }, [salesEntries]);

  const handleAddSaleEntry = async (productId: string, date: string) => {
    const now = new Date();
    const time = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const rawId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newEntry: SaleEntry = {
      id: sanitizeFirestoreDocId(rawId, 'sale'),
      product: productId,
      date,
      time,
      created: Date.now(),
    };

    // Optimistic update
    setSalesEntries((prev) => [newEntry, ...prev]);

    // Persist to server store
    try {
      await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEntry),
      });
    } catch (err) {
      console.error('Failed to save sale to server:', err);
    }

    // Persist to Firestore if signed in
    const user = firebaseUserRef.current;
    if (user && user.emailVerified) {
      saveSaleToFirestore(user.uid, newEntry).catch((err) => {
        console.error('Failed to save sale to Firestore:', err);
      });
    }
  };

  const handleDeleteSaleEntry = async (entryId: string) => {
    // Optimistic update
    setSalesEntries((prev) => prev.filter((x) => x.id !== entryId));

    // Delete from server store
    try {
      await fetch(`/api/sales/${encodeURIComponent(entryId)}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.error('Failed to delete sale from server:', err);
    }

    // Delete from Firestore if signed in
    const user = firebaseUserRef.current;
    if (user && user.emailVerified) {
      deleteSaleFromFirestore(user.uid, entryId).catch((err) => {
        console.error('Failed to delete sale from Firestore:', err);
      });
    }
  };

  const handleSaveFromCalculator = async (quantities: Record<string, number>) => {
    const now = new Date();
    const date = getLocalDateString(now);
    const time = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const newItems: SaleEntry[] = [];
    let addedCount = 0;

    for (const [productId, qty] of Object.entries(quantities)) {
      for (let i = 0; i < qty; i++) {
        const rawId = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${addedCount}-${Math.random().toString(36).slice(2, 6)}`;
        newItems.push({
          id: sanitizeFirestoreDocId(rawId, 'sale'),
          product: productId,
          date,
          time,
          created: Date.now() + addedCount,
        });
        addedCount++;
      }
    }

    if (addedCount > 0) {
      setSalesEntries((prev) => [...newItems, ...prev]);
      setSelectedSalesDate(date);
      setCurrentTab('sales');
      showToast(`${addedCount} cup berhasil disimpan ke List Penjualan.`);

      // Persist batch to server store
      try {
        await fetch('/api/sales/batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries: newItems }),
        });
      } catch (err) {
        console.error('Failed to save batch sales to server:', err);
      }

      // Persist batch to Firestore if signed in
      const user = firebaseUserRef.current;
      if (user && user.emailVerified) {
        saveSalesBatchToFirestore(user.uid, newItems).catch((err) => {
          console.error('Failed to save batch sales to Firestore:', err);
        });
      }
    }
  };

  const soundModeRef = useRef(soundMode);
  soundModeRef.current = soundMode;

  const soundVolumeRef = useRef(soundVolume);
  soundVolumeRef.current = soundVolume;

  const ttsVoiceRef = useRef(ttsVoice);
  ttsVoiceRef.current = ttsVoice;

  useEffect(() => {
    initAudioUnlock();
  }, []);

  const handleSelectSoundMode = (mode: SoundMode) => {
    setSoundMode(mode);
    try {
      localStorage.setItem(SOUND_MODE_STORAGE_KEY, mode);
    } catch (e) {
      console.warn('Failed to save sound mode to localStorage:', e);
    }
  };

  const handleChangeSoundVolume = (vol: number) => {
    setSoundVolume(vol);
    try {
      localStorage.setItem(SOUND_VOLUME_STORAGE_KEY, String(vol));
    } catch (e) {
      console.warn('Failed to save sound volume to localStorage:', e);
    }
  };

  const handleSelectTtsVoice = (voice: TtsVoice) => {
    setTtsVoice(voice);
    try {
      localStorage.setItem(TTS_VOICE_STORAGE_KEY, voice);
    } catch (e) {
      console.warn('Failed to save TTS voice to localStorage:', e);
    }
  };

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const handleCreateProduct = useCallback(
    async (input: { name: string; price: number; image: string }): Promise<boolean> => {
      try {
        const res = await fetch('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.products)) {
          setProducts(data.products);
          try {
            localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(data.products));
          } catch {
            // ignore
          }
          const user = firebaseUserRef.current;
          if (user && user.emailVerified && data.product) {
            syncProductToFirestore(user.uid, data.product, data.products.length).catch((err) =>
              console.error('Failed to sync new product to Firestore:', err)
            );
          }
          showToast(`Menu "${input.name}" berhasil ditambahkan.`);
          return true;
        }
        return false;
      } catch (err) {
        console.error('Failed to create product:', err);
        return false;
      }
    },
    [showToast]
  );

  const handleUpdateProduct = useCallback(
    async (id: string, input: { name: string; price: number; image: string }): Promise<boolean> => {
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.products)) {
          setProducts(data.products);
          try {
            localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(data.products));
          } catch {
            // ignore
          }
          const user = firebaseUserRef.current;
          if (user && user.emailVerified && data.product) {
            const idx = data.products.findIndex((p: Product) => p.id === id);
            syncProductToFirestore(user.uid, data.product, idx >= 0 ? idx + 1 : 1).catch((err) =>
              console.error('Failed to sync updated product to Firestore:', err)
            );
          }
          showToast(`Menu "${input.name}" berhasil diperbarui.`);
          return true;
        }
        return false;
      } catch (err) {
        console.error('Failed to update product:', err);
        return false;
      }
    },
    [showToast]
  );

  const handleDeleteProduct = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.products)) {
          setProducts(data.products);
          try {
            localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(data.products));
          } catch {
            // ignore
          }
          const user = firebaseUserRef.current;
          if (user && user.emailVerified) {
            deleteProductFromFirestore(user.uid, id).catch((err) =>
              console.error('Failed to delete product from Firestore:', err)
            );
          }
          showToast('Menu berhasil dihapus.');
          return true;
        }
        return false;
      } catch (err) {
        console.error('Failed to delete product:', err);
        return false;
      }
    },
    [showToast]
  );

  const handleGoogleSignIn = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    if (cred.user && cred.user.emailVerified) {
      await ensureUserProfile(cred.user);
      await syncLocalDataToFirestore(cred.user.uid, {
        products,
        sales: salesEntries,
        transactions,
      });
      showToast('Sinkronisasi Firebase Firestore aktif.');
    }
  }, [products, salesEntries, transactions, showToast]);

  const handleGoogleSignOut = useCallback(async () => {
    await signOut(auth);
    showToast('Keluar dari sinkronisasi Google.');
  }, [showToast]);

  const handleManualCloudSync = useCallback(async () => {
    const user = firebaseUserRef.current;
    if (!user || !user.emailVerified) return;
    await ensureUserProfile(user);
    await syncLocalDataToFirestore(user.uid, {
      products,
      sales: salesEntries,
      transactions,
    });
    showToast('Data berhasil disinkronkan ke Firestore.');
  }, [products, salesEntries, transactions, showToast]);

  // Fetch data with optional date range filter and explicit no-store
  const fetchTransactions = useCallback(async (filter?: { startDate?: string; endDate?: string }) => {
    try {
      const params = new URLSearchParams();
      params.set('_t', String(Date.now()));
      if (filter?.startDate) params.set('startDate', filter.startDate);
      if (filter?.endDate) params.set('endDate', filter.endDate);

      const res = await fetch(`/api/transactions?${params.toString()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) throw new Error('Network error');
      const data = await res.json();
      if (data.success) {
        setTransactions(data.transactions || []);
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();

    // Setup Server-Sent Events (SSE) for real-time listener updates
    let eventSource: EventSource | null = null;
    let reconnectTimeout: any = null;

    const connectSSE = () => {
      eventSource = new EventSource('/api/events');

      eventSource.onopen = () => {
        setIsConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          if (!event.data || event.data.startsWith(':')) return;
          const payload = JSON.parse(event.data);

          if (payload.type === 'CLEARED_ALL') {
            setTransactions([]);
            if (payload.stats) setStats(payload.stats);
            showToast('Semua log transaksi telah dikosongkan.');
            return;
          }

          if (payload.type === 'SALE_ADDED' && payload.sale) {
            setSalesEntries((prev) => {
              if (prev.some((x) => x.id === payload.sale.id)) return prev;
              return [payload.sale, ...prev];
            });
            return;
          }

          if (payload.type === 'SALES_BATCH_ADDED' && Array.isArray(payload.entries)) {
            setSalesEntries((prev) => {
              const existingIds = new Set(prev.map((x) => x.id));
              const toAdd = payload.entries.filter((x: SaleEntry) => !existingIds.has(x.id));
              return [...toAdd, ...prev];
            });
            return;
          }

          if (payload.type === 'SALE_DELETED' && payload.id) {
            setSalesEntries((prev) => prev.filter((x) => x.id !== payload.id));
            return;
          }

          if (payload.type === 'PRODUCTS_UPDATED' && Array.isArray(payload.products)) {
            setProducts(payload.products);
            try {
              localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(payload.products));
            } catch {
              // ignore
            }
            return;
          }

          if (payload.type === 'NEW_TRANSACTION' && payload.transaction) {
            const newTx: Transaction = payload.transaction;

            // Prepend new transaction, avoid duplicates
            setTransactions((prev) => {
              if (prev.some((t) => t.id === newTx.id)) return prev;
              return [newTx, ...prev];
            });

            if (payload.stats) {
              setStats(payload.stats);
            } else {
              setStats((prev) => ({
                totalAmount: prev.totalAmount + newTx.amount,
                count: prev.count + 1,
              }));
            }

            notifyPayment(
              newTx.amount,
              soundModeRef.current,
              soundVolumeRef.current,
              ttsVoiceRef.current
            );

            const user = firebaseUserRef.current;
            if (user && user.emailVerified) {
              saveTransactionToFirestore(user.uid, newTx).catch((err) => {
                console.error('Failed to save incoming transaction to Firestore:', err);
              });
            }

            showToast(`Pembayaran Masuk: ${formatRupiah(newTx.amount)} (${newTx.source || 'AH Listener'})`);
          }
        } catch (err) {
          console.error('Error handling SSE message:', err);
        }
      };

      eventSource.onerror = () => {
        setIsConnected(false);
        if (eventSource) {
          eventSource.close();
        }
        reconnectTimeout = setTimeout(connectSSE, 4000);
      };
    };

    connectSSE();

    // Fallback polling every 15s to keep transactions, sales & menus in sync across devices
    const pollInterval = setInterval(() => {
      fetchTransactions();
      fetchSales();
      fetchProducts();
    }, 15000);

    const handleSyncOnFocus = () => {
      fetchTransactions();
      fetchSales();
      fetchProducts();
    };
    window.addEventListener('focus', handleSyncOnFocus);
    document.addEventListener('visibilitychange', handleSyncOnFocus);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleSyncOnFocus);
      document.removeEventListener('visibilitychange', handleSyncOnFocus);
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) eventSource.close();
    };
  }, [fetchTransactions, fetchSales, fetchProducts, showToast]);

  const latestTransaction = transactions.length > 0 ? transactions[0] : null;

  return (
    <>
      {isLocked && <PinGate onUnlock={() => setIsLocked(false)} />}
      <main className={`w-full max-w-[520px] min-h-screen mx-auto p-[24px_20px_34px] flex flex-col justify-between ${isLocked ? 'invisible pointer-events-none select-none' : ''}`}>
        <div>
          {/* Masthead Header */}
          <Header
            isConnected={isConnected}
            isCloudSynced={Boolean(firebaseUser && firebaseUser.emailVerified)}
            onOpenSettingsModal={() => setSettingsModalOpen(true)}
          />

          {/* Navigation Tabs for Listener, Sales, and Calculator */}
          <NavigationTabs activeTab={currentTab} onSelectTab={setCurrentTab} />

          {/* Real-time incoming payment / Sales Toast alert */}
          {toastMessage && (
            <div className="mb-3 p-3 bg-[#178348] text-white rounded-xl text-xs font-semibold shadow-md flex items-center justify-between animate-in slide-in-from-top-3 duration-200">
              <span>{toastMessage}</span>
              <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded font-bold">Notifikasi</span>
            </div>
          )}

          {/* TAB 1: Listener */}
          {currentTab === 'listener' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-2 mb-2 mx-0.5">
                <p className="text-[9px] font-[650] text-[#617168] tracking-[0.045em] uppercase">
                  PRATINJAU DATA TRANSAKSI
                </p>
                <button
                  type="button"
                  onClick={() => setQrisModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#178348] text-white text-xs font-bold hover:bg-[#0C6539] transition active:scale-95 shadow-2xs cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Tampilkan QRIS</span>
                </button>
              </div>

              {/* Daily Total Summary Card */}
              <DailyTotalCard
                totalAmount={stats.totalAmount}
                count={stats.count}
              />

              {/* Latest Transaction Hero Card with 3D Illustration */}
              <LatestHeroCard
                transaction={latestTransaction}
                onSelect={setSelectedTransaction}
              />

              {/* History List with Date Filter */}
              <HistoryList
                transactions={transactions}
                totalTodayCount={stats.count}
                onSelect={setSelectedTransaction}
                onFilterChange={fetchTransactions}
              />
            </div>
          )}

          {/* TAB 2: List Penjualan */}
          {currentTab === 'sales' && (
            <SalesTab
              products={products}
              entries={salesEntries}
              onAddEntry={handleAddSaleEntry}
              onDeleteEntry={handleDeleteSaleEntry}
              selectedDate={selectedSalesDate}
              onDateChange={setSelectedSalesDate}
            />
          )}

          {/* TAB 3: Kalkulator */}
          {currentTab === 'calculator' && (
            <CalculatorTab
              products={products}
              onSaveToSales={handleSaveFromCalculator}
            />
          )}

          {/* TAB 4: Kelola Menu */}
          {currentTab === 'menu' && (
            <MenuManagerTab
              products={products}
              onCreateProduct={handleCreateProduct}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}
        </div>

      {/* Transaction Details Modal */}
      <TransactionModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTransaction(null)}
      />

      {/* Unified Settings Popup Modal */}
      <SettingsModal
        isOpen={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        soundMode={soundMode}
        onSelectSoundMode={handleSelectSoundMode}
        soundVolume={soundVolume}
        onChangeSoundVolume={handleChangeSoundVolume}
        ttsVoice={ttsVoice}
        onSelectTtsVoice={handleSelectTtsVoice}
        firebaseUser={firebaseUser}
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleSignOut={handleGoogleSignOut}
        onManualCloudSync={handleManualCloudSync}
        onSimulateSuccess={() => fetchTransactions()}
        onLock={() => setIsLocked(true)}
      />

      {/* QRIS Payment Image Modal */}
      <QrisModal
        isOpen={qrisModalOpen}
        onClose={() => setQrisModalOpen(false)}
      />
    </main>
  </>
  );
}
