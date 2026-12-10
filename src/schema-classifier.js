const REQUIRED_COLUMNS = {
  users: ['id', 'email', 'password_hash', 'full_name', 'role', 'is_active', 'token_version'],
  orders: ['id', 'customer_id', 'business_id', 'status', 'total_amount', 'delivery_address', 'created_at', 'updated_at'],
  businesses: ['id', 'owner_id', 'name', 'address', 'status', 'created_at', 'updated_at'],
};
const REQUIRED_ROLE_LABELS = ['admin', 'customer', 'restaurant', 'courier'];

/**
 * Classify the current schema before making any database changes.
 * Unknown or partially initialized databases fail closed.
 */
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
