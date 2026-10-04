# Simplify order status: Order Received → Confirmed → Completed

## Current state (checked)
- The database currently forces 6 steps: pending → accepted → preparing → ready → (out_for_delivery) → completed.
- Existing orders: 6 Confirmed, 4 Completed. None are in Preparing, Ready or Out for Delivery, so no old order is stuck in a removed step.

## What changes

**Staff (POS / Admin orders)**
- New order shows "Order Received" with one main button: **Confirm Order**.
- Confirmed order shows one main button: **Complete Order**.
- Completed order shows "Completed", no action buttons.
- Mark paid, Cancel (with reason), delivery charges box and ticket/receipt printing stay exactly as now.
- Dashboard counters become: Waiting to confirm / Confirmed (Preparing, Ready, Out for delivery tiles removed).

**Kitchen**
- Sees the same order list (no customer, price or payment data — unchanged), with the 3-status badge only. No status buttons for kitchen, since Confirm/Complete are counter decisions. Kitchen ticket printing stays.

**Customer tracking / confirmation**
- Shows 3 steps with ticks: Order Received ✓ → Confirmed ✓ → Completed. No numbered steps.
- Delivery: "Confirmed by phone" plus "Delivery charges will be confirmed by phone." until staff save the charge, then the real charge and updated total (already works).

**Unchanged:** payments (completing does not mark paid), delivery-fee rules (Order Received/Confirmed, unpaid), reports, revenue, shifts, receipts, history.

## Technical details
- Migration replacing `update_order_status` only: allowed moves `pending→accepted`, `accepted→completed`, and for safety any legacy `preparing/ready/out_for_delivery→completed`; cancel rules unchanged. Kitchen-only users can no longer change status (cashier/manager/admin only). Enum values are kept (no destructive change) so history rows stay valid.
- `src/lib/pos.ts`: `nextStatus` → pending→accepted, anything else open→completed; labels "Confirm Order"/"Complete Order".
- `src/lib/orders.ts`: `statusSteps` returns `[pending, accepted, completed]`; legacy statuses display as "Confirmed".
- `OrderDetails.tsx`: tick-style 3-step progress; delivery wording as above.
- `OrderQueue.tsx`: hide the status button for kitchen; `Dashboard.tsx`: 2 counters; `Orders.tsx` (admin) filter list trimmed to the 3 statuses + Cancelled.
- AGENTS.md rule for status changes updated.

## Testing
Rolled-back database tests: received → confirmed → completed; skipping/invalid moves refused; kitchen, customer and signed-out users refused; delivery fee save at Received/Confirmed updates total; completed order stays unpaid unless marked paid; report totals unchanged. Browser check of POS buttons and tracking page; build and type check.
