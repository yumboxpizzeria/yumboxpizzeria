# YUMBOX — UI/UX & Frontend Quality Audit

**Date:** 2026-11-09 · **Branch:** `main` @ `1778e48` · **Scope:** Customer website, cart/checkout, order tracking, POS, kitchen queue, admin.
**Method:** I read the full source (about 17k lines in `src/`) and ran the app locally (`vite dev`, live Supabase data) in a real browser at 375, 768, 1366 and 1920px. I also checked the server-rendered HTML, console errors, DOM measurements and a reproduced cart flow.
**Limits:** `/pos` and `/admin` sit behind staff login. I did not sign in, so those two modules were audited from **source only**. Their responsive and touch findings come from Tailwind classes, not screenshots.
**No files were changed except this report.**

---

## 1. Executive Summary

**Overall score: 62 / 100.**

The site looks credible on desktop at first glance. The brand colour is applied consistently, the hero photography is strong, and accessibility work has clearly been done (Radix dialogs, `aria-label`s, 44px targets on the customer cart, a separate WCAG-safe CTA orange). But under the surface there are problems that hurt orders right now, and several "premium" layers (page transitions, loader, hero animation) actively hurt speed and first impressions.

**The five things that matter most:**

1. **Deal customisations are lost in the cart (order-accuracy bug, verified in the browser).** I added *YUM Deal 1 — Chicken Tikka + Coke*, then *YUM Deal 1 — Chicken Fajita + Sprite*. The cart showed **2× Chicken Tikka + Coke**. The kitchen will cook the wrong food. Cause: the cart line key ignores deal choices (`src/lib/cart.tsx:76`).
2. **The server sends every page invisible.** The SSR HTML wraps `<main>` in `style="opacity:0;transform:translateY(12px)"` (`PageTransition.tsx:43`). The hero headline and CTAs are also `opacity:0` (`HomeHero.tsx:113`). On top of that, a full-screen loader covers the page (`__root.tsx:194`). Nothing is visible until JavaScript downloads and hydrates. On a mid-range Android phone on 4G in Peshawar that can be several seconds. This is the single biggest performance and SEO problem.
3. **The homepage LCP image is a 2.18 MB PNG** (`src/assets/hero-banner.png`). It is preloaded and then animated forever with Framer Motion.
4. **The menu was replaced, but the homepage curation was not.** Hard-coded slugs (`chicken-tikka-pizza`, `zinger-burger`, …) no longer exist. As a result the hero "Featured Selections" fall back to the first 3 products (Beef Catch, Crunchy Sandwich, Potato Skins). "Popular Picks" includes **"Cold Drink"**, Bestseller badges are gone, and the 37-entry description map is mostly dead.
5. **Two of the three homepage deal cards show a blank white image box** on desktop. The logo fallback gets `lg:p-40` (160px padding) inside a 358px box, so the image collapses to zero (`DealCard.tsx:89`).

**Also worth fixing early:** checkout cards overflow the screen by 27px at 375px. Payment information contradicts itself across pages ("Cash only" vs. JazzCash/EasyPaisa/Card). The "Total" shown at checkout excludes delivery. Brand-orange text fails contrast in about 20 places. The POS cart quantity buttons are about 20×20px on a touchscreen tool.

**What is good and should be kept:** server-side re-pricing (the UI never trusts its own prices), the idempotency key on order placement, the non-blocking deal popup with quiet pages, the minimum-order progress bar with a "switch to pickup" shortcut, Radix-based modals with focus trapping, the WCAG-tuned `primary-cta` (#CC4E00, 4.5:1) and `primary-text` (#C44E00) tokens, the real food photography, and the robust POS edit/void/print flow.

---

## 2. Project Architecture Overview

| Layer | Implementation (verified) |
|---|---|
| Framework | TanStack Start 1.168 (SSR) + TanStack Router (file routes) + React 19, Vite 8, Nitro build |
| Data | TanStack Query; Supabase JS client (anon key) → RLS tables + SECURITY DEFINER RPCs (`place_order`, `pos_place_order`, `update_pos_order`, `track_order`, `get_order_by_token`, `update_order_status`, …) |
| Styling | Tailwind v4 (`@theme inline` in `src/styles.css`), shadcn/Radix primitives in `src/components/ui` (46 files), Framer Motion 14, Lucide icons, Sonner toasts |
| State | Cart in React context + `localStorage` (`yumbox-cart-v1`); order type in `localStorage`; no global store |
| Routes | `/`, `/menu`, `/deals`, `/about`, `/contact`, `/checkout`, `/order-confirmation`, `/track-order`, `/staff`, `/auth/*` (4), `/pos` (`ssr:false`), `/admin` (`ssr:false`, 14 tabs via `?tab=`) |
| Customer accounts | **None.** No customer login, profile, saved addresses or order history. Tracking is order-number + phone only. (The brief lists "Authentication and user account" and "Order history". They do not exist for customers; `/staff` is staff-only.) |

**Component sizes that matter:** `pos/NewOrder.tsx` is 1,427 lines with 25 hooks in one component. `admin/Menu.tsx` is 1,356 lines and `admin/Reports.tsx` 1,010. `site/SiteLayout.tsx` (802) holds the header, footer, mobile drawer, Terms and Privacy dialogs and the sticky cart bar.

---

## 3. Existing Design System

### 3.1 Brand spec vs. reality

| Spec (brief) | Actually shipped | Verdict |
|---|---|---|
| Primary #FF6B00 | `--primary: oklch(0.705 0.204 45)` ≈ #FF6B00, plus `--primary-cta` #CC4E00 and `--primary-text` #C44E00 for accessible use | ✅ Good system, used inconsistently (see §9) |
| Anton (display) | **Not used.** Headings use **Outfit 800 uppercase**; accents use **Permanent Marker** (`font-script`) | ❌ Spec drift. Anton is still requested from Google Fonts (`__root.tsx:101`) but never rendered |
| Inter (body) | **Not used.** Body is **Plus Jakarta Sans**. Inter and Noto Sans Arabic are requested but unused | ❌ Spec drift + wasted CSS request |

Fonts actually loaded in the browser: Outfit 600/700/800, Permanent Marker 400, Plus Jakarta Sans 400/600/700/800. That is 8 font files across 3 families. Comments in code still say "Anton" (`SiteLayout.tsx:774`). **Decision needed:** adopt Anton + Inter as briefed, or update the brand spec to Outfit + Jakarta. Don't keep both.

### 3.2 Tokens

- **Radius:** `--radius: 0.875rem` (14px), but components use `rounded-xl`, `rounded-2xl`, `rounded-3xl`, `rounded-full`, `rounded-lg` and `rounded-md` freely. In one card you'll find a 16px card, 12px image, pill button and 8px badge. POS uses `rounded-xl` chips with `rounded-md` discount buttons. Not a disaster, but there's no rule.
- **Shadows:** `--shadow-card`, `--shadow-lift` are defined but mixed with `shadow-xs`, `shadow-2xs`, `shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl` and `shadow-2xl`.
- **Colour bypasses:** hard-coded `bg-[#ECEEF0]` and a hex gradient in the hero (`HomeHero.tsx:64,89`), while a `--hero-bg` token already exists. `emerald-*`, `amber-*`, `pink-*`, `rose-*` and `blue-*` are used directly for status colours instead of `--success` and `--warning`.
- **Dark mode:** `dark:` classes appear 46 times outside `ui/`, but **no dark theme is defined** (`:root` only, `color-scheme: light`). That's dead code.
- **Global scrollbar removal** (`styles.css:153-176`): `* { scrollbar-width: none }` hides **every** scrollbar on every element. Users get no hint that the category strip, the 14-tab admin nav, the 840px admin tables or the POS lists can scroll. This is a usability and accessibility regression (see A-6).

### 3.3 Typography

- H1/H2 are forced to uppercase Outfit 800 via base CSS. Product names on cards also use `font-heading` uppercase (`ProductCard.tsx:178`). Long names like "CHICKEN SUPREME" and "DOUBLE DECKER SERIES" wrap to 2 lines and read loud. Consider title case for product names and keep caps for section titles.
- The `font-script` (Permanent Marker, rotated −2° and skewed −8°) accent is used on every hero ("Order Online", "Real Flavours", "In Peshawar", "Peshawar", "Call us.", "properly."). Once it's a brand moment; six times it's a template.
- Small text is common: `text-[9px]`, `text-[10px]` and `text-[11px]` appear 103 times (POS, admin badges, "From" labels, deal eyebrows). At 10px with `muted-foreground` this is hard to read on a counter screen.

---

## 4. Page-by-Page Audit

Format: **ID · Page/Component · Priority**, then Problem / Why it matters / Fix.

### 4.1 Global shell (header, footer, loader)

**G-1 · `__root.tsx:194` SiteLoader · Critical**
- *Problem:* A full-screen pizza loader is mounted on every first load, including `/pos` and `/admin`. It stays at least 350ms, plus a 250ms fade, *after* hydration. Combined with G-2 the user sees: blank, then loader, then a fade-in.
- *Why:* It delays first contentful paint and LCP and adds no information. Returning customers see it on every new tab.
- *Fix:* Remove it, or show it only when hydration takes longer than ~800ms. Never show it on staff routes.

**G-2 · `components/motion/PageTransition.tsx:43` · Critical**
- *Problem:* `initial="initial"` (opacity 0, y 12) is serialised into the SSR HTML. **Verified:** `<main><div style="will-change:transform, opacity;opacity:0;transform:translateY(12px)">`. The whole page is invisible until JS runs. `will-change` on the full page also promotes a giant layer.
- *Why:* SSR exists to show content before JS. Right now it doesn't. Crawlers that don't run JS see invisible content, LCP is gated on JS, and if a script fails the page stays blank.
- *Fix:* Use `initial={false}` on the first render, or animate only `transform` (like `FadeInOnScroll` already does correctly). Drop `willChange`.

**G-3 · `SiteLayout.tsx:164-199` Header · Medium**
- *Problem:* Two separate scroll listeners both call `setScrolled`. On mobile the header hides on scroll-down (`-translate-y-full`), but the sticky category bar on `/menu` relies on a global `data-header-hidden` attribute and an `!important` CSS rule (`styles.css:257`).
- *Why:* Extra renders on every scroll frame and fragile coupling between components.
- *Fix:* One listener. Expose header visibility through a CSS variable (`--header-offset`) that sticky elements read.

**G-4 · Header fulfilment toggle hidden on mobile · Medium**
- *Problem:* The Delivery/Pickup toggle is `hidden md:flex`. Phone users only see it on `/menu` (a duplicate toggle) or inside the cart.
- *Why:* Most orders in this market come from phones. Delivery vs pickup changes the minimum order and fees, so users should set it before browsing.
- *Fix:* Keep one canonical toggle in the cart and checkout. On mobile, add a compact "Delivery · Change" chip under the header, rather than a third copy of the radio group.

**G-5 · Nav naming · Low**
- *Problem:* The header says **"Offers"**, the mobile drawer says **"Deals & Offers"**, the page title is **"Offers & Deals"**, the category tile says **"Special Deals"**, and the CTA says **"See Deals"**.
- *Fix:* Pick "Deals" everywhere.

**G-6 · Footer & Contact — hard-coded trust claims · High**
- *Problem:* "5.0 • 8 Google reviews" is hard-coded in the footer (`SiteLayout.tsx:586`), on Contact (`contact.tsx:89`) and in `config.ts`. It also appears as `aggregateRating` in JSON-LD (`__root.tsx:125`). "100% Halal Certified" has no certificate reference. Opening hours are hard-coded in 8+ places although `settings.shop.hours` exists in the database.
- *Why:* Static review counts go stale and look fake once the Google listing changes. Google treats self-served `aggregateRating` on a business's own site as review-snippet spam and may ignore it or apply a manual action. AGENTS.md says shop info is database-driven.
- *Fix:* Move rating, review count, hours and the halal statement into the `shop` setting. Remove `aggregateRating` from JSON-LD unless reviews are actually published on the page.

**G-7 · `__root.tsx:92` canonical · High (SEO)**
- *Problem:* The root route sets `canonical = https://www.yumboxpizzeria.com` for every page. Child routes add their own canonical, so pages like `/checkout` and `/order-confirmation` (no override) carry the homepage canonical, and routes with overrides can end up with **two** canonical tags.
- *Fix:* Remove the root canonical. Set it per route only.

**G-8 · Footer Terms/Privacy in dialogs · Low**
- *Problem:* Legal text lives only inside modals, with no URL.
- *Why:* It can't be linked from WhatsApp, Google Business or payment providers.
- *Fix:* Add `/terms` and `/privacy` routes. The dialog can stay as a shortcut.

**G-9 · Announcement bar layout shift · Medium**
- *Problem:* `AnnouncementBar` reads `settingsQuery`, but `/` does not preload it (`index.tsx:47-48` loads only menu and deals). The bar pops in after the client fetch and pushes everything down. I saw an empty band at the top of the mobile homepage in testing. `isOpenNow()` also runs during render on the server (UTC clock) and again on the client, which risks a hydration mismatch on the open/closed pill.
- *Fix:* Add `settingsQuery` to the root or home loader. Compute open/closed in an effect, or pass the server time.

### 4.2 Homepage (`routes/index.tsx`, `HomeHero.tsx`)

**H-1 · Stale hard-coded curation · Critical (conversion)**
- *Problem:* `pickHeroItems` (`HomeHero.tsx:50`), `featuredList` (`index.tsx:81`), `bestsellers` and `newItems` (`ProductCard.tsx:56-65`) and `foodIngredients` (`ProductCard.tsx:20-54`) all key on old slugs. **Rendered result:** hero = Beef Catch / Crunchy Sandwich / Potato Skins. Popular Picks = Plain Wings, Ranch Royal, **Cold Drink**, Chicken Shawarma, Crispy Fried Piece, Creamy Ranch, Pizza Fries, Alfredo Pasta. Only 1 badge renders anywhere on the page.
- *Why:* The two most valuable homepage slots show random items, not best sellers. "Cold Drink" as a "Popular Pick" looks broken.
- *Fix:* Add `is_featured` / `badge` columns (or a `settings.home` JSON) editable in Admin → Menu. **This needs a schema change, so it requires your approval.** A frontend-only stopgap: update the slug lists to current slugs and fail loudly in dev when fewer than 3 are found.

**H-2 · Hero LCP weight · Critical**
- *Problem:* `hero-banner.png` is **2,182,592 bytes** and is preloaded with `fetchPriority: high`. On desktop it then animates `y` and `scale` forever (`HomeHero.tsx:67-85`), which repaints a full-viewport image every frame.
- *Why:* 2 MB is roughly 4–6 s on slow 4G. The infinite animation drains battery and causes jank on low-end laptops.
- *Fix:* Export AVIF/WebP at 1920, 1280 and 768 widths (target under 180 KB for desktop, under 70 KB for mobile) with `srcset`/`sizes`. Remove the infinite animation, or limit it to the slogan.

**H-3 · Hero copy · Medium**
- *Problem:* The H1 reads "BURGERS, PIZZA / ORDER ONLINE". It's grammatically incomplete and generic. A screen reader announces "Burgers, Pizza Order Online". The real differentiators ("open until 4 AM", "stuffed crust") are buried in the paragraph.
- *Fix:* Use something like "Peshawar's late-night pizza & burgers", with a sub-line such as "Open till 4 AM · Delivery or pickup". Keep the script accent on one word.

**H-4 · Hero order of content on mobile · Medium**
- *Problem:* At 375px the user scrolls about 1.3 screens (eyebrow → H1 → paragraph → 2 full-width buttons → 16:10 image) before seeing any food they can tap. "See Deals" is a full-width second button, competing equally with "Order Now".
- *Fix:* On mobile, put the image above the H1 or remove it, shorten the paragraph to one line, make "See Deals" a text link, and pull the category strip into the first viewport.

**H-5 · Tablet text over image · Low**
- *Problem:* At 768px the scrim covers 68% of the width, but the pizza still sits under the paragraph. Hero card names truncate ("Crunchy Sa…").
- *Fix:* Increase the scrim to about 75% at `md`, or switch to the stacked mobile layout up to `lg`.

**H-6 · Section rhythm · Low**
- *Problem:* Footer `mt-20`, "Fast food, done properly" `mt-20`, PromoBanner `mt-16` and section `pt-12/16` stack into a 160px+ gap above the footer.
- *Fix:* Use one spacing scale for section gaps.

### 4.3 Menu (`routes/menu.tsx`, `CategoryTabs.tsx`, `ProductCard.tsx`)

**M-1 · Section order doesn't match tabs · High**
- *Problem:* The tabs put all pizza categories first, grouped into one "Pizza" tile (`CategoryTabs.tsx:59-71`). The page body sorts only the `pizzas` slug first (`menu.tsx:75`). **Rendered order on "All Items":** Sandwich → Ultimate Pan → Thin Edge → Crown Crust → Yum Thin Crust → Wraps → Burgers → Wings → Side Line → Pasta → Fries → Crispy Fried Piece → Shawarma → Drinks → **Double Decker Series (a pizza category, last)**.
- *Why:* A pizzeria's menu opens on sandwiches, and one pizza line is hidden at the bottom below drinks.
- *Fix:* Share one sort and grouping function between tabs and sections (and POS).

**M-2 · Category tabs filter instead of jump · High**
- *Problem:* Tapping a tile navigates to `?category=x` and **removes** all other sections. The page is 12,794px tall at 375px (65 items), so "All Items" is a long scroll with no way to jump, while picking a category hides everything else. `scroll-mt-48` on sections suggests anchor scrolling was intended.
- *Why:* Users compare across categories ("pizza or burger?"). Filtering forces back-and-forth taps.
- *Fix:* On `/menu`, make tiles scroll to `#slug` with scroll-spy highlighting. Keep `?category=` only for deep links.

**M-3 · Identical photos for whole categories · High**
- *Problem:* `image_url` is empty for (judging by the render) most products, so every item falls back to its category photo. All 11 Ultimate Pan pizzas show the same pan pizza, and both sandwiches show the same image.
- *Why:* Photos drive food choices. Eleven identical tiles make the menu feel like a placeholder.
- *Fix:* This is content work. Upload real photos per product in Admin → Menu (the bucket and flow already exist). Until then, a better fallback for a category with more than 3 items is a text-forward card (name, short description, price) with a small category icon, rather than a large repeated photo.

**M-4 · No description on cards · Medium**
- *Problem:* Cards show only image, name and price. The description is only in the dialog.
- *Why:* With repeated photos (M-3), names like "Ranch Royal", "Fire Strom" or "Creamy Rush" tell the customer nothing.
- *Fix:* Add a one-line, clamped description under the name (`line-clamp-1` on mobile, `line-clamp-2` on desktop).

**M-5 · Search · Medium**
- *Problem:* Search only exists as a header icon. There's no input on `/menu` itself. It matches name and description but not category ("pizza" won't match "Ranch Royal"). No result count. The empty state is a bare line of text.
- *Fix:* Add a sticky search field on `/menu` (or inside the sticky tab bar), match category names, and show "N results".

**M-6 · Sticky bar height on mobile · Medium**
- *Problem:* The sticky region = header (64px, hides on scroll) + category tiles (~110px) + fulfilment toggle (~44px), which is about 27% of an 812px screen when the header is visible.
- *Fix:* On scroll, collapse the tiles to text chips (~44px) and drop the duplicate toggle (G-4).

**M-7 · Delivery info strip wraps badly at 375px · Low**
- *Problem:* "Standard Delivery: from Rs. 100 • Min. order Rs. 500" breaks mid-phrase. "Average delivery time: 30–45 mins" is hard-coded.
- *Fix:* Use two short chips ("Delivery from Rs 100", "Min Rs 500") and take the ETA from settings.

**M-8 · Product dialog · Medium**
- *Problem (`ProductCard.tsx:224-425`):*
  - The quantity −/+ buttons have **no accessible name** (line 399, 407).
  - Variant and modifier groups are `<button aria-pressed>` lists, not radio/checkbox semantics. The `<label>` isn't associated with anything.
  - The selected state uses `text-primary` on `bg-primary/10` (≈2.7:1).
  - Modifier groups can't be marked required (the `Modifier` type has no `min_select`).
  - The sticky footer uses a `-bottom-6 -mx-6` hack.
  - The cart silently caps quantity at 50.
- *Fix:* Use Radix `RadioGroup` / `Checkbox` (already installed), add `aria-label="Decrease quantity"`, use `text-primary-text` for selected states, and use a real `DialogFooter` that stays fixed.

### 4.4 Deals (`routes/deals.tsx`, `DealCard.tsx`, `DealOptionsDialog.tsx`, `lib/dealsConfig.ts`)

**D-1 · Deal choices merge in the cart · Critical** (see §13 C-1)

**D-2 · Blank deal images · Critical (visual)**
- *Problem:* `img.includes("yumbox-logo") ? "p-10 md:p-16 lg:p-40"` (`DealCard.tsx:89`). **Measured:** 358×320 box with 160px padding, so the image area is 38×0px. Two of the three homepage deals and several `/deals` cards render as empty white rectangles at ≥1024px. On mobile the same cards show a big YUMBOX logo instead of food.
- *Fix:* Use a fixed `p-8` and a smaller max logo width. Better: upload deal photos.

**D-3 · Deal options are hard-coded strings with typos · High**
- *Problem:* `DEFAULT_PAN_FLAVOURS` and `DEFAULT_STUFFED_FLAVOURS` (`dealsConfig.ts:10-33`) include "Fire **Strom** Pizza" and "Beef **Peprooni**", alongside "Beef Pepperoni" in the other list. The website `DealCard` never passes `products`, so it **always** uses these hard-coded lists. Deal slots are detected by regex on the description text ("small pan pizza", "1.5-liter drink"). Drinks offered are "Coke / Sprite / Fanta". Meanwhile the menu's "Cold Drink" photo shows Pepsi and 7up.
- *Why:* A description edit in Admin silently changes or removes the flavour picker, and typos look careless. Flavours for sale aren't tied to `is_active`, so a deactivated pizza can still be picked inside a deal.
- *Fix (frontend):* Pass `menu.products` from the site the way POS does. Correct the spellings. *(Long term, with your approval:* store deal slots in the database.)

**D-4 · Options dialog semantics & defaults · Medium**
- *Problem:* Every slot is labelled "required" but is pre-filled with the first option, so customers can add without noticing. Buttons have no `aria-pressed` or radio role. Selected text is `text-primary` on tinted background (≈2.7:1). Option text is `text-xs` in 2 columns with truncation.
- *Fix:* Use radio groups, a visible "Choose your pizza" step with no preselection for the pizza flavour (keep a default drink), and text at least 14px.

**D-5 · Uneven card heights · Low**
- *Problem:* Logo-fallback image boxes are 320px tall and photo boxes 269px, so the grid rows misalign. The "last row stretches" logic (`deals.tsx:52-66`) produces one 6-column-wide card at the end.
- *Fix:* Lock image aspect to 4:3 everywhere.

**D-6 · Dead component · Low** — `DealCompact` (`DealCard.tsx:141`) is exported but unused.

### 4.5 Cart (`CartSheet.tsx`)

Strong points: an order-type switch inside the cart, a minimum-order progress bar with a "switch to pickup" shortcut, 44px controls, a labelled remove button, and WhatsApp as a quiet secondary option.

**CA-1 · No upsell · High (AOV)**
- *Problem:* The cart is the highest-intent moment and offers no add-ons, even though `PromoBanner` talks about wings and drinks.
- *Fix:* Show a "Complete your meal" row with 3 real items from `menuQuery` (drinks, fries, dips). Use one-tap add for products without options. Hide items already in the cart.

**CA-2 · Line display · Medium**
- *Problem:* For deals, the whole deal description *and* the choices are both shown (`variantName` = summary, plus `optionNames`), so text repeats. Photos are `object-contain p-1` in 64px boxes, which makes them tiny and letterboxed.
- *Fix:* Show only the choices for deals. Use `object-cover` for photos (`isPhotoAsset`).

**CA-3 · Stale prices from localStorage · Medium**
- *Problem:* Cart lines store `unitPrice` at add time and are restored indefinitely. After a price change in Admin, the cart and checkout show the old price. The server charges the new one, and the confirmation page then shows a different total.
- *Fix:* When the cart loads, re-price lines from `menuQuery` and `dealsQuery`. Drop lines whose product is inactive and show a toast.

**CA-4 · Closed-hours copy · Low**
- *Problem:* "Orders placed now will be prepared when we open at 12:00 PM." I found no scheduled-order support in `place_order`. Staff simply see a pending order.
- *Fix:* Confirm the business process, then word it as "We'll confirm your order when we open at 12 PM."

### 4.6 Checkout (`routes/checkout.tsx`)

**CO-1 · Mobile overflow · High (verified)**
- *Problem:* The form grid has no explicit column on mobile, so the implicit `auto` track grows to the min-content of the order summary list (328px). **Measured at 375px:** every section is 370px wide inside a 343px area, overflowing by **27px**. `body { overflow-x: clip }` hides the scrollbar, so cards are simply cut off on the right (right border and padding missing).
- *Fix:* `grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]` plus `min-w-0` on the `CartItem` text column.

**CO-2 · Place Order is far down on mobile · High**
- *Problem:* Submit sits at **y = 1,604px** on a 2,826px page. The user scrolls past the order summary list to reach it. Meanwhile the sticky "View Cart" bar stays on screen and opens the cart drawer. That's a redundant action on the checkout page and it covers the content.
- *Fix:* Hide `StickyMobileCartBar` on `/checkout`. Add a sticky bottom bar on mobile ("Place Order · Rs X"). Collapse the summary into an accordion at the top on mobile ("3 items · Rs 1,598 ▾").

**CO-3 · Misleading "Total" · High (trust)**
- *Problem:* For delivery, the summary shows "Delivery: From Rs. 100", then **Total = subtotal** in large orange type (`checkout.tsx:416`).
- *Why:* The customer then gets a call or receipt with a higher amount. That's the classic surprise-fee complaint. (AGENTS.md: fee starts at 0 with `delivery_fee_confirmed=false`, so the code is right, but the label isn't.)
- *Fix:* Label it "Total (excl. delivery)" or "Estimated total", with "+ delivery Rs 100–X, confirmed by phone" right under it. When free delivery is on, keep "Total".

**CO-4 · Contradictory payment info · High (trust)**
- *Problem:*
  - Checkout offers Cash, JazzCash, EasyPaisa and Card for **both** delivery and pickup.
  - The pickup box says "Takeaway / Store Pickup **(Cash only)**" (`checkout.tsx:260`).
  - Contact says "**Cash only** (Takeaway & Delivery)" (`contact.tsx:136`).
  - Terms say COD, JazzCash, EasyPaisa and Card.
  - For pickup, the first option is still labelled "Cash **on Delivery**".
- *Fix:* Decide the real policy, store it in settings, and render the same list everywhere. Relabel "Cash" for pickup.

**CO-5 · Raw database errors shown to customers · Medium**
- *Problem:* `setServerError(error.message || …)` (`checkout.tsx:170`) shows Postgres exception text (e.g. "Text is too long", rate-limit messages) as-is.
- *Fix:* Map known error codes (P0001 messages, rate limit, inactive item) to friendly copy with a next step ("Remove *X* from your cart"). Log the rest to analytics.

**CO-6 · No returning-customer shortcut · Medium (conversion)**
- *Problem:* Name, phone and address are typed from scratch on every order. There are no customer accounts.
- *Fix:* Offer "Remember my details on this device" (localStorage, opt-in, with a "Not you?" link). This doesn't touch the backend.

**CO-7 · Form semantics · Medium**
- *Problem:*
  - Payment uses `aria-pressed` buttons while fulfilment uses `role="radio"` without arrow-key handling, so the patterns are inconsistent.
  - Every field error has `role="alert"`, so a failed submit announces 3–4 alerts at once.
  - The selected fulfilment card uses `text-primary` on `bg-primary/10` (≈2.7:1).
  - `useRef(crypto.randomUUID())` creates a new UUID on every render (it's discarded, but wasteful).
- *Fix:* Use Radix `RadioGroup` for both groups, one summary alert ("2 fields need attention") with field-level `aria-describedby`, and `useState(() => crypto.randomUUID())`.

**CO-8 · Empty-cart flash · Low**
- *Problem:* The cart loads from localStorage inside an effect, so the first render (SSR and the first client paint) is "Your cart is empty". On a direct or refreshed `/checkout` this flashes before the form appears.
- *Fix:* Expose a `loaded` flag from `CartProvider` and render a skeleton until it's true.

### 4.7 Order confirmation & tracking

**T-1 · Phone normalisation mismatch · Medium**
- *Problem:* Checkout accepts and normalises `3XXXXXXXXX`, `92XXXXXXXXXX`, `0092…` and `+92…` to `03…`. `track_order` (SQL) only strips spaces and dashes and converts `+92`. A customer who typed `3212719719` at checkout and types it the same way on `/track-order` gets "not found".
- *Fix (frontend only):* Reuse the checkout normaliser before calling `trackOrder` (`lib/orders.ts:62`).

**T-2 · Progress lacks the current step and time · Medium**
- *Problem:* `OrderProgress` marks finished steps with a check but has no "current" style and no `aria-current="step"`. There are no timestamps or ETA, and no call or WhatsApp button on the confirmation page.
- *Fix:* Add a pulsing current dot with `aria-current`, the "placed at 9:42 PM" time, and "Questions? Call / WhatsApp" buttons.

**T-3 · Contrast · Low** — Total uses `text-primary` (#FF6B00 on white, 2.9:1) at 18px (`OrderDetails.tsx:102`). Use `text-primary-text`.

### 4.8 About & Contact

- **AC-1 · Medium:** Contact shows "**Open** · Closes 4:00 AM" in green at all times (`contact.tsx:125`), even at 10 AM when the shop is closed. Use `isOpenNow()` the way the announcement bar does.
- **AC-2 · Medium:** Brand orange on light backgrounds fails contrast. About "Made for **Peshawar**" uses `text-primary` script. "Visit Our Pizzeria" is 11px `text-primary` (2.9:1). PageHero highlights (`PageHero.tsx:503`) are `text-primary` on `--hero-bg`, about 2.6:1, which fails even the 3:1 large-text rule. Use `primary-text`, or keep `primary` only on charcoal.
- **AC-3 · Low:** About hard-codes the address in the image badge instead of reading it from settings. Contact's side image is a cut-out combo illustration, which doesn't match the photography style used elsewhere.
- **AC-4 · Low:** Neither page has an embedded map or a storefront photo on Contact (the storefront photo is on About). For a local restaurant, a "Get directions" map card is the main thing people want from Contact.

---

## 5. Customer Ordering UX

| Question | Answer |
|---|---|
| Understand the offer in 5 seconds? | **Partly.** Desktop: yes (pizza visual, "Order Now"). Mobile: the H1 is generic and the food you can tap starts about 1.3 screens down. "Open till 4 AM", the key differentiator, is small text in the announcement bar. |
| Ordering simple? | Simple items: one tap, good. Pizzas: the dialog works, but the size and extras UI is plain buttons with weak selected states. Deals: **broken for repeat customisations** (C-1). |
| Find products quickly? | **No.** The menu opens on sandwiches (M-1), 11 identical pizza photos (M-3), filter-only tabs (M-2), no on-page search (M-5). |
| Customisation understandable? | Mostly. Missing: required-group enforcement and per-option images. Deal pickers preselect silently. |
| Cart easy to edit? | Yes: steppers, remove, type switch. You can't edit a line's options; you have to remove it and re-add. |
| Checkout complicated? | Short (5 fields), but long on mobile. The summary sits above the button, and the sticky cart bar duplicates navigation. |
| Prices and charges transparent? | **No.** "Total" excludes delivery (CO-3), cart prices can be stale (CA-3), and payment methods conflict (CO-4). |
| Errors clear? | Field errors are good (scroll and focus to the first error). Server errors are raw (CO-5). |
| Loading and success states? | Menu has a skeleton. Confirmation uses a spinner. Toasts after add-to-cart have a "View Cart" action (good). The fly-to-cart animation is a nice touch. |
| Unnecessary clicks? | Category filtering (M-2). The deals popup "View deal" sends users to `/deals` instead of opening the options dialog on the spot. |

---

## 6. POS UX Audit (source review — not rendered)

**What works:** a single-screen layout (catalogue left, ticket right), search plus category chips, deal option dialog reuse, returning-customer lookup by phone, discount presets, tendered/change calculation, editing an order with a kitchen-void reason and automatic void KOT, auto-print of KOT and receipt after saving, realtime queue, sound alerts, and a clear "no active shift" blocker.

**P-1 · Touch targets far too small · Critical (for a touchscreen tool)**
- *Problem:*
  - Ticket line −/+ buttons are `p-1` with 12px icons, about **20×20px** (`NewOrder.tsx:957`).
  - Discount preset buttons are `py-0.5`, about **20px tall** (`NewOrder.tsx:1106`).
  - Customer and fee inputs are `h-7`/`h-7.5` (28–30px).
  - The queue rider/fee save button is `h-6 text-[10px]` (`OrderQueue.tsx:233`).
- *Why:* This fails WCAG 2.2 AA 2.5.8 (24px minimum), and in practice cashiers with greasy fingers at rush hour will mis-tap.
- *Fix:* Use at least 44px for all ticket and payment controls and at least 40px for chips. The right panel has room if the customer block collapses (P-3).

**P-2 · No keyboard flow · High**
- *Problem:* The search box isn't auto-focused, there's no `/` or `F2` shortcut, Enter doesn't add the first result, there's no hotkey for "Save order", and the search-clear button has no label (`NewOrder.tsx:586`).
- *Fix:* Autofocus search on the New Order tab. Enter adds the top hit (or opens its options). `Ctrl+Enter` saves. `Esc` clears search.

**P-3 · Ticket panel density · High**
- *Problem:* The right column stacks source switch, type, customer (4 inputs), table number, rider, delivery fee, instructions, the item list, payment methods, paid toggle, tendered, quick-cash chips, 5 discount buttons, custom discount and reason, totals and the save button, mostly at 10–12px. The item list, which is what the cashier needs to check, gets squeezed.
- *Fix:* Split into **Items** (always visible, larger) and a collapsible **Customer & Delivery** drawer that opens automatically only for phone/delivery orders. Move discount behind a "Discount" button.

**P-4 · Status visibility in the queue · Medium**
- *Problem:* Cards show an absolute timestamp (`formatOrderDateTime`, `OrderQueue.tsx:185`) but no elapsed time ("14 min") and no overdue highlight. Pending orders are distinguished only by an orange border.
- *Fix:* Add a live "x min ago" chip that turns amber after 10 min and red after 20 min (thresholds in settings).

**P-5 · Small/narrow screens · Medium**
- *Problem:* Below `lg`, the catalogue gets `h-[500px]` and the ticket `h-[640px]` as fixed heights, stacked. On a 768×1024 tablet that's a 1,140px+ page with two nested scroll areas, and hidden scrollbars (A-6) make the nesting invisible. The header row (logo, tabs, alerts, shift, admin, email, sign-out) doesn't wrap.
- *Fix:* On tablets use a two-column layout at `md` with a narrower ticket (320px), or a bottom-sheet ticket with a sticky "Ticket (3) · Rs 1,598" bar.

**P-6 · Contrast & colour · Medium**
- *Problem:* The active category chip is `bg-primary text-white` at 13px (2.9:1, `NewOrder.tsx:618`). The active tab is `text-primary` on `bg-primary/10`. Totals are `text-primary`.
- *Fix:* Use `primary-cta` for filled states and `primary-text` for text.

**P-7 · Component size · Medium (maintainability)**
- *Problem:* `NewOrder.tsx` is 1,427 lines with 25 hooks. The edit-mode mapping (≈120 lines) matches items **by name** as a fallback.
- *Fix:* Extract `useTicket()` (lines, totals, discount), `<TicketPanel>`, `<CatalogGrid>` and `<PaymentBlock>`. No behaviour change.

**P-8 · Error messages · Low** — `toast.error(error.message)` shows raw database text to staff. That's acceptable for staff, but map the common ones (shift closed, inactive item).

---

## 7. Admin Dashboard Audit (source review — not rendered)

- **AD-1 · Navigation scale · High.** There are 14 tabs in one horizontal strip with the scrollbar hidden (`admin.tsx:197`). On a 1366px laptop the last tabs (Staff, Activity log) are off-screen with no hint. *Fix:* a left sidebar at `lg+` grouped as **Operations** (Dashboard, Orders, Shifts), **Catalogue** (Menu, Deals, Areas), **Money** (Reports, Expenses, Foodpanda), **Store** (Settings, Customers, Staff, Activity). The unused `ui/sidebar.tsx` is already in the repo.
- **AD-2 · Magic sticky offset · Medium.** `sticky top-[53px]` assumes the header is exactly 53px tall, but the header is `flex-wrap`. On narrow widths it wraps to 2 rows and the tab bar slides under it. *Fix:* put header and tabs in one sticky wrapper.
- **AD-3 · "Coming soon" feature in production nav · Medium.** The Foodpanda tab (`admin.tsx:59`) is a static marketing page with a **spinning** clock icon and a "Soon" pill on the dashboard. *Fix:* hide it behind a flag until it's built.
- **AD-4 · Tab semantics · Medium.** Tabs are plain buttons with no `role="tablist"`/`aria-selected` or `aria-current`. The active tab is `bg-primary text-white` at 12px (2.9:1).
- **AD-5 · Tables · Medium.** Orders (840px min) and Staff (700px min) tables scroll horizontally with no visible scrollbar and no sticky first column. *Fix:* show scrollbars (A-6) and offer card layouts below `md`.
- **AD-6 · Native `confirm()` · Low.** Expenses uses `window.confirm` for deletes, while Orders and the POS cancel flow use styled dialogs. Use `AlertDialog` consistently.
- **AD-7 · Component size · Medium.** `Menu.tsx` is 1,356 lines and `Reports.tsx` 1,010. Split per sub-section (categories, products, variants, modifiers).

---

## 8. Responsive Design Findings (measured)

| Width | Findings |
|---|---|
| **375px** | No horizontal scroll on Home or Menu (scrollWidth 375). **Checkout cards overflow 27px and get clipped** (CO-1). Menu page is 12,794px tall. Hero shows the first tappable food after about 1.3 screens. Deal cards show a big logo instead of food. The sticky cart bar overlaps the checkout form. |
| **390px** | Same layout as 375. The checkout overflow shrinks to about 12px but is still clipped (track width is fixed at min-content). |
| **768px** | Header compacts well (logo, toggle, search, cart, track, Order Now, burger). Hero paragraph overlaps the pizza (H-5). Hero card names truncate. Category strip fine. POS: two fixed-height stacked panes (P-5). |
| **1366px** | Primary target, looks the most polished. Blank deal images (D-2). Admin tab strip overflows (AD-1). |
| **1920px** | Content is capped at `max-w-7xl` (1280px) with ~320px gutters each side. Fine for the site. The menu grid stays at 4 columns of ~300px cards. The hero image scales well. |

Not a problem: the mobile drawer (Radix Sheet with focus trap, 48px rows, safe-area padding) is well built.

---

## 9. Accessibility Findings (WCAG 2.2 AA)

| ID | Issue | Where | Priority |
|---|---|---|---|
| A-1 | **Brand orange used as text or white-on-orange below 4.5:1.** #FF6B00 on white = **2.9:1**. On `primary/10` tint ≈ 2.7:1. White on #FF6B00 = 2.9:1. The safe tokens exist (`primary-cta` 4.5:1, `primary-text` 4.6:1) but are bypassed. | Sticky mobile cart bar `bg-primary text-white` (`SiteLayout.tsx:736`); POS chips (`NewOrder.tsx:618`); admin active tab; selected states in ProductDialog, DealOptionsDialog, checkout fulfilment; `text-primary` totals (`OrderDetails.tsx:102`); PageHero/About script highlights; About 11px eyebrow | **High** |
| A-2 | Category tiles have `focus-visible:outline-none` with **no replacement ring**. Keyboard focus is invisible (2.4.7). No `aria-current` on the active tile. | `CategoryTabs.tsx:118,159,201` | **High** |
| A-3 | Unlabelled icon buttons | ProductDialog qty −/+ (`ProductCard.tsx:399,407`); POS search clear (`NewOrder.tsx:586`) | High |
| A-4 | Touch targets under 24px | POS steppers and discount chips (P-1); queue `h-6` controls | Critical (POS) |
| A-5 | Toggle groups built from buttons with `role="radio"` but no arrow-key support or roving tabindex; elsewhere `aria-pressed` for single-choice groups | Header, menu and cart order-type toggles; checkout fulfilment and payment; product variants; deal slots | Medium |
| A-6 | **All scrollbars hidden globally** (`styles.css:153`). Scrollable regions give no visual cue and keyboard users can't tell a region scrolls. | Global | High |
| A-7 | Content invisible without JS (G-2) | Global | Critical |
| A-8 | Multiple `role="alert"` on submit, plus `aria-live` inside the cart button badge (announces on every count change, with no context) | Checkout; header | Medium |
| A-9 | Heading/semantics: SectionTitle is always `h2` (fine), but cards use `h3` inside a `<button>` (a heading inside an interactive element is invalid nesting). HeroFeaturedCard is a `motion.div role="button"` rather than a `<button>`. | `ProductCard.tsx:178`, `HomeHero.tsx:285` | Medium |
| A-10 | Alt text: decorative food photos repeat the product name already in the heading ("Chicken Tikka" image + "Chicken Tikka" title), so screen readers hear duplicates. The empty-cart illustration has a 60-character alt sentence. | Product, Deal and Hero cards | Low |
| A-11 | `prefers-reduced-motion` is respected by most Framer Motion components (good). The hero's infinite float and `PageTransition` are also gated (good). The SiteLoader's 600ms delay still runs for everyone else. | — | Low |

---

## 10. Frontend Code Quality

**Good:** strict TypeScript, server-validated pricing, idempotency keys, React Query with sensible stale times, `queryOptions` reuse between site and POS, Zod for form and search validation, Radix primitives, analytics events at each funnel step.

| ID | Finding | Priority |
|---|---|---|
| F-1 | **Business data hard-coded in the UI**, contrary to AGENTS.md ("database-driven"): featured slugs, bestseller/new sets, the 37-entry ingredient map, deal flavours and drinks, deal slot regexes, `MIN_ORDER_DELIVERY` (500) and `DELIVERY_FEE_FROM` (100) in `config.ts`, hours, rating, payment policy text. I found no minimum-order check in `place_order` (`full_schema.sql`), so the Rs 500 minimum is client-side only. | High |
| F-2 | Duplicate logic across site and POS: two cart-key builders (`cart.tsx:76` vs `NewOrder.tsx` `addLine`) that behave differently, which is the root of C-1. Phone normalisation exists in 3 slightly different versions (checkout, POS lookup, SQL). Category sort exists in 3 versions (CategoryTabs, menu page, POS). | High |
| F-3 | `useCartFly` returns `FlyingParticles` as a component **defined inside the hook** (`useCartFly.tsx:59`). That's a new component type every render, so React remounts it, and each ProductCard and DealCard owns its own portal and state. On `/menu` that's 65 hook instances. Return a stable component or use one global fly layer in `SiteLayout`. | Medium |
| F-4 | **10 unused dependencies** in `package.json`: `recharts`, `embla-carousel-react`, `cmdk`, `vaul`, `input-otp`, `react-resizable-panels`, `react-day-picker`, `react-hook-form`, `@hookform/resolvers`, `date-fns` (0 imports outside unused `ui/*` files). 17 unused shadcn primitives. Tree-shaking keeps them out of the bundle, but they slow installs and widen the attack surface. | Low |
| F-5 | Dead code: `DealCompact`, `useReveal()` no-op, `.reveal-init` CSS, `dark:` classes without a dark theme, `getProductInfoText` fallbacks for slugs that no longer exist. | Low |
| F-6 | Dead/oversized assets: `public/hero.png` (2.18 MB, tracked, publicly served, unused), `src/assets/hero-spread.jpg` (826 KB), `cat-pasta.jpg` (767 KB), `cat-sandwich.jpg` (747 KB), `cat-fries.jpg` (546 KB), `hero-mobile.webp` all unused. `public/phoneshopormskirk-main.zip` (5.6 MB, from another project) is git-ignored, so it isn't deployed from git, but it will be copied into any local `vite build` output. | Low |
| F-7 | Giant components (`NewOrder` 1,427, `Menu` 1,356, `Reports` 1,010, `SiteLayout` 802). | Medium |
| F-8 | `as any` RPC call (`update_pos_order`), meaning the generated Supabase types are out of date with migrations. Regenerate `types.ts`. | Low |

---

## 11. Performance Findings

| ID | Finding | Impact | Priority |
|---|---|---|---|
| PF-1 | SSR content `opacity:0` + full-screen loader (G-1, G-2) | LCP gated on JS + 600ms | **Critical** |
| PF-2 | 2.18 MB PNG hero, preloaded; infinite transform animation on a full-bleed image | LCP, bandwidth, repaint cost | **Critical** |
| PF-3 | Category tiles load ~1 MB of eager cut-out art for 100px thumbnails: `deal-t.webp` 342 KB, `cat-sides-t` 263 KB, `cat-drinks-t` 253 KB, `cat-combos-t` 224 KB. "All Items" and "Special Deals" tiles have no `loading="lazy"`. | Mobile data, LCP competition | High |
| PF-4 | No responsive `srcset` anywhere. 4:3 photos (40–115 KB) are served at full size into 160px mobile cards. Uploaded `image_url`s are long-lived signed Supabase URLs, so no CDN resizing. | Bandwidth | Medium |
| PF-5 | Google Fonts URL requests 6 families (Plus Jakarta Sans, Outfit, Permanent Marker, Anton, Inter, Noto Sans Arabic). Only 3 are used. Render-blocking CSS from a third-party origin. | FCP | Medium |
| PF-6 | Framer Motion on every card (`whileTap`, `whileHover`) plus 65 `useCartFly` instances on `/menu`. Header scroll handler runs two listeners and sets state per frame. | INP / scroll jank on low-end Android | Medium |
| PF-7 | Homepage doesn't prefetch `settingsQuery`, which causes an announcement-bar layout shift (G-9). | CLS | Medium |

No console errors appeared during the session. The existing `performance_audit_report.md` and `post_optimization_verification_report.md` focus on database and free-tier usage and don't cover front-end asset weight or LCP, so the items above are new.

---

## 12. Conversion Opportunities (non-manipulative)

1. **Fix curation (H-1).** Put real best sellers in the hero and Popular Picks, editable by staff. This is the highest-ROI change.
2. **Cart add-ons (CA-1).** Offer drinks, fries and dips as one-tap adds. Typical attach-rate uplift for QSR is meaningful, and the items already exist in the menu.
3. **Deal clarity.** Show what's included as icons (🍕 1 small pan · 🍗 4 wings · 🥤 1 drink) and "Save Rs X vs à la carte". This is computable from the menu, so it's not fake data.
4. **Honest totals (CO-3).** "Delivery Rs 100–200, confirmed by phone" builds more trust than a surprise.
5. **Returning customers (CO-6).** Remembered details plus a "Reorder last order" card on the homepage, using `get_order_by_token` with the last token stored locally.
6. **Late-night positioning.** "Open till 4 AM" is the real differentiator in Peshawar. Make it part of the H1 or hero, and show a live "Open now · 3h 12m left" state.
7. **Menu discovery.** Use anchor tabs plus scroll-spy (M-2), descriptions on cards (M-4), and an on-page search (M-5).
8. **WhatsApp as a fallback, not a competitor.** Keep it secondary (it already is in the cart), and add it to the confirmation page for questions.
9. **Product photography.** No UI change beats real photos of *your* pizzas (M-3). The upload flow already exists.
10. **Social proof that stays true.** Pull the Google rating from settings, updated by staff, rather than a hard-coded "5.0 · 8".

---

## 13. Critical Issues

| ID | Issue | File | Effect | Fix effort |
|---|---|---|---|---|
| **C-1** | **Deal choices merge in cart.** Key = `kind\|id\|variantId\|optionIds`, but deal choices live in `optionNames`/`variantName`, so the same deal with different flavours collapses into one line with the first choice. **Reproduced:** Tikka/Coke + Fajita/Sprite → 2× Tikka/Coke. | `src/lib/cart.tsx:76` | Wrong food cooked; refunds; bad reviews | S — include sorted `optionNames` (and `variantName` for deals) in the key, matching POS |
| **C-2** | Page content shipped with `opacity:0` in SSR HTML | `PageTransition.tsx:43`, `HomeHero.tsx:113` | Blank until JS; LCP; SEO | S |
| **C-3** | Full-screen loader on every first load, including staff routes | `__root.tsx:194` | +600ms on every cold visit | S |
| **C-4** | 2.18 MB PNG LCP image + infinite animation | `HomeHero.tsx`, `index.tsx:38` | Slow first paint on mobile data | S (asset export) |
| **C-5** | Stale homepage curation (random hero items, "Cold Drink" as a popular pick, no badges) | `HomeHero.tsx:50`, `index.tsx:81`, `ProductCard.tsx:56` | Lost conversion on the most-viewed screen | S (stopgap) / M (DB flag, needs approval) |
| **C-6** | Blank deal images on desktop | `DealCard.tsx:89` | 2 of 3 homepage deals look broken | XS |
| **C-7** | POS touch targets around 20px | `NewOrder.tsx:957,1106`; `OrderQueue.tsx:233` | Mis-taps at rush hour; fails WCAG 2.5.8 | S |

High-priority items that come right after: CO-1 (checkout overflow), CO-2 (submit position), CO-3 (total label), CO-4 (payment contradictions), M-1/M-2 (menu order and tabs), D-3 (hard-coded flavours with typos), A-1 (orange contrast), A-2 (invisible focus), A-6 (hidden scrollbars), G-6/G-7 (hard-coded reviews, canonical), CA-1 (upsell), AD-1 (admin nav), P-2/P-3 (POS keyboard and density).

---

## 14. Prioritized Improvement Roadmap

All phases are frontend-only unless marked **[needs approval: schema]**.

### Phase 1 — Critical Fixes (≈1–2 days)
1. C-1: fix the cart key for deals. Add a regression test in `tests/orders/website-ordering.spec.ts` (same deal, two flavours → two lines).
2. C-2/C-3: remove the SSR `opacity:0` (PageTransition and hero stagger) and remove or delay the SiteLoader. Never show it on `/pos` or `/admin`.
3. C-4: export the hero to WebP/AVIF in 3 sizes with `srcset`. Drop the infinite float.
4. C-6: fix the deal logo padding.
5. C-5 stopgap: update the featured, bestseller and new slug lists to current menu slugs.
6. CO-1: fix the checkout grid (`grid-cols-1`, `minmax(0,1fr)`, `min-w-0`).
7. C-7: give POS steppers, discount chips and queue inputs at least 44px (40px for chips).
8. CO-4: make payment policy one source of truth across checkout, contact and terms (decide the policy first).

### Phase 2 — Visual Design Improvements (≈3–4 days)
1. Typography decision: Anton + Inter (as briefed) **or** formally adopt Outfit + Jakarta. Trim the Google Fonts URL to the chosen families.
2. Contrast pass (A-1): replace every `text-primary` on light backgrounds with `text-primary-text`, and every `bg-primary text-white` with `bg-primary-cta`. Add a lint rule or grep check.
3. Radius and shadow scale: cards `rounded-2xl` + `shadow-card`, controls `rounded-xl`, pills `rounded-full`, badges `rounded-md`. Remove the others.
4. Deal cards: 4:3 images everywhere, an "includes" icon row, consistent heights.
5. Hero copy rewrite (H-3). Use the script accent once per page.
6. Product names in title case on cards. One-line descriptions (M-4).
7. Replace category cut-out art with lightweight square crops (under 25 KB each) (PF-3).
8. Remove dead `dark:` classes, or commit to a dark theme (not recommended now).

### Phase 3 — UX and Conversion Improvements (≈4–6 days)
1. Menu: one shared category sort (M-1), anchor tabs with scroll-spy (M-2), on-page search (M-5), compact sticky bar (M-6).
2. Cart: add-ons row (CA-1), re-price on load (CA-3), cleaner deal lines (CA-2).
3. Checkout: mobile sticky "Place Order" bar and collapsible summary (CO-2), "Total (excl. delivery)" (CO-3), friendly error mapping (CO-5), opt-in "remember my details" (CO-6), hide the sticky cart bar on `/checkout`.
4. Deals: pass live products into `DealOptionsDialog`, fix typos, no preselected pizza flavour (D-3, D-4). Open the dialog straight from the deal popup.
5. Tracking: shared phone normaliser (T-1), current step, time and contact buttons (T-2). "Reorder last order" on Home.
6. POS: autofocus search, Enter-to-add, Ctrl+Enter to save (P-2). Split the ticket panel (P-3). Elapsed-time chips in the queue (P-4).
7. Admin: grouped sidebar nav (AD-1). Hide Foodpanda until built (AD-3).
8. **[needs approval: schema]** `is_featured` / `badge` on products, deal slot definitions in the database, shop hours, rating and payment policy in `settings.shop`.

### Phase 4 — Responsive and Accessibility Improvements (≈3 days)
1. Restore scrollbars (thin, styled) on scroll containers. Keep them hidden only on the category strip, with visible arrow buttons on touch too (A-6).
2. Visible focus rings on category tiles and every `outline-none` element (A-2).
3. Radix `RadioGroup` / `ToggleGroup` for all single-choice groups (A-5, M-8, D-4, CO-7).
4. Label all icon buttons (A-3). Move the `h3` out of the card `<button>` (A-9). Make HeroFeaturedCard a real `<button>`.
5. Tablet hero scrim fix (H-5). POS tablet layout (P-5). Admin sticky header wrapper (AD-2) and table card layouts (AD-5).
6. Mobile homepage: food in the first viewport (H-4).
7. Run axe on all public routes and add it to the Playwright suite (`tests/responsive`).

### Phase 5 — Final Polish (≈2 days)
1. Single fly-to-cart layer (F-3). One header scroll listener (G-3).
2. Remove unused deps, assets and components (F-4, F-5, F-6). Regenerate Supabase types (F-8).
3. Split `NewOrder`, `Menu` and `Reports` into sub-components (P-7, AD-7, F-7). No behaviour change.
4. SEO: per-route canonical only (G-7), drop self-served `aggregateRating` (G-6), add `/terms` and `/privacy` routes (G-8), preload `settingsQuery` (G-9).
5. Consistent naming ("Deals") (G-5). Spacing scale clean-up (H-6).
6. Re-run Lighthouse on mobile. Targets: LCP under 2.5 s on Slow 4G, CLS under 0.05, INP under 200 ms.

---

## 15. Final Scorecard

Weights: Visual 20 · UX 20 · Responsive 15 · Accessibility 10 · Component Quality 10 · Performance 10 · Conversion 10 · Consistency 5.

| Module | Visual /20 | UX /20 | Resp. /15 | A11y /10 | Comp. /10 | Perf. /10 | Conv. /10 | Cons. /5 | **Total /100** |
|---|---|---|---|---|---|---|---|---|---|
| Global shell (header, footer, loader) | 15 | 14 | 12 | 6 | 6 | 3 | 6 | 3 | **65** |
| Homepage | 14 | 12 | 11 | 6 | 6 | 3 | 4 | 3 | **59** |
| Menu & product dialog | 12 | 11 | 10 | 6 | 6 | 6 | 5 | 3 | **59** |
| Deals | 9 | 9 | 11 | 5 | 5 | 7 | 5 | 2 | **53** |
| Cart drawer | 15 | 12 | 12 | 7 | 6 | 8 | 5 | 4 | **69** |
| Checkout | 14 | 11 | 7 | 6 | 6 | 8 | 5 | 2 | **59** |
| Confirmation & tracking | 14 | 13 | 12 | 6 | 7 | 8 | 5 | 4 | **69** |
| About & Contact | 14 | 13 | 12 | 6 | 7 | 7 | 6 | 2 | **67** |
| POS *(source only)* | 12 | 13 | 8 | 4 | 4 | 7 | 6* | 3 | **57** |
| Admin *(source only)* | 12 | 12 | 9 | 5 | 5 | 7 | 6* | 3 | **59** |
| **Overall (mean)** | | | | | | | | | **62 / 100** |

\* For POS and Admin, "Conversion" is scored as operational efficiency (speed to complete a task).

**Bottom line:** YUMBOX is about two focused weeks away from "polished and production-quality". Fixing the seven critical issues alone (mostly small, local changes) would move the overall score to roughly **72**. Phases 2–4 get it to the mid-80s. None of this requires rewriting the app or changing business logic. Phase 3 item 8 is the only part that touches the database, and it's optional and needs your approval.

*Awaiting your approval before implementing any changes.*
