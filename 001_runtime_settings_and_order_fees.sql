BEGIN;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS delivery_fee numeric(14,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  ADD COLUMN IF NOT EXISTS commission_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (commission_percent >= 0 AND commission_percent <= 100),
  ADD COLUMN IF NOT EXISTS commission_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (commission_amount >= 0);

CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO app_settings(key,value) VALUES
 ('payment_card_number','""'::jsonb),
 ('payment_card_holder','""'::jsonb),
 ('payment_bank_name','""'::jsonb),
 ('payment_instructions','"پس از واریز، اطلاعات انتقال را در بخش سفارش‌ها ثبت کنید."'::jsonb),
 ('currency','"IRR"'::jsonb),
 ('courier_cancel_penalty','"100000"'::jsonb),
 ('default_delivery_fee','"0"'::jsonb),
 ('platform_commission_percent','"0"'::jsonb)
ON CONFLICT(key) DO NOTHING;

COMMIT;
