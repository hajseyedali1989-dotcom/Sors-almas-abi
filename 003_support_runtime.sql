-- Idempotent support schema completion for the ALMAS ABI reconstruction family.
-- Run after 001_runtime_settings_and_order_fees.sql and 002_payment_and_support_runtime.sql.
BEGIN;

CREATE TABLE IF NOT EXISTS support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  order_id uuid REFERENCES orders(id),
  subject text NOT NULL,
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'open',
  assigned_to uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES users(id),
  message text NOT NULL,
  internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tickets_user_updated_idx
  ON support_tickets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS tickets_assignee_updated_idx
  ON support_tickets(assigned_to, updated_at DESC);
CREATE INDEX IF NOT EXISTS tickets_order_idx
  ON support_tickets(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS messages_ticket_created_idx
  ON support_messages(ticket_id, created_at);

COMMIT;
