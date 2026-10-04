# Phase A — Database + Security alignment (audit findings + safe plan)

## Audit summary (current state)
- Orders: 5 test orders, all `source=online`, `type=collection`, `status=pending`. No delivery orders yet.
- Enums today:
  - order_source: online, pos  (brief wants walk_in, phone, website)
  - order_type: delivery, collection  (brief adds walk_in)
  - order_status: pending, preparing, ready, out_for_delivery, completed, cancelled  (brief adds accepted)
  - payment_status: pending, paid, refunded, void (fine)
- RPCs: `place_order` (server re-pricing, idempotency, atomic), `track_order`, `get_order_by_token`, `update_order_status` (role checks), `order_summary`.
- RLS: order tables staff-read only, no direct writes from anyone — good. Guests read only through the two tracking functions.
- Staff: email/password sign-in at /staff, roles in `user_roles` (admin, manager, cashier, kitchen). No POS screens yet.
- Customer site: checkout calls `place_order`; confirmation/tracking pages read by token or number+phone.

## What changes
1. Enums (additive only — Postgres allows adding values safely):
   - order_source: add `walk_in`, `phone`, `website`.
   - order_type: add `walk_in`.
   - order_status: add `accepted` (placed between pending and preparing).
2. Data conversion (non-destructive): existing `online` orders → `website`; `pos` → `walk_in` (none exist). Old enum values stay in the type so history never breaks; new code never writes them.
3. `orders.source` default changes to `website`.
4. `place_order` (website): always writes `source=website`, status `pending`. Rejects `walk_in` type.
5. New `pos_place_order` (staff only): source `walk_in` or `phone`, any type incl. walk_in, starts at `accepted`; same server-side pricing; optional immediate payment recording (amount tendered + change) for cashier/manager/admin.
6. `update_order_status`: enforce the flows in the brief (pending→accepted→preparing→ready→[out_for_delivery]→completed; cancel with reason from any open state); kitchen only preparing/ready; out_for_delivery only for delivery.
7. New `record_payment` (cashier+): mark paid with method/reference, kept separate from order status; audit logged.
8. Tracking/confirmation pages: show "Accepted" step; status labels updated.
9. Realtime: enable realtime on `orders` for the POS queue (staff-only via RLS).

## Migration risks
- Enum `ADD VALUE` cannot be used in the same transaction it's added; the data update runs as a second migration.
- No drops, no deletes, no column removals. Old values remain valid for historical rows.

## Not in Phase A
POS screen, KOT/receipts, admin dashboard — Phases B–D, after this is approved and tested.

## Testing after Phase A
Website order still works; duplicate submit saved once; tampered price ignored; anon cannot read orders; staff-only POS function rejects guests; status transition rules rejected when invalid.
