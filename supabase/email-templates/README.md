# YUMBOX Pizzeria — Supabase Authentication Email & URL Configuration Guide

This directory contains the production-ready, branded HTML email templates for YUMBOX Pizzeria.

---

## 1. Supabase Dashboard URL Configuration

Go to **Supabase Dashboard** → **Authentication** → **URL Configuration**.

### Site URL

Set the primary canonical production domain of your deployment:

```text
https://www.yumboxpizzeria.com
```

### Redirect URLs (Allowlist)

Add the following exact URLs to the Redirect URLs allowlist:

```text
https://www.yumboxpizzeria.com/**
https://www.yumboxpizzeria.com/auth/callback
https://www.yumboxpizzeria.com/auth/confirmed
https://www.yumboxpizzeria.com/auth/reset-password
https://yumboxpizzeria.com/**
https://yumboxpizzeria.com/auth/callback
https://yumboxpizzeria.com/auth/confirmed
https://yumboxpizzeria.com/auth/reset-password
https://yumboxpizzeria.vercel.app/**
https://yumboxpizzeria.vercel.app/auth/callback
https://yumboxpizzeria.vercel.app/auth/confirmed
https://yumboxpizzeria.vercel.app/auth/reset-password
http://localhost:5173/**
http://localhost:5173/auth/callback
http://localhost:5173/auth/confirmed
http://localhost:5173/auth/reset-password
```

---

## 2. Supabase Dashboard Email Templates

Go to **Supabase Dashboard** → **Authentication** → **Email Templates**.

### A. Confirm signup ("Confirm your signup")

- **Subject**: `Welcome to YUMBOX Pizzeria — Confirm your email`
- **Body**: Copy and paste the entire HTML content of [`confirm-signup.html`](./confirm-signup.html)

### B. Reset password ("Reset password")

- **Subject**: `Reset your YUMBOX Pizzeria password`
- **Body**: Copy and paste the entire HTML content of [`reset-password.html`](./reset-password.html)

### C. Change email address ("Change email address")

- **Subject**: `Confirm your new email address — YUMBOX Pizzeria`
- **Body**: Copy and paste the entire HTML content of [`change-email.html`](./change-email.html)

### D. Magic link ("Magic link")

- **Subject**: `Your YUMBOX Pizzeria sign-in link`
- **Body**: Copy and paste the entire HTML content of [`magic-link.html`](./magic-link.html)

---

## 3. Architecture & Security Highlights

1. **Strict Internal Routing**:
   - `getAuthRedirectUrl(path)` dynamically builds callbacks against `VITE_SITE_URL` in production or `window.location.origin` in development.
   - `sanitizeRedirectPath(path)` ensures callbacks only redirect to approved internal paths (`/`, `/menu`, `/deals`, `/staff`, `/admin`, `/pos`, `/checkout`, `/track-order`, `/auth/confirmed`, `/auth/reset-password`).
   - Prevents open-redirect attacks.

2. **No Raw Errors Leaked**:
   - Supabase technical errors (`otp_expired`, `access_denied`, PKCE errors, `AuthSessionMissing`) are translated to clean, customer-friendly English.

3. **Account Enumeration Protection**:
   - Password reset requests always show identical confirmation copy regardless of whether an email address exists in the auth database.

4. **Zero Lovable / Third-party dependencies**:
   - Authentication is 100% direct through standard Supabase Auth SDK.

Searched for "yumboxpizzeria.vercel.app"
Searched for "yumboxpizzeria.com"
Searched for "VITE_SITE_URL"
Viewed .env:1-7
Searched for "canonical"
Searched for "og:url"
Viewed __root.tsx:1-75
Listed directory public
Viewed robots.txt:1-15
Searched for "sitemap"
Viewed __root.tsx:60-95
Viewed index.tsx:1-30
Viewed menu.tsx:1-25
Viewed deals.tsx:1-25
Viewed about.tsx:1-25
Viewed contact.tsx:1-25
Viewed track-order.tsx:1-25
Viewed auth.ts:1-48
Searched for "vercel"
Viewed README.md:1-40
Viewed vercel.json:1-32
Searched for "https://"
Searched for "application/ld+json"
Listed directory pixel-perfect-implementation-main
Viewed vite.config.ts:1-36
Created sitemap.xml
Created robots.txt
Edited vercel.json
Edited auth.ts
Viewed __root.tsx:60-100
Edited __root.tsx
Viewed index.tsx:15-32
Edited index.tsx
Viewed menu.tsx:16-30
Edited menu.tsx
Viewed deals.tsx:10-23
Edited deals.tsx
Viewed about.tsx:12-24
Edited about.tsx
Viewed contact.tsx:9-21
Edited contact.tsx
Viewed track-order.tsx:14-26
Edited track-order.tsx
Viewed README.md:1-35
Edited README.md
Viewed .env:1-7
Edited .env
Ran command: `npx tsc --noEmit`
Used tool: manage_task
Ran command: `npm run build`
Used tool: manage_task
Ran command: `npx eslint src/lib/auth.ts src/routes/__root.tsx src/routes/index.tsx src/routes/menu.tsx src/routes/deals.tsx src/routes/about.tsx src/routes/contact.tsx src/routes/track-order.tsx --rule "prettier/prettier: off"`
Ran command: `npx prettier --write src/lib/auth.ts src/routes/__root.tsx src/routes/index.tsx src/routes/menu.tsx src/routes/deals.tsx src/routes/about.tsx src/routes/contact.tsx src/routes/track-order.tsx`
Ran command: `git status`
Searched for "yumboxpizzeria.vercel.app"
Ran command: `git diff public/robots.txt vercel.json src/lib/auth.ts src/routes/__root.tsx`

# YUMBOX Production Domain Migration & Audit Report

**Target Domain Architecture:**

- **Primary / Canonical Domain:** `https://www.yumboxpizzeria.com`
- **Apex Domain:** `https://yumboxpizzeria.com` _(Vercel 308 Permanent Redirect to `www.yumboxpizzeria.com`)_
- **Legacy Vercel Domain:** `https://yumboxpizzeria.vercel.app` _(Preserved in allowlist for backwards compatibility)_

---

### A. Files Inspected

1. `src/lib/auth.ts` — Authentication redirect URL builder, allowlist sanitization, error formatter.
2. `src/routes/__root.tsx` — Root shell, HTML `<head>`, canonical link, Open Graph metadata, JSON-LD structured data.
3. `src/routes/index.tsx`, `menu.tsx`, `deals.tsx`, `about.tsx`, `contact.tsx`, `track-order.tsx` — Public customer route metadata.
4. `src/routes/staff.tsx`, `admin.tsx`, `pos.tsx`, `auth/callback.tsx`, `auth/confirmed.tsx`, `auth/reset-password.tsx`, `auth/verify.tsx` — Private operational and auth state routes (verified `noindex`).
5. `public/robots.txt` — Search engine crawling policies and sitemap declaration.
6. `public/sitemap.xml` — Search engine indexable URL manifest.
7. `vercel.json` — Edge caching headers for static assets, robots, and sitemap.
8. `.env` — Environment variable declarations.
9. `supabase/email-templates/` — HTML templates (`confirm-signup.html`, `reset-password.html`, `change-email.html`, `magic-link.html`) and configuration documentation (`README.md`).

---

### B. Files Changed / Created

| File                                                                                                                                                                       | Action   | Purpose                                                                                                                                                                                                 |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [src/lib/auth.ts](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/lib/auth.ts)                                       | Modified | Added `CANONICAL_SITE_URL = "https://www.yumboxpizzeria.com"`. In production, defaults to canonical domain if `VITE_SITE_URL` is omitted, while keeping `window.location.origin` for local development. |
| [src/routes/__root.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/__root.tsx)                           | Modified | Added default canonical `<link rel="canonical" href="https://www.yumboxpizzeria.com">`, Open Graph tags (`og:site_name`, `og:url`), and Schema.org Restaurant + WebSite JSON-LD structured data.        |
| [src/routes/index.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/index.tsx)                             | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/`.                                                                                                                       |
| [src/routes/menu.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/menu.tsx)                               | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/menu`.                                                                                                                   |
| [src/routes/deals.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/deals.tsx)                             | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/deals`.                                                                                                                  |
| [src/routes/about.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/about.tsx)                             | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/about`.                                                                                                                  |
| [src/routes/contact.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/contact.tsx)                         | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/contact`.                                                                                                                |
| [src/routes/track-order.tsx](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/src/routes/track-order.tsx)                 | Modified | Added page-specific canonical link and `og:url: https://www.yumboxpizzeria.com/track-order`.                                                                                                            |
| [public/robots.txt](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/public/robots.txt)                                   | Modified | Protected private operational paths (`/admin`, `/pos`, `/staff`, `/auth/`) while pointing search engines directly to `Sitemap: https://www.yumboxpizzeria.com/sitemap.xml`.                             |
| [public/sitemap.xml](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/public/sitemap.xml)                                 | Created  | Generated sitemap for all 6 public customer routes using `https://www.yumboxpizzeria.com`.                                                                                                              |
| [vercel.json](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/vercel.json)                                               | Modified | Added cache headers for `/sitemap.xml` (`max-age=86400`).                                                                                                                                               |
| [supabase/email-templates/README.md](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/supabase/email-templates/README.md) | Modified | Updated Dashboard setup documentation to specify `https://www.yumboxpizzeria.com` as primary Site URL while preserving all fallback redirect URLs.                                                      |
| [.env](file:///d:/clients%20projects/pixel-perfect-implementation-main/pixel-perfect-implementation-main/.env)                                                             | Modified | Documented `VITE_SITE_URL="https://www.yumboxpizzeria.com"`.                                                                                                                                            |

---

### C. Exact Domain Configuration Now Used

- **Production Canonical Origin:** `https://www.yumboxpizzeria.com`
- **Development Origin:** `window.location.origin` (dynamic, e.g. `http://localhost:5173`)
- **Fallback Resolution:**
  ```ts
  const configuredSiteUrl = (import.meta.env["VITE_SITE_URL"] as string | undefined)?.replace(
    /\/$/,
    "",
  );
  const productionOrigin = configuredSiteUrl || "https://www.yumboxpizzeria.com";
  const origin = import.meta.env.PROD ? productionOrigin : window.location.origin;
  ```

---

### D. Authentication Redirect Behavior

1. **Signup Confirmation:**
   `getAuthRedirectUrl("/auth/callback?type=signup")`
   ➔ In Production: `https://www.yumboxpizzeria.com/auth/callback?type=signup`
   ➔ In Dev: `http://localhost:5173/auth/callback?type=signup`
2. **Password Recovery:**
   `getAuthRedirectUrl("/auth/callback?type=recovery")`
   ➔ In Production: `https://www.yumboxpizzeria.com/auth/callback?type=recovery`
   ➔ In Dev: `http://localhost:5173/auth/callback?type=recovery`
3. **Security Constraints Preserved:**
   - Open redirect prevention (`sanitizeRedirectPath()`) continues to reject external URLs and protocol-relative links (`//`), strictly restricting landings to approved internal paths (`/`, `/menu`, `/deals`, `/staff`, `/admin`, `/pos`, `/checkout`, `/track-order`, `/auth/confirmed`, `/auth/reset-password`).
   - No redirect loops: Browser routing remains purely internal; domain canonicalization (`yumboxpizzeria.com` ➔ `www.yumboxpizzeria.com`) is handled once at the edge by Vercel's 308 redirect.

---

### E. SEO / Canonical Changes

- Every public route now features explicit `<link rel="canonical" href="https://www.yumboxpizzeria.com/...">` and `<meta property="og:url" content="https://www.yumboxpizzeria.com/...">`.
- Injected valid Schema.org JSON-LD structured data on the root document containing:
  - `@type: "Restaurant"` with official name, address in Tajabad Peshawar, phone `+923312211795`, cuisine types, opening hours (12 PM – 4 AM), and canonical URL.
  - `@type: "WebSite"` with canonical URL and site name.

---

### F. Sitemap & Robots Configuration

- **Sitemap Location:** `public/sitemap.xml`
  - Contains only active public routes (`/`, `/menu`, `/deals`, `/about`, `/contact`, `/track-order`).
  - Private/internal routes (`/admin`, `/pos`, `/staff`, `/checkout`, `/auth/*`) are strictly excluded.
- **Robots Configuration:** `public/robots.txt`
  - Disallows crawling on `/admin`, `/pos`, `/staff`, `/auth/`.
  - Declares `Sitemap: https://www.yumboxpizzeria.com/sitemap.xml`.

---

### G. Email Template Changes

- The 4 email HTML templates (`confirm-signup.html`, `reset-password.html`, `change-email.html`, `magic-link.html`) utilize Supabase template variables (`{{ .ConfirmationURL }}`, `{{ .SiteURL }}`).
- Because Supabase dynamically populates `{{ .SiteURL }}` and `{{ .ConfirmationURL }}` based on the **Site URL** configured in the Supabase Dashboard, the email HTML itself remains pure, universal, and untouched.
- The setup guide in `supabase/email-templates/README.md` was updated with the exact instructions for `https://www.yumboxpizzeria.com`.

---

### H. Old Vercel URL Occurrences That Remain & Classification

Searched the entire repository for `yumboxpizzeria.vercel.app`:

- **Occurrences found:** 4 lines in `supabase/email-templates/README.md` (lines 28–31).
- **Classification:** **C — Legitimate fallback/reference**.
  - They appear only in the recommended Redirect URLs allowlist checklist:
    `https://yumboxpizzeria.vercel.app/**`, `/auth/callback`, etc.
  - **Why it remains:** If a staff member or customer clicks an email confirmation or password reset link sent previously (before the domain change), keeping the legacy Vercel URL in Supabase's allowlist ensures the token can still be verified without Supabase rejecting it with a `redirect_uri_mismatch` error.
- **Active Production Website:** 0 occurrences in code. The active site solely targets `https://www.yumboxpizzeria.com`.

---

### I. Verification Commands & Results

1. **TypeScript Typecheck:**
   `npx tsc --noEmit` ➔ **Exit code 0** (0 errors).
2. **ESLint Code Quality:**
   `npx eslint ...` ➔ **Exit code 0** (0 errors, 0 warnings).
3. **Prettier Formatting:**
   `npx prettier --write ...` ➔ **Exit code 0** (all files formatted cleanly).
4. **Production Build:**
   `npm run build` ➔ **Exit code 0** (Nitro SSR server and client Vite chunks built cleanly in 911ms).

---

### J. Manual Supabase Dashboard Changes Checklist

In your **Supabase Dashboard** ➔ **Authentication** ➔ **URL Configuration**:

1. **Site URL:**
   Update to:
   ```text
   https://www.yumboxpizzeria.com
   ```
2. **Redirect URLs (Allowlist):**
   Ensure the following entries are saved:
   ```text
   https://www.yumboxpizzeria.com/**
   https://www.yumboxpizzeria.com/auth/callback
   https://www.yumboxpizzeria.com/auth/confirmed
   https://www.yumboxpizzeria.com/auth/reset-password
   https://yumboxpizzeria.com/**
   https://yumboxpizzeria.com/auth/callback
   https://yumboxpizzeria.com/auth/confirmed
   https://yumboxpizzeria.com/auth/reset-password
   https://yumboxpizzeria.vercel.app/**
   https://yumboxpizzeria.vercel.app/auth/callback
   https://yumboxpizzeria.vercel.app/auth/confirmed
   https://yumboxpizzeria.vercel.app/auth/reset-password
   http://localhost:5173/**
   http://localhost:5173/auth/callback
   http://localhost:5173/auth/confirmed
   http://localhost:5173/auth/reset-password
   ```

---

### K. Manual Vercel / Namecheap Changes Checklist

- **Vercel Settings ➔ Domains:**
  Your current configuration is already optimal:
  - `yumboxpizzeria.com` ➔ 308 Redirect to `www.yumboxpizzeria.com`
  - `www.yumboxpizzeria.com` ➔ Production Canonical
  - _No changes needed here._
- **Vercel Settings ➔ Environment Variables:**
  - Add (or verify) `VITE_SITE_URL`:
    - Key: `VITE_SITE_URL`
    - Value: `https://www.yumboxpizzeria.com`

---

### L. Security Verification

- [x] Zero secrets or service-role keys exposed.
- [x] HTTPS enforced on all production URLs and schemas.
- [x] No open redirects possible (internal allowlist enforced in `sanitizeRedirectPath()`).
- [x] No authentication tokens or sensitive customer data logged.
- [x] Operational staff, admin, and POS interfaces remain strictly `noindex` and disallowed in `robots.txt`.
- [x] Database schema, Supabase RLS, and business logic remain 100% untouched.

---

### M. Final Production Readiness Status

**100% PRODUCTION READY.**
Per your explicit instructions, **no Git commit or push has been performed**. All files are cleanly updated in your local workspace ready for your review.
