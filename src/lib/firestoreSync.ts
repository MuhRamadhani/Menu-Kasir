import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase.ts';
import { handleFirestoreError, OperationType } from './firestoreErrors.ts';
import {
  sanitizeFirestoreDocId,
  sanitizeProductPayload,
  sanitizeSalePayload,
  sanitizeTransactionPayload,
} from './firestorePayload.ts';
import { Product } from '../data/products.ts';
import { SaleEntry, Transaction } from '../types.ts';

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    const safeEmail = (user.email || 'merchant@example.com').slice(0, 200);
    const safeDisplayName = (user.displayName || safeEmail.split('@')[0] || 'Merchant').slice(0, 120);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserProducts(
  uid: string,
  onData: (products: Product[]) => void
): () => void {
  const path = `users/${uid}/products`;
  const q = query(collection(db, 'users', uid, 'products'), where('ownerId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            price: Number(data.price || 0),
            image: String(data.image || ''),
            sortOrder: Number(data.sortOrder || 0),
          };
        })
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(({ id, name, price, image }) => ({ id, name, price, image }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserSales(
  uid: string,
  onData: (sales: SaleEntry[]) => void
): () => void {
  const path = `users/${uid}/sales`;
  const q = query(collection(db, 'users', uid, 'sales'), where('ownerId', '==', uid), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SaleEntry[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            product: String(data.product || ''),
            date: String(data.date || ''),
            time: String(data.time || ''),
            created: Number(data.created || Date.now()),
          };
        })
        .sort((a, b) => b.created - a.created);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserTransactions(
  uid: string,
  onData: (transactions: Transaction[]) => void
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(collection(db, 'users', uid, 'transactions'), where('ownerId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Transaction[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            id: Number(data.clientTxId || 1),
            amount: Number(data.amount || 0),
            title: data.title ? String(data.title) : null,
            sender: data.sender ? String(data.sender) : null,
            source: data.source ? String(data.source) : null,
            rawMessage: data.rawMessage ? String(data.rawMessage) : null,
            status: data.status ? String(data.status) : 'SUCCESS',
            time: String(data.time || '00:00'),
            createdAt: String(data.createdAtIso || new Date().toISOString()),
          };
        })
        .sort((a, b) => b.id - a.id);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function syncProductToFirestore(
  uid: string,
  product: Product,
  sortOrder = 1
): Promise<void> {
  const safeId = sanitizeFirestoreDocId(product.id, 'menu');
  const path = `users/${uid}/products/${safeId}`;
  const ref = doc(db, 'users', uid, 'products', safeId);
  const payload = sanitizeProductPayload(uid, {
    name: product.name,
    price: product.price,
    image: product.image,
    sortOrder,
  });

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: payload.name,
        price: payload.price,
        image: payload.image,
        sortOrder: payload.sortOrder,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(uid: string, productId: string): Promise<void> {
  const safeId = sanitizeFirestoreDocId(productId, 'menu');
  const path = `users/${uid}/products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'products', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSaleToFirestore(uid: string, entry: SaleEntry): Promise<void> {
  const safeId = sanitizeFirestoreDocId(entry.id, 'sale');
  const path = `users/${uid}/sales/${safeId}`;
  const payload = sanitizeSalePayload(uid, entry);
  try {
    await setDoc(doc(db, 'users', uid, 'sales', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveSalesBatchToFirestore(uid: string, entries: SaleEntry[]): Promise<void> {
  if (entries.length === 0) return;
  const path = `users/${uid}/sales`;
  try {
    const batch = writeBatch(db);
    for (const entry of entries.slice(0, 100)) {
      const safeId = sanitizeFirestoreDocId(entry.id, 'sale');
      const payload = sanitizeSalePayload(uid, entry);
      batch.set(doc(db, 'users', uid, 'sales', safeId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSaleFromFirestore(uid: string, entryId: string): Promise<void> {
  const safeId = sanitizeFirestoreDocId(entryId, 'sale');
  const path = `users/${uid}/sales/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sales', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTransactionToFirestore(uid: string, tx: Transaction): Promise<void> {
  const safeId = sanitizeFirestoreDocId(`tx-${tx.id}`, 'tx');
  const path = `users/${uid}/transactions/${safeId}`;
  const payload = sanitizeTransactionPayload(uid, tx);
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', safeId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncLocalDataToFirestore(
  uid: string,
  data: {
    products: Product[];
    sales: SaleEntry[];
    transactions: Transaction[];
  }
): Promise<void> {
  const batch = writeBatch(db);
  const path = `users/${uid}`;
  try {
    const existingProds = await getDocs(
      query(collection(db, 'users', uid, 'products'), where('ownerId', '==', uid), limit(1))
    );
    if (existingProds.empty) {
      data.products.slice(0, 50).forEach((p, idx) => {
        const safeId = sanitizeFirestoreDocId(p.id, 'menu');
        const payload = sanitizeProductPayload(uid, {
          name: p.name,
          price: p.price,
          image: p.image,
          sortOrder: idx + 1,
        });
        batch.set(doc(db, 'users', uid, 'products', safeId), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    data.sales.slice(0, 50).forEach((s) => {
      const safeId = sanitizeFirestoreDocId(s.id, 'sale');
      const payload = sanitizeSalePayload(uid, s);
      batch.set(doc(db, 'users', uid, 'sales', safeId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    });

    data.transactions.slice(0, 50).forEach((tx) => {
      const safeId = sanitizeFirestoreDocId(`tx-${tx.id}`, 'tx');
      const payload = sanitizeTransactionPayload(uid, tx);
      batch.set(doc(db, 'users', uid, 'transactions', safeId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
