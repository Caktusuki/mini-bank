# VaultLite Bank — Mini Digital Bank App (Problem B)

A full-stack **Mini Digital Bank App** built with **Next.js (App Router + TypeScript + Tailwind CSS)** on the frontend and **Microsoft Azure (Azure Functions v4 + Azure Cosmos DB + Azure Blob Storage)** on the backend — with an automatic **local JSON fallback** (and optional Supabase adapter) for zero-setup local development.

> **Time Log:** _(Update honestly before submitting, e.g., "I took 5 hours.")_

---

## Architecture Overview

- **Frontend (`src/`):** Next.js 16 App Router (deployed on **Vercel**), calling the backend through [`src/lib/api-client.ts`](./src/lib/api-client.ts) using `NEXT_PUBLIC_API_BASE_URL` and JWT `Authorization: Bearer <token>` headers.
- **Cloud Backend (`azure-functions/`):**
  - **Azure Functions v4 (Node.js ESM):** Registered in [`azure-functions/index.js`](./azure-functions/index.js)
  - **Azure Cosmos DB (SQL API):** Containers `users`, `accounts` (partitioned by `/mobile`), and `transactions` (partitioned by `/accountId`) with ETag optimistic concurrency (`IfMatch`) in [`azure-functions/shared/cosmos.js`](./azure-functions/shared/cosmos.js)
  - **Azure Blob Storage:** Private `kyc-id-proofs` container accessed via 1-hour read-only SAS URLs in [`azure-functions/shared/storage.js`](./azure-functions/shared/storage.js)
- **Local / Fallback Mode:** When `NEXT_PUBLIC_API_BASE_URL` is unset, Next.js built-in API routes (`src/app/api/*`) use local `data/bank-db.json` + `public/uploads/` (or Supabase if `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` are configured).

---

## Features & All 5 Assignment Traps Handled

| # | Trap / Requirement | How It Is Enforced (Frontend + Backend) |
|---|---|---|
| 1 | **No Duplicate** (`1 Account / Mobile`) | Normalized 10-digit mobile uniqueness check in `accounts-create` / `findAccountByMobile` returning HTTP `409 Conflict` (and `UNIQUE (mobile)` in SQL fallback). |
| 2 | **No Negative** (`Withdraw > Balance`) | ETag optimistic concurrency retry loop (`performTransaction`) in Cosmos DB + explicit check returning `400 "Insufficient Funds"`. |
| 3 | **Role Check** (`/admin` protection) | Signed JWT (`role: "user" \| "admin"`). Normal user visiting `/admin` sees **Access Denied**, and `GET /api/admin/overview` returns HTTP `403 "Access Denied"`. |
| 4 | **Status Flow** (`No status jump`) | Strict state machine (`ACTIVE → FROZEN → CLOSED`, `FROZEN → ACTIVE`). Jumping `ACTIVE → CLOSED` directly or reopening `CLOSED` returns `400`. When `FROZEN`, deposits & withdrawals return `403 "Account is Frozen. Only view balance is allowed."` |
| 5 | **Search + Pagination + Upload** | **220 seeded transactions** (**200** on demo customer, **10/page** pagination), search (`⌘K`), type/status filters, CSV export, and KYC ID Proof upload (**max 2 MB**, **PDF/JPG only** checked via MIME, extension, and file magic bytes). |

---

## Demo Credentials

- **Customer Demo:** Mobile `9876543210` • Password `user123` (200 pre-seeded passbook transactions)
- **Admin Demo:** Mobile `9999999999` • Password `admin123` (Access to `/admin` console)

---

## Pages & API Endpoints

### Pages
- `/login` — Light sign-in / register screen with 1-click demo logins
- `/dashboard` — Overview: balance card, Deposit / Withdraw actions, and recent passbook entries
- `/transactions` — Full-page Transaction History: search (`⌘K`), type filter, CSV export, 10 records/page
- `/account` — Create / Edit account, upload 2 MB PDF/JPG KYC ID proof, test duplicate mobile guard
- `/admin` — Admin console (Account Freeze/Unfreeze/Close + global transactions audit; shows **Access Denied** to normal users)

All authenticated pages use a shared responsive sidebar shell (`src/components/AppShell.tsx`, `src/components/Sidebar.tsx`): a fixed dark-navy sidebar on desktop and a slide-over drawer on mobile.

### APIs (Azure Functions `/api/*`)
- `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/accounts`, `POST /api/accounts`, `GET /api/accounts/{id}`, `PATCH /api/accounts/{id}`, `DELETE /api/accounts/{id}`
- `GET /api/transactions`, `POST /api/transactions`
- `POST /api/upload`
- `GET /api/admin/overview`
- `GET /api/health`

---

## Run Locally

```bash
npm install
npm run dev
```
Open `http://localhost:3000`. Without `NEXT_PUBLIC_API_BASE_URL` or Supabase env vars, the app automatically seeds `data/bank-db.json` with 12 accounts and 220 transactions and stores uploaded KYC proofs in `public/uploads/`.

### Production build & lint check

```bash
npm run build
npm run lint
```

---

## Cloud Stack Note (Azure Instead of AWS)

The assignment sheet specifies AWS (`Lambda + DynamoDB + S3`). Because an AWS account was unavailable, the serverless cloud backend was built with **Microsoft Azure's direct serverless equivalents**:

- **AWS Lambda** → **Azure Functions v4** (`azure-functions/`)
- **AWS DynamoDB** → **Azure Cosmos DB (SQL API)** (`azure-functions/shared/cosmos.js`)
- **AWS S3 (private bucket)** → **Azure Blob Storage** with short-lived read-only SAS URLs (`azure-functions/shared/storage.js`)
- **Frontend Hosting** → **Vercel** (Next.js)

No AWS integration is faked or claimed.

---

## Deploy Publicly (Azure Functions + Vercel)

### 1. Deploy Backend (`azure-functions/` → Azure Function App)
You can use [`azure-functions/provision.sh`](./azure-functions/provision.sh) or deploy directly to an existing Function App (e.g. `vaultlite-api-viky` in `rg-vaultlite-dev`) via **Azure Cloud Shell (Bash)**:

1. Set these App Settings on the Function App:
   - `COSMOS_DB_ENDPOINT`
   - `COSMOS_DB_KEY`
   - `COSMOS_DB_DATABASE` = `vaultlite`
   - `AZURE_STORAGE_CONNECTION_STRING`
   - `AZURE_STORAGE_CONTAINER_NAME` = `kyc-id-proofs`
   - `AUTH_SECRET` = long random secret
2. Install production deps inside `azure-functions/`, zip, and deploy:
   ```bash
   cd azure-functions
   npm install --omit=dev
   zip -qr ../func.zip .
   az functionapp deploy -g rg-vaultlite-dev -n vaultlite-api-viky --src-path ../func.zip --type zip
   ```
3. Verify `https://vaultlite-api-viky.azurewebsites.net/api/health` returns `{"ok":true,"backend":"azure-blob",...}`. On first authenticated request, Cosmos DB auto-seeds the 12 demo accounts and 220 transactions.

### 2. Deploy Frontend (Vercel) + Enable CORS
1. Push your branch to GitHub (10+ commits).
2. Import the repository on [vercel.com](https://vercel.com) and add Environment Variable:
   - `NEXT_PUBLIC_API_BASE_URL` = `https://vaultlite-api-viky.azurewebsites.net`
3. Add your deployed Vercel URL (and `http://localhost:3000` for local testing) to **Azure Portal → Function App → API → CORS**.
