import { eq, desc } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { sales } from './schema.ts';
import { SaleEntry } from '../types.ts';
import { localStore } from './localStore.ts';

/**
 * Retrieve sales entries, optionally filtered by date.
 * Sorted by created timestamp descending (newest first).
 */
export async function getAllSales(dateFilter?: string): Promise<SaleEntry[]> {
  if (!isSqlConfigured()) {
    return localStore.getSales(dateFilter);
  }
  try {
    let rows;
    if (dateFilter) {
      rows = await db
        .select()
        .from(sales)
        .where(eq(sales.date, dateFilter))
        .orderBy(desc(sales.created));
    } else {
      rows = await db
        .select()
        .from(sales)
        .orderBy(desc(sales.created));
    }

    return rows.map((r) => ({
      id: r.id,
      product: r.product,
      date: r.date,
      time: r.time,
      created: Number(r.created) || Date.now(),
    }));
  } catch (err) {
    console.error('Error fetching sales from database:', err);
    return localStore.getSales(dateFilter);
  }
}

/**
 * Insert a single sale entry.
 */
export async function createSaleEntry(entry: SaleEntry): Promise<SaleEntry> {
  if (!isSqlConfigured()) {
    return localStore.addSale(entry);
  }
  try {
    const newRow = {
      id: entry.id,
      product: entry.product,
      date: entry.date,
      time: entry.time,
      created: String(entry.created),
    };

    await db.insert(sales).values(newRow).onConflictDoNothing();
    return { ...entry };
  } catch (err) {
    console.error('Error creating sale entry in DB:', err);
    return localStore.addSale(entry);
  }
}

/**
 * Insert multiple sale entries.
 */
export async function createSaleBatch(entries: SaleEntry[]): Promise<SaleEntry[]> {
  if (entries.length === 0) return [];
  if (!isSqlConfigured()) {
    return localStore.addSalesBatch(entries);
  }

  try {
    const rows = entries.map((entry) => ({
      id: entry.id,
      product: entry.product,
      date: entry.date,
      time: entry.time,
      created: String(entry.created),
    }));

    await db.insert(sales).values(rows).onConflictDoNothing();
    return entries;
  } catch (err) {
    console.error('Error creating batch sales in DB:', err);
    return localStore.addSalesBatch(entries);
  }
}

/**
 * Delete a single sale entry by ID.
 */
export async function deleteSaleEntry(id: string): Promise<boolean> {
  if (!isSqlConfigured()) {
    return localStore.deleteSale(id);
  }
  try {
    await db.delete(sales).where(eq(sales.id, id));
    return true;
  } catch (err) {
    console.error('Error deleting sale entry:', err);
    return localStore.deleteSale(id);
  }
}
