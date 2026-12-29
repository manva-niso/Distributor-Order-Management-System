import { Pool } from "@neondatabase/serverless";
import type { StoredOrder, StoredOrderItem } from "@/db/store";

export interface TxClient {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}

export class CheckoutConflictError extends Error {
  constructor(message: string, public readonly statusCode: number = 409) {
    super(message);
    this.name = "CheckoutConflictError";
  }
}

export interface CheckoutTxInput {
  retailerId: string;
  orderMeta: Omit<StoredOrder, "id" | "status" | "creditHoldReason" | "createdAt" | "updatedAt">;
  items: Array<Omit<StoredOrderItem, "orderId"> & { casesToDeduct: number }>;
  grandTotal: number;
}

export interface CheckoutTxResult {
  orderId: string;
  status: StoredOrder["status"];
  creditHoldReason?: string;
  projectedBalance: number;
  creditLimit: number;
  updatedSkus: Array<{ id: string; stockCases: number }>;
}

/**
 * Executes order checkout atomically inside a single PostgreSQL transaction:
 *  1. Locks the retailer row (`SELECT ... FOR UPDATE`) to serialize credit checks.
 *  2. Allocates a collision-free order ID from a DB sequence (`order_seq`).
 *  3. Conditionally decrements SKU stock in deterministic sorted order (deadlock-safe).
 *  4. Inserts `orders` + `order_items` and increments `retailers.current_balance`.
 * Any failure triggers a full `ROLLBACK` — zero oversell, zero partial writes.
 */
export async function runCheckoutWithClient(
  client: TxClient,
  input: CheckoutTxInput
): Promise<CheckoutTxResult> {
  await client.query("BEGIN");
  try {
    // 1. Lock retailer row for serialized credit evaluation
    const retRes = await client.query(
      `SELECT id, credit_limit, current_balance, credit_hold FROM retailers WHERE id = $1 FOR UPDATE;`,
      [input.retailerId]
    );
    if (retRes.rows.length === 0) {
      throw new CheckoutConflictError(`Retailer '${input.retailerId}' not found`, 404);
    }
    const retRow = retRes.rows[0];
    const creditLimit = Number(retRow.credit_limit ?? 0);
    const currentBalance = Number(retRow.current_balance ?? 0);
    const projectedBalance = currentBalance + input.grandTotal;
    const creditExceeded = projectedBalance > creditLimit;
    const status: StoredOrder["status"] = creditExceeded ? "CREDIT_HOLD" : "PLACED";
    const creditHoldReason = creditExceeded
      ? `Credit limit exceeded: projected balance ₹${projectedBalance.toLocaleString("en-IN")} exceeds limit ₹${creditLimit.toLocaleString("en-IN")}`
      : undefined;

    // 2. Conditional stock decrement in sorted SKU order (prevents deadlocks & oversell)
    const sortedItems = [...input.items].sort((a, b) => a.skuId.localeCompare(b.skuId));
    const updatedSkus: Array<{ id: string; stockCases: number }> = [];
    for (const item of sortedItems) {
      const stockRes = await client.query(
        `UPDATE skus
         SET stock_cases = stock_cases - $1
         WHERE id = $2 AND active = true AND stock_cases >= $1
         RETURNING id, stock_cases;`,
        [item.casesToDeduct, item.skuId]
      );
      if (!stockRes.rowCount || stockRes.rows.length === 0) {
        throw new CheckoutConflictError(
          `Insufficient stock for ${item.skuName || item.skuId} (requested ${item.casesToDeduct} cases).`,
          409
        );
      }
      updatedSkus.push({
        id: String(stockRes.rows[0].id),
        stockCases: Number(stockRes.rows[0].stock_cases),
      });
    }

    // 3. Collision-free sequence-backed order ID
    await client.query(`CREATE SEQUENCE IF NOT EXISTS order_seq START 1;`);
    const seqRes = await client.query(`SELECT nextval('order_seq') AS seq;`);
    const seqNum = Number(seqRes.rows[0]?.seq ?? 1);
    const orderId = `ORD-2026-${String(seqNum).padStart(4, "0")}`;

    // 4. Insert order header
    await client.query(
      `INSERT INTO orders (
         id, retailer_id, placed_by, status, subtotal, scheme_discount,
         taxable_amount, total_gst, grand_total, free_goods_tally, occ_version,
         created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,1,NOW(),NOW());`,
      [
        orderId,
        input.retailerId,
        input.orderMeta.placedBy,
        status,
        input.orderMeta.subtotal.toFixed(2),
        input.orderMeta.schemeDiscount.toFixed(2),
        input.orderMeta.taxableAmount.toFixed(2),
        input.orderMeta.totalGst.toFixed(2),
        input.grandTotal.toFixed(2),
        JSON.stringify(input.orderMeta.freeGoodsTally ?? []),
      ]
    );

    // 5. Insert order line items
    for (const item of input.items) {
      await client.query(
        `INSERT INTO order_items (
           id, order_id, sku_id, sku_name, sku_code, quantity_cases, quantity_packs,
           free_cases, unit_dealer_price, unit_pack_price, discount_pct, discount_amount,
           net_line_amount, gst_rate, gst_amount
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15);`,
        [
          item.id,
          orderId,
          item.skuId,
          item.skuName,
          item.skuCode,
          item.quantityCases,
          item.quantityPacks ?? 0,
          item.freeCases,
          item.unitDealerPrice.toFixed(2),
          (item.unitPackPrice ?? 0).toFixed(2),
          item.discountPct.toFixed(2),
          item.discountAmount.toFixed(2),
          item.netLineAmount.toFixed(2),
          item.gstRate.toFixed(2),
          item.gstAmount.toFixed(2),
        ]
      );
    }

    // 6. Update retailer balance ledger
    await client.query(
      `UPDATE retailers
       SET current_balance = current_balance + $1, last_order_at = NOW()
       WHERE id = $2;`,
      [input.grandTotal.toFixed(2), input.retailerId]
    );

    await client.query("COMMIT");
    return {
      orderId,
      status,
      creditHoldReason,
      projectedBalance,
      creditLimit,
      updatedSkus,
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  }
}

export async function executeCheckoutTransaction(
  connectionString: string,
  input: CheckoutTxInput
): Promise<CheckoutTxResult> {
  const pool = new Pool({ connectionString });
  const client = await pool.connect();
  try {
    return await runCheckoutWithClient(client as unknown as TxClient, input);
  } finally {
    client.release();
    await pool.end().catch(() => {});
  }
}
