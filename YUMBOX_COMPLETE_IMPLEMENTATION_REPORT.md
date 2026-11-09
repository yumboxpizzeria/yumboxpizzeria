# YUMBOX — Complete UI/UX Implementation Report

**Date:** 2026-11-09 · **Branch:** `main` (uncommitted working tree on top of `1778e48`) · **Spec:** `YUMBOX_UI_UX_AUDIT.md`
**Nothing has been committed, pushed or deployed.** No database, migration, SQL, RLS or RPC files were changed (`git status supabase/` is empty).

---

## 1. Executive summary

All five phases were implemented and checked in a real browser and with automated tests, against both the dev server and the **production build**. The baseline was 63/68 desktop tests passing. The suite is now **123 tests**, with 55 new ones. Every new test passes. The **same 5 tests that failed before any change still fail**, for a reason unrelated to this work (§8.3).

**Critical problems found in the audit and now fixed:**

| # | Problem | Status |
|---|---|---|
| C-1 | Same deal with different flavours merged into one cart line, so the kitchen got the wrong food | **Fixed and covered by regression tests** (desktop and mobile) |
| C-2 | Server sent every page with `opacity:0`; nothing visible until JavaScript ran | **Fixed.** SSR HTML is visible; verified on 6 routes against the production build |
| C-3 | Full-screen loader on every first visit | **Removed** from customer pages; used only as the real loading state on `/pos` and `/admin` |
| C-4 | 2.18 MB PNG hero image plus endless animation | **Fixed.** AVIF/WebP in 3 sizes: 40 KB on phones, 106 KB on desktop; animation removed |
| C-5 | Homepage showed stale or random items ("Cold Drink" as a popular pick) | **Fixed** with honest, data-driven picks; fabricated "Bestseller/New" badges removed |
| C-6 | Two of three homepage deal cards had a blank image | **Fixed** |
| C-7 | POS buttons around 20×20px on a touchscreen | **Fixed.** All ticket and payment controls are now ≥ 40–44px |

**Found and fixed during implementation (not in the audit):**
- **Hydration mismatch on every page that loads shop settings.** The app never passed the server's query cache to the browser, so React discarded the server HTML and re-rendered. Now fixed with the router's built-in `dehydrate`/`hydrate` (no new dependency). A console-error test guards it.
- **Empty menu categories** (`sandwhich`, two midnight-deal categories) showed as tiles that led nowhere. They're now hidden on the site and in the POS.
- **WhatsApp number mismatch.** Code used `923312211795`, while Admin → Settings says `wa.me/923095458147`. The site now uses the Settings value.

**Final verified score: 79 / 100** (audit baseline 62). See §13 for why it isn't higher.

---

## 2. Phases and completed tasks

### Phase 1 — Critical correctness and stability ✅
1. **Cart identity** (`src/lib/cart.tsx`): new `cartLineKey()` includes sorted deal option names and the deal summary. Old saved carts are re-keyed on load (`normalizeLines`) without losing items. Quantity is capped consistently (`MAX_LINE_QTY`). Saved carts are **re-priced from the live menu** when they load, with a toast if anything changed. A `loaded` flag removes the "Your cart is empty" flash on checkout.
2. **SSR visibility**: `PageTransition` never animates the server-rendered first page, only later client navigations. Hero copy is plain markup (no `initial="hidden"`). The `SiteLoader` overlay is removed. `PizzaLoader` (kept as an independent component per AGENTS.md) is now the loading state for `/pos` and `/admin` staff sign-in.
3. **Hero assets**: `src/assets/hero/hero-{828,1280,1672}.{avif,webp}` in a `<picture>` with `srcset`/`sizes`, an AVIF `imageSrcSet` preload, correct width and height, and no infinite animation.
4. **Deal cards**: removed `lg:p-40`. The logo fallback is a centred 60%-width image at every breakpoint, and images use a fixed 4:3 frame.
5. **Curation**: `onePerCategory()` picks the first item (staff sort order) of each category, preferring items with their own uploaded photo. "Popular Picks — Peshawar's favourites" became **"Explore the menu — Something from every section"** (no popularity claim without data). The fabricated `bestsellers`/`newItems` sets and the 37-entry stale `foodIngredients` map were removed. Descriptions now come only from the database.
6. **Checkout overflow**: grid is `grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]` with `min-w-0`, and cart rows wrap. Tested at 375/390/768/1024/1366/1920.
7. **POS touch targets**: steppers 40×40, remove 40×40, discount chips 40px tall, inputs 40px, payment methods 48px, category chips 44px, queue actions use a new `touch` button size (44px).

### Phase 2 — Customer experience and conversion ✅
- **Menu**: one shared category order for tabs, sections, homepage and POS (`orderedCategories`). Pizza ranges come first and the Double Decker pizzas are no longer last after drinks. Tabs **jump to sections with scroll-spy** instead of hiding everything else. There's a sticky on-page **search** (matches name, description and category, and "pizza"), live result count, a helpful empty state, and old `?category=` and `#slug` deep links still work.
- **Product cards**: one-line description, stretched-button pattern (valid heading markup, whole card clickable), `aria-haspopup`.
- **Product dialog**: Radix radio group for size, checkbox cards for extras, labelled quantity buttons, a footer pinned outside the scroll area, and "Optional · up to N" hints.
- **Deals**: flavours now come from the **live menu categories** (pan → *The Ultimate Pan*, stuffed → *The Thin Edge*), so inactive pizzas can't be picked. On the website, pizza flavour must be chosen explicitly (drink keeps a default). The POS keeps its preselected fast flow (`preselectAll`). The deal pop-up opens the options dialog directly.
- **Cart**: "Complete your meal" add-ons (first simple item from Drinks, Fries, Side Line, not already in the cart). Deal lines show only the picks. Photos fill their thumbnails. Accessible progress bar. WhatsApp uses the Settings number.
- **Checkout**: sticky mobile "Place Order" bar, collapsible order summary on mobile, **"Total (excl. delivery)"** whenever the delivery fee is still to be confirmed, a plain-language note about the delivery charge, one error-summary alert, friendly server errors (`src/lib/errors.ts`), an opt-in **"Remember my details on this device"** (localStorage only, mentioned in the privacy policy), a notice when the shop is closed or `accepting_orders` is false, and Radix radio groups for fulfilment and payment. The sticky cart bar is hidden on checkout.
- **Confirmation and tracking**: current step highlighted with `aria-current="step"`, order time, discount line (when present), "Total (excl. delivery)" label, Call/WhatsApp help card, retryable error state, skeletons. Tracking uses the **same phone normaliser as checkout** (`src/lib/phone.ts`) and validates before querying.
- **Shop data from Settings** (`src/lib/shop.ts`): hours, open/closed state (parsed from `settings.shop.hours`, computed only on the client to avoid hydration mismatches), phones, email, address, WhatsApp and `accepting_orders`.
- **Header and footer**: split out of `SiteLayout` (802 → 119 lines) into `Header`, `Footer`, `Logo` and `nav`. One scroll listener, a skip link, a Delivery/Pickup switch in the mobile drawer, search closes on Esc, and the cart badge no longer spams screen readers.
- **Legal pages**: new `/terms` and `/privacy` routes (they were modal-only before), linked from the footer and added to `sitemap.xml`.
- **Scrollbars**: the global "hide every scrollbar" rule is replaced by thin visible scrollbars. `no-scrollbar` is used only on strips that have arrow buttons.

### Phase 3 — POS, kitchen and admin ✅ (with documented limits)
- **POS** (`NewOrder.tsx`): two columns from 768px (tablet) instead of two stacked fixed-height panes. Search is auto-focused, **Enter adds the first match**, Esc clears, **Ctrl/Cmd+Enter saves**. The clear button is labelled. Customer lookup uses the shared phone normaliser. Category chips follow the website order and hide empty categories. Brand-orange text uses the AA tokens. Catalogue tiles moved to `PosCatalogCards.tsx` (pure move).
- **Kitchen and order queue** (`OrderQueue.tsx`): live **"Waiting N min"** chip on every open order (amber after 10 min, red after 20), skeleton loading, 44px filter and action buttons, readable status pills.
- **Admin** (`admin.tsx`): grouped **sidebar** (Operations / Catalogue / Money / Store) from 1024px and a scrollable strip below that. Only one nav is rendered per screen size. One sticky header block (the old `top-[53px]` offset is gone). `aria-current` on the active section. The Foodpanda "Coming soon" spinner no longer spins.
- **Expenses**: browser `confirm()` replaced with an accessible `AlertDialog`.
- **Contrast pass** on all admin, POS dialog, staff and auth screens.
- **Not done (deliberately):** splitting `admin/Menu.tsx` (1,356 lines) and `admin/Reports.tsx` (1,010 lines). Both work, and there is no admin-auth test environment to safely regression-test a large refactor of the menu editor and the financial reports. See §10.

### Phase 4 — Design system, responsive and accessibility ✅
- New tokens: `--warning-foreground`, `--success-text`, `hero-fade-strong`. The `primary-cta`/`primary-text` tokens are now used for every filled orange button and every orange text on light backgrounds (bright `#FF6B00` remains only on charcoal, where it measures about 6:1).
- `ChoiceChips.tsx`: one accessible selection component (`RadioChips`, `CheckChips`, `SegmentedChoice`) used by product, deal, cart, header, menu and checkout pickers. It has arrow-key support and a selected state that doesn't rely on colour alone (border, ring and tick).
- Small button size raised from 32px to 36px. New `touch` size (44px) for staff screens.
- Focus rings restored on category tiles and admin category rows. A skip link was added.
- 34 dead `dark:` classes removed (no dark theme exists).
- Responsive checks at **375, 390, 768, 1024, 1366, 1920** for 6 public routes and checkout: no overflow, no clipped cards (automated, §8).

### Phase 5 — SEO, performance and content integrity ✅
- **Canonical**: one per page via `pageHead()` (`src/lib/seo.ts`). The root-level homepage canonical is removed. Private pages (`/checkout`, `/order-confirmation`) are `noindex` with no canonical.
- **Metadata**: unique titles and descriptions, `og:url`, `og:image` (hero or storefront) and Twitter tags per route.
- **Structured data**: self-served `aggregateRating` (5.0 · 8 reviews) **removed**. The hard-coded "5.0 · 8 Google reviews" badges were replaced with a plain "Google reviews" link.
- **robots.txt**: now also disallows `/checkout` and `/order-confirmation`.
- **Fonts**: Google Fonts request trimmed from 6 families to the 3 actually rendered.
- **Images**: 480px card copies of all food photos (1,116 KB → 342 KB total), and category tiles use 13–17 KB thumbnails instead of 219–334 KB cut-outs. Brand logo 75 KB → 14 KB. Storefront 388 KB → 60 KB. Lazy loading and `decoding="async"` everywhere below the fold.
- **Router query hydration** (see §1) removes a client re-render and refetch on every page.
- **Removed safely**: 12 unused image files (`cat-*.webp/.jpg`, `deal.webp`, `hero-mobile.webp`, `hero-spread.jpg`, about 2.9 MB in the repo, none imported anywhere). Original masters for the new optimized images were kept.
- **Content integrity**: hours, phones, email, address and WhatsApp now come from Settings. "100% Halal **Certified**" became "100% Halal" (no certificate reference exists in the app). "Open · Closes 4 AM" on Contact is now live. The "Top selling"/"YumBox Special" text inside product descriptions is the owner's own copy and was left as is.

---

## 3. Files changed and why

**New files**
| File | Purpose |
|---|---|
| `src/lib/shop.ts` | Shop details, hours parsing and open/closed state from Settings |
| `src/lib/seo.ts` | Per-route title, description, OG/Twitter and single canonical |
| `src/lib/phone.ts` | One Pakistani mobile normaliser for checkout, tracking and POS |
| `src/lib/errors.ts` | Customer-friendly order error text |
| `src/components/site/ChoiceChips.tsx` | Accessible radio, checkbox and segmented pickers |
| `src/components/site/Header.tsx`, `Footer.tsx`, `Logo.tsx`, `nav.ts` | Split from the 802-line `SiteLayout` |
| `src/components/site/LegalContent.tsx`, `src/routes/terms.tsx`, `src/routes/privacy.tsx` | Linkable legal pages |
| `src/components/pos/PosCatalogCards.tsx` | POS tiles moved out of `NewOrder.tsx` |
| `src/assets/hero/*`, `brand/*`, `thumbs/*`, `photos/card/*` | Optimized images |
| `tests/orders/cart-deal-identity.spec.ts` | Cart and deal regression tests |
| `tests/responsive/ssr-and-layout.spec.ts` | SSR, canonical, overflow and console-error tests |
| `docs/implementation-evidence/*` | Screenshots and image metrics from the production build |

**Rewritten:** `lib/cart.tsx`, `PageTransition`, `useCartFly` (one shared fly layer instead of 65 portals), `HomeHero`, `ProductCard`, `CategoryTabs`, `DealCard` (dead `DealCompact` removed), `DealOptionsDialog`, `DealPopup`, `CartSheet`, `SiteLayout`, `OrderDetails`, routes `index`, `menu`, `deals`, `about`, `contact`, `checkout`, `order-confirmation`, `track-order`, admin shell, `router.tsx`.

**Edited:** `lib/menu.ts` (shared ordering and curation helpers), `lib/dealsConfig.ts` (live flavours), `lib/orders.ts` (phone), `lib/images.ts` (card images), `styles.css`, `ui/button.tsx` (sizes), `__root.tsx`, `pos.tsx`, `NewOrder.tsx`, `OrderQueue.tsx`, `Expenses.tsx`, contrast-only edits in other admin, POS and auth files, `public/robots.txt`, `public/sitemap.xml`, `tests/orders/checkout-flow.spec.ts` (size picker is now a real radio group).

**Your existing uncommitted change** in `src/components/admin/Foodpanda.tsx` (trailing newline) is preserved. My only edit there removes `animate-spin` from the clock icon.

---

## 4. Critical bugs fixed

| Bug | Before | After | Evidence |
|---|---|---|---|
| Deal choices merged | Tikka/Coke + Fajita/Sprite → **2× Tikka/Coke** | Two lines, each with its own picks; identical picks merge to qty 2 | `cart-deal-identity.spec.ts` (5 tests × desktop + mobile) |
| Invisible SSR | `<main style="opacity:0;transform:translateY(12px)">` | No `opacity:0` wrapper; `<h1>` in HTML | `ssr-and-layout.spec.ts` (6 routes, production build) |
| Hydration mismatch | React "Hydration failed… tree will be regenerated" on settings pages | 0 console errors on 8 key pages | "key customer pages load without console errors" |
| Checkout overflow | Sections 370px wide in a 343px viewport | No section or aside outside the viewport at 6 widths | `checkout cards fit the screen at {375…1920}px` |
| Blank deal images | 358×320 box, 160px padding → 38×0 image | Logo centred at 60% width, or photo | Screenshot `deals-1366.png` |
| Stale old carts | Old key format | Re-keyed on load, quantities kept | "old saved carts are re-keyed…" |

---

## 5. UI/UX improvements (summary)
Honest homepage curation · scroll-spy menu with search · descriptions on cards · accessible pickers with visible selected states · live deal flavours · cart add-ons · transparent delivery totals · sticky mobile checkout bar · remembered details (opt-in) · order help card · live open/closed states · grouped admin navigation · POS keyboard flow and tablet layout · kitchen wait-time chips · real legal pages · visible scrollbars · skip link · AA contrast tokens everywhere.

---

## 6. Performance and SEO improvements

| Metric (production build) | Before (audit) | After |
|---|---|---|
| Homepage hero image | 2,182 KB PNG | **40 KB** AVIF (375px) / **106 KB** AVIF (1366px) |
| First-viewport images on a phone | ≈ 3.2 MB (hero + eager tile cut-outs) | **≈ 64 KB** (hero + logo), measured in the browser |
| Category tile art | 219–334 KB each, eager | 13–17 KB each, lazy |
| Menu card photos | 37–116 KB each at 1000px | 480px copies (342 KB for all 15 vs 1,116 KB) |
| Header logo | 75 KB + 38 KB | 14 KB + 11 KB |
| Content visible before JS | No (opacity 0 + loader) | Yes |
| Canonicals | Homepage canonical on every page, duplicates | Exactly one per indexable page; none on private pages |
| Google Fonts families requested | 6 | 3 |
| Self-served `aggregateRating` | Present | Removed |

Raw measurements: `docs/implementation-evidence/home-375-metrics.json`, `home-1366-metrics.json`. LCP time wasn't recorded (headless Chromium didn't emit LCP entries for this page), so no LCP number is claimed.

---

## 7. Before/after evidence
- **Before:** described and measured in `YUMBOX_UI_UX_AUDIT.md` (§4, §8, §11).
- **After (production build, `docs/implementation-evidence/`):** `home-375.png`, `home-1366.png`, `menu-375.png`, `deals-1366.png`, `checkout-375.png`, `contact-768.png`, `pos-768.png`, `pos-1366.png`, `admin-menu-1366.png`.

---

## 8. Tests executed and actual results

### 8.1 Static checks
| Check | Result |
|---|---|
| `tsc --noEmit` | **0 errors** |
| ESLint on all new/rewritten files | **0 errors**, 11 warnings (`react-refresh/only-export-components` on helper exports) |
| `npm run build` (client + SSR + Nitro) | **Success** |

### 8.2 Playwright (final run against the production build, desktop Chromium)
| Suite | Result |
|---|---|
| All specs (`tests/orders, responsive, admin, auth, pos, finance, printing, security`) | **118 passed, 5 failed** (3.8 min) |
| Baseline before any change (same project, dev server) | 63 passed, 5 failed |
| New tests (55: cart identity ×5, SSR/canonical ×7, checkout fit ×6 widths, no-overflow ×36, console errors ×1) | **55 / 55 passed** |
| Existing tests | **63 passed; the same 5 fail as in the baseline** (§8.3) |

Additional runs during implementation:
- Mobile project (`mobile-chrome`, 390px) for `tests/orders` and `tests/responsive`: **80 / 80 passed**.
- Cart identity tests on desktop and mobile: **10 / 10 passed**.

### 8.3 The 5 tests that fail before and after
`finance › No active shift blocks…`, `finance › Existing order completion… after cutoff`, `pos › Save & Print triggers order placement…`, `printing › [MOCKED] POS order placement…`, `security › Network failure during order placement…`

**Cause:** these tests don't mock an open shift. Since commit `a040bc5` ("mandatory shift order control") the POS correctly blocks order creation without a shift ("START SHIFT TO CREATE ORDERS"). They failed identically in the baseline run, before any change. Fixing them means updating the test fixtures to mock `current_shift`, which I left for your decision because it touches financial-flow tests.

### 8.4 What could not be verified
- **POS and admin with a real staff account.** No credentials were used. They were exercised through the existing mocked-auth fixtures (render, search, add, edit, navigate) and screenshots. Real order creation, printing and shift flows weren't run end-to-end against the live database.
- **Real order placement.** Checkout was tested with `place_order` intercepted (existing tests). No real orders were created.

---

## 9. Screenshots and browser verification
Built-in browser checks at 375 / 768 / 1366 / 1920 of home, menu, deals, checkout, contact, plus POS and admin via mocked auth. Verified in the browser: scroll-spy highlighting, sticky search, deal dialog validation, cart persistence across reload, the checkout sticky bar, no layout overflow, and the zero-console-error page set. Screenshots: `docs/implementation-evidence/`.

---

## 10. Remaining issues and blocked items

| Item | Why it remains | Suggested next step |
|---|---|---|
| Deal and product photos | 57 of 65 products and all 10 deals have no uploaded photo; many share one category photo and 6 deals show the logo | Content work: upload photos in Admin → Menu / Deals (flow already exists) |
| `admin/Menu.tsx` (1,356 lines), `admin/Reports.tsx` (1,010 lines) not split | Large, working editors with no real-auth test coverage; splitting blind is riskier than the benefit | Split once a staff test account or broader mocked coverage exists |
| 5 pre-existing failing tests | Need an open-shift mock (§8.3) | Update fixtures, with your approval |
| 10 unused npm dependencies (`recharts`, `embla-carousel-react`, `cmdk`, `vaul`, `input-otp`, `react-resizable-panels`, `react-day-picker`, `react-hook-form`, `@hookform/resolvers`, `date-fns`) | Unused shadcn `ui/*` files still import them; removing means deleting those files and changing the lockfile | Separate clean-up PR |
| `public/hero.png` (2.18 MB), `public/unnamed.webp` | Not referenced in code, but public URLs may be linked from outside (old shares) | Delete once you confirm nothing external uses them |
| `public/phoneshopormskirk-main.zip` (5.6 MB, another project) | Git-ignored and your local file; not deployed from git, but included in local builds | Delete locally if not needed |
| Bright orange in POS/admin headings on white | All text-orange swapped to the AA tokens; a few decorative icons remain bright (non-text, ≥3:1 on white) | — |
| Minimum delivery order (Rs 500) and "from Rs 100" | Still client constants in `config.ts`; no server check found in `place_order` | See decision D-4 |

---

## 11. Decisions requiring business-owner approval

**D-1 · Payment policy (not guessed — every conflicting statement left as published):**
| File | Exact text |
|---|---|
| `src/routes/checkout.tsx` (payment options) | Cash · JazzCash · EasyPaisa · Card |
| `src/routes/checkout.tsx` (pickup box) | "Service: Takeaway / Store Pickup (Cash only)" |
| `src/routes/contact.tsx` (Service row) | "Cash only (Takeaway & Delivery)" |
| `src/components/site/LegalContent.tsx` (Terms §3) | "We accept Cash on Delivery (COD), JazzCash, EasyPaisa, and Direct Card payment upon arrival or in-store collection." |
| `src/components/pos/NewOrder.tsx` | POS records Cash / JazzCash / EasyPaisa / Card |

The only payment change made: the first checkout option is labelled **"Cash"** instead of "Cash on **Delivery**", because it's also shown for pickup. Once you confirm the real policy, it should live in `settings.shop` and be rendered from there.

**D-2 · Brand typography.** The brief specifies **Anton + Inter**; the shipped site uses **Outfit + Plus Jakarta Sans** (+ Permanent Marker accents). The shipped fonts were kept and the unused Anton/Inter requests removed. Switching is a site-wide visual change and needs your call.

**D-3 · Shop address in structured data.** JSON-LD uses "near dean's complex, Afridi Market Tajabad, Peshawar 24840" while Settings says "AFRIDI MARKET TAAJ ABAD BACK TO DEANS APARTMENT, Peshawar, Pakistan, 25000". Confirm the correct address and postal code.

**D-4 · Server-side minimum order.** The Rs 500 delivery minimum is enforced only in the browser. Enforcing it in `place_order` (or storing it in Settings) needs a database change: **not done, needs your approval.**

**D-5 · Featured items and badges.** Honest "Bestseller/New" badges and curated homepage items need an `is_featured`/`badge` field (schema change, **not done**). Today the homepage uses staff sort order.

**D-6 · Deal slot definitions.** Deal flavour slots are still detected from description text. Storing them in the database is a schema change (**not done**).

**D-7 · Product names.** "Fire Strom Pizza" and "Beef Peprooni" / "Chicken Peprooni" are spelled that way in the database (they appear as typed). Rename in Admin → Menu if unintended.

**D-8 · Halal wording.** Changed "100% Halal Certified" to "100% Halal" because no certificate is referenced. Restore "Certified" if you hold a certificate (ideally with its number).

**D-9 · Time-limited deals.** "Midnight deal (10 PM – 4 AM)" deals are orderable all day. Enforcing the window is a business-rule change.

---

## 12. Database confirmation
- `git status supabase/` → no changes. No migration, SQL, RLS policy, RPC or schema file was created or modified.
- All order flows still go through `place_order`, `pos_place_order`, `update_pos_order`, `update_order_status`, `track_order` and `get_order_by_token` exactly as before. Payloads sent to them are unchanged in shape (verified by the existing checkout test, which asserts that no prices are sent).
- No fake products, orders, reviews, ratings or analytics were added. Two fabricated claims were **removed** (hard-coded 5.0 rating / 8 reviews; invented "Bestseller/New" badges).

---

## 13. Final implementation score: **79 / 100**

| Module | Visual /20 | UX /20 | Resp. /15 | A11y /10 | Comp. /10 | Perf. /10 | Conv. /10 | Cons. /5 | **Total** | Audit |
|---|---|---|---|---|---|---|---|---|---|---|
| Global shell | 17 | 17 | 14 | 8 | 8 | 8 | 7 | 4 | **83** | 65 |
| Homepage | 16 | 16 | 13 | 8 | 8 | 8 | 7 | 4 | **80** | 59 |
| Menu & product | 15 | 17 | 13 | 8 | 8 | 8 | 7 | 4 | **80** | 59 |
| Deals | 13 | 16 | 13 | 8 | 8 | 8 | 7 | 4 | **77** | 53 |
| Cart | 17 | 17 | 14 | 9 | 8 | 8 | 8 | 4 | **85** | 69 |
| Checkout | 17 | 16 | 14 | 9 | 8 | 9 | 7 | 3 | **83** | 59 |
| Confirmation & tracking | 17 | 17 | 14 | 8 | 8 | 9 | 7 | 4 | **84** | 69 |
| About & Contact | 16 | 16 | 14 | 8 | 8 | 8 | 7 | 3 | **80** | 67 |
| POS (mocked auth) | 14 | 15 | 12 | 7 | 6 | 7 | 7 | 4 | **72** | 57 |
| Admin (mocked auth) | 14 | 14 | 12 | 7 | 5 | 7 | 7 | 4 | **70** | 59 |
| **Overall** | | | | | | | | | **79** | 62 |

**What holds the score back** (all listed in §10/§11):
- Missing product and deal photography (visual).
- The unresolved payment-policy contradiction (consistency).
- The two large admin components not yet split (component quality).
- Staff screens not verified with a real account (POS/admin capped).
- 5 stale financial tests.
