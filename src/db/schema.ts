import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  amount: integer('amount').notNull(),
  title: text('title').default('Pembayaran Masuk'),
  sender: text('sender'),
  source: text('source').default('AH Listener'),
  rawMessage: text('raw_message'),
  status: text('status').default('SUCCESS'),
  time: text('time').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const webauthnCredentials = pgTable('webauthn_credentials', {
  id: serial('id').primaryKey(),
  credentialId: text('credential_id').notNull().unique(),
  publicKey: text('public_key').notNull(),
  counter: integer('counter').default(0).notNull(),
  transports: text('transports'),
  deviceType: text('device_type').default('singleDevice'),
  backedUp: integer('backed_up').default(0),
  name: text('name').default('Perangkat Saya'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const securitySettings = pgTable('security_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  hash: text('hash').notNull(),
  salt: text('salt').notNull(),
  iterations: integer('iterations').default(180000).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sales = pgTable('sales', {
  id: text('id').primaryKey(),
  product: text('product').notNull(),
  date: text('date').notNull(),
  time: text('time').notNull(),
  created: text('created').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  price: integer('price').notNull(),
  image: text('image').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

