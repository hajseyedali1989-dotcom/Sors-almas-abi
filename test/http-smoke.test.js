import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppServer } from '../src/app.js';

const server = createAppServer();
let base;
test.before(async () => {
  process.env.DATABASE_URL = 'postgres://stub:stub@127.0.0.1:5432/stub';
  process.env.JWT_SECRET = 'smoke-test-secret-that-is-long-enough-123456';
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function get(path, headers = {}) {
  const response = await fetch(base + path, { headers });
  return { response, body: await response.json().catch(() => null) };
}

test('health endpoint returns a healthy service response', async () => {
  const { response, body } = await get('/health');
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.service, 'almas-abi');
});

test('readiness endpoint checks the required schema surface', async () => {
  const { response, body } = await get('/ready');
  assert.equal(response.status, 200);
  assert.equal(body.database, 'connected');
  assert.equal(body.schema, 'ready');
});

test('public configuration endpoint is available without authentication', async () => {
  const { response, body } = await get('/api/public/config');
  assert.equal(response.status, 200);
  assert.equal(body.name, 'الماس آبی');
  assert.equal(body.payment.method, 'card_transfer');
});

test('order and admin endpoints reject unauthenticated requests', async () => {
  const order = await get('/api/orders');
  const admin = await get('/api/admin/overview');
  assert.equal(order.response.status, 401);
  assert.equal(admin.response.status, 401);
});

test('authenticated customer cannot access administrator endpoints', async () => {
  const { response, body } = await get('/api/admin/overview', { authorization: 'Bearer stub-token' });
  assert.equal(response.status, 403);
  assert.match(body.error, /مدیر/);
});

test('static application is served and unknown files return 404', async () => {
  const page = await fetch(base + '/');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /الماس آبی/);
  const missing = await fetch(base + '/not-a-real-file.js');
  assert.equal(missing.status, 404);
});

test('JSON API bodies must be valid JSON objects', async () => {
  const primitive = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '[]' });
  assert.equal(primitive.status, 400);
  const malformed = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
});

test('administrator login requires a valid dedicated email identity', async () => {
  const invalid = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'not-an-email', password: 'a-very-long-test-password' }),
  });
  assert.equal(invalid.status, 400);
  const missing = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com' }),
  });
  assert.equal(missing.status, 400);
});

test('delegated administrator login requires username and password', async () => {
  const missing = await fetch(base + '/api/admin/team-login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'operator1' }),
  });
  assert.equal(missing.status, 400);
});

test('oversized API bodies and malformed encoded paths are rejected', async () => {
  const oversized = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ payload: 'x'.repeat(1_000_010) }) });
  assert.equal(oversized.status, 413);
  const malformedPath = await fetch(base + '/%E0%A4%A');
  assert.equal(malformedPath.status, 400);
});
