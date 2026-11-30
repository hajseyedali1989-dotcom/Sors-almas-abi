-- Manual card-transfer refunds for canceled, already-paid orders.
-- Additive and idempotent; run after migrations 001-003.
BEGIN;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'not_required',
  ADD COLUMN IF NOT EXISTS refund_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded_by uuid REFERENCES users(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'orders_refund_status_check'
      AND conrelid = 'orders'::regclass
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_refund_status_check
      CHECK (refund_status IN ('not_required','pending','refunded'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS orders_refund_pending_idx
  ON orders(updated_at DESC) WHERE refund_status = 'pending';

COMMIT;
