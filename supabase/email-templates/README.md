# YUMBOX Pizzeria — Supabase Authentication Email & URL Configuration Guide

This directory contains the production-ready, branded HTML email templates for YUMBOX Pizzeria.

---

## 1. Supabase Dashboard URL Configuration

Go to **Supabase Dashboard** → **Authentication** → **URL Configuration**.

### Site URL
Set the primary production domain of your deployment:
```text
https://yumboxpizzeria.vercel.app
```
*(Or your custom domain, e.g. `https://yumboxpizzeria.com` if using one)*

### Redirect URLs (Allowlist)
Add the following exact URLs to the Redirect URLs allowlist:
```text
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
* **Subject**: `Welcome to YUMBOX Pizzeria — Confirm your email`
* **Body**: Copy and paste the entire HTML content of [`confirm-signup.html`](./confirm-signup.html)

### B. Reset password ("Reset password")
* **Subject**: `Reset your YUMBOX Pizzeria password`
* **Body**: Copy and paste the entire HTML content of [`reset-password.html`](./reset-password.html)

### C. Change email address ("Change email address")
* **Subject**: `Confirm your new email address — YUMBOX Pizzeria`
* **Body**: Copy and paste the entire HTML content of [`change-email.html`](./change-email.html)

### D. Magic link ("Magic link")
* **Subject**: `Your YUMBOX Pizzeria sign-in link`
* **Body**: Copy and paste the entire HTML content of [`magic-link.html`](./magic-link.html)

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
