# B2B Distributor Order Management System (IsoLabs)

**IsoLabs Distributor Order Management System** is a wholesale FMCG ordering, vernacular AI parsing, and ERP export platform built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Drizzle ORM**, **Neon PostgreSQL**, **AWS S3**, **Gemini API**, and **Vitest**.

- **Live Production App (Vercel):** [https://distributor-order-management-system.vercel.app/login](https://distributor-order-management-system.vercel.app/login)
- **Analytics & ML Evaluation Dashboard (GitHub Pages):** [https://manva-niso.github.io/Distributor-Order-Management-System/](https://manva-niso.github.io/Distributor-Order-Management-System/)
- **Architecture & Trade-Offs (2-page summary):** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **Full Historical TDD (archived):** [`docs/archive/tdd_2_full_draft.md`](docs/archive/tdd_2_full_draft.md)

## Headline Metrics & Verified Security

- **269 / 269** unit & integration tests passing (`distributor-app`: 201 incl. `checkout-tx.test.ts` + `api-security.test.ts`; `engine`: 68)
- **Real PostgreSQL 16 concurrency CI job** (`.github/workflows/ci.yml` + `scripts/verify-pg-checkout.sh`): seeds `ORD-2026-0001..0003`, applies `drizzle/0001_order_seq.sql`, fires 5 concurrent checkouts against `stock_cases=3`, asserts **6 total orders**, **0 stock left (zero oversell)**, and **`354.00` balance**
- **Security hardening:** Deny-by-default `/api/*` auth (`middleware.ts`, `401`/`403`), `requireDesk()` guards across all 14 sensitive routes, fail-closed `JWT_SECRET` in production, `DEMO_MODE`-only OTP (`devOtp` never returned in prod; unknown phones rejected rather than auto-linked to `RET-0001`), sliding-window IP rate limiter (`30 req/60s`), and HTTP security headers
- **444-query benchmark:** `100%` auto-confirm precision on **119/444** auto-confirmed queries (**~27% coverage**, largely synthetic; `96.9%` 95% Wilson LCB) · `0.00048 ms` calibrated logistic scorer
- **40 / 40** E2E vernacular parser & safety verification cases · **`98.56%`** camera slip payload reduction (`8.2 MB` → `118 KB`)

> **Architecture & hygiene:** Parser unified into `engine/src/ai/` via `@isolabs/order-engine/*` alias (`-1,108` duplicated lines), `desk/page.tsx` reduced from `1,980 → 951` lines across 9 components, `tdd_2.md` archived to `docs/archive/`, and `npm run build` enforced in CI (`turbopack.root` + `experimental.externalDir`).

## Architecture Highlights

- **5-Tier Vernacular Order Parsing Pipeline (`engine/`)**:
  - **Tier 0:** In-memory shop nickname alias matching (`0 ms`).
  - **Tier 1:** Devanagari numeral normalization (`०-९`), unit extraction (`peti`, `dabba`), and fractional-case detection.
  - **Tier 2:** Tri-vector candidate retrieval (3-char n-grams, keyword tokens, phonetic Metaphone) with deterministic pack-size grounding.
  - **Tier 3:** 12-feature Platt-calibrated logistic regression scorer (`0.75` single SKU / `0.945` multi-pack thresholds) and `>3x` median quantity typo flags.
  - **Tier 4:** Zero-temperature Gemini AI chooser constrained to catalog candidates for colloquial phrases.
  - **Tier 5:** Deterministic TypeScript business guardrails blocking ambiguous units, broken cases, and out-of-catalog items.
- **FMCG Trade Knowledge Graph & ERP Export**: 12 semantic trade categories, Buy-10-Get-1 schemes, 3% slab discounts, split-screen clerk verification, van manifests, and Tally Prime XML export.

## Data & Flow Diagrams

### 5-Tier Order Parsing Flow

```mermaid
flowchart TD
  Msg["Hindi / Hinglish / WhatsApp Order"] --> T0["Tier 0: Alias Lookup (0 ms)"]
  T0 --> T1["Tier 1: Devanagari & Unit Normalization"]
  T1 --> KG{"Knowledge Graph\nIn-Catalog?"}
  KG -- "No (0 ms)" --> Reject["Reject UNKNOWN_SKU\n(0 LLM cost)"]
  KG -- "Yes" --> T2["Tier 2: Tri-Vector Retrieval\n(3-gram + token + Metaphone)"]
  T2 --> T3["Tier 3: Calibrated Logistic Scorer\n(0.00048 ms)"]
  T3 -- "High Conf" --> T5["Tier 5: Business Guardrails"]
  T3 -- "Ambiguous" --> T4["Tier 4: Constrained Gemini Chooser"]
  T4 --> T5
  T5 --> Out["AUTO_CONFIRM / DISAMBIGUATION / ESCALATE_CHOOSER"]
```

### Core Data Model

```mermaid
erDiagram
  RETAILER ||--o{ ORDER : submits
  ORDER ||--o{ ORDER_ITEM : contains
  CATALOG_SKU ||--o{ ORDER_ITEM : references
  ORDER ||--o| CREDIT_HOLD : may_trigger
  RETAILER {
    string id
    string mobile
    string route
    float credit_limit
  }
  ORDER {
    string id
    string status
    float total_amount
    string source_type
  }
  CATALOG_SKU {
    string code
    string name
    string category
    float dealer_price
    string scheme_type
  }
```

## Project Structure

```text
.
├── .github/workflows/pages.yml         # GitHub Pages telemetry dashboard deploy
├── distributor-app/                    # Next.js 16 + Drizzle + Neon PostgreSQL app
│   ├── src/app/api/                    # REST API route handlers
│   └── package.json
├── engine/                             # Standalone 5-tier AI/ML parser & Knowledge Graph
├── docs/                               # GitHub Pages telemetry dashboard & summary.json
├── project-curation-and-research/      # Test datasets & schema docs
├── deployment.md
├── LICENSE
└── tdd_2.md
```

## Quick Start

```bash
cd distributor-app
cp .env.example .env.local
npm install
npm run db:push
npm run db:seed
npm run dev
```

App runs at `http://localhost:3000`.

## Environment Variables (`distributor-app/.env.example`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing auth session tokens |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Tier 4 Gemini disambiguation model |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `S3_BUCKET_NAME` | Media slip uploads (S3-compatible) |
| `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID` | OTP delivery provider |
| `ORDER_PARSER_PROVIDER`, `CUSTOM_ML_API_URL` | Parser backend selection |
| `NODE_ENV`, `NEXT_PUBLIC_APP_URL` | Runtime & public app URL |

## Demo Reviewer Logins (`/login`)

Master OTP (`123456` or `716716`) is intentionally enabled **for reviewer demo accounts only**:

| Persona | Mobile | Shop / Role |
| --- | --- | --- |
| **Kirana Retailer** | `9826000001` | Sharma Kirana Store (Napier Town Route #4) |
| **Order Desk Clerk** | `9826000099` | Sunil Clerk (Company A Office) |
| **Field Salesman** | `9826000050` | Rajesh Kumar (Napier Town Beat) |

## API Endpoints

- `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `POST /api/auth/register`
- `GET /api/auth/me`, `GET /api/auth/lookup-phone`, `POST|GET /api/auth/logout`, `POST /api/auth/force-logout`
- `GET|POST /api/catalogue`, `GET /api/catalogue/live-stock`, `POST /api/catalogue/notify-restock`
- `POST /api/capture/parse-text`, `POST /api/upload/media`
- `GET /api/orders`, `POST /api/orders/checkout`
- `GET /api/desk/orders`, `GET|PATCH /api/desk/orders/[id]`, `POST /api/desk/orders/[id]/release-hold`
- `GET /api/desk/stats`, `GET /api/desk/dormant`, `GET /api/desk/van-manifest`
- `GET|POST /api/tally/preview`, `POST /api/tally/export`
- `GET /api/setup/status`, `GET /api/setup/template`, `POST /api/setup/import-excel`, `POST /api/setup/load-preset`, `POST /api/setup/reset-db`

## Testing & Linting

```bash
cd distributor-app
npm run lint
npm run test:all
npm run test:benchmark
```

## Known Limitations

- Demo OTPs are active for quick reviewer access and should be disabled in real production deployments.
- GitHub Pages hosts a static evaluation snapshot; live ordering and database features run on the Vercel deployment.

## License

MIT License. See [LICENSE](LICENSE).
