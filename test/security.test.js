import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const src=await readFile(new URL('../src/app.js',import.meta.url),'utf8');
test('admin endpoints are guarded by admin role',()=>{assert.match(src,/if\(!allow\(user,adminOnly\)\) return fail\(res,403,'دسترسی مدیر لازم است'\)/)});
test('support internal notes are restricted to staff',()=>{assert.match(src,/if\(internal&&!staff\.has\(user\.role\)\)/)});
test('courier cancellation penalty is delegated to a single-use rule and stored transactionally',async()=>{assert.match(src,/courierPenaltyForCancellation/);assert.match(src,/courier_cancel_penalty_applied=courier_cancel_penalty_applied OR \$4/);const rules=await readFile(new URL('../src/rules.js',import.meta.url),'utf8');assert.match(rules,/alreadyApplied/)});
test('passwords are hashed and JWT secret is validated',async()=>{const sec=await readFile(new URL('../src/security.js',import.meta.url),'utf8');assert.match(sec,/bcrypt\.hash\(password, 12\)/);assert.match(sec,/Buffer\.byteLength\(s, 'utf8'\) < 32/);assert.match(sec,/algorithms: \['HS256'\]/);assert.match(sec,/algorithm: 'HS256'/)});
test('database schema has unique penalty per order',async()=>{const schema=await readFile(new URL('../db/schema.sql',import.meta.url),'utf8');assert.match(schema,/order_id uuid NOT NULL UNIQUE REFERENCES orders/)});
test('logout token version is checked against the database account',()=>{
  assert.match(src,/Number\(u\.token_version\)!==Number\(claims\.ver\?\?0\)/);
  assert.match(src,/token_version=token_version\+1/);
});
test('support tickets are scoped to the assigned agent or unassigned queue',async()=>{
  const rules=await readFile(new URL('../src/rules.js',import.meta.url),'utf8');
  assert.match(rules,/user\.role === 'support'/);
  assert.match(rules,/ticket\.assigned_to === user\.id \|\| ticket\.assigned_to === null/);
});

test('schema includes support role even when the enum already exists',async()=>{const schema=await readFile(new URL('../db/schema.sql',import.meta.url),'utf8');assert.match(schema,/ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support'/)});

test('JWT configuration rejects the published example placeholder and repeated-character secrets', async () => {
  const sec = await readFile(new URL('../src/security.js', import.meta.url), 'utf8');
  assert.match(sec, /replace-this-with-at-least-32-random-characters/);
  assert.match(sec, /\\1\{31,\}/);
});

test('bootstrap refuses to create a second main administrator', async () => {
  const bootstrap = await readFile(new URL('../src/bootstrap-admin.js', import.meta.url), 'utf8');
  assert.match(bootstrap, /SELECT id, email FROM users WHERE is_super_admin=true/);
  assert.match(bootstrap, /Bootstrap cannot create a second main administrator/);
});
