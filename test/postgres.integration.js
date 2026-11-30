import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const databaseUrl = process.env.DATABASE_URL;
const integrationEnabled = Boolean(databaseUrl && process.env.ALMAS_ALLOW_DISPOSABLE_DB_TESTS === '1');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let pool = null;
let applyMigrations = null;
if (integrationEnabled) {
  const [{ default: pg }, migrate] = await Promise.all([import('pg'), import('../src/migrate.js')]);
  pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 8000,
    statement_timeout: 20000,
  });
  applyMigrations = migrate.applyMigrations;
}

async function withIsolatedSchema(run) {
  const schema = `almas_test_${randomUUID().replaceAll('-', '')}`;
  const client = await pool.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    await client.query(`SET search_path TO "${schema}"`);
    await run(client);
  } finally {
    try { await client.query('SET search_path TO public'); } catch {}
    try { await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); } finally {
      client.release();
    }
  }
}

test('PostgreSQL integration: fresh schema installs and exposes all readiness tables', {
  skip: !integrationEnabled && 'Set DATABASE_URL and ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1 for a disposable PostgreSQL database',
}, async () => {
  await withIsolatedSchema(async client => {
    const schemaSql = await readFile(join(root, 'db', 'schema.sql'), 'utf8');
    await client.query(schemaSql);
    const result = await client.query(`
      SELECT to_regclass('users') users,
             to_regclass('businesses') businesses,
             to_regclass('menu_items') menu_items,
             to_regclass('orders') orders,
             to_regclass('order_items') order_items,
             to_regclass('courier_penalties') courier_penalties,
             to_regclass('courier_locations') courier_locations,
             to_regclass('ads') ads,
             to_regclass('app_settings') app_settings,
             to_regclass('payment_submissions') payment_submissions,
             to_regclass('support_tickets') support_tickets,
             to_regclass('support_messages') support_messages,
             to_regclass('audit_logs') audit_logs
    `);
    assert.ok(Object.values(result.rows[0]).every(Boolean));
  });
});

test('PostgreSQL integration: migrations 001–004 upgrade the supported prior schema and are repeatable', {
  skip: !integrationEnabled && 'Set DATABASE_URL and ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1 for a disposable PostgreSQL database',
}, async () => {
  await withIsolatedSchema(async client => {
    await client.query(`
      CREATE TYPE user_role AS ENUM ('admin','customer','restaurant','courier');
      CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
      CREATE TABLE orders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        status text NOT NULL DEFAULT 'placed',
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    const secondClient = await pool.connect();
    try {
      const currentSchema = await client.query('SELECT current_schema() AS name');
      await secondClient.query(`SET search_path TO \"${currentSchema.rows[0].name}\", public`);
      const [first, second] = await Promise.all([
        applyMigrations(client),
        applyMigrations(secondClient),
      ]);
      assert.equal(first.discovered, 4);
      assert.equal(first.applied + second.applied, 4);
      assert.equal(first.skipped + second.skipped, 4);

      const history = await client.query('SELECT name, checksum FROM almas_abi_schema_migrations ORDER BY name');
      assert.equal(history.rowCount, 4);
      assert.ok(history.rows.every(row => /^[a-f0-9]{64}$/.test(row.checksum.trim())));
      const checks = await client.query(`
        SELECT to_regclass('app_settings') app_settings,
               to_regclass('payment_submissions') payment_submissions,
               to_regclass('support_tickets') support_tickets,
               to_regclass('support_messages') support_messages
      `);
      assert.ok(Object.values(checks.rows[0]).every(Boolean));
    } finally {
      secondClient.release();
    }
  });
});

test.after(async () => { if (pool) await pool.end(); });
