# YUMBOX — Meta Ads Landing Audit (speed, UX, tracking)

**Date:** 2026-11-14 · **Audited:** live site `https://www.yumboxpizzeria.com` (deployed commit `cb4bad7`) plus the same code as a local production build.
**Method:** real measurements only. Throttled phone runs (Pixel 7 profile, 390px, 4× slow CPU) on "Slow 4G" (1.6 Mbps, 150 ms) and "Fast 4G" (9 Mbps, 40 ms); `curl` timings of the live server and CDN; screenshots at 390×660 (the visible area inside the Facebook/Instagram in-app browser); code review of tracking.
**No code was changed for this audit.**

---

## 1. Verdict

The site **looks** right for ads now, but it is **not ready to spend ad money on yet**:

1. **Meta can't see your orders.** The Meta Pixel script is never loaded, so `AddToCart`/`Purchase` events are never sent. Meta can't optimise for orders and you can't measure cost per order.
2. **On a phone, the main buttons are dead for 10–20+ seconds.** The page *shows* quickly, but "Choose & Add" / "Add to Cart" only work after all JavaScript has loaded and started. On a Pakistani mobile connection that took 15–24 s in our tests. Ad visitors tap, nothing happens, and they leave.
3. **The landing pages don't show the offer.** On `/deals`, the first screen inside the Instagram/Facebook browser has **no deal and no price**, plus a button that sends people *away* from deals.

Everything else (design, checkout, mobile layout) is in good shape after the last round of work.

---

## 2. Measured results

### 2.1 Server response (time until the browser gets the first byte of HTML)
| Measurement | Result |
|---|---|
| Live homepage, first request (cold) | **4.6 s** |
| Live `/`, `/deals`, `/menu`, warm (15 requests) | **1.4 – 2.6 s** |
| Where the page is built | `X-Vercel-Id: bom1::iad1`: visitor enters at Mumbai, but the page is rendered in **Washington DC (US East)** |
| HTML caching | None: `Cache-Control: max-age=0`, `X-Vercel-Cache: MISS` on every request |
| Supabase from Pakistan (one small query) | 0.37 – 0.58 s (database work itself: 6 ms; the rest is distance) |
| Static files (JS/images) on the CDN | Good: Brotli, `immutable`, `HIT` |

Each page waits for the US server, which then waits for Supabase (3 queries), before anything is sent.

### 2.2 Phone, live site (Pixel 7, 4× slower CPU)
| Page | Network | First paint | Largest content (LCP) | **Buttons work (hydrated)** |
|---|---|---|---|---|
| `/` | Slow 4G | 3.6 – 4.3 s | 5.2 – 12.0 s | **15 – 22 s** |
| `/deals` | Slow 4G | 3.3 – 12.3 s | 11.4 – 12.3 s | **18 – 22 s** |
| `/menu` | Slow 4G | 6.0 – 7.2 s | 6.0 – 7.2 s | **17 – 41 s** |
| `/` | Fast 4G | 3.0 s | 12.3 s | **24 s** |
| `/deals` | Fast 4G | 4.1 s | 5.1 s | **20 s** |

Note: these runs go over this machine's real internet in Pakistan (a 110 KB file took about 1 s to download), so they include real local network speed. That is close to what ad visitors on mobile data experience.

### 2.3 Phone, local production build (no real internet; isolates the app's own cost)
| Page | First paint | LCP | Buttons work |
|---|---|---|---|
| `/` | 6.9 – 7.3 s | 9.2 – 10.3 s | 13.0 – 13.9 s |
| `/deals` | 5.5 – 5.9 s | 5.5 – 5.9 s | 10.8 – 11.2 s |
| `/menu` | 5.2 – 5.8 s | 5.2 – 5.8 s | 13.7 – 14.3 s |

(The local Node server sends JS uncompressed, so these numbers are pessimistic for JS size but free of internet distance.) **Even with no internet distance, the buttons take 11–14 s on a mid-range phone on Slow 4G.** Google's "good" targets are LCP ≤ 2.5 s and interactive within a few seconds.

### 2.4 What the homepage downloads
| Item | Size |
|---|---|
| JavaScript | **56 files, 326 KB compressed (1.0 MB unzipped)** |
| Largest JS: React + router (`index`) | 108 KB |
| Full Supabase client incl. Realtime + Auth (`client`) | **56 KB**. Customer pages use neither Realtime nor Auth |
| Framer Motion (`useCartFly` chunk) | **49 KB**, only for the "fly to cart" animation and small tap effects |
| Zod (form validation) | 13 KB |
| CSS | 149 KB unzipped (~23 KB compressed) |
| Fonts (Google, 3 families) | 87 KB, from a third-party server |
| Images | 620 KB on `/`, 881 KB on `/menu`. Staff-uploaded product photos are **111–168 KB each** (1080×1080) and are shown in ~170 px cards |

Route chunks for pages the visitor isn't on (admin, order-confirmation, track-order, menu) are also fetched on `/deals`.

---

## 3. Findings

Format: **ID · where · priority**, then what's wrong, why it matters for ads, and the fix.

### Critical

**M-1 · Meta Pixel not installed · Critical**
- *What:* `src/lib/analytics.ts` calls `window.fbq(...)` *only if it exists*, but nothing in the app loads the Pixel script. No `PageView` is ever sent. The events also don't follow Meta's format: `Purchase` has no `currency: "PKR"`, and there are no `content_ids` or `content_type`. There's no Conversions API (server-side) either, so iPhone users and ad-blockers would be lost even with the Pixel.
- *Why:* Meta optimises delivery on conversion events. With none, the campaign can only optimise for clicks. You pay for visitors who don't order and can't see cost per order or ROAS.
- *Fix:* Load the Pixel (needs your **Pixel ID**) after the page is interactive. Send `PageView` on every route change. Map events to Meta's format (`value`, `currency: "PKR"`, `content_ids`, `content_type: "product"`, `num_items`) and send `Purchase` once with `eventID` = order token for de-duplication. Phase 2: Conversions API from the server using the same `eventID` (needs a Meta access token stored as a server secret).

**M-2 · Buttons dead until hydration · Critical**
- *What:* The deal and product actions ("Choose & Add", "Add to Cart", "+") are JavaScript buttons. They do nothing until the whole app has loaded and React has attached to the page: **11–24 s** measured on phones. Plain links (Order Now, See deals) work earlier.
- *Why:* An ad visitor's first tap is on the offer. A dead tap feels broken and the visitor leaves, and you still pay for the click.
- *Fix:* (a) Make the app interactive much sooner (M-4, M-5, M-6). (b) Give each deal a no-JavaScript fallback: render the button inside a link to `/deals?deal=<slug>`. Before hydration the tap still loads the deal with its options open; after hydration it behaves as now.

**M-3 · Landing page doesn't show the offer · Critical**
- *What (screenshots at 390×660):* `/deals`: the first screen is the heading "Best deals in Peshawar", a **"Browse the full menu"** button and a burger photo. **No deal or price is visible** until the visitor scrolls. `/`: heading, text and buttons only; no food or price visible.
- *Why:* The ad promises a specific deal and price. If the landing doesn't repeat it immediately, many people bounce. "Browse the full menu" pulls them away from the deal they clicked for.
- *Fix:*
  - On `/deals`, drop the big hero on phones (keep a one-line title) so the first deal card with price and button is in view.
  - Replace "Browse the full menu" with an in-page jump, or remove it on this page.
  - Add per-ad deep links: `/deals?deal=yum-deal-1` scrolls to and highlights that deal (or opens its options). Each ad creative can then point at exactly what it shows.

### High

**M-4 · Page is built in the US with no caching · High**
- *What:* Vercel renders every page in `iad1` (US East) and HTML is never cached, so every visit waits 1.4–2.6 s (4.6 s cold) before anything is sent.
- *Why:* That's a slow start for every ad visitor, and the cold-start case hits exactly when a campaign starts or after quiet periods (late night, which is your peak).
- *Fix:*
  - **(1)** Cache public pages at the CDN: for `/`, `/deals`, `/menu`, `/about`, `/contact`, send `Cache-Control: public, s-maxage=60, stale-while-revalidate=600`. Menu and deals are the same for every visitor, so HTML then comes from the Mumbai edge in ~0.1–0.3 s and refreshes in the background. Admin price changes would show within about a minute. Checkout, order-confirmation and staff pages stay uncached.
  - **(2)** Run the functions in the region nearest your **Supabase database**. Check the region in the Supabase dashboard. If it's Mumbai (`ap-south-1`), set Vercel's function region to `bom1`.
  - This needs no database change.

**M-5 · Unneeded JavaScript on customer pages · High**
- *What:* Framer Motion (49 KB) for small animations, and the full Supabase client with Realtime + Auth (56 KB) on pages that only read the menu and place orders. Together that's about **105 KB of the 326 KB**, and more on slow phones because all of it must be parsed and run before buttons work.
- *Fix:*
  - Replace the few Framer Motion uses on customer pages (fly-to-cart, tap scale, page fade, scroll fade) with CSS animations. Keep Framer only where staff screens need it, if anywhere.
  - Use a read-only database client for public pages (`@supabase/postgrest-js` is already installed as part of `supabase-js`; no new package). Keep the full client for staff pages and auth.
  - Stop pre-fetching admin, tracking and confirmation route code on customer pages.
  - *Expected:* roughly a third less JS (estimate, to be measured after the change).

**M-6 · Images compete with JavaScript on slow networks · High**
- *What:* On slow connections Chrome loads "lazy" images far below the screen early. On `/menu` that's 881 KB of images downloading alongside the JS. Staff-uploaded photos are full 1080 px files (111–168 KB) shown in ~170 px cards.
- *Fix:*
  - Add `fetchpriority="low"` to all below-the-fold card images.
  - Resize uploads in the admin before saving: create a 480 px card version alongside the full one at upload time (admin code only, no schema change; the existing `image_url` stays the full one, so we'd store the card copy by naming convention).
  - Optional: Supabase image transformations (paid plan feature).

**M-7 · Announcement bar promotes a deal that doesn't exist · High**
- *What:* The bar says "YUMBOX DEAL OF THE DAY | Zinger Burger + Fries + Drink **Rs. 549**" and links to `/deals`. None of the 12 active deals is a Rs. 549 Zinger combo.
- *Why:* If an ad uses the same offer, the visitor lands, sees it, taps, and can't find it. That's lost trust and lost orders.
- *Fix (owner):* either create that deal in Admin → Deals, or change the announcement text in Admin → Settings. (Technical option: link the bar to a specific deal slug instead of the deals page.)

**M-8 · Time-limited deals shown all day · High**
- *What:* "Night Owl", "Night Bite", "Night Feast" ("Midnight deal 10 PM – 4 AM") and "MEGA MONDAY DEAL" can be ordered at any time, any day.
- *Why:* If you run ads on these, people ordering at 3 PM or on Friday get a call saying it's not available. That's a bad first experience from an ad.
- *Fix:* Show "Available 10 PM – 4 AM" / "Mondays only" on the card and disable "Add" outside the window. This needs **your decision** on whether to enforce it (and ideally a time window stored with the deal, which is a schema change).

### Medium

**M-9 · No photos for any of the 12 deals · Medium**
Ads usually show a food photo; the landing then shows a YUMBOX logo or a generic stock image instead. Upload one real photo per deal in Admin → Deals, ideally the same one used in the ad creative.

**M-10 · No ad attribution saved · Medium**
`utm_source`, `utm_campaign` and `fbclid` are dropped. Save them for the session and attach them to the order (and to Pixel/CAPI events) to see which ad produced which order. Storing them *on the order* needs a schema change. Sending them with the Pixel doesn't.

**M-11 · Third-party fonts · Medium**
The three Google font families (87 KB) come from another server that the phone must connect to first. Self-host the 3 font files with `preload` for the heading font, or use the system font for body text. *Expected:* faster first paint on slow networks.

**M-12 · "Today's deal" pop-up on ad landings · Medium**
On `/` (not `/deals`) a promo card appears after 8 s. For ad visitors already focused on an offer, a second offer can distract. Suppress it when the visit came from an ad (`utm_source=facebook|instagram` or `fbclid`).

**M-13 · Menu page HTML is heavy · Medium**
`/menu` sends 249 KB of HTML (all 65 items rendered plus the same data embedded for the browser). Fine on Wi-Fi, but slow on mobile data. Rendering only the first sections on the server and the rest after load would cut this. Lower priority if ads land on `/deals`.

### Low

**M-14 · "Add to cart" then 3 more steps** · Ad → deal → choose flavour → add → cart → checkout → 3 fields → place order is acceptable. A small win: after adding a deal from an ad landing, show a "Checkout now" button in the confirmation toast to skip the cart drawer.

**M-15 · Trust signals** · After removing the fake "5.0 · 8 reviews" badge, there's no social proof on landings. If you have real Google reviews, show the live rating and count from Settings near the deals.

---

## 4. Ad-to-order path (phone, `/deals` landing)

| Step | Today | Problem |
|---|---|---|
| 1. Land from ad | Hero fills the screen, no deal visible | M-3 |
| 2. Scroll to the deal, tap "Choose & Add" | Does nothing for 11–24 s | M-2 |
| 3. Pick flavour + drink, "Add to order" | Works once loaded | — |
| 4. Open cart → Checkout | Sticky "View cart" bar | M-14 (minor) |
| 5. Name, phone, address → Place order | Good: clear totals, sticky button | — |
| 6. Meta records the purchase | **No** | M-1 |

---

## 5. Recommended order of work

**Before spending on ads (about 2–3 days):**
1. M-1 Meta Pixel + correct events (needs your Pixel ID).
2. M-3 Deals landing shows the offer in the first screen, plus per-deal links.
3. M-2 No-JS fallback on deal buttons.
4. M-4 CDN caching of public pages, and the Vercel region matched to Supabase (needs your Supabase region).
5. M-7 Fix the Rs. 549 announcement (Admin → Settings, your call).

**Next (about 2–3 days):**
6. M-5 Remove Framer Motion from customer pages, read-only DB client, no admin code on customer pages.
7. M-6 Lower image priority below the fold; resize uploads.
8. M-11 Self-host fonts.
9. M-12 No pop-up for ad visitors.
10. M-10 Save UTM/fbclid (Pixel part only, unless you approve a schema change).

**Your decisions / inputs needed:** Pixel ID (and later a Conversions API token), Supabase region, the Rs. 549 announcement, whether midnight/Monday deals should be blocked outside their times (M-8), and deal photos (M-9).

**Target after the first two phases** (to be re-measured, not promised): HTML from cache in under 0.3 s, LCP under 2.5 s on 4G, and buttons working within ~5 s on a mid-range phone on Slow 4G.

---

## 6. Implementation round 1 (2026-11-15)

**Owner inputs:** Pixel: *skip for now*. Supabase region: **Singapore (ap-southeast-1)**. Rs. 549 deal: **not confirmed**, so no Rs. 549 ad or landing until it exists as a real deal.
**Not committed, not deployed.** No database, SQL, RLS or RPC changes.

### 6.1 Root cause of the slow tap (from Chrome performance traces, not assumed)
1. **Request waterfall.** The page component code was split into separate files that the phone only discovered after the 108 KB main bundle had downloaded and run. A 3–4 step chain: main bundle → page chunk → dialog/icon chunks → Logo/DealOptionsDialog. On `/deals` the last files weren't even *requested* until 9.9 s.
2. **Unneeded libraries on every customer page.** The full Supabase client (Auth + Realtime, pulled in by a global middleware and by the menu queries) and Framer Motion.
3. **Main-thread work.** Running the main bundle (~0.7 s) plus hydration (~0.6 s) on a mid-range phone. Hydration itself was cut by shipping less code.

### 6.2 What changed
| Area | Change | Files |
|---|---|---|
| Waterfall | Ad landing pages (`/`, `/menu`, `/deals`, `/deal/:slug`) are no longer code-split, so the HTML preloads all their code in one go. Other pages stay split and preload when a link is touched (`defaultPreload: "intent"`). POS/admin untouched. | `vite.config.ts`, `src/router.tsx` |
| Less JS | Customer queries use a read-only REST client (`@supabase/postgrest-js`, already installed via supabase-js and now listed directly). The full Supabase client loads only for staff pages; the global auth middleware imports it on demand (the app has no server functions). | `src/integrations/supabase/public.ts`, `auth-attacher.ts`, `lib/menu.ts`, `lib/orders.ts`, `routes/checkout.tsx`, `package.json` |
| Less JS | Framer Motion removed from the site: fly-to-cart uses the browser's Web Animations API, page fade uses CSS. Unused `FadeInOnScroll` deleted. | `components/motion/*` |
| Dead taps | Deal buttons on `/deals` are real links to `/deal/<slug>`. Before JavaScript is ready a tap opens the landing page; after, it opens the options dialog as before. | `DealCard.tsx` |
| Ad landing | **New `/deal/<slug>` page**: deal name, price and "What's included" on the first screen, choices as real form radio buttons, sticky "Order now". It works **without JavaScript** (form submits to `/checkout?add=<slug>&o0=…`; checkout re-checks the choices against the live menu, adds the deal once and cleans the URL). With JavaScript it adds to the cart instantly and opens checkout. Unknown or ended deals show a friendly "not available" page. | `routes/deal.$slug.tsx`, `lib/dealOrder.ts`, `routes/checkout.tsx` |
| First screen | `/deals` on phones: hero and "Browse the full menu" removed; a short "Deals" heading, then the first deal with price and button, all visible at 390×660. Deal images are 16:10 on phones. | `routes/deals.tsx`, `DealCard.tsx` |
| Server/CDN | Public pages send `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=600`, so Vercel's edge can serve the HTML. Checkout, confirmation and staff pages are not cached. | `lib/seo.ts`, route files |
| Region | Server rendering pinned to **Vercel `sin1` (Singapore)**, next to the database. Verified in the Vercel build output (`.vc-config.json` → `"regions": ["sin1"]`). | `vite.config.ts` |
| Images | Below-the-fold card images `fetchpriority="low"`; the first deal on `/deals` loads eagerly with high priority. | card components |

### 6.3 Measured results (Pixel 7 profile, 4× slower CPU, "Slow 4G")
**Like-for-like** (local production server, no compression, same setup as §2.3):
| Page | Buttons work: before → after | LCP: before → after | Main-thread blocking (TBT): before → after |
|---|---|---|---|
| `/` | 13.0–13.9 s → **9.3–9.4 s** | 9.2–10.3 s → **5.9–6.0 s** | ~420 ms → **~260 ms** |
| `/deals` | 10.8–11.2 s → **7.6–7.7 s** | 5.5–5.9 s → 5.8–5.9 s | ~400 ms → **~280 ms** |
| `/menu` | 13.7–14.3 s → **11.9 s** | 5.2–5.8 s → 4.5 s | ~540 ms → ~510 ms |

**Production-like** (same build behind Brotli compression, as Vercel serves it):
| Page | First paint | LCP | **Buttons work** | TBT |
|---|---|---|---|---|
| `/deal/yum-deal-1` (ad landing) | 1.3 s | **2.7 s** | **3.6 s** | 200 ms |
| `/` | 1.4–1.6 s | 4.1–4.5 s | **3.6–4.0 s** | ~270 ms |
| `/deals` | 1.4 s | 3.9 s | **4.6 s** | 336 ms |
| `/menu` | 1.4 s | 1.4 s | **5.1 s** | ~450 ms |

For reference, the live site today (old code, over this machine's real mobile-grade internet) took **15–24 s** until buttons worked (§2.2).

- Main JS bundle: 108 KB → 114 KB gzip (now includes all landing-page code). Total JS for a landing page: ~1.0 MB → **~690 KB** unzipped, in 34 files instead of 51–56.
- The edge-cache and Singapore-region gains only appear once deployed on Vercel; they can't be measured locally. Expected HTML from the edge in ~0.1–0.3 s instead of 1.4–4.6 s (to be confirmed after deploy).
- Not fixed: an ~0.9 s first-layout cost seen in headless traces (font shaping on a cold profile), and the remaining ~0.6 s hydration on slow phones.

### 6.4 Tests
- New: `tests/orders/deal-landing.spec.ts`, 7 tests × desktop + mobile = **14/14 passed**:
  - no-JS deal link
  - no-JS form submit
  - checkout adds the deal once and cleans the URL
  - JS "Order now"
  - tampered choices rejected
  - unknown deal page
  - cache headers
- Full suite against the production build: **125 passed, 5 failed**. The 5 are the same pre-existing POS/finance/printing tests that don't mock an open shift (they failed before any change).
- `tsc --noEmit`: 0 errors. ESLint on changed files: 0 errors.
- One existing layout test was adjusted to check the *visible* `h1` (`/deals` now has a phone h1 and a desktop h1, one of them `display:none`).

### 6.5 Still open
- **Meta Pixel + events** (skipped by owner). The code hook is ready; needs a Pixel ID.
- **Rs. 549 deal**: create it in Admin → Deals or change the announcement. Once it exists, its ad URL is `https://www.yumboxpizzeria.com/deal/<its-slug>`.
- **Deal photos** (M-9), **resize uploads** (M-6 part 2), **self-host fonts** (M-11), **pop-up for ad visitors** (M-12), **time-limited deals** (M-8, owner decision), **UTM capture** (M-10).
- **Before ads go live:** deploy, then re-measure on the live domain and test one real order on an actual phone (Instagram in-app browser).
