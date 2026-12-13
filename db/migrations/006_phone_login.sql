BEGIN;
-- Add phone-based sign-in while retaining legacy email data.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique_idx ON users(phone) WHERE phone IS NOT NULL;
COMMIT;
