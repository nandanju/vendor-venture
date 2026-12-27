# Vendor Venture

> **AI-Driven Hyper-Local Business Feasibility, Real-World Spatial Data & Financial Structuring Platform** — modeled on the GramUdyam (SIH26091) workflow and pre-calibrated for **Nagarbhavi, Bengaluru (PIN 560072, Karnataka)**.

---

## Features Overview

- **Live OpenStreetMap Geospatial Collector (`src/lib/data-collectors/overpass.ts`)** — Queries Overpass API (with `overpass.private.coffee` mirror fallback, retries, and 24-hour DB cache) around Nagarbhavi BDA Complex (`12.96824, 77.51266`) or any Bengaluru pin. Fetches competitors, demand anchors (NLSIU, BASE, KLE College, Bangalore University, BMTC stops, hospitals, parks, apartments, banks), and OSM highway hierarchy.
- **Optional Google Places Enrichment** — Add `GOOGLE_MAPS_API_KEY` to enrich ratings, reviews, `price_level`, and open status. Runs gracefully in **OSM-Only Mode** when absent.
- **6-Stage Competitor Filtering & Deduplication Pipeline** — `rawRecords → validRecords → categoryMatch → withinRadius → duplicatesRemoved (exact ID OR ≤35 m & Jaro-Winkler ≥0.78) → finalUniqueCompetitors`.
- **Deterministic 8-Factor Feasibility Engine (Exact 100 Pts)** — Local Demand (25), Competition (20), Purchasing Power Proxy (15), Financial Feasibility (15), Accessibility (10), Business–Location Fit (5), Seasonality & Supply Risk (5), Market Opportunity & Gap (5).
- **Gemini AI Post-Processing (`@google/genai`)** — Strict JSON Schema structured outputs over the deterministic snapshot + real OSM POIs/anchors (zero hallucinated competitors). Configurable via `GEMINI_MODEL` (default `gemini-3.6-flash`).
- **Government Loan & Financial Analyzer** — Forward & Reverse calculator for **Micro Finance** (`≤ ₹1.40L`, `6.5% p.a.`, 36m, 3m moratorium), **Term Loan** (`> ₹1.40L–₹50L`, `8% p.a.`, 84m, 6m moratorium), exact `₹0` final-balance amortization table, and **2026 Schemes Comparison** (PMMY/MUDRA incl. **Tarun Plus ₹10L–₹20L**, PMEGP, PMFME, PM Vishwakarma).
- **Community Reporting & Admin WebRTC Command Center** — Submit unmapped shops (+20 Loyalty Points after Admin Video Verification), live camera/mic WebRTC peer-to-peer signaling (`/api/webrtc/signal` SSE), Recharts donut/bar analytics, and audit stream.
- **WhatsApp Bot Simulator + Meta Cloud API Webhook** — Shared deterministic state machine (`src/lib/whatsapp/bot-engine.ts`).
- **Multilingual UI (`i18n`)** — English (`en`), Kannada (`kn`), Hindi (`hi`), plus extensible slots for Telugu (`te`), Tamil (`ta`), and Marathi (`mr`).

---

## Quick Start (Local Development)

```bash
cd vendor-venture
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

Open `http://localhost:3000`.

### Demo Accounts (created by `prisma/seed.ts`)
- **User:** `entrepreneur@vendorventure.in` / `vendor123`
- **Admin:** `admin@vendorventure.in` / `admin123`

---

## PostgreSQL + PostGIS Parity (Optional)

```bash
docker compose up -d
# Update DATABASE_URL in .env to:
# DATABASE_URL="postgresql://vendor:vendor_dev@localhost:5432/vendor_venture?schema=public"
```

---

## Ingesting Real Census / GBA-BWCC Ward Data & Civic Datasets

Replace the sample baseline template with official Census 2011 CSV, Greater Bengaluru Authority (GBA) / BWCC 112-ward GeoJSON, or `opendata.benscl.com` / `data.gov.in` exports:

```bash
# Official Census / GBA / BWCC ward CSV or GeoJSON (marks records DIRECT_DATA)
npx tsx scripts/ingest-demographics.ts --file path/to/gba-bwcc-wards.geojson

# Civic markers (BMTC stops, Indira Canteens, parks, streetlights, parking)
npx tsx scripts/ingest-civic-data.ts --file path/to/bengaluru-civic.json
```

---

## Testing Admin Video Verification Locally

1. Open **Window A**, sign in as **User** (`entrepreneur@vendorventure.in`), navigate to **Report a Business**, submit an unmapped Nagarbhavi shop, and click **Join Video Verification**.
2. Open **Window B** (incognito), sign in via the **Admin** tab (`admin@vendorventure.in`), navigate to **Admin Center → Verification Queue**, and click **Video Verification Call**.
3. Both windows connect via WebRTC using DB-backed SSE signaling (`/api/webrtc/signal`).
4. Click **Confirm Verification (+20 Pts)** to atomically mark the shop `VERIFIED`, award `+20` Loyalty Points to the submitter, write the Audit Log, and immediately include the shop in live feasibility scoring!

---

## Verification Commands

```bash
npm run lint                      # ESLint check
npm test                          # Vitest unit tests (100-pt sum, dedup, ₹0 amortization)
npx tsx scripts/smoke-overpass.ts # Live Overpass API test at BDA Complex Nagarbhavi
npm run build                     # Production Next.js build
```
