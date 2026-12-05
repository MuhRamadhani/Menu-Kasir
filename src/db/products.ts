import { asc, eq, sql } from 'drizzle-orm';
import { db, isSqlConfigured } from './index.ts';
import { products, securitySettings } from './schema.ts';
import { PRODUCTS as DEFAULT_PRODUCTS, Product } from '../data/products.ts';
import { localStore } from './localStore.ts';

const SEEDED_SETTING_KEY = 'products_seeded_v1';

let seedingPromise: Promise<void> | null = null;

async function ensureInitialProductsSeeded(): Promise<void> {
  if (!isSqlConfigured()) return;
  if (seedingPromise) {
    return seedingPromise;
  }

  seedingPromise = (async () => {
    try {
      const existingFlag = await db
        .select()
        .from(securitySettings)
        .where(eq(securitySettings.key, SEEDED_SETTING_KEY))
        .limit(1);

      if (existingFlag.length > 0) {
        return;
      }

      const existingProducts = await db.select().from(products).limit(1);
      if (existingProducts.length === 0) {
        const rows = DEFAULT_PRODUCTS.map((p, index) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          image: p.image,
          sortOrder: index + 1,
        }));
        await db.insert(products).values(rows).onConflictDoNothing();
      }

      await db
        .insert(securitySettings)
        .values({
          key: SEEDED_SETTING_KEY,
          hash: 'seeded',
          salt: 'seeded',
          iterations: 1,
        })
        .onConflictDoNothing();
    } catch (err) {
      console.error('Failed to seed initial products:', err);
    }
  })();

  try {
    await seedingPromise;
  } finally {
    seedingPromise = null;
  }
}

export async function getAllProducts(): Promise<Product[]> {
  if (!isSqlConfigured()) {
    return localStore.getProducts();
  }
  try {
    await ensureInitialProductsSeeded();
    const rows = await db
      .select()
      .from(products)
      .orderBy(asc(products.sortOrder), asc(products.createdAt));

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      price: r.price,
      image: r.image,
    }));
  } catch (err) {
    console.error('Error fetching products from database:', err);
    return localStore.getProducts();
  }
}

export async function createProduct(input: {
  name: string;
  price: number;
  image: string;
}): Promise<Product> {
  if (!isSqlConfigured()) {
    return localStore.createProduct(input);
  }
  try {
    await ensureInitialProductsSeeded();

    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20);
    const id = `${slug || 'menu'}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const maxSortRes = await db
      .select({ maxSort: sql<number>`coalesce(max(${products.sortOrder}), 0)` })
      .from(products);
    const nextSort = (Number(maxSortRes[0]?.maxSort) || 0) + 1;

    await db.insert(products).values({
      id,
      name: input.name.trim(),
      price: Math.max(0, Math.round(input.price)),
      image: input.image,
      sortOrder: nextSort,
    });

    return {
      id,
      name: input.name.trim(),
      price: Math.max(0, Math.round(input.price)),
      image: input.image,
    };
  } catch (err) {
    console.error('Error creating product in DB:', err);
    return localStore.createProduct(input);
  }
}

export async function updateProduct(
  id: string,
  input: { name: string; price: number; image: string }
): Promise<Product | null> {
  if (!isSqlConfigured()) {
    return localStore.updateProduct(id, input);
  }
  try {
    const updated = await db
      .update(products)
      .set({
        name: input.name.trim(),
        price: Math.max(0, Math.round(input.price)),
        image: input.image,
      })
      .where(eq(products.id, id))
      .returning();

    if (updated.length === 0) return null;

    return {
      id: updated[0].id,
      name: updated[0].name,
      price: updated[0].price,
      image: updated[0].image,
    };
  } catch (err) {
    console.error('Error updating product in DB:', err);
    return localStore.updateProduct(id, input);
  }
}

export async function deleteProduct(id: string): Promise<boolean> {
  if (!isSqlConfigured()) {
    return localStore.deleteProduct(id);
  }
  try {
    const deleted = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    return deleted.length > 0;
  } catch (err) {
    console.error('Error deleting product in DB:', err);
    return localStore.deleteProduct(id);
  }
}
