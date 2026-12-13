import { query, closePool } from './db.js';
import { hashPassword } from './security.js';

function normalizeIranianPhone(value) {
  const raw = String(value ?? '').replace(/[\\s()-]/g, '');
  const normalized = raw.startsWith('+98') ? '0' + raw.slice(3)
    : raw.startsWith('0098') ? '0' + raw.slice(4) : raw;
  return /^09\\d{9}$/.test(normalized) ? normalized : null;
}

const rawPhone = process.env.BOOTSTRAP_ADMIN_PHONE;
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const name = (process.env.BOOTSTRAP_ADMIN_NAME || 'مدیر سامانه').trim();

async function main() {
  // Safe to keep in the startup command: after the one-time credentials are
  // removed from the host, this step becomes a no-op.
  if (!rawPhone && !password) {
    console.log('Bootstrap administrator skipped: no bootstrap credentials configured.');
    return;
  }
  const phone = normalizeIranianPhone(rawPhone);
  if (!phone || !password || password.length < 14 ||
      Buffer.byteLength(password, 'utf8') > 72 || !name || name.length > 120) {
    throw new Error('Set BOOTSTRAP_ADMIN_PHONE to a valid Iranian mobile number, BOOTSTRAP_ADMIN_NAME (1-120 characters), and BOOTSTRAP_ADMIN_PASSWORD (14-72 UTF-8 bytes).');
  }

  const exists = await query('SELECT id, role FROM users WHERE phone=$1', [phone]);
  if (exists.rowCount) {
    console.log(`Account already exists with role ${exists.rows[0].role}; no changes made.`);
    return;
  }

  const hash = await hashPassword(password);
  const result = await query(
    "INSERT INTO users(phone,email,password_hash,full_name,role) VALUES($1,NULL,$2,$3,'admin') RETURNING id,phone,role",
    [phone, hash, name],
  );
  console.log(`Bootstrap administrator created for ${result.rows[0].phone}. Remove BOOTSTRAP_ADMIN_PHONE and BOOTSTRAP_ADMIN_PASSWORD from the host now.`);
}

try {
  await main();
} finally {
  await closePool();
}
