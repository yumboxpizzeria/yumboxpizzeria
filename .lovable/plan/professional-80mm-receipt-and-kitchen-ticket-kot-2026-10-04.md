# Professional 80mm Receipt and Kitchen Ticket (KOT)

Only the printed layouts and the print helper change. Order totals, payments, delivery charges, shifts, statuses and access rules stay as they are.

## What exists today
- Printing uses the browser print window with 80mm styling (no printer library). It stays that way.
- POS order cards have "Kitchen ticket" and "Receipt" buttons. The New Order screen can print after placing an order.
- There is no automatic printing, so nothing can print twice during the 15-second refresh.
- Issue: the current kitchen ticket shows the customer name and the delivery address. Both will be removed.

## Customer receipt (new layout)
- Header: YUMBOX, "Fresh Food. Great Mood.", shop address.
- Large order number, then date and time.
- Customer name and phone, if given.
- Order type in capitals: DELIVERY, COLLECTION or WALK-IN. The address appears only for delivery orders and wraps to fit the paper.
- Item table with columns ITEM / QTY / RS. Long names wrap. Sizes and extras sit in smaller text under each item.
- Food Total. Delivery Charges appear only on delivery orders: the saved amount, or "Confirmed by phone" if staff haven't saved it yet. It never says free.
- A large, emphasized TOTAL.
- Payment: method plus Paid or Unpaid, using only the existing methods (Cash, JazzCash, EasyPaisa, Card). Unpaid delivery cash orders show "Cash on Delivery".
- Unpaid orders show "Amount Due". "Cash received" and "Change" show only when cash was recorded.
- Cancelled orders get a CANCELLED stamp.
- Footer: "Thank you for ordering!", YUMBOX and the shop phone from Shop settings.

## Kitchen ticket (new layout)
- YUMBOX, then KOT, a big order number, DELIVERY/COLLECTION/WALK-IN, and the time.
- Items in big bold capitals with a large quantity, e.g. "2 × ZINGER BURGER". Sizes and extras sit underneath as smaller "- Extra Cheese" lines.
- A boxed NOTE section for the customer's instructions.
- The order number is repeated at the bottom.
- No prices, totals, delivery charges, payment, customer name, phone or address.

## Printing quality
- Fixed 80mm page with safe margins and word-wrapping everywhere, so nothing gets cut off or runs over.
- One ticket per print. Blank pages are avoided by not forcing page breaks after the last ticket.
- Fix possible double printing: each click opens exactly one print window, and buttons are briefly locked while printing is prepared.
- Preview: the print window already shows how the ticket looks before printing. No new preview screen.

## Testing
Run a test page that draws both tickets for these sample orders: collection, delivery with unconfirmed charges, delivery with confirmed charges, paid cash with change, card, and long names, extras and address. Screenshot each one, confirm the kitchen ticket has no money or contact details, then check the build. No real orders will be created.

## Technical details
- Only `src/lib/print.ts` changes: rewrite `kotHtml`, `receiptHtml` and the CSS. Add an in-flight guard to `printOrder` and use the iframe `onload` hook.
- The existing `ORDER_SELECT` and the `kitchen_queue` data already have every field needed. No changes to the database, RLS or pricing. Totals are printed exactly as stored.
- The kitchen role's ticket already uses `kitchen_queue` data, which has no contact fields. The new KOT template no longer reads customer fields at all.
