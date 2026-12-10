import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { closePool, getPool } from './db.js';
import { applyMigrations } from './migrate.js';
import { classifyDatabase } from './schema-classifier.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export async function prepareDatabase(client, { schemaPath = join(ROOT, 'db', 'schema.sql'), migrationDirectory, log = () => {} } = {}) {
  const tableResult = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'"
  );
  const columnResult = await client.query(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name IN ('users', 'orders', 'businesses')"
  );
  const roleResult = await client.query(
    "SELECT e.enumlabel FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid JOIN pg_namespace n ON n.oid = t.typnamespace WHERE t.typname = 'user_role' AND n.nspname = current_schema()"
  );
  const columns = { users: [], orders: [], businesses: [] };
  for (const row of columnResult.rows) columns[row.table_name].push(row.column_name);
  const state = classifyDatabase({
    tables: tableResult.rows.map(row => row.table_name),
    columns,
    roleLabels: roleResult.rows.map(row => row.enumlabel),
  });
  if (state === 'fresh') {
    log('Empty database detected; installing the reviewed base schema.');
    await client.query(await readFile(schemaPath, 'utf8'));
  } else {
    log('Supported ALMAS ABI schema detected; preserving existing data and applying additive migrations only.');
  }
  const migrations = await applyMigrations(client, {
    ...(migrationDirectory ? { directory: migrationDirectory } : {}),
    log,
  });
  return { schema: state, ...migrations };
}

async function main() {
  const client = await getPool().connect();
  try {
    const result = await prepareDatabase(client, { log: message => console.log(message) });
    console.log('Database preparation complete: schema=' + result.schema + ', ' + result.applied + ' migrations applied, ' + result.skipped + ' skipped.');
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
