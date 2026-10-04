# Allow website delivery orders without an area

## What changes for customers
- Checkout keeps Delivery and Collection. For Delivery, customers enter an address (at least 5 characters). The Area picker, the "not available yet" warning and the disabled Place order button are removed.
- Delivery charges show "Confirmed by phone" with: "We'll call to confirm your delivery charges before sending your order." The total shows the food total only. Nothing says "Free delivery".
- Order confirmation and tracking say "Delivery charges will be confirmed by phone" until staff confirm the fee. After that they show the real amount.

## What changes for staff
- In the POS queue, website delivery orders that are Pending or Accepted and unpaid get a "Delivery charges" box with a Save button. Kitchen staff never see it.
- Saving updates the delivery fee, the order total and the unpaid payment amount together, and adds a note to the order history.
- Rs. 0 is allowed and counts as a confirmed free delivery, because staff chose it.
- Receipts print "Delivery: Confirmed by phone" before confirmation (not "Rs. 0"), and the real fee afterwards.

## Not changing
- Collection, walk-in and phone orders, prices, payments, reports, shifts and revenue (paid payments only). Old clients that still send an area keep using that area's fee.

## Technical details
- Migration (no data deleted):
  - Add `orders.delivery_fee_confirmed boolean NOT NULL DEFAULT true`. Existing rows stay true. New website delivery orders without an area start false.
  - `_create_order` / `place_order`: website delivery requires address length 5 or more. Area is optional. With no area, the fee is 0 and the fee is not confirmed. A valid active area keeps the current behaviour. Pricing is untouched otherwise.
  - New `set_delivery_fee(_order_id, _fee)`, security definer, one transaction: caller must be admin, manager or cashier; order must be a delivery order, pending or accepted, with no paid payment; fee 0–10000. It sets the fee and `delivery_fee_confirmed = true`, sets total = subtotal + fee, updates the pending payment amount, and inserts a status-history note. Only `authenticated` can execute it; `anon`/`public` cannot.
  - Include `delivery_fee_confirmed` in `track_order`, `get_order_by_token` and `order_summary` outputs.
- `checkout.tsx`: remove area UI and validation; add the confirmation text.
- `OrderQueue.tsx` + `lib/pos.ts` query: fee input/Save for cashier-capable roles only.
- `OrderDetails` / confirmation / tracking and `lib/print.ts`: show the unconfirmed wording.
- Update the website-delivery rule in `AGENTS.md`; add the task to `roadmap.md`.
- Regression: run cases A–L from the brief inside rolled-back transactions, then type check, lint and build. Finish with the requested final report.
