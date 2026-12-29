import { describe, it, expect } from "vitest";
import {
  CheckoutConflictError,
  runCheckoutWithClient,
  type TxClient,
} from "@/db/checkout-tx";

function createFakePgClient(opts: {
  creditLimit: number;
  currentBalance: number;
  stock: Record<string, number>;
  seq?: number;
}) {
  const log: string[] = [];
  const stock = { ...opts.stock };
  let seq = opts.seq ?? 41;

  const client: TxClient = {
    async query(text: string, params: unknown[] = []) {
      const sql = text.replace(/\s+/g, " ").trim();
      log.push(sql);

      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") {
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes("FROM retailers WHERE id = $1 FOR UPDATE")) {
        return {
          rows: [
            {
              id: params[0],
              credit_limit: opts.creditLimit,
              current_balance: opts.currentBalance,
              credit_hold: false,
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.startsWith("UPDATE skus SET stock_cases")) {
        const qty = Number(params[0]);
        const skuId = String(params[1]);
        const avail = stock[skuId] ?? 0;
        if (avail < qty) return { rows: [], rowCount: 0 };
        stock[skuId] = avail - qty;
        return { rows: [{ id: skuId, stock_cases: stock[skuId] }], rowCount: 1 };
      }
      if (sql.includes("nextval('order_seq')")) {
        seq += 1;
        return { rows: [{ seq }], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
  };

  return { client, log, stock };
}

describe("runCheckoutWithClient (atomic Postgres checkout transaction)", () => {
  const baseMeta = {
    retailerId: "RET-0001",
    retailerName: "Sharma Kirana",
    route: "Beat A",
    placedBy: "u1",
    orderSource: "PORTAL_CATALOGUE" as const,
    subtotal: 1000,
    schemeDiscount: 0,
    taxableAmount: 1000,
    totalGst: 180,
    grandTotal: 1180,
    freeGoodsTally: [],
    occVersion: 1,
  };

  it("commits with FOR UPDATE lock, sorted SKU updates, and sequence-based ID", async () => {
    const { client, log, stock } = createFakePgClient({
      creditLimit: 5000,
      currentBalance: 1000,
      stock: { "SKU-A": 10, "SKU-B": 5 },
      seq: 7,
    });

    const res = await runCheckoutWithClient(client, {
      retailerId: "RET-0001",
      orderMeta: baseMeta,
      grandTotal: 1180,
      items: [
        {
          id: "i1",
          skuId: "SKU-B",
          skuName: "B",
          skuCode: "B",
          quantityCases: 2,
          freeCases: 0,
          unitDealerPrice: 500,
          discountPct: 0,
          discountAmount: 0,
          netLineAmount: 1000,
          gstRate: 18,
          gstAmount: 180,
          casesToDeduct: 2,
        },
        {
          id: "i2",
          skuId: "SKU-A",
          skuName: "A",
          skuCode: "A",
          quantityCases: 3,
          freeCases: 0,
          unitDealerPrice: 500,
          discountPct: 0,
          discountAmount: 0,
          netLineAmount: 1000,
          gstRate: 18,
          gstAmount: 180,
          casesToDeduct: 3,
        },
      ],
    });

    expect(res.orderId).toBe("ORD-2026-0008");
    expect(res.status).toBe("PLACED");
    expect(stock["SKU-A"]).toBe(7);
    expect(stock["SKU-B"]).toBe(3);
    expect(res.updatedSkus.map((s) => s.id)).toEqual(["SKU-A", "SKU-B"]);
    expect(log[0]).toBe("BEGIN");
    expect(log[log.length - 1]).toBe("COMMIT");
  });

  it("rolls back completely on insufficient stock (zero oversell)", async () => {
    const { client, log } = createFakePgClient({
      creditLimit: 50000,
      currentBalance: 0,
      stock: { "SKU-A": 1 },
    });

    await expect(
      runCheckoutWithClient(client, {
        retailerId: "RET-0001",
        orderMeta: baseMeta,
        grandTotal: 1180,
        items: [
          {
            id: "i1",
            skuId: "SKU-A",
            skuName: "Item A",
            skuCode: "A",
            quantityCases: 5,
            freeCases: 0,
            unitDealerPrice: 500,
            discountPct: 0,
            discountAmount: 0,
            netLineAmount: 1000,
            gstRate: 18,
            gstAmount: 180,
            casesToDeduct: 5,
          },
        ],
      })
    ).rejects.toThrow(CheckoutConflictError);

    expect(log).toContain("ROLLBACK");
    expect(log).not.toContain("COMMIT");
  });

  it("marks CREDIT_HOLD when projected balance exceeds credit limit under row lock", async () => {
    const { client } = createFakePgClient({
      creditLimit: 1000,
      currentBalance: 500,
      stock: { "SKU-A": 10 },
    });

    const res = await runCheckoutWithClient(client, {
      retailerId: "RET-0001",
      orderMeta: baseMeta,
      grandTotal: 1180,
      items: [
        {
          id: "i1",
          skuId: "SKU-A",
          skuName: "A",
          skuCode: "A",
          quantityCases: 1,
          freeCases: 0,
          unitDealerPrice: 500,
          discountPct: 0,
          discountAmount: 0,
          netLineAmount: 1000,
          gstRate: 18,
          gstAmount: 180,
          casesToDeduct: 1,
        },
      ],
    });

    expect(res.status).toBe("CREDIT_HOLD");
    expect(res.creditHoldReason).toMatch(/Credit limit exceeded/);
  });
});
