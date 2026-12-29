-- Idempotent migration: create order_seq outside checkout transactions and advance
-- it past the highest existing ORD-YYYY-NNNN suffix so concurrent checkouts never collide.
CREATE SEQUENCE IF NOT EXISTS order_seq;

SELECT setval(
  'order_seq',
  COALESCE((SELECT MAX(substring(id from '[0-9]+$')::int) FROM orders), 0) + 1,
  false
);
