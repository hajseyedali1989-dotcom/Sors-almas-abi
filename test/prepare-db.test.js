import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDatabase } from '../src/schema-classifier.js';

const baseline = {
  tables: ['users', 'orders', 'businesses', 'menu_items'],
  columns: {
    users: ['id', 'email', 'password_hash', 'full_name', 'role', 'is_active', 'token_version'],
    orders: ['id', 'customer_id', 'business_id', 'status', 'total_amount', 'delivery_address', 'created_at', 'updated_at'],
    businesses: ['id', 'owner_id', 'name', 'address', 'status', 'created_at', 'updated_at'],
  },
  roleLabels: ['admin', 'customer', 'restaurant', 'courier'],
};

test('classifies a genuinely empty database as fresh', () => {
  assert.equal(classifyDatabase({ tables: [], columns: {}, roleLabels: [] }), 'fresh');
});
test('accepts the supported ALMAS ABI schema family for additive migrations', () => {
  assert.equal(classifyDatabase(baseline), 'existing');
});
test('refuses a non-empty unrelated database', () => {
  assert.throws(() => classifyDatabase({ tables: ['customers', 'invoices'], columns: {}, roleLabels: [] }), /not empty but has no recognized ALMAS ABI core tables/);
});
test('refuses a partially initialized core schema', () => {
  assert.throws(() => classifyDatabase({ ...baseline, tables: ['users'] }), /only part of the ALMAS ABI core schema exists/);
});
test('refuses a database with missing required columns', () => {
  const broken = structuredClone(baseline);
  broken.columns.orders = broken.columns.orders.filter(column => column !== 'customer_id');
  assert.throws(() => classifyDatabase(broken), /orders is not a supported ALMAS ABI schema; missing columns: customer_id/);
});
test('refuses a database whose role enum does not match the supported schema family', () => {
  assert.throws(() => classifyDatabase({ ...baseline, roleLabels: ['admin', 'customer'] }), /user_role is not a supported ALMAS ABI enum/);
});
