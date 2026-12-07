# Mistakes & Lessons Learned (`MISTAKES.md`)

1. **Google Font Build Failure Offline (`next/font/google`)**
   - *Mistake:* Kept the default `Geist` and `Geist_Mono` Google Fonts imports in `src/app/layout.tsx`, which caused `next build` to fail when internet/font CDN access was unavailable.
   - *Fix:* Replaced them with system font stacks (`ui-sans-serif` and `ui-monospace`) in `src/app/globals.css`, making builds fast and deterministic offline and in CI.

2. **React 19 ESLint `react-hooks/set-state-in-effect` Errors**
   - *Mistake:* Called helper functions that synchronously invoked `setLoading(true)` directly inside `useEffect` in `/dashboard`, `/account`, and `/admin`.
   - *Fix:* Moved async `fetch(...).then(...)` calls directly inside `useEffect` with an `active` cleanup flag so state updates only happen asynchronously in response to fetched data.

3. **Status Jump Edge Case (`ACTIVE → CLOSED`)**
   - *Mistake:* Initially thought only `FROZEN` state needed blocking, which would allow jumping directly from `ACTIVE` to `CLOSED`.
   - *Fix:* Added an explicit transition map (`ALLOWED_STATUS_TRANSITIONS` in `src/lib/types.ts`) enforced in `PATCH /api/accounts/[id]`: `ACTIVE` can only move to `FROZEN`, and `FROZEN` can move to `ACTIVE` or `CLOSED`.

4. **File Extension Spoofing on ID Proof Upload**
   - *Mistake:* Checking only `file.name` extension or `file.type` header can allow a renamed `.txt` or `.png` file to pass as `.pdf` or `.jpg`.
   - *Fix:* Added server-side magic-byte inspection (`%PDF` for PDF and `0xFF 0xD8 0xFF` for JPEG) alongside the strict 2 MB (`2,097,152` bytes) check in `src/lib/storage.ts`.

5. **Race Conditions on Withdrawals**
   - *Mistake:* Checking balance in JavaScript before updating SQL could allow two parallel withdrawals to push the balance negative.
   - *Fix:* Added both `CHECK (balance >= 0)` and a row-locked PostgreSQL function `perform_bank_transaction` (`SELECT ... FOR UPDATE`) in `supabase/schema.sql`.

## 7) Admin stats showed deposit volume incorrectly (fixed)

- **Mistake:** In Supabase mode, `getAdminStats()` calculated `totalDepositsVolume` as the sum of account balances (same as `totalBalanceHeld`) instead of summing DEPOSIT transactions. The local JSON fallback already calculated deposit volume correctly.
- **Impact:** The admin KPI "deposit volume" would be misleading in a Supabase deployment.
- **Fix:** In Supabase mode, fetch deposit transaction amounts and sum them (`SUM`-equivalent in app code) for `totalDepositsVolume`, keeping `totalBalanceHeld` as the sum of account balances.
- **Lesson:** When two backends implement the same function, verify they return the same semantics for each field (not just the same shape).
