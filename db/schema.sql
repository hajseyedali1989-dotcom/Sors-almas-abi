CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('admin','support','customer','restaurant','courier'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support';
CREATE TABLE IF NOT EXISTS users(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),phone text UNIQUE,email text UNIQUE,password_hash text NOT NULL,full_name text NOT NULL,role user_role NOT NULL DEFAULT 'customer',is_active boolean NOT NULL DEFAULT true,token_version integer NOT NULL DEFAULT 0 CHECK(token_version>=0),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS businesses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES users(id),business_type text NOT NULL DEFAULT 'restaurant' CHECK(business_type IN ('restaurant','store')),name text NOT NULL,description text NOT NULL DEFAULT '',address text NOT NULL,phone text NOT NULL DEFAULT '',status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected','suspended')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS menu_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,name text NOT NULL,description text NOT NULL DEFAULT '',price numeric(14,2) NOT NULL CHECK(price>=0),available boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid NOT NULL REFERENCES users(id),business_id uuid NOT NULL REFERENCES businesses(id),courier_id uuid REFERENCES users(id),status text NOT NULL DEFAULT 'placed',total_amount numeric(14,2) NOT NULL CHECK(total_amount>=0),delivery_address text NOT NULL,cancelled_by uuid REFERENCES users(id),cancel_reason text NOT NULL DEFAULT '',courier_cancel_penalty_applied boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'awaiting_transfer' CHECK(payment_status IN ('awaiting_transfer','submitted','paid','rejected'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'card_transfer';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reviewed_at timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reviewed_by uuid REFERENCES users(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'not_required';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_note text NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_at timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refunded_by uuid REFERENCES users(id);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='orders_refund_status_check' AND conrelid='orders'::regclass) THEN ALTER TABLE orders ADD CONSTRAINT orders_refund_status_check CHECK (refund_status IN ('not_required','pending','refunded')); END IF; END $$;
CREATE INDEX IF NOT EXISTS orders_refund_pending_idx ON orders(updated_at DESC) WHERE refund_status='pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee numeric(14,2) NOT NULL DEFAULT 0 CHECK(delivery_fee>=0);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK(commission_percent>=0 AND commission_percent<=100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS commission_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK(commission_amount>=0);
CREATE TABLE IF NOT EXISTS payment_submissions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,customer_id uuid NOT NULL REFERENCES users(id),sender_name text NOT NULL,tracking_code text NOT NULL,amount numeric(14,2) NOT NULL CHECK(amount>0),transferred_at timestamptz NOT NULL,customer_note text NOT NULL DEFAULT '',status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),review_note text NOT NULL DEFAULT '',reviewed_by uuid REFERENCES users(id),reviewed_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS payment_one_pending_per_order ON payment_submissions(order_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS payment_submissions_status_created_idx ON payment_submissions(status,created_at DESC);
CREATE TABLE IF NOT EXISTS order_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,menu_item_id uuid REFERENCES menu_items(id),item_name text NOT NULL,unit_price numeric(14,2) NOT NULL CHECK(unit_price>=0),quantity integer NOT NULL CHECK(quantity>0));
CREATE TABLE IF NOT EXISTS courier_penalties(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),courier_id uuid NOT NULL REFERENCES users(id),order_id uuid NOT NULL UNIQUE REFERENCES orders(id),amount numeric(14,2) NOT NULL CHECK(amount>=0),reason text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS courier_locations(id bigserial PRIMARY KEY,courier_id uuid NOT NULL REFERENCES users(id),latitude numeric(10,7) NOT NULL,longitude numeric(10,7) NOT NULL,recorded_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS courier_locations_latest_idx ON courier_locations(courier_id,recorded_at DESC);
CREATE TABLE IF NOT EXISTS ads(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES users(id),title text NOT NULL,body text NOT NULL,target_url text,status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),moderated_by uuid REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS support_tickets(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),order_id uuid REFERENCES orders(id),subject text NOT NULL,priority text NOT NULL DEFAULT 'normal',status text NOT NULL DEFAULT 'open',assigned_to uuid REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS support_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,sender_id uuid NOT NULL REFERENCES users(id),message text NOT NULL,internal boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS audit_logs(id bigserial PRIMARY KEY,actor_id uuid REFERENCES users(id),action text NOT NULL,entity text NOT NULL,entity_id text,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS orders_customer_created_idx ON orders(customer_id,created_at DESC);
CREATE INDEX IF NOT EXISTS orders_business_created_idx ON orders(business_id,created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_user_updated_idx ON support_tickets(user_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS messages_ticket_created_idx ON support_messages(ticket_id,created_at);

CREATE INDEX IF NOT EXISTS businesses_owner_created_idx ON businesses(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS businesses_status_created_idx ON businesses(status,created_at DESC);
CREATE INDEX IF NOT EXISTS businesses_type_status_idx ON businesses(business_type,status,created_at DESC);
CREATE INDEX IF NOT EXISTS menu_business_available_idx ON menu_items(business_id,available);
CREATE INDEX IF NOT EXISTS ads_status_created_idx ON ads(status,created_at DESC);
CREATE INDEX IF NOT EXISTS orders_courier_created_idx ON orders(courier_id,created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_order_idx ON support_tickets(order_id) WHERE order_id IS NOT NULL;


-- Runtime settings are editable by administrators; secrets are never stored here.
CREATE TABLE IF NOT EXISTS app_settings(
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
 ('courier_cancel_penalty','100000'::jsonb),
 ('default_delivery_fee','0'::jsonb),
 ('platform_commission_percent','0'::jsonb)
ON CONFLICT(key) DO NOTHING;
