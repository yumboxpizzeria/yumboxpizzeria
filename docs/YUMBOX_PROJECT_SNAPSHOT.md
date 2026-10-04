# YUMBOX Project Snapshot

## Snapshot Date
- **Date**: 2026-10-04
- **Local Time**: 17:50 PKT (UTC+5)
- **Status**: Read-only engineering audit baseline. No code modified.

---

## Git State
- **Repository Detection**: The current working directory (`d:\clients projects\pixel-perfect-implementation-main\pixel-perfect-implementation-main`) is **not a Git repository** (no `.git` directory exists in the workspace root or parent directories).
- **Origin / Context**: The workspace represents an unpacked code snapshot exported from Lovable / GitHub (`cd4cec44-bce7-495f-9161-9704fabaca3e`, template `tanstack_start_ts_current-5a213b7c75ba`).
- **Git Branch / HEAD**: N/A (unversioned working tree).
- **Working Tree Status**: Clean. No uncommitted modifications or deleted files prior to snapshot documentation.
- **Rule of Engagement**: Per `AGENTS.md` and project instructions, avoid force-pushing, amending, squashing, or rewriting history when connected to Lovable, and do not modify source files during this audit.

---

## Tech Stack
- **Framework & SSR**: TanStack Start (`@tanstack/react-start` 1.168.60) with Nitro (`nitro` 3.0.260603-beta, Cloudflare preset).
- **Client Routing**: TanStack Router (`@tanstack/react-router` 1.170.41, file-based routing via `src/routeTree.gen.ts`).
- **Data Fetching & State**: TanStack Query (`@tanstack/react-query` ^5.101.1).
- **UI & Runtime**: React 19 (`react` ^19.2.0, `react-dom` ^19.2.0), Vite (`vite` 8.1.5), TypeScript (`typescript` ^5.8.3).
- **Styling & Design System**: Tailwind CSS v4 (`tailwindcss` ^4.2.1, `@tailwindcss/vite` ^4.2.1, `tw-animate-css` ^1.3.4), OKLCH color palette, Radix UI primitives (`@radix-ui/react-*`), Lucide Icons (`lucide-react` ^0.575.0), Sonner toast notifications (`sonner` ^2.0.7).
- **Validation**: Zod (`zod` ^3.25.76).
- **Database & Auth**: Supabase PostgreSQL 14.18 with Row-Level Security (RLS), Supabase Auth (email/password), Supabase Realtime (`orders` table changes), and Supabase Storage (`menu-images` bucket).
- **Thermal Printing**: Custom 80mm ESC/receipt CSS renderer via isolated offscreen `<iframe>` print window.
- **Audio Feedback**: Native Web Audio API procedural two-tone oscillator chime (no external audio assets).

---

## Architecture

```
Client Layer (Browser)
 ├── Public Website: /, /menu, /deals, /about, /contact, /track-order, /checkout, /order-confirmation
 ├── Staff POS & Kitchen: /pos (New Order, Orders Queue, Shift Drawer, Realtime Listener)
 ├── Management & Admin: /admin (Dashboard, Orders, Menu, Deals, Areas, Settings, Reports, Expenses, Shifts, Staff, Audit)
 └── Auth Shell: /staff (Sign-in / Sign-up)

Application Framework Layer
 ├── TanStack Router (routes/__root.tsx, routeTree.gen.ts, router.tsx)
 ├── TanStack Start SSR entry (server.ts, start.ts)
 ├── React Query cache & hydration (queryOptions in lib/menu.ts, lib/pos.ts, etc.)
 └── Local Cart & Preferences (localStorage for cart and audio alerts)

Supabase Integration Layer
 ├── Client: src/integrations/supabase/client.ts (anon/publishable key)
 ├── Server: src/integrations/supabase/client.server.ts (service-role client stub; unused in code)
 └── Types: src/integrations/supabase/types.ts (schema contract)

PostgreSQL Database (Supabase)
 ├── Core Tables: orders, order_items, order_item_modifiers, payments, customers, shifts, expenses, audit_logs
 ├── Catalog Tables: categories, products, product_variants, modifiers, modifier_options, product_modifiers, deals, delivery_areas, settings
 ├── Auth & Roles: auth.users, public.profiles, public.user_roles (admin, manager, cashier, kitchen)
 ├── RLS Policies: cashier+ only for orders/payments; kitchen isolated to RPC kitchen_queue()
 ├── Security Definer RPCs: _create_order, place_order, pos_place_order, update_order_status, record_payment, set_delivery_fee, open_shift, close_shift, current_shift, sales_report, admin_list_staff, admin_set_role, track_order, get_order_by_token
 └── Triggers: audit_changes, set_updated_at, trg_orders_updated, trg_payments_updated, guard_order_item_availability
```

---

## Directory Structure

```
.
├── .agents/                        # Local agent configurations & taste-skill instructions
├── .env                            # Environment variable definitions (URL, keys)
├── .gitignore                      # Git ignore rules
├── .lovable/                       # Lovable configuration and project history plans
│   ├── plan/                       # Architecture plans and execution logs
│   └── project.json                # Project template metadata
├── AGENTS.md                       # Core project business rules & architectural constraints
├── README.md                       # Project summary & development setup
├── roadmap.md                      # Phase 1 milestones and feature tracking
├── package.json                    # Dependencies, scripts, package overrides
├── tsconfig.json                   # TypeScript compiler configuration (Bundler, strict)
├── vite.config.ts                  # Vite + Lovable TanStack configuration
├── eslint.config.js                # ESLint and Prettier rules
├── public/
│   ├── favicon.png                 # 123 KB branded favicon
│   └── robots.txt                  # Search engine crawler instructions
├── supabase/
│   ├── config.toml                 # Supabase local CLI project configuration
│   └── migrations/                 # 13 SQL migration files with complete schema & logic
│       ├── 20261001173512_*.sql     # Base schema, tables, catalog, initial RLS
│       ├── 20261001173548_*.sql     # Read policies for catalog tables
│       ├── 20261002042749_*.sql     # RLS fixes
│       ├── 20261002042923_*.sql     # POS RPCs, status history, realtime publication
│       ├── 20261002050954_*.sql     # Staff role checks, reports, shift functions
│       ├── 20261002051031_*.sql     # Storage bucket setup
│       ├── 20261002051106_*.sql     # Storage bucket RLS policies (menu-images)
│       ├── 20261002052652_*.sql     # Order item availability guard & order creation
│       ├── 20261002053534_*.sql     # Expenses table, shift cash breakdown, pos_place_order
│       ├── 20261002053654_*.sql     # Strict price enforcement in _create_order
│       ├── 20261003160738_*.sql     # Shift concurrency lock, anti-abuse, kitchen isolation
│       ├── 20261004022205_*.sql     # Delivery fee unconfirmed flow, set_delivery_fee RPC
│       └── 20261004055957_*.sql     # Simplified 3-step order status lifecycle
├── src/
│   ├── assets/                     # JPEG category images, hero image, JSON logo vectors
│   ├── components/
│   │   ├── admin/                  # Dashboard, Orders, Menu, Deals, Settings, Staff, Reports, Expenses
│   │   ├── pos/                    # NewOrder, OrderQueue, OptionsDialog, ShiftButton
│   │   ├── site/                   # CartSheet, DealCard, PizzaLoader, ProductCard, SiteLayout, etc.
│   │   └── ui/                     # 46 shadcn/radix UI primitives
│   ├── hooks/
│   │   └── use-mobile.tsx          # Mobile screen breakpoint detection hook
│   ├── integrations/supabase/
│   │   ├── auth-attacher.ts        # TanStack Start server auth context hook
│   │   ├── auth-middleware.ts      # Supabase server auth middleware
│   │   ├── client.ts               # Browser Supabase client singleton with proxy
│   │   ├── client.server.ts        # Server Supabase admin client (unused)
│   │   ├── cron-auth.ts            # Cron bearer auth check
│   │   ├── previewAuthStorage.ts   # Preview environment auth cookie broker
│   │   └── types.ts                # TypeScript Database schema types
│   ├── lib/
│   │   ├── cart.tsx                # Client cart context provider (localStorage synced)
│   │   ├── error-capture.ts        # Global error interceptor
│   │   ├── error-page.ts           # Fatal error HTML fallback
│   │   ├── images.ts               # Category image resolution & taglines
│   │   ├── lovable-error-reporting.ts # Client error reporter
│   │   ├── menu.ts                 # React Query options for menu, deals, areas, settings
│   │   ├── order-alerts.ts         # Web Audio API POS order alert chime & toggle
│   │   ├── orders.ts               # Guest order tracking helpers & status labels
│   │   ├── pos.ts                  # POS queries, queue types, status transitions
│   │   ├── print.ts                # 80mm ESC/thermal print engine for receipts & KOTs
│   │   ├── staff.ts                # Staff session hook & image upload helper
│   │   └── utils.ts                # cn utility (clsx + tailwind-merge)
│   ├── routes/
│   │   ├── __root.tsx              # Root route shell, HTML head, fonts, site loader
│   │   ├── index.tsx               # Homepage
│   │   ├── menu.tsx                # Menu catalog page with category filtering & search
│   │   ├── deals.tsx               # Promotions & deals listing
│   │   ├── checkout.tsx            # Delivery/Collection checkout form
│   │   ├── order-confirmation.tsx  # Post-order confirmation & status display
│   │   ├── track-order.tsx         # Public order lookup via number + phone
│   │   ├── about.tsx               # Brand story & contact summary
│   │   ├── contact.tsx             # Contact details, map link, WhatsApp action
│   │   ├── pos.tsx                 # POS workspace (Cashier & Kitchen tabs)
│   │   ├── staff.tsx               # Staff sign-in & sign-up
│   │   └── admin.tsx               # Admin management portal
│   ├── routeTree.gen.ts            # TanStack Router auto-generated route manifest
│   ├── router.tsx                  # QueryClient & Router initialization
│   ├── server.ts                   # TanStack Start server handler & SSR error trap
│   ├── start.ts                    # TanStack Start instance & CSRF protection
│   └── styles.css                  # Tailwind v4 theme, OKLCH tokens, pizza-loader CSS
```

---

## Public Website
1. **Homepage (`/`)**:
   - Branded Hero with CTA buttons ("Order Now", "See Deals") using `src/assets/hero.jpg`.
   - Category navigation tabs (`CategoryTabs.tsx`).
   - "Featured Deals" grid (`DealCard.tsx`, `DealCompact`).
   - "Popular Picks" 8-product showcase (`ProductCard.tsx`).
   - Value propositions section ("Fast food, done properly.").
   - Promotional banner (`PromoBanner.tsx`).
2. **Menu Page (`/menu`)**:
   - Supports search filter (`?q=`) and category slug filter (`?category=`).
   - Sticky category filter bar with active indicators.
   - Skeletons displayed during suspense/pending state.
   - Category cards fall back to standard category images if product `image_url` is null.
3. **Deals Page (`/deals`)**:
   - Bundled offers from `deals` table with prices, descriptions, and add-to-cart actions.
4. **About & Contact (`/about`, `/contact`)**:
   - Reads store configuration dynamically from `settings` table (`shop` key).
   - Shows opening hours (12:00 PM – 4:00 AM daily), delivery address (Dean's Complex, Afridi Market Tajabad, Peshawar), phone numbers, direct WhatsApp link, and Google Maps query link.
5. **Cart System (`src/lib/cart.tsx`, `src/components/site/CartSheet.tsx`)**:
   - Stored in browser `localStorage` under `yumbox-cart-v1`.
   - Supports product variants (sizes) and modifier options (extras).
   - Note: Client prices are strictly visual; all line items and order totals are re-calculated server-side during checkout.
6. **Checkout Flow (`src/routes/checkout.tsx`)**:
   - Choice of order type: **Delivery** or **Collection**.
   - Delivery validation: full name (2–100 chars), Pakistani mobile number (`03XXXXXXXXX`), address (minimum 5 chars).
   - Website Delivery Fee Behavior: `area_id` is sent as `null`. Order is placed with `delivery_fee = 0` and `delivery_fee_confirmed = false`. User is informed in UI: *"Confirmed by phone. You pay when you receive your order."*
   - Payment method selection (`cash`, `jazzcash`, `easypaisa`, `card`). All orders start as `pending` payment.
   - Idempotency key generated per form lifecycle via `crypto.randomUUID()`.
   - Calls Supabase database function `place_order(p)`.
   - On success, cart is cleared and user is redirected to `/order-confirmation?t={tracking_token}`.
7. **Order Confirmation & Tracking (`/order-confirmation`, `/track-order`)**:
   - Confirmation queries `get_order_by_token(_token)` with automatic refetching every 20 seconds.
   - Tracking lookup requires both `order_number` and `customer_phone` via `track_order(_order_number, _phone)`.
   - PII protection: Returns only `customer_name` and `area_name`. Phone, email, and exact street address are withheld.

---

## POS (Point of Sale)
- **Path**: `/pos` (SSR disabled; client-side only).
- **Access Control**: Validates session and `user_roles`. Requires `admin`, `manager`, or `cashier` for billing functions. Users with only the `kitchen` role get a restricted read-only queue.
- **Header**:
  - Live order counter for pending website orders.
  - Web Audio alert toggle (mute / enable).
  - Shift Drawer status indicator (`Shift open` / `Open shift`).
  - Link to Admin portal (visible to managers and admins).
  - Supabase sign-out.
- **Tab 1: New Order (`src/components/pos/NewOrder.tsx`)**:
  - **Source Toggle**: "Walk-in" vs "Phone / WhatsApp".
  - **Phone Customer Lookup**: Instant query by mobile number against `customers` table to auto-fill returning customer details and past address.
  - **Fulfilment Toggle**: Walk-in (defaults to `walk_in` type) or Phone (choice of `delivery` or `collection`).
  - **Cashier Delivery Fee**: Cashier types manual fee (`feeInput`), snapshotted into order row upon creation.
  - **Item Grid & Search**: Fast category filter tabs, deals tile, and instant item search.
  - **Variant & Extras Selector**: `OptionsDialog.tsx` for pizza sizes, sauces, and extra toppings.
  - **Payment Handling**: Cashier can mark "Payment received now" with cash tendered input, displaying instant change calculation. Supports Cash, JazzCash, EasyPaisa, Card.
  - **Submission**: Calls `pos_place_order(p)`. Created order immediately enters `accepted` (Confirmed) status.
  - **Instant 1-Click Thermal Print**: Toast action button prints both KOT and Receipt immediately.
- **Tab 2: Orders Queue (`src/components/pos/OrderQueue.tsx`)**:
  - Filters: "New website" (`pending`), "In progress" (`accepted`), "Done today" (`completed` / `cancelled`).
  - Real-time updates via Supabase Channel `pos-orders` listening to `INSERT` / `UPDATE` on `public.orders`.
  - **Delivery Fee Confirmation**: Pending/accepted delivery orders have an inline `FeeEditor` allowing cashiers to confirm and set delivery charges before receiving payment. Calls `set_delivery_fee(_order_id, _fee)`.
  - **Status Advancement**: One-click advance button:
    - If `pending` → advances to `accepted` ("Confirm Order").
    - If `accepted` → advances to `completed` ("Complete Order").
  - **Payment Collection**: Unpaid orders have a "Mark paid" modal (`PayDialog`) recording payment method, cash tendered, change, or digital reference ID via `record_payment`.
  - **Cancellation**: "Cancel" button triggers dialog with mandatory reason text, setting status to `cancelled` and voiding pending payments.
- **Shift Drawer (`src/components/pos/ShiftButton.tsx`)**:
  - Managed via `current_shift()`, `open_shift(_opening_cash)`, and `close_shift(_shift_id, _counted_cash, _note)`.
  - Displays real-time breakdown:
    - Opening cash
    - (+) Cash sales from counter (walk-in/collection)
    - (+) Cash sales from delivery riders
    - (−) Cash expenses paid from drawer
    - (=) Expected cash in drawer
  - Compares counted cash with expected cash, recording the `difference` (shortage or surplus) in the ledger.
  - Database enforces that only **one shift can be open at a time** via partial unique index `shifts_one_open_idx`.

---

## Kitchen
- **KDS Status**: Explicitly excluded per roadmap; YUMBOX operations run on paper tickets (KOT) rather than interactive kitchen screens.
- **Kitchen Staff Role**:
  - If a staff member with only the `kitchen` role logs into `/pos`, the interface switches to `kitchenQueueQuery` calling RPC `kitchen_queue()`.
  - Database function `kitchen_queue()` strips customer full names, phone numbers, email addresses, street addresses, payment records, and prices.
  - Kitchen staff cannot view revenue, mark orders paid, change prices, or edit delivery fees.
  - Can trigger thermal print for Kitchen Tickets (KOT).

---

## Database

### Tables
1. **`orders`**:
   - Columns: `id`, `order_number` (e.g. `YB-1001`), `source` (`online`, `pos`, `walk_in`, `phone`, `website`), `order_type` (`delivery`, `collection`, `walk_in`), `status` (`pending`, `accepted`, `preparing`, `ready`, `out_for_delivery`, `completed`, `cancelled`), `customer_id`, `customer_name`, `customer_phone`, `customer_email`, `address`, `area_id`, `area_name`, `instructions`, `subtotal`, `delivery_fee`, `delivery_fee_confirmed` (boolean, default true), `total`, `tracking_token` (UUID), `idempotency_key`, `created_by`, `cancel_reason`, `created_at`, `updated_at`.
2. **`order_items`**:
   - Columns: `id`, `order_id`, `product_id`, `variant_id`, `deal_id`, `item_name`, `variant_name`, `unit_price`, `quantity`, `line_total`, `created_at`.
3. **`order_item_modifiers`**:
   - Columns: `id`, `order_item_id`, `modifier_option_id`, `name`, `price`, `created_at`.
4. **`payments`**:
   - Columns: `id`, `order_id`, `method` (`cash`, `jazzcash`, `easypaisa`, `card`), `amount`, `amount_tendered`, `status` (`pending`, `paid`, `refunded`, `void`), `reference`, `recorded_by`, `created_at`, `updated_at`.
5. **`customers`**:
   - Columns: `id`, `full_name`, `phone` (unique), `email`, `address`, `area_id`, `created_at`, `updated_at`.
6. **`shifts`**:
   - Columns: `id`, `opened_by`, `opened_at`, `opening_cash`, `closed_by`, `closed_at`, `cash_sales`, `rider_cash`, `cash_expenses`, `expected_cash`, `counted_cash`, `difference`, `note`, `created_at`.
7. **`expenses`**:
   - Columns: `id`, `category` (`rent`, `electricity`, `gas`, `supplies`, `salaries`, `delivery_fuel`, `maintenance`, `other`), `amount`, `payment_method` (`cash`, `bank`, `jazzcash`, `easypaisa`), `expense_date`, `description`, `created_by`, `created_at`, `updated_at`.
8. **`categories`**:
   - Columns: `id`, `name`, `slug` (unique), `icon`, `sort_order`, `is_active`, `created_at`, `updated_at`.
9. **`products`**:
   - Columns: `id`, `category_id`, `name`, `slug` (unique), `description`, `image_url`, `base_price`, `sort_order`, `is_active`, `is_available`, `created_at`, `updated_at`.
10. **`product_variants`**:
    - Columns: `id`, `product_id`, `name`, `price`, `sort_order`, `is_available`, `created_at`, `updated_at`.
11. **`modifiers`**:
    - Columns: `id`, `name`, `max_select`, `is_active`, `created_at`, `updated_at`.
12. **`modifier_options`**:
    - Columns: `id`, `modifier_id`, `name`, `price`, `sort_order`, `is_available`, `created_at`, `updated_at`.
13. **`product_modifiers`**:
    - Columns: `product_id`, `modifier_id` (composite primary key).
14. **`deals`**:
    - Columns: `id`, `name`, `slug` (unique), `description`, `price`, `image_url`, `sort_order`, `is_active`, `is_available`, `created_at`, `updated_at`.
15. **`delivery_areas`**:
    - Columns: `id`, `name`, `fee`, `sort_order`, `is_active`, `created_at`, `updated_at`.
16. **`settings`**:
    - Columns: `key` (primary key), `value` (JSONB), `is_public` (boolean), `updated_at`.
17. **`user_roles`**:
    - Columns: `id`, `user_id`, `role` (`admin`, `manager`, `cashier`, `kitchen`), `created_at`.
18. **`profiles`**:
    - Columns: `id` (references `auth.users`), `full_name`, `created_at`, `updated_at`.
19. **`order_status_history`**:
    - Columns: `id`, `order_id`, `from_status`, `to_status`, `changed_by`, `note`, `created_at`.
20. **`audit_logs`**:
    - Columns: `id`, `actor_id`, `action`, `entity`, `entity_id`, `details` (JSONB), `created_at`.

### Core Database Functions (RPC)
- `_create_order(p jsonb, _source order_source, _status order_status)`: Core atomic transaction. Re-calculates and validates every price against active catalog tables. Rejects inactive items/deals. Inserts order, items, modifiers, pending payment, and status history.
- `place_order(p jsonb)`: Public wrapper for website. Enforces delivery/collection, rate-limits pending orders per phone (max 3 in 2 hours), calls `_create_order` with status `pending`, strips internal IDs from return payload.
- `pos_place_order(p jsonb)`: Staff wrapper for POS. Requires `cashier+`. Accepts manual delivery fee, creates order as `accepted`, handles immediate payment recording if tendered.
- `update_order_status(_order_id uuid, _status order_status, _note text)`: Requires `cashier+`. Enforces simplified 3-stage lifecycle: `pending` → `accepted` → `completed` (or `cancelled` with mandatory reason). Voids pending payments on cancellation.
- `record_payment(_order_id uuid, _method payment_method, _amount_tendered int, _reference text)`: Requires `cashier+`. Updates pending payment to `paid`, checks minimum tendered amount, and logs to `audit_logs`.
- `set_delivery_fee(_order_id uuid, _fee int)`: Requires `cashier+`. Updates delivery charges for unpaid delivery orders in `pending` or `accepted` status. Recalculates total and pending payment amount.
- `open_shift(_opening_cash int)`: Requires `cashier+`. Validates no existing open shift, inserts shift row, logs audit.
- `close_shift(_shift_id uuid, _counted_cash int, _note text)`: Requires `cashier+`. Aggregates cash sales, rider cash, and cash expenses since shift opening, computes difference against counted cash, closes shift.
- `current_shift()`: Returns open shift data with real-time expected cash breakdown.
- `sales_report(_from timestamptz, _to timestamptz)`: Requires `is_manager`. Computes net revenue (paid payments on non-cancelled orders minus expenses), unpaid order total, order counts by channel and status.
- `kitchen_queue()`: Requires `is_staff`. Returns active preparation orders with stripped customer contact and billing data.
- `track_order(_order_number text, _phone text)`: Public guest order tracker. Sanitizes phone and returns sanitized summary.
- `get_order_by_token(_token uuid)`: Public guest order retrieval via unguessable UUID token.
- `admin_list_staff()`: Requires `admin` role. Returns list of registered users and their assigned roles.
- `admin_set_role(_user_id uuid, _role app_role, _grant boolean)`: Requires `admin` role. Grants or revokes staff roles. Protects against removing own admin role.

---

## Business Rules

1. **Order Creation & Pricing Authority**:
   - The client never dictates prices or order totals. All line items, variant surcharges, modifier option prices, and deal bundles are fetched and computed on the database server during the execution of `_create_order`.
   - Items and deals marked `is_active = false` are rejected immediately with a friendly error if an order is placed while the menu was open.
2. **Simplified Order Status Lifecycle**:
   - Official 3-step lifecycle: **Received (`pending`) → Confirmed (`accepted`) → Completed (`completed`)**.
   - Any order can transition to `cancelled` from non-closed states with a mandatory reason.
   - Legacy statuses (`preparing`, `ready`, `out_for_delivery`) remain in the database enum for backwards compatibility, but display as **Confirmed** in both the customer tracking interface and the POS queue.
3. **Delivery Charges Logic**:
   - **Website Orders**: Customer enters delivery address; no delivery area is forced. Delivery fee defaults to `0` with `delivery_fee_confirmed = false`. Customer is informed that delivery charges will be confirmed by phone. Cashier verifies the fee and updates it using `set_delivery_fee` before food preparation and payment.
   - **Phone Orders (POS)**: Cashier enters manual delivery charges based on customer location. Validated (0 to 10,000 PKR), recorded on the order, and printed on the receipt.
4. **Collection & Walk-In Orders**:
   - Delivery fee is strictly 0. Address is not required.
5. **Payment Handling & Revenue Recognition**:
   - **True Revenue = Paid payments on non-cancelled orders**. Order totals are never counted as revenue until recorded as `paid`.
   - In-person/delivery payment methods: Cash, JazzCash, EasyPaisa, Card.
   - No online payment gateway is integrated; all online orders are COD (Cash on Delivery) or Pay on Collection.
   - When an order is cancelled, any associated pending payment is updated to `void`.
6. **Cash Management & Shifts**:
   - Only one shift can be open at any time in the entire store.
   - Shift expected cash = Opening cash + Cash sales (counter) + Cash from riders (delivery) − Cash expenses paid from drawer.
   - Closing requires counting drawer cash; the difference is saved to the shift ledger.
7. **Anti-Abuse Limits**:
   - A single customer phone number is restricted to a maximum of 3 pending website orders placed within a 2-hour window. Subsequent attempts are blocked until existing orders are confirmed by staff.

---

## Order Lifecycle

```
[Customer on Website]               [POS Cashier]
         │                                │
  place_order()                           │
         │                                │
         ▼                                │
  Status: PENDING                         │
 (Order Received)                         │
         │                                │
         ├─── Web Order Beep Triggers ────┤
         │                                │
         │                        [Calls Customer]
         │                     [set_delivery_fee()]
         │                                │
         ├────── update_order_status() ───┤
         ▼
  Status: ACCEPTED  ◄─────────────── pos_place_order()
 (Order Confirmed)                   (Walk-in / Phone)
  [KOT Printed]
         │
         │
         ├────── update_order_status() ───┤
         ▼
  Status: COMPLETED
 (Order Fulfilled)
  [Receipt Printed]
  [record_payment()]
```

---

## Payment Flow
1. **Creation**: When an order is placed (`place_order` or `pos_place_order`), a corresponding row is created in `public.payments` with `status = 'pending'` and `amount = total`.
2. **Immediate POS Payment**: If the walk-in customer pays immediately at the counter, `pos_place_order` accepts `payment: { paid: true, amount_tendered: X }` and marks the payment `status = 'paid'`, recording `recorded_by = auth.uid()`.
3. **Deferred / COD Payment**: If payment is pending (website delivery, collection, or unpaid phone order), the cashier opens the `PayDialog` in the POS queue upon receiving cash or receiving digital transfer, calling `record_payment`.
4. **Cancellation**: If the order is cancelled, `update_order_status` marks the pending payment as `'void'`.
5. **Ledger Breakdown**: `shift_cash_breakdown` separates cash paid for counter pickups vs delivery orders handed in by riders.

---

## Delivery Flow
1. **Customer Checkout**: Customer selects "Delivery", enters their address and mobile number. No delivery area selection is required. Order is created with `delivery_fee = 0` and `delivery_fee_confirmed = false`.
2. **POS Alert**: Incoming delivery order appears in the "New website" queue tab with an orange border and plays a two-tone chime.
3. **Staff Confirmation**: Cashier contacts the customer by phone, agrees on the delivery charges, and enters the fee in the inline `FeeEditor`.
4. **Database Update**: `set_delivery_fee` updates `orders.delivery_fee`, recalculates `orders.total`, updates `payments.amount`, sets `delivery_fee_confirmed = true`, and logs the change in `order_status_history`.
5. **Kitchen & Rider**: Cashier prints KOT (which displays the delivery address and instructions, but no prices) for kitchen prep, and prints the customer receipt for the rider with confirmed delivery charges.

---

## Receipt
- **File**: `src/lib/print.ts` (`receiptHtml`).
- **Target Hardware**: Standard 80mm ESC/POS thermal receipt printers.
- **Content**:
  - Store Name (`YUMBOX`), Tagline, Shop Address (from `settings.shop`).
  - Order Number, Date, Time.
  - Customer Name, Phone, Order Type (`DELIVERY`, `COLLECTION`, `WALK-IN`), Delivery Address.
  - Itemized table: Item name, variants, modifiers, quantity, and line totals.
  - Food Subtotal.
  - Delivery Charges (or `"By phone"` if not yet confirmed).
  - Grand Total (PKR).
  - Payment Details: Method, Paid/Unpaid status, Amount Tendered, and Change Returned.
  - Watermark: `CANCELLED` stamp if printed after cancellation.
  - Footer with store phone and thank-you message.

---

## KOT (Kitchen Order Ticket)
- **File**: `src/lib/print.ts` (`kotHtml`).
- **Target Hardware**: 80mm thermal printers in kitchen/preparation stations.
- **Content**:
  - Header: `YUMBOX`, `KOT`, Large Order Number (`#YB-XXXX`).
  - Order Fulfilment Type (`DELIVERY`, `COLLECTION`, `WALK-IN`) and Time.
  - Large Item List: `[Quantity] × [ITEM NAME]`.
  - Item Modifiers / Variations (e.g. `- Thin Crust`, `- Extra Cheese`).
  - Kitchen Notes / Instructions box (if customer or cashier provided any).
  - Zero financial information: Customer phone, customer address, prices, delivery fee, and payment status are completely excluded.
  - Watermark: `CANCELLED` stamp if ticket is printed after cancellation.

---

## New Order Alerts
- **File**: `src/lib/order-alerts.ts` (`useNewOrderAlerts`, `playBeep`).
- **Mechanism**:
  - Uses the Web Audio API with procedural dual-frequency sine wave oscillators (880 Hz followed by 1320 Hz) with an exponential gain envelope.
  - Requires no MP3/WAV network requests or audio file assets.
- **Duplicate & Initial Load Protection**:
  - `seen.current` ref caches all existing order IDs on initial page load without sounding the chime (`seen.current = new Set(orders.map((o) => o.id)); return;`).
  - Only newly arriving orders with `status === 'pending'` and `source === 'website' || source === 'online'` trigger the beep.
- **Autoplay Handling**:
  - Listens to `pointerdown` to resume the browser `AudioContext` if initially suspended.
  - User can toggle alerts on/off using the bell button in the POS header; preference is persisted in `localStorage` under `yumbox-order-alerts`.

---

## Security

### Strengths
- **Server-Side Pricing**: No client-side price tampering is possible. All computations occur within `_create_order` inside PostgreSQL.
- **Strict Table RLS**: `orders`, `order_items`, `order_item_modifiers`, and `payments` allow **zero** direct client-side insertions or mutations.
- **Role Isolation**:
  - Public/Guests can only place orders via `place_order` and read their own order summary via token or phone+number.
  - `kitchen` role is restricted to sanitized prep rows via `kitchen_queue()` and cannot access billing or customer contact data.
  - Financial reporting and staff role assignment require `is_manager` or `has_role('admin')`.
- **Customer Privacy**: Guest lookup (`order_summary`) excludes customer phone numbers, emails, and street addresses.
- **CSRF Protection**: TanStack Start `createCsrfMiddleware` active on all server functions.
- **Input Sanitization**: Extensive regex validation on phone numbers (`03XXXXXXXXX`), character length limits on text fields, and range checks on financial inputs (e.g., cash tendered up to 10,000,000 PKR).

### Weaknesses / Risks
- See Known Issues below (notably P1 and P2 items).

---

## Performance

### Observations
1. **Public Image Formats**: Category fallback images in `src/assets/` (`cat-pizzas.jpg`, `hero.jpg`, etc.) are uncompressed JPEGs ranging from 100 KB to 156 KB. `public/favicon.png` is 123 KB. Converting these to WebP or AVIF would reduce initial mobile load weights significantly on Pakistani mobile networks.
2. **Query Caching**: `menuQuery`, `dealsQuery`, and `settingsQuery` have `staleTime: 60_000` (1 minute), preventing redundant Supabase round-trips while browsing between pages.
3. **Unused Component Libraries**: Multiple Radix UI primitives and shadcn components (`recharts`, `react-day-picker`, `cmdk`, `react-resizable-panels`, `input-otp`, `vaul`) are installed and packaged in `components/ui/`, though not utilized by YUMBOX routes. Tree-shaking removes most from public bundles, but their dependencies remain in `node_modules`.
4. **Font Loading**: Fonts (Anton, Permanent Marker, Inter) are loaded via external Google Fonts CSS link in `__root.tsx`. Preconnect links are present to optimize TCP handshake.

---

## SEO

### Current State
- **Title & Description Tags**: Each public route (`/`, `/menu`, `/deals`, `/about`, `/contact`) sets custom descriptive titles and meta descriptions tailored to Peshawar search intent.
- **Internal / Private Routes**: `/checkout`, `/order-confirmation`, `/track-order`, `/staff`, `/pos`, and `/admin` have `robots: noindex` meta tags.
- **Robots.txt**: Exists in `public/robots.txt`, allowing major search engine bots.
- **Missing Elements**:
  - No `sitemap.xml` exists in `public/`.
  - No `Sitemap:` directive in `public/robots.txt`.
  - No JSON-LD structured data (`Restaurant` / `FastFoodRestaurant` schema) is currently declared.
  - No `canonical` link tags are present in `<head>`.
  - No `og:image` meta tags are specified for social media previews.

---

## Dependencies
- **Core Production Dependencies**:
  - Framework: `@tanstack/react-start`, `@tanstack/react-router`, `@tanstack/router-plugin`, `@lovable.dev/vite-tanstack-config`, `nitro`
  - Core: `react`, `react-dom`, `vite`, `typescript`
  - Data: `@tanstack/react-query`, `@supabase/supabase-js`
  - Styling: `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`
  - Validation: `zod`
  - Forms: `react-hook-form`, `@hookform/resolvers`
  - Notification: `sonner`
- **Potentially Unused / Scaffolding Dependencies**:
  - `recharts` (only referenced in unused `src/components/ui/chart.tsx`)
  - `cmdk` (only referenced in unused `src/components/ui/command.tsx`)
  - `react-day-picker` (only referenced in unused `src/components/ui/calendar.tsx`)
  - `input-otp` (only referenced in unused `src/components/ui/input-otp.tsx`)
  - `react-resizable-panels` (only referenced in unused `src/components/ui/resizable.tsx`)
  - `vaul` (only referenced in unused `src/components/ui/drawer.tsx`)
  - `embla-carousel-react` (only referenced in unused `src/components/ui/carousel.tsx`)
  - `@supabase/supabase-js` service-role admin client (`src/integrations/supabase/client.server.ts` is never imported)

---

## Environment Variables
The application references the following environment variable names (values must remain confidential):

- `SUPABASE_PROJECT_ID` (Required)
- `SUPABASE_PUBLISHABLE_KEY` (Required)
- `SUPABASE_URL` (Required)
- `VITE_SUPABASE_PROJECT_ID` (Required)
- `VITE_SUPABASE_PUBLISHABLE_KEY` (Required)
- `VITE_SUPABASE_URL` (Required)
- `SUPABASE_SERVICE_ROLE_KEY` (Referenced only in unused `client.server.ts` stub; NOT present in `.env`)

---

## Known Issues

### P0 (Critical)
*None detected.* Order pricing, payment handling, database RLS, and status transitions operate with strict server-side safeguards.

### P1 (High)
1. **Web Audio Autoplay Suspension on POS Startup**:
   - **What**: Modern browsers block Web Audio playback until explicit user interaction on the page.
   - **Why it matters**: If a cashier reloads the POS screen and leaves the terminal idle on the counter without tapping the screen, incoming web order chimes will not play until the first screen interaction.
   - **Affected File**: `src/lib/order-alerts.ts` (lines 44–52).
   - **Safest Recommended Fix**: Render a prominent visual alert banner or modal ("Tap to enable live order chime") when `ctx.state !== 'running'`.

### P2 (Medium)
1. **Activity Log (`Audit`) RPC Permission Failure for Non-Admin Managers**:
   - **What**: In `src/components/admin/Staff.tsx` (line 94), the `Audit()` component attempts to call `supabase.rpc("admin_list_staff")` to resolve staff emails for actor IDs. However, `admin_list_staff` strictly requires `has_role(auth.uid(), 'admin')`.
   - **Why it matters**: A staff member with the `manager` role has RLS permission to view the activity log, but their query will crash or display an error because `admin_list_staff()` throws an authorization exception for non-admins.
   - **Affected Files**: `src/components/admin/Staff.tsx` (line 94) & `supabase/migrations/20261002050954_12533d64-9eb0-4647-af1a-957cc4b7c55d.sql` (lines 126–135).
   - **Safest Recommended Fix**: Update `admin_list_staff` to permit `is_manager(auth.uid())`, or gracefully catch the error in `Audit()` and fall back to displaying the `actor_id` UUID when email resolution fails.
2. **ESLint Prettier Formatting Errors**:
   - **What**: `npm run lint` reports 1,738 formatting errors due to single-line vs multi-line Prettier discrepancies.
   - **Why it matters**: Does not prevent compilation (`tsc --noEmit` and `vite build` pass with 0 errors), but automated CI/CD lint pipelines that enforce `npm run lint` will fail.
   - **Affected File**: `eslint.config.js`.
   - **Safest Recommended Fix**: Run `npm run format` or adjust prettier rules in `eslint.config.js` when editing is authorized.

### P3 (Low)
1. **Missing Sitemap & Structured Data**:
   - **What**: No `sitemap.xml` file exists, and no JSON-LD LocalBusiness / Restaurant structured schema is injected on the public pages.
   - **Why it matters**: Sub-optimal search engine crawling and missed rich-snippet opportunities on Google search results.
   - **Affected Files**: `public/`, `src/routes/__root.tsx`.
   - **Safest Recommended Fix**: Add a static `sitemap.xml` and inject a standard JSON-LD schema into `<head>`.
2. **Unoptimized Static Assets**:
   - **What**: 123 KB `favicon.png` and several 100–156 KB category JPEG images in `src/assets/`.
   - **Why it matters**: Wastes bandwidth for mobile users on 3G/4G Pakistani cell networks.
   - **Affected Files**: `public/favicon.png`, `src/assets/cat-*.jpg`, `src/assets/hero.jpg`.
   - **Safest Recommended Fix**: Convert local asset fallbacks to WebP/AVIF and compress favicon.

---

## Current Strengths
1. **Ironclad Server-Side Financials**: Orders, line totals, and payment amounts cannot be manipulated by client-side tampering. The database recalculates every price from active catalog rows.
2. **Zero Direct Client Inserts to Core Tables**: RLS completely blocks client-side direct writes to `orders`, `order_items`, `order_item_modifiers`, and `payments`. Everything flows through vetted `SECURITY DEFINER` stored procedures.
3. **Role-Based Least Privilege**: Cashier, Manager, and Admin roles are enforced in database logic. The Kitchen role is isolated and strictly barred from viewing customer PII or financial metrics.
4. **Resilient 80mm Thermal Printing**: High-precision ESC/thermal CSS print rendering for both Customer Receipts and Kitchen Order Tickets with double-click throttling.
5. **Real-Time Synchronized Counter Operations**: POS auto-updates instantly using Supabase postgres changes with integrated sound alerts.
6. **Anti-Abuse Safeguards**: Website pending orders per phone number are throttled in the database.

---

## Recommended Next Steps (When Development Resumes)
1. **Resolve Manager Audit Query**: Allow managers to resolve staff emails in the activity log or add fallback handling.
2. **Add Visual Audio Unlock Prompt**: Ensure cashiers are prompted to tap once on initial POS load so Web Audio chime is never silently suppressed.
3. **Convert Static Assets to WebP**: Compress category images and favicon to optimize initial page loading for mobile data.
4. **Implement SEO Enhancements**: Add `sitemap.xml`, canonical links, Open Graph images, and Restaurant JSON-LD schema.
5. **Prettier Format Run**: Run `npm run format` when permitted to resolve ESLint formatting discrepancies across the workspace.

---

## Files That Must Be Treated Carefully

Any modification to the following files directly affects financial accuracy, database integrity, or security:

1. **`supabase/migrations/20261004022205_*.sql` & `20261004055957_*.sql`**:
   - Contains `_create_order`, `place_order`, `pos_place_order`, `set_delivery_fee`, and `update_order_status`.
   - *Risk*: Any syntax change or pricing logic tweak could cause payment discrepancies, failed order placement, or security vulnerabilities.
2. **`supabase/migrations/20261002053534_*.sql` & `20261003160738_*.sql`**:
   - Contains `shifts`, `expenses`, `current_shift`, `open_shift`, `close_shift`, and `sales_report`.
   - *Risk*: Core cash drawer and shift ledger calculation logic. Never alter without reconciling expected cash formulas.
3. **`src/lib/pos.ts` & `src/lib/orders.ts`**:
   - Contains order status labels and state transition rules (`nextStatus`, `statusLabel`).
   - *Risk*: Must remain strictly aligned with database stored procedures (`update_order_status`).
4. **`src/lib/print.ts`**:
   - Contains 80mm thermal receipt and kitchen ticket layout.
   - *Risk*: Print formatting breakage on real 80mm thermal receipt hardware.
5. **`src/integrations/supabase/types.ts`**:
   - Generated database contract.
   - *Risk*: Manual edits will be overwritten on generation or cause TypeScript compiler divergence.
