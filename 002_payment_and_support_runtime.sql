-- Additive migration for an existing ALMAS ABI 1.1.1 reconstruction database.
-- Run only after confirming that the database matches that schema family.
BEGIN;

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support';

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'awaiting_transfer',
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'card_transfer',
  ADD COLUMN IF NOT EXISTS payment_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_reviewed_by uuid REFERENCES users(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_payment_status_check'
      AND conrelid = 'orders'::regclass
  ) THEN
    ALTER TABLE orders
      ADD CONSTRAINT orders_payment_status_check
      CHECK (payment_status IN ('awaiting_transfer','submitted','paid','rejected'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES users(id),
  sender_name text NOT NULL,
  tracking_code text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  transferred_at timestamptz NOT NULL,
  customer_note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  review_note text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_one_pending_per_order
  ON payment_submissions(order_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS payment_submissions_status_created_idx
  ON payment_submissions(status, created_at DESC);

COMMIT;
