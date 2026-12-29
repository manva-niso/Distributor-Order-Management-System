# IsoLabs Distributor OMS — Architecture & Trade-Offs

A concise, two-page architecture overview of the B2B wholesale FMCG ordering platform (replacing the legacy 42 KB draft TDD).

- **Live App:** https://distributor-order-management-system.vercel.app/login
- **Evaluation Dashboard:** https://manva-niso.github.io/Distributor-Order-Management-System/
- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Neon PostgreSQL, `@neondatabase/serverless`, Drizzle ORM, Gemini API, Vitest.

---

## 1. System Overview & Key Trade-Offs

| Decision | Choice | Why | Known Trade-Off / Limit |
| :--- | :--- | :--- | :--- |
| **App Shape** | Next.js monolith | Shared TS types and single Vercel deploy across UI + API routes | `desk/page.tsx` reduced from `1,980 → 951` lines across 9 extracted components (`StatsHeader`, `OrdersTable`, `TallyBatchBar`, `CatalogueTab`, `VanManifestTab`, `DormantTab`, `CreditHoldModal`, `CleanSlateModal`, `WhatsappNudgeModal`) |
| **Checkout** | Interactive Postgres tx (`src/db/checkout-tx.ts`) | `SELECT ... FOR UPDATE` on `retailers`, deadlock-safe sorted conditional `UPDATE skus ... WHERE stock_cases >= $1`, sequence-backed `order_seq` | Requires `Pool` (WebSocket) driver rather than HTTP-only `neon()`; legacy `dbStore` fallback still exists when `DATABASE_URL` is unset |
| **Auth** | Fail-closed HS256 JWT (`jose`) + Mobile OTP | Production throws if `JWT_SECRET` is unset/short; `devOtp` is never returned unless `DEMO_MODE=true`; unknown phones rejected (no auto-link to `RET-0001`) | In-memory IP rate limiter (`30 req/60s`) resets on cold start (would move to Redis at multi-instance scale) |
| **API Guard** | Deny-by-default `src/middleware.ts` + handler `requireDesk()` | `401` unauthenticated, `403` non-desk on `/api/desk`, `/api/setup`, `/api/tally`, `/api/auth/force-logout` | Defense-in-depth adds one cookie decode per request |
| **AI Order Parser** | 5-tier hybrid cascade (rules → RRF → logistic scorer → constrained Gemini → guardrails) | Zero LLM cost for common orders; `"Ask, Never Guess"` on ambiguous units (`dabba`) or out-of-catalog items | **100% auto-confirm precision** covers **119/444** queries (**~27% coverage**, largely synthetic). Single source of truth in `engine/src/ai/` imported via `@isolabs/order-engine/*` alias |
| **Pricing Math** | Integer paise | Avoids floating-point rounding drift in Buy-X-Get-Y, slabs, and 50/50 CGST/SGST splits | — |

---

## 2. Core Data Flow (Checkout)

1. `POST /api/orders/checkout` validates session cookie + Zod payload.
2. Pricing engine calculates gross, scheme discounts, taxable amount, CGST/SGST, and free promotional cases.
3. Inside `executeCheckoutTransaction()` (`BEGIN ... COMMIT`):
   - `SELECT ... FROM retailers WHERE id = $1 FOR UPDATE` serializes concurrent credit checks.
   - SKUs are updated in sorted `skuId` order (deadlock-safe) via conditional `UPDATE skus SET stock_cases = stock_cases - $1 WHERE stock_cases >= $1`.
   - Order ID comes from `nextval('order_seq')` (created & seeded outside the transaction in `drizzle/0001_order_seq.sql`).
   - Inserts `orders` + `order_items`, updates `retailers.current_balance`, commits — or rolls back completely on any error.
4. Verified in CI against a **real `postgres:16` service container** (`.github/workflows/ci.yml` + `scripts/verify-pg-checkout.sh`): seeds `ORD-2026-0001..0003`, applies `0001_order_seq.sql`, fires 5 concurrent checkouts against `stock_cases=3`, asserts **6 total orders**, **0 stock left**, and **`354.00` balance**.

---

## 3. Real-World Failure Modes Caught & Fixed

- **Open `/api/*` + public JWT secret fallback** → Closed via deny-by-default middleware, `requireDesk()` in 14 routes, and fail-closed `JWT_SECRET` (`f452822`).
- **`devOtp` leaked when `SMS_API_KEY` unset** → Gated strictly behind `DEMO_MODE === "true"` (`a01e3d8`).
- **`order_seq` created inside tx rolled back on collision** → Moved to `drizzle/0001_order_seq.sql` with `setval` past `MAX` and executed live on Neon (`34d5e08`).
- **Registered shops missing in Postgres** → Persisted in `POST /api/auth/register` (`34d5e08`).

---

## 4. Verification

- **Unit & Integration:** `npm run test:all` (**269/269** passing: 201 app + 68 engine)
- **Typecheck, Lint & Build:** `npx tsc --noEmit` (`0`), `npm run lint` (`0` errors, hard CI gate), `npm run build` (Next.js Turbopack, 35/35 pages)
- **Postgres 16 Concurrency:** `scripts/verify-pg-checkout.sh` (runs in CI)
