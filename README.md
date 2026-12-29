# B2B Distributor Order Management System (IsoLabs)

**IsoLabs Distributor Order Management System** is a wholesale FMCG ordering, vernacular AI parsing, and ERP export platform built with **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Drizzle ORM**, **Neon PostgreSQL**, **AWS S3**, **Gemini API**, and **Vitest**.

- **Live Production App (Vercel):** [https://distributor-order-management-system.vercel.app/login](https://distributor-order-management-system.vercel.app/login)
- **Analytics & ML Evaluation Dashboard (GitHub Pages):** [https://manva-niso.github.io/Distributor-Order-Management-System/](https://manva-niso.github.io/Distributor-Order-Management-System/)
- **Technical Design Document:** [`tdd_2.pdf`](tdd_2.pdf) | [`tdd_2.md`](tdd_2.md)

## Architecture Highlights

- **5-Tier Vernacular Order Parsing Pipeline (`engine/`)**:
  - **Tier 0:** In-memory shop nickname alias matching (`0 ms`).
  - **Tier 1:** Devanagari numeral normalization (`०-९`), unit extraction (`peti`, `dabba`), and fractional-case detection.
  - **Tier 2:** Tri-vector candidate retrieval (3-char n-grams, keyword tokens, phonetic Metaphone) with deterministic pack-size grounding.
  - **Tier 3:** 12-feature Platt-calibrated logistic regression scorer (`0.00048 ms`) with segmented thresholds (`0.75` single SKU, `0.945` multi-pack) and `>3x` median quantity typo flags.
  - **Tier 4:** Zero-temperature Gemini AI chooser strictly constrained to catalog candidates for colloquial phrases.
  - **Tier 5:** Deterministic TypeScript business guardrails blocking ambiguous units, broken cases, and out-of-catalog items.
- **FMCG Trade Knowledge Graph**: 12 semantic trade categories with longest-phrase matching and `0 ms` zero-cost rejection of non-distributed products (`100%` out-of-catalog rejection across test suite).
- **Trade Schemes, Credit Holds & Tally ERP Export**: Supports Buy-10-Get-1 schemes, 3% slab discounts, split-screen clerk verification, van manifests, and Tally Prime XML export.
- **Bandwidth-Optimized for Kirana Shops**: Offscreen canvas compression reduces camera slip photos (`8.2 MB` → `118 KB`, `98.56%` reduction) for reliable 3G mandi uploads.

## Project Structure

```text
.
├── .github/workflows/pages.yml         # GitHub Pages telemetry dashboard deploy
├── distributor-app/                    # Next.js 16 + Drizzle + Neon PostgreSQL app
│   ├── src/app/api/                    # REST API route handlers
│   └── package.json
├── engine/                             # Standalone 5-tier AI/ML parser & Knowledge Graph
│   └── src/
├── docs/                               # GitHub Pages telemetry dashboard & summary.json
├── project-curation-and-research/      # Test datasets, UI exports, schema specs
├── deployment.md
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

## Demo Reviewer Logins (`/login`)

Master OTP: `123456` or `716716`.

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
