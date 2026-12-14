import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const databaseUrl = process.env.DATABASE_URL;
const integrationEnabled = Boolean(databaseUrl && process.env.ALMAS_ALLOW_DISPOSABLE_DB_TESTS === '1');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let pool = null;
let prepareDatabase = null;
if (integrationEnabled) {
  const [{ default: pg }, preparation] = await Promise.all([
    import('pg'),
    import('../src/prepare-db.js'),
  ]);
  pool = new pg.Pool({
    connectionString: databaseUrl,
    max: 3,
    connectionTimeoutMillis: 8000,
    statement_timeout: 20000,
  });
  prepareDatabase = preparation.prepareDatabase;
}

async function withIsolatedSchema(run) {
  const schema = `almas_test_${randomUUID().replaceAll('-', '')}`;
  const client = await pool.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    await client.query(`SET search_path TO "${schema}"`);
    await run(client, schema);
  } finally {
    try { await client.query('SET search_path TO public'); } catch {}
    try { await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`); } finally {
      client.release();
    }
  }
}

test('PostgreSQL integration: guarded preparation initializes a fresh schema and applies migrations', {
  skip: !integrationEnabled && 'Set DATABASE_URL and ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1 for a disposable PostgreSQL database',
}, async () => {
  await withIsolatedSchema(async client => {
    const result = await prepareDatabase(client);
    assert.equal(result.schema, 'fresh');
    assert.equal(result.discovered, 10);
    assert.equal(result.applied, 10);
    const tables = await client.query(`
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
             to_regclass('audit_logs') audit_logs,
             to_regclass('almas_abi_schema_migrations') migration_history,
             to_regclass('users_single_super_admin_unique') single_super_admin_index
    `);
    assert.ok(Object.values(tables.rows[0]).every(Boolean));
  });
});

test('PostgreSQL integration: guarded preparation upgrades a supported prior schema and is concurrency-safe', {
  skip: !integrationEnabled && 'Set DATABASE_URL and ALMAS_ALLOW_DISPOSABLE_DB_TESTS=1 for a disposable PostgreSQL database',
}, async () => {
  await withIsolatedSchema(async (client, schema) => {
    await client.query(`
      CREATE TYPE user_role AS ENUM ('admin','customer','restaurant','courier');
      CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text UNIQUE NOT NULL,
        password_hash text NOT NULL,
        full_name text NOT NULL,
        role user_role NOT NULL DEFAULT 'customer',
        is_active boolean NOT NULL DEFAULT true,
        token_version integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE businesses (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id uuid NOT NULL REFERENCES users(id),
        name text NOT NULL,
        description text NOT NULL DEFAULT '',
        address text NOT NULL,
        phone text NOT NULL DEFAULT '',
        status text NOT NULL DEFAULT 'pending',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE orders (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        customer_id uuid NOT NULL,
        business_id uuid NOT NULL,
        status text NOT NULL DEFAULT 'placed',
        total_amount numeric(14,2) NOT NULL DEFAULT 0,
        delivery_address text NOT NULL DEFAULT '',
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await client.query("INSERT INTO users(email,password_hash,full_name,role) VALUES('legacy-admin@example.test','hash','Legacy admin','admin')");

    const secondClient = await pool.connect();
    try {
      await secondClient.query(`SET search_path TO "${schema}", public`);
      const [first, second] = await Promise.all([
        prepareDatabase(client),
        prepareDatabase(secondClient),
      ]);
      assert.equal(first.schema, 'existing');
      assert.equal(second.schema, 'existing');
      assert.equal(first.discovered, 10);
      assert.equal(first.applied + second.applied, 10);
      assert.equal(first.skipped + second.skipped, 10);

      const history = await client.query('SELECT name, checksum FROM almas_abi_schema_migrations ORDER BY name');
      assert.equal(history.rowCount, 10);
      assert.ok(history.rows.every(row => /^[a-f0-9]{64}$/.test(row.checksum.trim())));
      const legacyAdmin = await client.query("SELECT is_super_admin, username FROM users WHERE email='legacy-admin@example.test'");
      assert.equal(legacyAdmin.rows[0].is_super_admin, false);
      assert.equal(legacyAdmin.rows[0].username, null);
      const singleAdminIndex = await client.query("SELECT to_regclass('users_single_super_admin_unique') AS index_name");
      assert.equal(singleAdminIndex.rows[0].index_name, 'users_single_super_admin_unique');
      await client.query("INSERT INTO users(phone,email,password_hash,full_name,role,is_super_admin) VALUES(NULL,'main-admin@example.test','hash','Main admin','admin',true)");
      await assert.rejects(
        () => client.query("INSERT INTO users(phone,email,password_hash,full_name,role,is_super_admin) VALUES(NULL,'second-admin@example.test','hash','Second admin','admin',true)"),
        error => error.code === '23505',
      );
      const checks = await client.query(`
        SELECT to_regclass('app_settings') app_settings,
               to_regclass('payment_submissions') payment_submissions,
               to_regclass('support_tickets') support_tickets,
               to_regclass('support_messages') support_messages
      `);
      assert.ok(Object.values(checks.rows[0]).every(Boolean));
      const roleLabels = await client.query(`
        SELECT enumlabel FROM pg_enum
        WHERE enumtypid = 'user_role'::regtype
      `);
      assert.ok(roleLabels.rows.some(row => row.enumlabel === 'support'));
    } finally {
      secondClient.release();
    }
  });
});

test.after(async () => { if (pool) await pool.end(); });
