#!/usr/bin/env bash
set -euo pipefail

: "${PG_URL:?PG_URL must be set (e.g. postgres://postgres:postgres@127.0.0.1:5432/isolabs_test)}"

echo "=== 1. Create minimal schema matching drizzle/schema.ts ==="
psql "$PG_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS retailers (
  id varchar(36) PRIMARY KEY,
  name text NOT NULL,
  owner_name text NOT NULL,
  phone varchar(15) NOT NULL UNIQUE,
  address text NOT NULL,
  route text NOT NULL,
  credit_limit numeric(12,2) NOT NULL DEFAULT 50000.00,
  current_balance numeric(12,2) NOT NULL DEFAULT 0.00,
  credit_hold boolean NOT NULL DEFAULT false,
  last_order_at timestamp,
  created_at timestamp NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skus (
  id varchar(36) PRIMARY KEY,
  code varchar(50) NOT NULL UNIQUE,
  name text NOT NULL,
  brand text NOT NULL,
  category text NOT NULL,
  pack_size text NOT NULL,
  units_per_case integer NOT NULL,
  dealer_price numeric(10,2) NOT NULL,
  pack_price numeric(10,2) NOT NULL DEFAULT 0.00,
  stock_cases integer NOT NULL DEFAULT 0,
  hsn_code varchar(20) NOT NULL,
  gst_rate numeric(5,2) NOT NULL DEFAULT 18.00,
  scheme_type text NOT NULL DEFAULT 'NONE',
  active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id varchar(36) PRIMARY KEY,
  retailer_id varchar(36) NOT NULL,
  placed_by varchar(36) NOT NULL,
  status text NOT NULL DEFAULT 'PLACED',
  subtotal numeric(12,2) NOT NULL,
  scheme_discount numeric(12,2) NOT NULL DEFAULT 0.00,
  taxable_amount numeric(12,2) NOT NULL,
  total_gst numeric(12,2) NOT NULL,
  grand_total numeric(12,2) NOT NULL,
  free_goods_tally jsonb,
  occ_version integer NOT NULL DEFAULT 1,
  created_at timestamp NOT NULL DEFAULT NOW(),
  updated_at timestamp NOT NULL DEFAULT NOW()
);

INSERT INTO retailers (id, name, owner_name, phone, address, route, credit_limit, current_balance)
VALUES ('RET-0001', 'Test Kirana', 'Owner', '9826000001', 'Addr', 'Route 1', 100000.00, 0.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO skus (id, code, name, brand, category, pack_size, units_per_case, dealer_price, stock_cases, hsn_code)
VALUES ('SKU-TEST', 'TST-1', 'Test SKU', 'Brand', 'Cat', '100g', 24, 100.00, 3, '1905')
ON CONFLICT (id) DO NOTHING;

-- Seed existing orders 0001..0003 to reproduce the sequence-collision regression
INSERT INTO orders (id, retailer_id, placed_by, status, subtotal, taxable_amount, total_gst, grand_total)
VALUES
  ('ORD-2026-0001', 'RET-0001', 'u1', 'PLACED', 100, 100, 18, 118),
  ('ORD-2026-0002', 'RET-0001', 'u1', 'PLACED', 100, 100, 18, 118),
  ('ORD-2026-0003', 'RET-0001', 'u1', 'PLACED', 100, 100, 18, 118)
ON CONFLICT (id) DO NOTHING;
SQL

echo "=== 2. Apply order_seq migration (must advance past 0003) ==="
psql "$PG_URL" -v ON_ERROR_STOP=1 -f drizzle/0001_order_seq.sql

echo "=== 3. Fire 5 concurrent atomic checkouts against stock_cases=3 ==="
pids=()
for i in 1 2 3 4 5; do
  (
    psql "$PG_URL" -v ON_ERROR_STOP=1 <<'SQL' >/dev/null 2>&1 || exit 1
BEGIN;
SELECT id FROM retailers WHERE id = 'RET-0001' FOR UPDATE;
WITH dec AS (
  UPDATE skus
  SET stock_cases = stock_cases - 1
  WHERE id = 'SKU-TEST' AND active = true AND stock_cases >= 1
  RETURNING id
), ins AS (
  INSERT INTO orders (id, retailer_id, placed_by, status, subtotal, taxable_amount, total_gst, grand_total)
  SELECT 'ORD-2026-' || lpad(nextval('order_seq')::text, 4, '0'), 'RET-0001', 'u1', 'PLACED', 100, 100, 18, 118
  FROM dec
  RETURNING id
)
UPDATE retailers
SET current_balance = current_balance + 118
WHERE id = 'RET-0001' AND EXISTS (SELECT 1 FROM ins);
COMMIT;
SQL
  ) &
  pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid"; done

echo "=== 4. Assert exactly 6 total orders (3 seeded + 3 succeeded), 0 stock, 354.00 balance ==="
ORDER_CNT=$(psql "$PG_URL" -tAc "SELECT COUNT(*) FROM orders;")
STOCK_LEFT=$(psql "$PG_URL" -tAc "SELECT stock_cases FROM skus WHERE id = 'SKU-TEST';")
BALANCE=$(psql "$PG_URL" -tAc "SELECT current_balance FROM retailers WHERE id = 'RET-0001';")
echo "ORDER_CNT=$ORDER_CNT STOCK_LEFT=$STOCK_LEFT BALANCE=$BALANCE"
test "$ORDER_CNT" -eq 6
test "$STOCK_LEFT" -eq 0
test "$BALANCE" = "354.00"
echo "PG_CONCURRENCY_INTEGRATION_OK"
