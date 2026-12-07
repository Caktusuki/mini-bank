# Mistakes & Lessons Learned (`MISTAKES.md`)

1. **Google Font Build Failure Offline (`next/font/google`)**
   - *Mistake:* Kept the default `Geist` and `Geist_Mono` Google Fonts imports in `src/app/layout.tsx`, which caused `next build` to fail when internet/font CDN access was unavailable.
   - *Fix:* Replaced them with system font stacks (`ui-sans-serif` and `ui-monospace`) in `src/app/globals.css`, making builds fast and deterministic offline and in CI.

2. **React 19 ESLint `react-hooks/set-state-in-effect` Errors**
   - *Mistake:* Called helper functions that synchronously invoked `setLoading(true)` directly inside `useEffect` in `/dashboard`, `/account`, and `/admin`.
   - *Fix:* Moved async `fetch(...).then(...)` calls directly inside `useEffect` with an `active` cleanup flag so state updates only happen asynchronously in response to fetched data.

3. **Status Jump Edge Case (`ACTIVE → CLOSED`)**
   - *Mistake:* Initially thought only `FROZEN` state needed blocking, which would allow jumping directly from `ACTIVE` to `CLOSED`.
   - *Fix:* Added an explicit transition map (`ALLOWED_STATUS_TRANSITIONS`) enforced in `PATCH /api/accounts/[id]`: `ACTIVE` can only move to `FROZEN`, and `FROZEN` can move to `ACTIVE` or `CLOSED`.

4. **File Extension Spoofing on ID Proof Upload**
   - *Mistake:* Checking only `file.name` extension or `file.type` header can allow a renamed `.txt` or `.png` file to pass as `.pdf` or `.jpg`.
   - *Fix:* Added server-side magic-byte inspection (`%PDF` for PDF and `0xFF 0xD8 0xFF` for JPEG) alongside the strict 2 MB (`2,097,152` bytes) check in `src/lib/storage.ts` and `azure-functions/shared/storage.js`.

5. **Race Conditions on Withdrawals**
   - *Mistake:* Checking balance without concurrency control could allow two parallel withdrawals to push the balance negative.
   - *Fix:* Enforced `CHECK (balance >= 0)` + `SELECT ... FOR UPDATE` in SQL (`supabase/schema.sql`), and ETag optimistic concurrency (`IfMatch`) with retry loop in Cosmos DB (`azure-functions/shared/cosmos.js`).

6. **Admin Stats Deposit Volume Semantics**
   - *Mistake:* In an earlier Supabase query, `totalDepositsVolume` summed account balances instead of `DEPOSIT` transaction amounts.
   - *Fix:* Updated `getAdminStats()` to compute deposit volume from `DEPOSIT` transactions specifically, matching `totalBalanceHeld` separation.

7. **Azure Functions v3 vs v4 Packaging & Serverless Cosmos DB**
   - *Mistake:* Initial `azure-functions/` folder lacked `package.json`, had `//` comments in `local.settings.json`, mixed v3 `function.json` metadata with v4 handler signatures (`json` instead of `jsonBody`), passed string `"r"` instead of `BlobSASPermissions.parse("r")` to `generateSasUrl`, and passed `offerThroughput: 400` to `createIfNotExists` (which fails on Serverless Cosmos DB).
   - *Fix:* Converted `azure-functions/` cleanly to the Azure Functions Node v4 programming model (`azure-functions/package.json` + `azure-functions/index.js` using `app.http(...)`), cleaned `local.settings.json`, omitted `offerThroughput` so containers work on both Serverless and Provisioned Cosmos DB, fixed `BlobSASPermissions.parse("r")` + `await`, and added Cosmos auto-seeding + `accountsData`/`transactionsData` in `admin-overview`.
