BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS users_single_super_admin_unique
  ON users (is_super_admin) WHERE is_super_admin=true;
COMMIT;
