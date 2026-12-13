BEGIN;

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS business_type text NOT NULL DEFAULT 'restaurant';

DO $$
BEGIN
  ALTER TABLE businesses
    ADD CONSTRAINT businesses_business_type_check
    CHECK (business_type IN ('restaurant', 'store'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS businesses_type_status_idx
  ON businesses (business_type, status, created_at DESC);

COMMIT;
