import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyMigrations, discoverMigrations } from '../src/migrate.js';

class FakeMigrationClient {
  constructor({ failOn = null } = {}) { this.applied = new Map(); this.calls = []; this.failOn = failOn; }
  async query(sql, params = []) {
    const normalized = sql.trim().replace(/\s+/g, ' ');
    this.calls.push({ sql: normalized, params });
    if (this.failOn && normalized.includes(this.failOn)) throw new Error('simulated SQL failure');
    if (normalized.startsWith('SELECT name, checksum FROM almas_abi_schema_migrations')) {
      return { rows: [...this.applied].map(([name, checksum]) => ({ name, checksum })) };
    }
    if (normalized.startsWith('INSERT INTO almas_abi_schema_migrations')) {
      this.applied.set(params[0], params[1]);
      return { rows: [], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  }
}

async function withMigrations(run) {
  const directory = await mkdtemp(join(tmpdir(), 'almas-migrations-'));
  try {
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, '001_first.sql'), 'BEGIN;\nSELECT 1;\nCOMMIT;\n');
    await writeFile(join(directory, '002_second.sql'), 'BEGIN;\nSELECT 2;\nCOMMIT;\n');
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test('migration runner applies in order, records checksums, and skips completed migrations', async () => {
  await withMigrations(async directory => {
    const client = new FakeMigrationClient();
    const first = await applyMigrations(client, { directory });
    assert.deepEqual(first, { discovered: 2, applied: 2, skipped: 0 });
    const second = await applyMigrations(client, { directory });
    assert.deepEqual(second, { discovered: 2, applied: 0, skipped: 2 });
    assert.deepEqual([...client.applied.keys()], ['001_first.sql', '002_second.sql']);
    assert.equal(client.calls.filter(call => call.sql.startsWith('SELECT pg_advisory_lock')).length, 2);
    assert.equal(client.calls.filter(call => call.sql.startsWith('SELECT pg_advisory_unlock')).length, 2);
  });
});

test('migration runner refuses to silently change an already applied migration', async () => {
  await withMigrations(async directory => {
    const client = new FakeMigrationClient();
    await applyMigrations(client, { directory });
    await writeFile(join(directory, '001_first.sql'), 'BEGIN;\nSELECT 99;\nCOMMIT;\n');
    await assert.rejects(() => applyMigrations(client, { directory }), /Applied migration checksum changed: 001_first.sql/);
    assert.equal(client.calls.at(-1).sql.startsWith('SELECT pg_advisory_unlock'), true);
  });
});

test('migration runner rejects SQL files without an explicit transaction boundary', async () => {
  await withMigrations(async directory => {
    await writeFile(join(directory, '003_bad.sql'), 'SELECT 3;\n');
    await assert.rejects(() => applyMigrations(new FakeMigrationClient(), { directory }), /must contain SQL wrapped in BEGIN\/COMMIT/);
  });
});


test('all shipped migrations are discoverable, including files with leading SQL comments', async () => {
  const migrations = await discoverMigrations();
  assert.deepEqual(migrations.map(item => item.name), [
    '001_runtime_settings_and_order_fees.sql',
    '002_payment_and_support_runtime.sql',
    '003_support_runtime.sql',
    '004_manual_refunds.sql',
    '005_business_types.sql',
    '006_phone_login.sql',
    '007_admin_email_auth.sql',
    '008_admin_team_permissions.sql',
    '009_explicit_super_admin_only.sql',
    '010_single_super_admin.sql',
  ]);
  assert.ok(migrations.every(item => item.body.startsWith('--') === false));
  assert.ok(migrations.every(item => item.body.length > 0));
});

test('migration SQL and checksum history are committed in the same transaction', async () => {
  await withMigrations(async directory => {
    const client = new FakeMigrationClient();
    await applyMigrations(client, { directory });
    const firstBegin = client.calls.findIndex(call => call.sql === 'BEGIN');
    const migrationSql = client.calls.findIndex(call => call.sql === 'SELECT 1;');
    const historyInsert = client.calls.findIndex(call => call.sql.startsWith('INSERT INTO almas_abi_schema_migrations'));
    const firstCommit = client.calls.findIndex((call, index) => index > historyInsert && call.sql === 'COMMIT');
    assert.ok(firstBegin >= 0 && firstBegin < migrationSql);
    assert.ok(migrationSql < historyInsert && historyInsert < firstCommit);
    assert.equal(client.calls.some(call => call.sql.startsWith('SELECT pg_advisory_lock(hashtextextended')), true);
    assert.equal(client.calls.some(call => call.sql.startsWith('SELECT pg_advisory_unlock(hashtextextended')), true);
  });
});

test('failed migration rolls back and does not write its checksum record', async () => {
  await withMigrations(async directory => {
    const client = new FakeMigrationClient({ failOn: 'SELECT 1;' });
    await assert.rejects(() => applyMigrations(client, { directory }), /Migration failed: 001_first.sql/);
    assert.equal(client.applied.size, 0);
    assert.equal(client.calls.some(call => call.sql === 'ROLLBACK'), true);
    assert.equal(client.calls.some(call => call.sql.startsWith('SELECT pg_advisory_unlock')), true);
  });
});

test('migration runner refuses history entries that do not exist in this release', async () => {
  await withMigrations(async directory => {
    const client = new FakeMigrationClient();
    client.applied.set('999_removed.sql', '0'.repeat(64));
    await assert.rejects(() => applyMigrations(client, { directory }), /absent from this build/);
  });
});
