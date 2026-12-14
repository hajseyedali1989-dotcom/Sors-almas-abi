BEGIN;
-- Delegated administrators are provisioned only by the authenticated super-admin.
-- No account is promoted based on email or phone presence.
ALTER TABLE users ADD COLUMN IF NOT EXISTS username varchar(40);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique
  ON users (lower(username)) WHERE username IS NOT NULL;
COMMIT;
