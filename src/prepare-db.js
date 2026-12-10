import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { closePool, getPool } from './db.js';
import { applyMigrations } from './migrate.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_COLUMNS = {
  users: ['id', 'email', 'password_hash', 'full_name', 'role', 'is_active', 'token_version'],
  orders: ['id', 'customer_id', 'business_id', 'status', 'total_amount', 'delivery_address', 'created_at', 'updated_at'],
};
const REQUIRED_ROLE_LABELS = ['admin', 'customer', 'restaurant', 'courier'];

export function classifyDatabase({ tables, columns, roleLabels }) {
  const tableNames = new Set(tables);
  if (tableNames.size === 0) return 'fresh';
  const hasUsers = tableNames.has('users');
  const hasOrders = tableNames.has('orders');
  if (!hasUsers && !hasOrders) {
    throw new Error('Refusing database preparation: this database is not empty but has no recognized ALMAS ABI core tables.');
  }
  if (!hasUsers || !hasOrders) {
    throw new Error('Refusing database preparation: only part of the ALMAS ABI core schema exists (users/orders).');
  }
  for (const [table, required] of Object.entries(REQUIRED_COLUMNS)) {
    const present = new Set(columns[table] || []);
    const missing = required.filter(column => !present.has(column));
    if (missing.length) {
      throw new Error('Refusing database preparation: ' + table + ' is not a supported ALMAS ABI schema; missing columns: ' + missing.join(', ') + '.');
    }
  }
  const labels = new Set(roleLabels);
  const missingRoles = REQUIRED_ROLE_LABELS.filter(label => !labels.has(label));
  if (missingRoles.length) {
    throw new Error('Refusing database preparation: user_role is not a supported ALMAS ABI enum; missing labels: ' + missingRoles.join(', ') + '.');
  }
  return 'existing';
}

export async function prepareDatabase(client, { schemaPath = join(ROOT, 'db', 'schema.sql'), migrationDirectory, log = () => {} } = {}) {
  const tableResult = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'"
  );
  const columnResult = await client.query(
    "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name IN ('users', 'orders')"
  );
  const roleResult = await client.query(
    "SELECT e.enumlabel FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid JOIN pg_namespace n ON n.oid = t.typnamespace WHERE t.typname = 'user_role' AND n.nspname = current_schema()"
  );
  const columns = { users: [], orders: [] };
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
