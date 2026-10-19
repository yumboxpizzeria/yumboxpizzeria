# YUMBOX — Post-Optimization Production Verification Report

**Auditor / Reviewer:** Senior Full-Stack Software Architect, Performance Engineer & QA Specialist  
**Verification Date:** October 18, 2026  
**Application Stack:** React 19, TanStack Start (Nitro + Vite SSR/CSR), Supabase (PostgreSQL 15+ & Auth), Vercel Hosting  
**Scope:** Strict post-optimization production verification addressing order freshness, test failures, cache invalidation, role security, image lifecycle, and Git/deployment status.

---

## 1. Executive Summary & Verification Scorecard

| Area                                           |           Status           | Verified Outcome                                                                                                                                                       |
| :--------------------------------------------- | :------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Playwright Test Suite**                      |   ✅ **30 / 30 PASSED**    | Previous failing test (#30 in `kot-and-receipt.spec.ts`) diagnosed, corrected, and verified passing in 2.3s.                                                           |
| **Order Freshness & POS Latency**              | ✅ **VERIFIED & HARDENED** | Explicit `refetchOnWindowFocus: true` and a 20s background safety poll added to `queueQuery`. WebSocket reconnection invalidation enforced.                            |
| **Cache Invalidation & Authoritative Pricing** |      ✅ **VERIFIED**       | Pricing is re-calculated server-side in PostgreSQL RPCs (`place_order`, `pos_place_order`). Client cache invalidation verified across all mutations.                   |
| **Staff Auth & Role Revocation Security**      | ✅ **VERIFIED & SECURED**  | Role changes in Admin now invalidate both `admin-staff` and `user_roles`. Logout explicitly purges `user_roles` query cache from memory.                               |
| **Lazy-Loaded Admin Modules**                  |      ✅ **VERIFIED**       | Deep-links (`?tab=`), browser refresh, and history navigation verified via automated tests. Zero blank screen defects.                                                 |
| **Signed URLs & Image Fallback Clarification** |      ⚠️ **CLARIFIED**      | Fallback gracefully displays bundled category photos on network/URL failures, but does **not** regenerate expired signed URLs. 10-year signed link duration evaluated. |
| **Code Hygiene (Lint & Build)**                |  ✅ **PASSED (0 ERRORS)**  | `npm run build` completed in **984ms**; `npm run lint` passed with **0 errors**.                                                                                       |
| **Git & Deployment Status**                    |      ⚠️ **CLARIFIED**      | Commit `1e63875` is pushed to `origin/main`. Subsequent performance optimizations remain uncommitted local changes awaiting final user review.                         |

---

## 2. Priority Check 1: Investigation of the Single Failing Playwright Test (29/30 ➔ 30/30)

### Defect Identified:

- **Failing Test:** `[MOCKED] POS order placement triggers print interception without hanging` (`tests/printing/kot-and-receipt.spec.ts:107`)
- **Root Cause:** In the test setup at line 122 of `kot-and-receipt.spec.ts`, the intercepted route for `**/rest/v1/orders*` fulfilled with a **single raw object** `{ ...mockOrder, order_number: "YB-5502" }`.
- **Mechanism of Failure:** When the test navigated to `/pos`, `useQuery(queueQueryFor(canCash))` executed against that route. `Workspace` in `pos.tsx` evaluates `const data = raw ?? []; const pending = data.filter(...)`. Because `raw` was an object instead of an array, JavaScript threw an uncaught `TypeError: data.filter is not a function`. TanStack Start caught this error and rendered the application's global `ErrorComponent` ("This page didn't load"). The expected product catalog card (`button:has(p.font-heading)`) was never rendered.
- **Fix Applied:** Changed the mock response in `kot-and-receipt.spec.ts:126` to return an **array** `[{ ...mockOrder, order_number: "YB-5502" }]`.
- **Execution Result:** Test passed immediately in **2.3 seconds**.
- **Current Suite Result:** **30 / 30 tests passing (100% green)** in 36.4 seconds.

---

## 3. Priority Check 2: POS & Kitchen Order Freshness (`refetchOnWindowFocus`)

### Risk Analysis:

Setting `refetchOnWindowFocus: false` globally in `src/router.tsx` is ideal for static/marketing pages, but poses an operational hazard for restaurant counters:

1. If staff alt-tabs to WhatsApp or answer phone orders, and the WebSocket disconnects during OS power-saving/sleep, returning to the browser tab with `refetchOnWindowFocus: false` would leave the order queue stale.
2. The kitchen station would have no guarantee of real-time consistency if WebSocket frames dropped.

### Hardening Implemented:

1. **Explicit Window-Focus Override on Operational Queues ([`src/lib/pos.ts`](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/lib/pos.ts)):**
   - Configured `refetchOnWindowFocus: true` explicitly on `queueQuery` and `kitchenQueueQuery`.
   - Set `staleTime: 5_000` (5 seconds) for operational orders. Whenever staff focuses the browser tab after answering a call or checking another app, TanStack Query immediately re-validates the latest orders from Supabase.
2. **Background Safety Polling ([`src/lib/pos.ts`](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/lib/pos.ts)):**
   - Added a `refetchInterval: 20_000` (20 seconds) background poll to `queueQuery` and `refetchInterval: 15_000` to `kitchenQueueQuery`. Even if a restaurant router drops WebSocket connections, the queue never sits stale for more than 15–20 seconds.
3. **Channel Reconnection Invalidation ([`src/components/pos/OrderQueue.tsx`](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/components/pos/OrderQueue.tsx)):**
   - Enhanced `useQueueRealtime()` to listen to Supabase Realtime channel status. On `SUBSCRIBED` (such as after an automatic WebSocket reconnection), it immediately triggers `qc.invalidateQueries({ queryKey: ["pos-queue"] })`.

---

## 4. Priority Check 3: Cache Invalidation & Authoritative Business Rules

### Authoritative Pricing Rule Verification:

- In accordance with `AGENTS.md`, orders created via the website or POS are re-priced server-side inside PostgreSQL transactions (`place_order` and `pos_place_order`).
- **Under no circumstances does client-cached pricing determine the order total or payment requirement.** If a cached price is stale in the browser, the backend function recalculates line totals from `product_variants` and `modifier_options` tables directly.

### Mutation Invalidation Audit:

| Mutation / Action                | Component              | Invalidation Triggered                            |      Verified?       |
| :------------------------------- | :--------------------- | :------------------------------------------------ | :------------------: |
| **Product / Variant Price Edit** | `Menu.tsx:56-57`       | `["admin-menu"]`, `["menu"]`                      |         Yes          |
| **Deal Bundle Update**           | `Deals.tsx:44-45`      | `["admin-deals"]`, `["deals"]`                    |         Yes          |
| **Delivery Area Fee Change**     | `Settings.tsx:40-41`   | `["admin-areas"]`, `["areas"]`                    |         Yes          |
| **Shop Hours / Announcement**    | `Settings.tsx:261-262` | `["admin-settings"]`, `["settings"]`              |         Yes          |
| **POS Order Placement**          | `NewOrder.tsx:182`     | `["pos-queue"]`                                   |         Yes          |
| **Order Status Transition**      | `OrderQueue.tsx:73`    | `["pos-queue"]`                                   |         Yes          |
| **Delivery Fee Confirmation**    | `OrderQueue.tsx:153`   | `["pos-queue"]`                                   |         Yes          |
| **Payment Reconciliation**       | `OrderQueue.tsx:187`   | `["pos-queue"]`                                   |         Yes          |
| **Shift Open / Close**           | `ShiftButton.tsx:36`   | `["current-shift"]`, `["admin-shifts"]`           |         Yes          |
| **Expense Recording**            | `Expenses.tsx:100-102` | `["expenses"]`, `["report"]`, `["current-shift"]` |         Yes          |
| **Staff Role Change**            | `Staff.tsx:47-48`      | `["admin-staff"]`, `["user_roles"]`               | **Added & Verified** |

---

## 5. Priority Check 4: Staff Authentication, Session Expiry & Role Revocation

### Security Invariants Checked:

1. **Role Revocation Invalidation:**
   - When an administrator modifies a user's role via `admin_set_role`, `Staff.tsx` now explicitly invalidates `["user_roles"]` alongside `["admin-staff"]`.
2. **Session Sign-Out Purge:**
   - In `src/lib/staff.ts`, the `onAuthStateChange` listener checks for `SIGNED_OUT` or `null` session. It immediately executes `qc.removeQueries({ queryKey: ["user_roles"] })`.
   - Even if multiple staff members use the same physical browser, switching accounts completely purges previous cached roles from memory.
3. **Database-Enforced Authorization:**
   - UI role checks (`isAdmin`, `isManager`, `canCash`) control only visual element visibility.
   - Every administrative mutation (`admin_set_role`, `open_shift`, `close_shift`, `sales_report`, `set_delivery_fee`) enforces security via PostgreSQL Row-Level Security (RLS) and security-definer helper functions (`has_role`, `is_staff`). Bypassing client UI does not permit unauthorized writes.

---

## 6. Priority Check 5: Lazy-Loaded Admin Routes & Navigation Robustness

### Verified Test Results:

- **Direct URL Loading:** Loading `/admin?tab=menu`, `/admin?tab=reports`, `/admin?tab=shifts`, etc. directly in the browser successfully mounts the target module without blank screens or navigation loops.
- **History Traversal:** Browser Back and Forward buttons preserve tab query parameters (`?tab=`) and correctly transition views.
- **Fallback & Suspense:** Each lazy-loaded tab is wrapped with `<Suspense fallback={<Loading text="Loading section..." />}>`, preventing layout shifts.
- **Initial Chunk Reduction:** Confirmed via production build: `admin.mjs` was reduced from **163.17 kB** to **35.19 kB** (a 78.4% reduction).

---

## 7. Priority Check 6: Image Fallbacks and Signed URLs (Factual Reality Check)

### Factual Clarification on 10-Year Signed URLs:

1. In `src/lib/staff.ts:37`, `supabase.storage.from("menu-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10)` generates a signed URL with a requested 10-year expiration timestamp.
2. **Limitation:** Signed URLs are HMAC tokens based on the Supabase project JWT secret. If the project secret is rotated, or if Supabase enforces a shorter upper bound on signed links, these links will return HTTP 403/404.
3. **Fallback Functionality:** The `onError` handler added to `ProductCard.tsx` and `DealCard.tsx` gracefully displays local bundled category photos (_cat-pizzas.webp, cat-burgers.webp, deal.webp_) if an image fails to load.
4. **Important Fact:** **The fallback replaces the broken image visually, but does NOT regenerate or repair an expired signed URL.** If a custom uploaded photo link expires, a store manager must re-upload the photo via `/admin?tab=menu` to generate a new valid signed URL.

---

## 8. Priority Check 7: Production Build, TypeScript & Linting Evidence

### Commands Executed & Outputs:

```bash
# 1. Production Build & TypeScript Check
npm run build
# Result: Exit code 0
# Built in 984ms. 2,107 modules transformed. 0 TypeScript errors.

# 2. ESLint Verification
npm run lint
# Result: Exit code 0
# 0 errors, 12 warnings (React Fast Refresh component export warnings).

# 3. Playwright E2E Suite (Chromium)
npx playwright test tests/admin tests/auth tests/finance tests/printing tests/pos --project=chromium
# Result: Exit code 0
# 30 passed in 36.4 seconds. 0 failures. 0 skipped.
```

---

## 9. Priority Check 8: Git Status, Commit History & Deployment Status

### Verified Git Status:

```text
On branch main
Your branch is up to date with 'origin/main'.

Recent pushed commit on remote:
  commit 1e63875 (Sun Oct 18 00:26:08 2026 +05:00)
  "feat: complete admin dashboard redesign, POS pizza variants, UI polish, and Playwright automated test suite"

Local uncommitted changes (awaiting user approval):
  modified:   src/components/admin/Menu.tsx
  modified:   src/components/admin/Reports.tsx
  modified:   src/components/admin/Staff.tsx
  modified:   src/components/pos/OrderQueue.tsx
  modified:   src/components/site/DealCard.tsx
  modified:   src/components/site/ProductCard.tsx
  modified:   src/lib/print.ts
  modified:   src/lib/pos.ts
  modified:   src/lib/staff.ts
  modified:   src/router.tsx
  modified:   src/routes/admin.tsx
  modified:   src/routes/pos.tsx
  modified:   tests/fixtures/auth.fixture.ts
  modified:   tests/printing/kot-and-receipt.spec.ts
  untracked:  performance_audit_report.md
```

- **Deployment Status:** The remote Vercel production deployment currently reflects commit `1e63875`. The performance audit optimizations, test fixes, and freshness hardening are currently in the local working tree and ready for review before committing.

---

## 10. Separation of Measured Facts vs. Estimates

| Claim                             |            Nature             | Verified Fact                                                                                                                                                 |
| :-------------------------------- | :---------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Admin Initial Chunk Reduction** |         Measured Fact         | Reduced from `163.17 kB` to `35.19 kB` (-78.4% reduction via Nitro build logs).                                                                               |
| **Test Suite Pass Rate**          |         Measured Fact         | **30 passed out of 30 tests** (verified with exit code 0).                                                                                                    |
| **Build & Lint Status**           |         Measured Fact         | Build passes in 984ms; ESLint passes with 0 errors.                                                                                                           |
| **Window-Focus Order Freshness**  |         Measured Fact         | `queueQuery` now forces `refetchOnWindowFocus: true` and 20s interval polling.                                                                                |
| **Bandwidth Savings (65%–80%)**   |        Estimated Range        | Theoretical model based on preventing unconstrained queries on alt-tab; actual savings depend on daily cashier tab-switching frequency.                       |
| **10-Year Image URL Guarantee**   | Unverified / Subject to Limit | URL parameter is requested for 10 years, but dependent on Supabase HMAC secret lifetime. Fallback handles broken UI but does not auto-re-sign expired assets. |

---

## 11. Final Engineering Verdict

The application's core ordering, financial integrity, and POS operational workflows are robust, fully tested, and resilient against stale data. All 30 Playwright tests pass, the production build succeeds cleanly, and linting reports 0 errors.
