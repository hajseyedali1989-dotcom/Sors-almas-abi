import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { closePool, getPool } from './db.js';

const DEFAULT_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), '..', 'db', 'migrations');
const LOCK_KEY = 'almas-abi:rebuild-migrations:v1';

// Migration files retain explicit BEGIN/COMMIT markers for manual review. The
// runner removes those markers and owns the transaction so the migration and
// its checksum record commit atomically.
const TRANSACTION_WRAPPER = /^\s*((?:(?:--[^\n]*(?:\n|$))|(?:\/\*[\s\S]*?\*\/\s*))*)BEGIN\s*;([\s\S]*?)COMMIT\s*;\s*$/i;

export async function discoverMigrations(directory = DEFAULT_DIRECTORY) {
  const names = (await readdir(directory))
    .filter(name => /^\d{3}_[a-z0-9_]+\.sql$/.test(name))
    .sort();
  return Promise.all(names.map(async name => {
    const sql = await readFile(join(directory, name), 'utf8');
    const match = sql.match(TRANSACTION_WRAPPER);
    if (!match || !match[2].trim()) {
      throw new Error(`Migration ${name} must contain SQL wrapped in BEGIN/COMMIT`);
    }
    return {
      name,
      sql,
      body: match[2].trim(),
      checksum: createHash('sha256').update(sql).digest('hex'),
    };
  }));
}

export async function applyMigrations(client, { directory = DEFAULT_DIRECTORY, log = () => {} } = {}) {
  const migrations = await discoverMigrations(directory);
  await client.query('SELECT pg_advisory_lock(hashtextextended($1, 0))', [LOCK_KEY]);
  let primaryError;
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS almas_abi_schema_migrations (
        name text PRIMARY KEY,
        checksum char(64) NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const result = await client.query('SELECT name, checksum FROM almas_abi_schema_migrations');
    const applied = new Map(result.rows.map(row => [row.name, row.checksum.trim()]));
    const knownNames = new Set(migrations.map(migration => migration.name));
    const unknownApplied = [...applied.keys()].filter(name => !knownNames.has(name));
    if (unknownApplied.length) {
      throw new Error(`Database contains migration records absent from this build: ${unknownApplied.join(', ')}`);
    }

    let count = 0;
    for (const migration of migrations) {
      const previous = applied.get(migration.name);
      if (previous) {
        if (previous !== migration.checksum) {
          throw new Error(`Applied migration checksum changed: ${migration.name}`);
        }
        continue;
      }

      log(`Applying ${migration.name}`);
      try {
        await client.query('BEGIN');
        await client.query(migration.body);
        await client.query(
          'INSERT INTO almas_abi_schema_migrations(name, checksum) VALUES($1, $2)',
          [migration.name, migration.checksum],
        );
        await client.query('COMMIT');
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch {}
        throw new Error(`Migration failed: ${migration.name}: ${error.message}`, { cause: error });
      }
      count++;
    }
    return { discovered: migrations.length, applied: count, skipped: migrations.length - count };
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [LOCK_KEY]);
    } catch (unlockError) {
      if (!primaryError) throw new Error(`Could not release migration advisory lock: ${unlockError.message}`, { cause: unlockError });
    }
  }
}

async function main() {
  const client = await getPool().connect();
  try {
    const result = await applyMigrations(client, { log: message => console.log(message) });
    console.log(`Migrations complete: ${result.applied} applied, ${result.skipped} already applied.`);
  } finally {
    client.release();
    await closePool();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(async error => {
    console.error(error);
    try { await closePool(); } catch {}
    process.exitCode = 1;
  });
}
