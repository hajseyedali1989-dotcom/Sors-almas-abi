BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_permissions jsonb NOT NULL DEFAULT '[]'::jsonb;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='users_admin_permissions_array_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_admin_permissions_array_check CHECK (jsonb_typeof(admin_permissions)='array');
  END IF;
END $$;
UPDATE users
SET is_super_admin=true,
    admin_permissions='["dashboard","orders","sellers","support","finance","ads","settings","staff"]'::jsonb
WHERE role='admin' AND email IS NOT NULL AND phone IS NULL;
UPDATE users
SET admin_permissions='["dashboard","orders","sellers","support","finance","ads","settings","staff"]'::jsonb
WHERE role='admin' AND is_super_admin=false AND admin_permissions='[]'::jsonb;
COMMIT;
