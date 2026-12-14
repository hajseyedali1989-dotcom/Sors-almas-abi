import { query, closePool } from './db.js';
import { hashPassword } from './security.js';

const rawEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const name = (process.env.BOOTSTRAP_ADMIN_NAME || 'مدیر سامانه').trim();
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function main() {
  // One-time bootstrap. Remove the email and password variables after creation.
  if (!rawEmail && !password) {
    console.log('Bootstrap administrator skipped: no bootstrap credentials configured.');
    return;
  }
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!validEmail(email) || email.length > 254 || !password || password.length < 14 ||
      Buffer.byteLength(password, 'utf8') > 72 || !name || name.length > 120) {
    throw new Error('Set BOOTSTRAP_ADMIN_EMAIL to a valid email address, BOOTSTRAP_ADMIN_NAME (1-120 characters), and BOOTSTRAP_ADMIN_PASSWORD (14-72 UTF-8 bytes).');
  }

  const currentSuperAdmin = await query('SELECT id, email FROM users WHERE is_super_admin=true ORDER BY created_at LIMIT 1');
  if (currentSuperAdmin.rowCount) {
    if (String(currentSuperAdmin.rows[0].email || '').toLowerCase() !== email) {
      throw new Error('A main administrator already exists. Bootstrap cannot create a second main administrator.');
    }
    console.log('Super administrator account already exists; no changes made. Remove BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD from the host.');
    return;
  }

  const exists = await query('SELECT id, role, is_super_admin FROM users WHERE lower(email)=$1', [email]);
  if (exists.rowCount) {
    if (exists.rows[0].role !== 'admin' || exists.rows[0].is_super_admin !== true) {
      throw new Error('The bootstrap email already belongs to another account. Choose a dedicated email address that is not already registered.');
    }
    console.log('Super administrator account already exists; no changes made. Remove BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD from the host.');
    return;
  }

  const hash = await hashPassword(password);
  const result = await query(
    "INSERT INTO users(phone,email,password_hash,full_name,role,is_super_admin,admin_permissions) VALUES(NULL,$1,$2,$3,'admin',true,'[\"dashboard\",\"orders\",\"sellers\",\"support\",\"finance\",\"ads\",\"settings\",\"staff\"]'::jsonb) RETURNING id,email,role",
    [email, hash, name],
  );
  console.log(`Bootstrap administrator created for ${result.rows[0].email}. Remove BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD from the host now.`);
}

try {
  await main();
} finally {
  await closePool();
}
