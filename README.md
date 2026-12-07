# VaultLite Bank — Mini Digital Bank App (Problem B)

A full-stack **Mini Digital Bank App** built with **Next.js (App Router + TypeScript + Tailwind CSS)**, **Serverless Route Handlers**, and **Supabase (PostgreSQL + Storage)** — with an automatic **local JSON fallback** so everything runs out of the box locally without an AWS account.

> **Time Log:** _(Update honestly before submitting, e.g., "I took 4.5 hours.")_

---

## Features & All 5 Assignment Traps Handled

| # | Trap / Requirement | How It Is Enforced (Frontend + Backend) |
|---|---|---|
| 1 | **No Duplicate** (`1 Account / Mobile`) | Normalized 10-digit mobile `UNIQUE` constraint in PostgreSQL (`supabase/schema.sql`) + explicit check in `POST /api/accounts` returning HTTP `409 Conflict`. |
| 2 | **No Negative** (`Withdraw > Balance`) | `CHECK (balance >= 0)` in SQL + atomic `perform_bank_transaction` RPC + explicit check in `POST /api/transactions` returning `400 "Insufficient Funds"`. |
| 3 | **Role Check** (`/admin` protection) | HMAC-signed `httpOnly` session cookie. Normal user visiting `/admin` sees **Access Denied**, and `/api/admin/overview` returns HTTP `403 "Access Denied"`. |
| 4 | **Status Flow** (`No status jump`) | Strict state machine (`ACTIVE → FROZEN → CLOSED`, `FROZEN → ACTIVE`). Jumping `ACTIVE → CLOSED` directly or reopening `CLOSED` returns `400`. When `FROZEN`, deposits & withdrawals return `403 "Account is Frozen. Only view balance is allowed."` |
| 5 | **Search + Pagination + Upload** | **220 seeded transactions** (**200** on demo customer, **10/page** pagination), search by TXN ID / holder / mobile / note, filter by type/status, and KYC ID Proof upload (**max 2 MB**, **PDF/JPG only** checked via MIME, extension, and file magic bytes). |

---

## Demo Credentials

- **Customer Demo:** Mobile `9876543210` • Password `user123` (200 pre-seeded passbook transactions)
- **Admin Demo:** Mobile `9999999999` • Password `admin123` (Access to `/admin` console)

---

## Pages & API Endpoints

### Pages
- `/login` — Clean light sign-in / register screen with 1-click demo logins
- `/dashboard` — Overview: balance card, Deposit / Withdraw actions, and recent passbook entries
- `/transactions` — Full-page Transaction History: search (⌘K), type filter, CSV export, 10 records/page
- `/account` — Create / Edit account, upload 2 MB PDF/JPG KYC ID proof, test duplicate mobile guard
- `/admin` — Admin console (Account Freeze/Unfreeze/Close + global transactions audit; shows **Access Denied** to normal users)

All authenticated pages use a shared responsive sidebar shell (`src/components/AppShell.tsx`, `src/components/Sidebar.tsx`): a fixed dark-navy sidebar on desktop and a slide-over drawer on mobile. The content area uses a light canvas with white cards and teal accents, defined in `src/app/globals.css`.

### APIs
- `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/accounts`, `POST /api/accounts`, `GET /api/accounts/[id]`, `PATCH /api/accounts/[id]`, `DELETE /api/accounts/[id]`
- `GET /api/transactions`, `POST /api/transactions`
- `POST /api/upload`
- `GET /api/admin/overview`
- `GET /api/health`

---

## Run Locally (Zero Cloud Setup Required)

```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Without Supabase env vars, the app automatically seeds `data/bank-db.json` with 12 accounts and 220 transactions and stores uploaded KYC proofs in `public/uploads/`.

### Production build check

```bash
npm run build
npm run start
```

---

## AWS Limitation (Honest Note)

The assignment mentions AWS services. **AWS was not used** because an AWS account was unavailable during development. Instead, the project uses:

- **Supabase (PostgreSQL + Storage)** as the cloud database/file-storage alternative (free tier), with SQL constraints/RPC in `supabase/schema.sql`.
- **Automatic local JSON fallback** (`data/bank-db.json`) when Supabase env vars are not set, so the app runs with zero cloud setup.
- **Vercel** for public deployment (free tier).

No AWS integration is faked or claimed.

---

## Deploy Publicly (Vercel + Supabase — Free Tier, No AWS)

Because the assignment rejects `localhost` / private URLs, deploy for free (no AWS or credit card needed) using **Supabase** + **Vercel**:

1. **Create a Supabase Project** at [supabase.com](https://supabase.com):
   - Open **SQL Editor** → paste and run [`supabase/schema.sql`](./supabase/schema.sql).
   - This creates `users`, `accounts`, `transactions`, the atomic `perform_bank_transaction` function, and the `id-proofs` storage bucket (2 MB limit, PDF/JPG).
   - Go to **Project Settings → API** and copy:
     - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
     - `service_role` secret key → `SUPABASE_SERVICE_ROLE_KEY`

2. **Push to GitHub** (at least 10 meaningful commits).

3. **Deploy on Vercel** at [vercel.com](https://vercel.com):
   - Import your GitHub repository.
   - Add Environment Variables:
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `AUTH_SECRET` (any long random string)
   - Click **Deploy**. On first API call, the app automatically seeds the 12 demo accounts and 220 transactions into Supabase!
