import { and, desc, gte, lte, sql } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { transactions } from './schema.ts';
import { localStore } from './localStore.ts';

export interface NewTransactionInput {
  amount: number;
  title?: string;
  sender?: string;
  source?: string;
  rawMessage?: string;
  time?: string;
}

export interface TransactionFilter {
  startDate?: string;
  endDate?: string;
}

export async function getAllTransactions(limitCount = 100, filter?: TransactionFilter) {
  if (!isSqlConfigured()) {
    return localStore.getTransactions(limitCount, filter);
  }
  try {
    const conditions = [];

    if (filter?.startDate) {
      conditions.push(gte(transactions.createdAt, new Date(`${filter.startDate}T00:00:00`)));
    }
    if (filter?.endDate) {
      conditions.push(lte(transactions.createdAt, new Date(`${filter.endDate}T23:59:59.999`)));
    }

    const baseQuery = db
      .select()
      .from(transactions)
      .orderBy(desc(transactions.id))
      .limit(limitCount);

    if (conditions.length > 0) {
      return await baseQuery.where(and(...conditions));
    }

    return await baseQuery;
  } catch (error) {
    console.error('Failed to fetch transactions from DB:', error);
    return localStore.getTransactions(limitCount, filter);
  }
}

export async function createTransaction(input: NewTransactionInput) {
  const now = new Date();
  const defaultTime = input.time || now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).replace('.', ':');

  if (!isSqlConfigured()) {
    return localStore.addTransaction({
      ...input,
      time: defaultTime,
    });
  }

  try {
    const [inserted] = await db
      .insert(transactions)
      .values({
        amount: Math.round(Number(input.amount) || 0),
        title: input.title || 'Pembayaran Masuk',
        sender: input.sender || null,
        source: input.source || 'AH Listener',
        rawMessage: input.rawMessage || null,
        time: defaultTime,
        status: 'SUCCESS',
      })
      .returning();

    return inserted;
  } catch (error) {
    console.error('Failed to insert transaction to DB:', error);
    return localStore.addTransaction({
      ...input,
      time: defaultTime,
    });
  }
}

export async function clearAllTransactions() {
  if (!isSqlConfigured()) {
    localStore.clearTransactions();
    return true;
  }
  try {
    await db.delete(transactions);
    return true;
  } catch (error) {
    console.error('Failed to clear transactions from DB:', error);
    localStore.clearTransactions();
    return true;
  }
}

export async function getDailyStats() {
  if (!isSqlConfigured()) {
    return localStore.getTransactionStats();
  }
  try {
    const result = await db
      .select({
        totalAmount: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
        count: sql<number>`COUNT(${transactions.id})`,
      })
      .from(transactions);

    return {
      totalAmount: Number(result[0]?.totalAmount || 0),
      count: Number(result[0]?.count || 0),
    };
  } catch (error) {
    console.error('Failed to get daily stats:', error);
    return localStore.getTransactionStats();
  }
}
