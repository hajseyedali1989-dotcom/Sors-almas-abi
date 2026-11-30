import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('fresh database schema creates orders before adding payment columns', async () => {
  const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  const createOrders = sql.indexOf('CREATE TABLE IF NOT EXISTS orders(');
  const alterPayment = sql.indexOf('ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status');
  assert.notEqual(createOrders, -1);
  assert.notEqual(alterPayment, -1);
  assert.ok(createOrders < alterPayment, 'orders table must exist before payment migrations');
});

test('card-transfer payment schema has review states and one pending submission per order', async () => {
  const sql = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  assert.match(sql, /payment_status IN \('awaiting_transfer','submitted','paid','rejected'\)/);
  assert.match(sql, /CREATE TABLE IF NOT EXISTS payment_submissions/);
  assert.match(sql, /CREATE UNIQUE INDEX IF NOT EXISTS payment_one_pending_per_order/);
});

test('admin runtime settings are persisted with safe defaults', async () => {
 const sql=await readFile(new URL('../db/schema.sql',import.meta.url),'utf8');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS app_settings/);
 assert.match(sql,/payment_card_number/);
 assert.match(sql,/platform_commission_percent/);
});

test('existing installations have an idempotent migration for settings and fees', async () => {
 const sql=await readFile(new URL('../db/migrations/001_runtime_settings_and_order_fees.sql',import.meta.url),'utf8');
 assert.match(sql,/ADD COLUMN IF NOT EXISTS delivery_fee/);
 assert.match(sql,/CREATE TABLE IF NOT EXISTS app_settings/);
 assert.match(sql,/ON CONFLICT\(key\) DO NOTHING/);
});

test('new orders are blocked until a valid card-transfer destination is configured', async () => {
 const app=await readFile(new URL('../src/app.js',import.meta.url),'utf8');
 const rules=await readFile(new URL('../src/rules.js',import.meta.url),'utf8');
 assert.match(app,/isValidCardNumber\(configuredCard\)/);
 assert.match(app,/اطلاعات کارت‌به‌کارت هنوز توسط مدیریت تنظیم نشده/);
 assert.match(rules,/export function isValidCardNumber/);
});

test('admin settings no longer claim that delivery fees are excluded from order totals', async () => {
 const ui=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 assert.match(ui,/هزینه ارسال در مبلغ سفارش محاسبه می‌شود/);
 assert.doesNotMatch(ui,/هزینه ارسال و کمیسیون تا زمان تکمیل قواعد تسویه، صرفاً ذخیره تنظیمات هستند/);
});

test('upgrade migration adds payment fields, review records and support role additively', async () => {
  const migration = await readFile(new URL('../db/migrations/002_payment_and_support_runtime.sql', import.meta.url), 'utf8');
  assert.match(migration, /ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support'/);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS payment_status/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS payment_submissions/);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS payment_one_pending_per_order/);
  assert.match(migration, /BEGIN;/);
  assert.match(migration, /COMMIT;/);
});

test('support upgrade migration creates ticket and message tables idempotently', async () => {
  const migration = await readFile(new URL('../db/migrations/003_support_runtime.sql', import.meta.url), 'utf8');
  assert.match(migration, /CREATE TABLE IF NOT EXISTS support_tickets/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS support_messages/);
  assert.match(migration, /assigned_to uuid REFERENCES users\(id\)/);
  assert.match(migration, /internal boolean NOT NULL DEFAULT false/);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS messages_ticket_created_idx/);
});

test('readiness endpoint checks all core runtime tables', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  for (const table of ['users','businesses','menu_items','orders','order_items','courier_penalties','courier_locations','ads','app_settings','payment_submissions','support_tickets','support_messages','audit_logs']) {
    assert.match(app, new RegExp(`to_regclass\\('public\\.${table}'\\)`));
  }
});

test('order-linked support tickets can be opened by involved customer, seller, courier or admin', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /o\.customer_id=\$2 OR b\.owner_id=\$2 OR o\.courier_id=\$2 OR \$3='admin'/);
});

test('manual refund migration is additive, constrained and indexed', async () => {
  const migration = await readFile(new URL('../db/migrations/004_manual_refunds.sql', import.meta.url), 'utf8');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS refund_status/);
  assert.match(migration, /CHECK \(refund_status IN \('not_required','pending','refunded'\)\)/);
  assert.match(migration, /orders_refund_pending_idx/);
  assert.match(migration, /BEGIN;/);
  assert.match(migration, /COMMIT;/);
});

test('paid order cancellation creates a manual refund task and canceled pending transfers can be rejected', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /refund_status=CASE WHEN payment_status='paid' THEN 'pending' ELSE refund_status END/);
  assert.match(app, /status==='cancelled'&&b.status==='approved'/);
  assert.match(app, /\/api\/admin\/refunds/);
  assert.match(app, /refund_status='refunded'/);
});

test('administrator role and activation changes revoke all previously issued sessions', async () => {
  const app = await readFile(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /UPDATE users SET role=\$2,token_version=token_version\+1,updated_at=now\(\)/);
  assert.match(app, /UPDATE users SET is_active=\$2,token_version=token_version\+1,updated_at=now\(\)/);
  assert.match(app, /Number\(u\.token_version\)!==Number\(claims\.ver\?\?0\)/);
});
