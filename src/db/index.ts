import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const isSqlConfigured = (): boolean =>
  Boolean(process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_DB_NAME);

export const createPool = () => {
  if (!isSqlConfigured()) {
    return null;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
      ssl: process.env.SQL_HOST && !process.env.SQL_HOST.startsWith('/') ? { rejectUnauthorized: false } : false,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = (pool ? drizzle(pool, { schema }) : null) as unknown as NodePgDatabase<typeof schema>;
