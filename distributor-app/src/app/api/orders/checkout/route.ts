import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbStore, StoredOrder, StoredOrderItem } from "@/db/store";
import { syncSingleOrderToNeon, hydrateOrdersFromNeon } from "@/db/neon-sync";
import { getNeonSql, isNeonConfigured } from "@/db/neon";
import { CheckoutConflictError, executeCheckoutTransaction } from "@/db/checkout-tx";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/jwt";
import { calculateOrderSummary, InputLineItem } from "@/lib/schemes/engine";
import { broadcastStockUpdate } from "@/lib/catalogue/inventory-events";

const CheckoutItemSchema = z
  .object({
    skuId: z.string().min(1, "SKU ID required"),
    quantityCases: z.number().int().min(0).optional(),
    cases: z.number().int().min(0).optional(),
    quantityPacks: z.number().int().min(0).optional(),
    loosePacks: z.number().int().min(0).optional(),
    packs: z.number().int().min(0).optional(),
  })
  .transform((data) => ({
    skuId: data.skuId,
    quantityCases: data.quantityCases ?? data.cases ?? 0,
    quantityPacks: data.quantityPacks ?? data.loosePacks ?? data.packs ?? 0,
  }))
  .refine((data) => (data.quantityCases || 0) > 0 || (data.quantityPacks || 0) > 0, {
    message: "Each line item must contain at least 1 case or 1 loose packet",
  });

const CheckoutSchema = z
  .object({
    retailerId: z.string().optional(),
    items: z.array(CheckoutItemSchema).min(1, "Cart cannot be empty"),
    notes: z.string().optional(),
    mediaUrl: z.string().optional(),
    mediaType: z.enum(["image", "audio"]).optional(),
    orderSource: z.enum(["WHATSAPP_AI", "PORTAL_CATALOGUE", "SALESMAN_COUNTER"]).optional(),
    orderType: z.string().optional(),
  })
  .transform((data) => ({
    ...data,
    orderSource:
      data.orderSource ||
      (data.orderType === "PORTAL_CATALOGUE" || data.orderType === "WHATSAPP_AI" || data.orderType === "SALESMAN_COUNTER"
        ? (data.orderType as "PORTAL_CATALOGUE" | "WHATSAPP_AI" | "SALESMAN_COUNTER")
        : "PORTAL_CATALOGUE"),
  }));

export async function POST(request: NextRequest) {
  try {
    // 1. Verify Authentication & Role
    const cookie = request.cookies.get(SESSION_COOKIE_NAME);
    if (!cookie?.value) {
      return NextResponse.json(
        { success: false, error: "Authentication required to checkout" },
        { status: 401 }
      );
    }

    const session = await verifySessionToken(cookie.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentication required to checkout" },
        { status: 401 }
      );
    }

    // 2. Validate Payload
    const body = await request.json();
    const parseResult = CheckoutSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: parseResult.error.issues[0]?.message || "Invalid order payload",
        },
        { status: 400 }
      );
    }

    const { items: requestedItems, notes, mediaUrl, mediaType, orderSource, retailerId: requestedRetailerId } = parseResult.data;

    // 3. Determine Target Retailer by Role:
    // - Retailer role: strictly limited to their own assigned session.retailerId
    // - Desk Clerk or Salesman role: can book on behalf of any selected retailerId
    let targetRetailerId = session.retailerId;
    if (session.role === "desk" || session.role === "salesman") {
      targetRetailerId = requestedRetailerId || session.retailerId;
    }

    if (!targetRetailerId) {
      return NextResponse.json(
        { success: false, error: "A target retailer ID must be specified to book this order" },
        { status: 400 }
      );
    }

    let retailer = dbStore.getRetailerById(targetRetailerId);
    if (!retailer) {
      // Fallback: query Neon database if memory store desynced
      const sql = getNeonSql();
      if (sql) {
        try {
          const rows = (await sql`SELECT * FROM retailers WHERE id = ${targetRetailerId} LIMIT 1;`) as any[];
          if (rows && rows.length > 0) {
            const row = rows[0];
            retailer = dbStore.createRetailer({
              id: row.id,
              name: row.name,
              ownerName: row.owner_name || row.ownerName || row.name,
              phone: row.phone,
              address: row.address,
              route: row.route,
              creditLimit: Number(row.credit_limit || row.creditLimit || 50000),
              currentBalance: Number(row.current_balance || row.currentBalance || 0),
              creditHold: Boolean(row.credit_hold || row.creditHold),
            });
          }
        } catch {}
      }
    }

    if (!retailer) {
      return NextResponse.json(
        { success: false, error: `Retailer record '${targetRetailerId}' not found` },
        { status: 404 }
      );
    }

    // 3. Validate Stock & Prepare Pricing Engine Input (Rule [A9])
    const neonActive = isNeonConfigured();
    const engineInputs: InputLineItem[] = [];

    for (const req of requestedItems) {
      const sku = dbStore.getSkuById(req.skuId);
      if (!sku || !sku.active) {
        return NextResponse.json(
          { success: false, error: `SKU '${req.skuId}' is inactive or not found` },
          { status: 400 }
        );
      }

      const reqCases = req.quantityCases || 0;
      const reqPacks = req.quantityPacks || 0;
      const requiredEquivalentCases = reqCases + (reqPacks > 0 ? Math.ceil(reqPacks / sku.unitsPerCase) : 0);

      // When Postgres is configured, the atomic transaction is the authoritative stock check.
      if (!neonActive && sku.stockCases < requiredEquivalentCases) {
        return NextResponse.json(
          {
            success: false,
            error: `Insufficient stock for ${sku.name}. Available: ${sku.stockCases} cases, requested: ${reqCases} cases${reqPacks > 0 ? ` + ${reqPacks} loose packs` : ""}.`,
          },
          { status: 400 }
        );
      }

      engineInputs.push({
        skuId: sku.id,
        skuCode: sku.code,
        skuName: sku.name,
        orderedCases: reqCases,
        orderedPacks: reqPacks,
        dealerPrice: sku.dealerPrice,
        packPrice: sku.packPrice,
        unitsPerCase: sku.unitsPerCase,
        gstRate: sku.gstRate,
        schemeType: sku.schemeType,
        schemeDetail: sku.schemeDetail,
      });
    }

    // 4. Calculate Complete Commercial Invoice via Pure Scheme Engine
    const summary = calculateOrderSummary(engineInputs);

    // 5. Verify physical warehouse stock covers both ordered and free promotional cases
    // (In Postgres mode, enforced atomically inside executeCheckoutTransaction.)
    if (!neonActive) {
      for (const line of summary.lines) {
        const sku = dbStore.getSkuById(line.skuId)!;
        const totalPhysicalCases = line.totalDeliveredCases + (line.totalDeliveredPacks > 0 ? 1 : 0);
        if (sku.stockCases < totalPhysicalCases) {
          return NextResponse.json(
            {
              success: false,
              error: `Warehouse stock (${sku.stockCases} cases) cannot cover ordered cases (${line.orderedCases}) + loose packs (${line.orderedPacks}) + promotional free cases (${line.freeCases}) for ${sku.name}.`,
            },
            { status: 400 }
          );
        }
      }
    }

    // 6. Real PostgreSQL atomic transaction when Neon is configured (source of truth).
    // Never swallow DB failures or return 201 on a failed commit.
    const freeGoodsTally = summary.lines
      .filter((l) => l.freeCases > 0)
      .map((l) => ({
        skuId: l.skuId,
        skuName: l.skuName,
        freeCases: l.freeCases,
      }));

    const placedBy =
      session.role === "desk"
        ? `Sunil Clerk (Desk ${orderSource === "WHATSAPP_AI" ? "WhatsApp" : "Counter"})`
        : session.role === "salesman"
        ? `Rajesh Salesman (Counter Beat)`
        : session.name || session.userId;

    const resolvedSource =
      orderSource ||
      (session.role === "desk"
        ? "WHATSAPP_AI"
        : session.role === "salesman"
        ? "SALESMAN_COUNTER"
        : "PORTAL_CATALOGUE");

    const draftItems = summary.lines.map((l) => ({
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      skuId: l.skuId,
      skuName: l.skuName,
      skuCode: l.skuCode,
      quantityCases: l.orderedCases,
      quantityPacks: l.orderedPacks,
      freeCases: l.freeCases,
      unitDealerPrice: l.dealerPrice,
      unitPackPrice: l.packPrice,
      discountPct: l.discountAmount > 0 ? (l.discountAmount / l.grossAmount) * 100 : 0,
      discountAmount: l.discountAmount,
      netLineAmount: l.taxableAmount,
      gstRate: l.gstRate,
      gstAmount: l.totalGstAmount,
      casesToDeduct: l.totalDeliveredCases + (l.totalDeliveredPacks > 0 ? 1 : 0),
    }));

    const connStr =
      process.env.DATABASE_URL ||
      process.env.POSTGRES_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL_NON_POOLING;

    if (isNeonConfigured() && connStr) {
      let txRes;
      try {
        txRes = await executeCheckoutTransaction(connStr, {
          retailerId: retailer.id,
          grandTotal: summary.grandTotal,
          orderMeta: {
            retailerId: retailer.id,
            retailerName: retailer.name,
            route: retailer.route,
            placedBy,
            orderSource: resolvedSource,
            mediaUrl,
            mediaType,
            rawUtterance: notes,
            subtotal: summary.totalGrossAmount,
            schemeDiscount: summary.totalDiscountAmount,
            taxableAmount: summary.totalTaxableAmount,
            totalGst: summary.totalGstAmount,
            grandTotal: summary.grandTotal,
            freeGoodsTally,
            occVersion: 1,
          },
          items: draftItems,
        });
      } catch (err) {
        if (err instanceof CheckoutConflictError) {
          return NextResponse.json(
            { success: false, error: err.message },
            { status: err.statusCode }
          );
        }
        console.error("Postgres checkout transaction failed:", err);
        return NextResponse.json(
          { success: false, error: "Checkout transaction failed. No stock or balance was changed." },
          { status: 500 }
        );
      }

      // Mirror committed Postgres state into local cache & broadcast SSE
      const committedOrder: StoredOrder = {
        id: txRes.orderId,
        retailerId: retailer.id,
        retailerName: retailer.name,
        route: retailer.route,
        placedBy,
        orderSource: resolvedSource,
        mediaUrl,
        mediaType,
        rawUtterance: notes,
        creditHoldReason: txRes.creditHoldReason,
        status: txRes.status,
        subtotal: summary.totalGrossAmount,
        schemeDiscount: summary.totalDiscountAmount,
        taxableAmount: summary.totalTaxableAmount,
        totalGst: summary.totalGstAmount,
        grandTotal: summary.grandTotal,
        freeGoodsTally,
        occVersion: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const committedItems: StoredOrderItem[] = draftItems.map(({ casesToDeduct: _omit, ...rest }) => ({
        ...rest,
        orderId: txRes.orderId,
      }));
      for (const item of draftItems) {
        dbStore.deductSkuStock(item.skuId, item.casesToDeduct);
      }
      dbStore.createOrder(committedOrder, committedItems);
      broadcastStockUpdate();

      return NextResponse.json(
        {
          success: true,
          message:
            txRes.status === "CREDIT_HOLD"
              ? "Order placed with Credit Hold alert. Awaiting desk clearance."
              : "Order confirmed successfully! Scheduled for van dispatch.",
          orderId: txRes.orderId,
          order: {
            id: txRes.orderId,
            status: txRes.status,
            grandTotal: summary.grandTotal,
            totalDeliveredCases: summary.totalDeliveredCases,
            creditHold: txRes.status === "CREDIT_HOLD",
            taxableAmount: summary.totalTaxableAmount,
            cgst: summary.totalCgstAmount,
            sgst: summary.totalSgstAmount,
          },
          status: txRes.status,
          grandTotal: summary.grandTotal,
          totalDeliveredCases: summary.totalDeliveredCases,
          creditHold: txRes.status === "CREDIT_HOLD",
          projectedBalance: txRes.projectedBalance,
          creditLimit: txRes.creditLimit,
          updatedSkus: txRes.updatedSkus,
          redirectUrl: `/orders?placed=${txRes.orderId}`,
        },
        { status: 201 }
      );
    }

    // 7. In-memory fallback (local dev / unit tests with no DATABASE_URL)
    const projectedBalance = retailer.currentBalance + summary.grandTotal;
    const creditExceeded = projectedBalance > retailer.creditLimit;
    const creditHoldReason = creditExceeded
      ? `Credit limit exceeded: projected balance ₹${projectedBalance.toLocaleString("en-IN")} exceeds limit ₹${retailer.creditLimit.toLocaleString("en-IN")}`
      : undefined;
    const initialStatus: StoredOrder["status"] = creditExceeded ? "CREDIT_HOLD" : "PLACED";

    // Deduct Warehouse Stock Atomically (in-memory)
    for (const line of summary.lines) {
      const casesToDeduct = line.totalDeliveredCases + (line.totalDeliveredPacks > 0 ? 1 : 0);
      dbStore.deductSkuStock(line.skuId, casesToDeduct);
    }
    broadcastStockUpdate();

    // Generate Order Record
    await hydrateOrdersFromNeon();
    const allExistingOrders = dbStore.getAllOrders();
    let maxSeq = allExistingOrders.length;
    for (const o of allExistingOrders) {
      const match = o.order.id.match(/ORD-2026-(\d+)/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxSeq) maxSeq = num;
      }
    }
    const orderSeq = String(maxSeq + 1).padStart(4, "0");
    const orderId = `ORD-2026-${orderSeq}`;

    const orderRecord: StoredOrder = {
      id: orderId,
      retailerId: retailer.id,
      retailerName: retailer.name,
      route: retailer.route,
      placedBy:
        session.role === "desk"
          ? `Sunil Clerk (Desk ${orderSource === "WHATSAPP_AI" ? "WhatsApp" : "Counter"})`
          : session.role === "salesman"
          ? `Rajesh Salesman (Counter Beat)`
          : session.name || session.userId,
      orderSource:
        orderSource ||
        (session.role === "desk"
          ? "WHATSAPP_AI"
          : session.role === "salesman"
          ? "SALESMAN_COUNTER"
          : "PORTAL_CATALOGUE"),
      mediaUrl,
      mediaType,
      rawUtterance: notes,
      creditHoldReason: initialStatus === "CREDIT_HOLD" ? creditHoldReason : undefined,
      status: initialStatus,
      subtotal: summary.totalGrossAmount,
      schemeDiscount: summary.totalDiscountAmount,
      taxableAmount: summary.totalTaxableAmount,
      totalGst: summary.totalGstAmount,
      grandTotal: summary.grandTotal,
      freeGoodsTally,
      occVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const orderItemRecords: StoredOrderItem[] = summary.lines.map((l) => ({
      id: `item_${crypto.randomUUID().slice(0, 8)}`,
      orderId,
      skuId: l.skuId,
      skuName: l.skuName,
      skuCode: l.skuCode,
      quantityCases: l.orderedCases,
      quantityPacks: l.orderedPacks,
      freeCases: l.freeCases,
      unitDealerPrice: l.dealerPrice,
      unitPackPrice: l.packPrice,
      discountPct: l.discountAmount > 0 ? (l.discountAmount / l.grossAmount) * 100 : 0,
      discountAmount: l.discountAmount,
      netLineAmount: l.taxableAmount,
      gstRate: l.gstRate,
      gstAmount: l.totalGstAmount,
    }));

    // 9. Persist Order and update Retailer ledger
    dbStore.createOrder(orderRecord, orderItemRecords);

    // Sync to Neon PostgreSQL
    try {
      await syncSingleOrderToNeon(orderRecord, orderItemRecords);
    } catch (err) {
      console.warn("Neon order sync warning:", err);
    }

    const updatedSkus = summary.lines.map((l) => {
      const sku = dbStore.getSkuById(l.skuId);
      return {
        id: l.skuId,
        stockCases: sku ? sku.stockCases : 0,
      };
    });

    return NextResponse.json(
      {
        success: true,
        message:
          initialStatus === "CREDIT_HOLD"
            ? "Order placed with Credit Hold alert. Awaiting desk clearance."
            : "Order confirmed successfully! Scheduled for van dispatch.",
        orderId,
        order: {
          id: orderId,
          status: initialStatus,
          grandTotal: summary.grandTotal,
          totalDeliveredCases: summary.totalDeliveredCases,
          creditHold: creditExceeded,
          taxableAmount: summary.totalTaxableAmount,
          cgst: summary.totalCgstAmount,
          sgst: summary.totalSgstAmount,
        },
        status: initialStatus,
        grandTotal: summary.grandTotal,
        totalDeliveredCases: summary.totalDeliveredCases,
        creditHold: creditExceeded,
        projectedBalance,
        creditLimit: retailer.creditLimit,
        updatedSkus,
        redirectUrl: `/orders?placed=${orderId}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Order checkout error:", err);
    return NextResponse.json(
      { success: false, error: "Internal server error during order checkout." },
      { status: 500 }
    );
  }
}
