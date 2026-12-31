# Gig Services (`SIH26089-InnoSparkX`)

A full-stack cooperative household and community service platform built with **React (Vite)**, **Node.js / Express**, and **MongoDB (Mongoose)**.

## Cooperative Revenue Split (90 / 6 / 4)

Every completed or paid booking deterministically computes and stores an exact integer-paise ledger split on the backend (`server/utils/split.js` & `server/models/LedgerEntry.js`):

- **90% Worker Payout** — credited directly to the worker member's net earnings
- **6% Welfare Fund** — pooled for worker health, tools, and emergency support
- **4% Cooperative Operations** — verification, support, and platform upkeep

## Demo Seed Accounts (`server/utils/seed.js`)

The seed script is **idempotent** and passes the `password` field so Mongoose `pre('save')` hashes every password with `bcryptjs`:

| Role | Email | Password | Route |
| --- | --- | --- | --- |
| **Admin** | `admin@gigservices.coop` | `Password123!` | `/admin` |
| **Customer** | `customer@gigservices.coop` | `Password123!` | `/customer` |
| **Worker** | `worker@gigservices.coop` | `Password123!` | `/worker` |

Additional seeded accounts include `vikram@gigservices.coop`, `meera.plumb@gigservices.coop`, `suresh.clean@gigservices.coop` (blank optional UPI ID), and `kavita.care@gigservices.coop`.

## Quick Start

```bash
# 1. Install dependencies (root already provides helper scripts)
npm run install:all

# 2. (Optional) Copy env templates
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Seed MongoDB manually (auto-runs idempotently on server startup too)
npm run seed

# 4. Run Express API (port 5000) + Vite client (port 5173)
npm run dev
```

> If a local/remote MongoDB instance is unreachable and `USE_IN_MEMORY_FALLBACK` is not set to `false`, the server automatically starts an in-memory MongoDB fallback via `mongodb-memory-server` so the app boots smoothly for local evaluation.

## Key Features Implemented

- **Consistent Branding**: "Gig Services" across `<title>`, Welcome Splash, Navbar, Landing Page, Login/Register, Footer, and all dashboards.
- **Auth & Role Routing**: JWT persisted in `localStorage` under `sih_token`, attached as `Bearer` token via Axios interceptor (`client/src/services/api.js`), bcrypt password hashing on save/update, normalized lowercase/trimmed emails, optional non-blocking UPI ID validation for workers, strict role-based routing (`/customer`, `/worker`, `/admin`).
- **Customer Portal (`/customer`)**: Service booking with split preview, static bundled UPI QR payment modal (`client/src/assets/gig-services-qr.png`), job ratings, and Feedback & Complaint form (`POST /api/feedback` with graceful offline fallback).
- **Worker Portal (`/worker`)**: Fault-tolerant data loading, online/offline availability toggle, work requests queue (`accept`, `decline`, `start`, `complete`), individual rating, completion progress %, 90% net earnings ledger, and optional UPI ID editor.
- **Admin Portal (`/admin`)**: Member/worker directory with verification toggle, bookings table with 90/6/4 splits, feedback & complaint resolution workflow, and cooperative ledger totals chart.
