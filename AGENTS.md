<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Architecture rules

- Pizza-loader artwork lives in an independent site component with scoped CSS and global ingredient tokens, preventing uploaded demo styles from affecting other pages.

- Orders are created only via the `place_order` database function, which re-prices everything server-side in one transaction — never insert orders from the client.
- Guests read orders only via `track_order` (number + phone) or `get_order_by_token`; order tables are staff-only under RLS.
- Order status changes go through `update_order_status` (cashier/manager/admin only): Received (pending) → Confirmed (accepted) → Completed; legacy enum values stay for history and display as Confirmed.
- Staff roles live in `user_roles` with `has_role` / `is_staff` / `is_manager` helpers; never store roles on profiles.
- Menu, deals, extras, delivery areas and announcement/shop info are database-driven; UI never hardcodes prices.
- Product photos fall back to category photos in `src/lib/images.ts` when `image_url` is empty.
- Admin lives at `/admin` (tabs via `?tab=`), gated client-side for UI only; managers edit menu/deals/areas/settings directly under RLS, while staff roles, shifts and reports go through role-checked database functions (`admin_set_role`, `open_shift`/`close_shift`, `sales_report`).
- Admin changes to menu, deals, categories, areas, settings and roles are logged by an `audit_changes` trigger, never from the client.
- Products and deals use only manual `is_active` visibility; inactive entries are hidden from website/POS and rejected for new orders, with no inventory or sold-out state.
- Revenue = paid payments on non-cancelled orders; never count order totals as revenue.
- Menu photos upload to the private `menu-images` bucket (managers only) and are stored as long-lived signed links in `image_url`.
- Expenses live in `expenses` (managers only, audited by trigger); cash expenses reduce expected shift cash, and `sales_report` net = paid revenue − expenses.
- Website delivery orders need only an address; without an area the fee starts at 0 with `delivery_fee_confirmed=false` (not free delivery) and staff confirm it via the role-checked `set_delivery_fee` (pending/accepted, unpaid) so total and pending payment stay consistent. Staff phone-order delivery fees are typed by the cashier, validated in `pos_place_order`, snapshotted on the order, and printed on the receipt without requiring an area.
- Kitchen role reads orders only via the `kitchen_queue` function (no customer contact, address or payment data); full order rows are readable by admin/manager/cashier only.
- Only one shift may be open at a time (partial unique index); website orders are limited per phone while pending, enforced in `place_order`.
