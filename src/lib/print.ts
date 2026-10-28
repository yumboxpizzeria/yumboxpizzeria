import { supabase } from "@/integrations/supabase/client";
import type { QueueOrder } from "@/lib/pos";

const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
const num = (n: number) => n.toLocaleString("en-PK");
const rs = (n: number) => `Rs. ${num(n)}`;
const payName: Record<string, string> = {
  cash: "Cash",
  jazzcash: "JazzCash",
  easypaisa: "EasyPaisa",
  card: "Card",
};
const typeName: Record<string, string> = {
  delivery: "DELIVERY",
  collection: "COLLECTION",
  walk_in: "WALK-IN",
};

import { formatOrderDate, formatOrderTime, formatOrderDateTime, formatReceiptDateTime } from "@/lib/dateTime";

const ORDER_SELECT =
  "id,order_number,source,order_type,status,customer_name,customer_phone,address,area_name,instructions,rider_name,subtotal,discount_amount,discount_reason,table_number,delivery_fee,delivery_fee_confirmed,total,created_at,order_items(item_name,variant_name,quantity,line_total,order_item_modifiers(name)),payments(method,status,amount,amount_tendered)";

export async function fetchOrderByNumber(orderNumber: string) {
  const { data, error } = await supabase
    .from("orders")
    .select(ORDER_SELECT)
    .eq("order_number", orderNumber)
    .single();
  if (error) throw error;
  return data as unknown as QueueOrder;
}

export type Shop = { name?: string; address?: string; phones?: string[] };

export async function shopInfo(): Promise<Shop> {
  const { data } = await supabase.from("settings").select("value").eq("key", "shop").maybeSingle();
  return (data?.value as Shop) ?? {};
}

const CSS = `@page{margin:0}*{box-sizing:border-box}
html,body{margin:0;padding:0}body{width:80mm;font:12px/1.35 ui-monospace,Menlo,Consolas,"Courier New",monospace;color:#000;background:#fff;overflow-wrap:anywhere;word-break:break-word}
p{margin:2px 0}
.c{text-align:center}.b{font-weight:700}.u{text-transform:uppercase}.s{font-size:11px}
.brand{font-size:22px;font-weight:800;letter-spacing:3px;text-align:center;margin:0}
.tag{text-align:center;font-size:11px;margin:1px 0 0}
.ono{font-size:22px;font-weight:800;text-align:center;margin:2px 0;letter-spacing:1px}
hr{border:0;border-top:1px dashed #000;margin:5px 0}hr.solid{border-top:2px solid #000}hr.dbl{border-top:3px double #000}
table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{vertical-align:top;padding:1px 0}th{font-size:11px;text-align:left;border-bottom:1px solid #000;padding-bottom:2px}
tr,td,th{page-break-inside:avoid;break-inside:avoid}
.q{width:9mm;text-align:center}.r{width:19mm;text-align:right;white-space:nowrap}
.m{padding-left:8px;font-size:11px}.kv td:first-child{width:24mm}
.total td{font-size:18px;font-weight:800;padding-top:3px}
.stamp{border:2px solid #000;text-align:center;font-size:18px;font-weight:800;padding:3px;margin:6px 0}
.kot .title{font-size:26px;font-weight:800;text-align:center;letter-spacing:4px;margin:2px 0}
.kot .ono{font-size:26px}.kot .meta{font-size:15px;font-weight:700;text-align:center}
.kot .it{font-size:16px;font-weight:800;text-transform:uppercase;margin-top:5px}.kot .it span{display:inline-block;min-width:11mm}
.kot .mod{font-size:13px;font-weight:600;padding-left:11mm}
.kot .note{border:2px solid #000;padding:4px 5px;margin-top:6px;font-size:14px;font-weight:700}
.ticket{box-sizing:border-box;width:80mm;padding:3mm 4mm 18mm}
@media screen{body{margin:12px auto;box-shadow:0 0 0 1px #ccc}}`;

const day = (iso: string) => formatOrderDate(iso);
const time = (iso: string) => formatOrderTime(iso);
const extras = (it: QueueOrder["order_items"][number]) =>
  [it.variant_name, ...(it.order_item_modifiers ?? []).map((m) => m.name)].filter(
    Boolean,
  ) as string[];

/** Kitchen ticket — preparation info only. No prices, payment or customer contact. */
export function kotHtml(o: QueueOrder) {
  const items = o.order_items
    .map(
      (it) =>
        `<div class="it"><span>${it.quantity} ×</span>${esc(it.item_name)}</div>${extras(it)
          .map((x) => `<div class="mod">- ${esc(x)}</div>`)
          .join("")}`,
    )
    .join("");
  return `<div class="ticket kot"><p class="brand">YUMBOX</p><hr class="dbl"><p class="title">KOT</p><p class="ono">#${esc(o.order_number)}</p>
<p class="meta">${esc(typeName[o.order_type] ?? o.order_type)}${o.table_number ? ` • ${esc(o.table_number)}` : ""}</p><p class="meta">${esc(day(o.created_at))} • ${esc(time(o.created_at))}</p><hr class="solid">
${items}
${o.instructions ? `<div class="note">NOTE:<br>${esc(o.instructions)}</div>` : ""}<hr class="solid">
${o.status === "cancelled" ? `<div class="stamp">CANCELLED</div>` : ""}<p class="ono">#${esc(o.order_number)}</p></div>`;
}

/** Customer receipt — uses stored server totals exactly; no recalculation. */
export function receiptHtml(o: QueueOrder, shop: Shop) {
  const pay = o.payments[0];
  const paid = pay?.status === "paid";
  const tendered = pay?.amount_tendered;
  const delivery = o.order_type === "delivery";
  const unconfirmed = delivery && o.delivery_fee_confirmed === false;
  const method = pay
    ? pay.method === "cash" && delivery && !paid
      ? "Cash on Delivery"
      : (payName[pay.method] ?? pay.method)
    : "";
  const phone = shop.phones?.[0];
  return `<div class="ticket"><p class="brand">${esc(shop.name ?? "YUMBOX")}</p><p class="tag">Fresh Food. Great Mood.</p>
${shop.address ? `<p class="tag">${esc(shop.address)}</p>` : ""}<hr>
<p class="ono">ORDER #${esc(o.order_number)}</p><p class="c">${esc(day(o.created_at))} • ${esc(time(o.created_at))}</p><hr>
<table class="kv">${o.customer_name ? `<tr><td>Customer</td><td>${esc(o.customer_name)}</td></tr>` : ""}${o.customer_phone ? `<tr><td>Phone</td><td>${esc(o.customer_phone)}</td></tr>` : ""}
<tr><td>Type</td><td class="b">${esc(typeName[o.order_type] ?? o.order_type)}${o.table_number ? ` (${esc(o.table_number)})` : ""}</td></tr>
${delivery && o.address ? `<tr><td>Address</td><td>${esc(o.address)}${o.area_name ? `, ${esc(o.area_name)}` : ""}</td></tr>` : ""}
${delivery && o.rider_name ? `<tr><td>Rider</td><td class="b">${esc(o.rider_name)}</td></tr>` : ""}
${!delivery && o.instructions ? `<tr><td>Pickup Note</td><td>${esc(o.instructions)}</td></tr>` : ""}</table><hr>
<table><tr><th>ITEM</th><th class="q">QTY</th><th class="r">RS</th></tr>
${o.order_items
      .map(
        (it) =>
          `<tr><td>${esc(it.item_name)}${extras(it)
            .map((x) => `<div class="m">+ ${esc(x)}</div>`)
            .join(
              "",
            )}</td><td class="q">${it.quantity}</td><td class="r">${num(it.line_total)}</td></tr>`,
      )
      .join("")}</table><hr>
<table><tr><td>Food Total</td><td class="r">${num(o.subtotal)}</td></tr>
${o.discount_amount ? `<tr><td>Discount</td><td class="r">- ${num(o.discount_amount)}</td></tr>` : ""}
${delivery ? `<tr><td>Delivery Charges</td><td class="r" style="width:30mm;white-space:normal">${unconfirmed ? "By phone" : num(o.delivery_fee)}</td></tr>` : ""}</table><hr class="solid">
<table class="total"><tr><td>TOTAL</td><td class="r" style="width:auto">${rs(o.total)}</td></tr></table>
${unconfirmed ? `<p class="s">Delivery charges will be confirmed by phone and added to the total.</p>` : ""}<hr>
${pay
      ? `<table class="kv"><tr><td>Payment</td><td>${esc(method)} · <b>${paid ? "PAID" : pay.status === "void" ? "VOID" : "UNPAID"}</b></td></tr>
${!paid && pay.status !== "void" && o.status !== "cancelled" ? `<tr><td class="b">Amount Due</td><td class="b">${rs(o.total)}</td></tr>` : ""}
${tendered != null ? `<tr><td>Received</td><td>${rs(tendered)}</td></tr><tr><td class="b">Change</td><td class="b">${rs(tendered - pay.amount)}</td></tr>` : ""}</table><hr>`
      : ""
    }
${o.status === "cancelled" ? `<div class="stamp">CANCELLED</div>` : ""}
<p class="c b">Thank you for ordering!</p><p class="c">${esc(shop.name ?? "YUMBOX")}${phone ? `<br>${esc(phone)}` : ""}</p></div>`;
}

export type ShiftPrintData = {
  id: string;
  opened_at: string;
  closed_at?: string | null;
  opening_cash: number;
  cash_sales?: number;
  rider_cash?: number;
  cash_expenses?: number;
  expected_cash: number;
  counted_cash?: number | null;
  difference?: number | null;
  note?: string | null;
  opened_by?: string | null;
};

/** 80mm thermal shift closing reconciliation receipt */
export function shiftReceiptHtml(s: ShiftPrintData, shop: Shop) {
  return `<div class="ticket">
<p class="brand">${esc(shop.name ?? "YUMBOX")}</p>
<p class="tag">Shift Financial Report</p><hr class="dbl">
<p class="ono">SHIFT SUMMARY</p>
<p class="c">Opened: ${esc(formatOrderDateTime(s.opened_at))}</p>
${s.closed_at ? `<p class="c">Closed: ${esc(formatOrderDateTime(s.closed_at))}</p>` : `<p class="c b">STATUS: CURRENT ACTIVE SHIFT</p>`}
<hr>
<table>
  <tr><td>Opening Cash</td><td class="r">${rs(s.opening_cash)}</td></tr>
  <tr><td>(+) Cash Sales (Counter)</td><td class="r">${rs(s.cash_sales ?? 0)}</td></tr>
  <tr><td>(+) Cash from Riders</td><td class="r">${rs(s.rider_cash ?? 0)}</td></tr>
  <tr><td>(−) Cash Expenses</td><td class="r">${rs(s.cash_expenses ?? 0)}</td></tr>
</table><hr class="solid">
<table>
  <tr class="b"><td>Expected Cash in Drawer</td><td class="r">${rs(s.expected_cash)}</td></tr>
  ${s.counted_cash != null ? `<tr><td>Counted Cash</td><td class="r">${rs(s.counted_cash)}</td></tr><tr class="b"><td>Difference</td><td class="r">${rs(s.difference ?? (s.counted_cash - s.expected_cash))}</td></tr>` : ""}
</table>
${s.note ? `<hr><p class="s">Note: ${esc(s.note)}</p>` : ""}
<hr class="solid">
<p class="c s">Printed: ${esc(formatReceiptDateTime(new Date().toISOString()))}</p></div>`;
}

export async function printShiftSummary(s: ShiftPrintData) {
  const shop = await shopInfo();
  await printDocument(`Shift_${s.id.slice(0, 8)}`, shiftReceiptHtml(s, shop));
}

export type ShiftSalesReportData = {
  shift_id: string;
  opened_at: string;
  closed_at?: string | null;
  is_closed: boolean;
  opened_by?: string | null;
  closed_by?: string | null;
  note?: string | null;
  drawer: {
    opening_cash: number;
    cash_sales_counter: number;
    cash_sales_rider: number;
    total_cash_sales: number;
    cash_expenses: number;
    expected_cash: number;
    counted_cash?: number | null;
    difference?: number | null;
  };
  revenue: number;
  gross_sales: number;
  discounts: number;
  delivery_fees: number;
  expenses: number;
  net: number;
  orders: number;
  paid_orders: number;
  unpaid_total: number;
  by_method: Record<string, number>;
  by_source: Record<string, number>;
  by_type: Record<string, number>;
  by_status?: Record<string, number>;
  expenses_by_category?: Record<string, number>;
  items?: Array<{
    item_name: string;
    variant_name?: string | null;
    quantity_sold: number;
    total_sales: number;
  }>;
};

export function shiftSalesReportHtml(d: ShiftSalesReportData, shop: Shop): string {
  const standardMethods = ["cash", "easypaisa", "jazzcash", "card"];
  const allMethods = Array.from(new Set([...standardMethods, ...Object.keys(d.by_method || {})]));
  const totalReceived = Object.values(d.by_method || {}).reduce((a, b) => a + b, 0);

  const methodsHtml = allMethods
    .map((m) => {
      const val = d.by_method?.[m] || 0;
      const pct = totalReceived > 0 ? Math.round((val / totalReceived) * 100) : 0;
      return `<tr><td>${esc(payName[m] || m)}</td><td class="r">${rs(val)} (${pct}%)</td></tr>`;
    })
    .join("");

  const topItems = (d.items || []).slice(0, 15);
  const itemsHtml = topItems
    .map(
      (it) => `<tr>
        <td>${esc(it.item_name)}${it.variant_name ? ` (${esc(it.variant_name)})` : ""}</td>
        <td class="r">${it.quantity_sold}× ${rs(it.total_sales)}</td>
      </tr>`,
    )
    .join("");

  return `<div class="ticket">
<p class="brand">${esc(shop.name ?? "YUMBOX PIZZERIA")}</p>
<p class="tag" style="background:#000;color:#fff;padding:2px 4px;font-weight:bold">SHIFT SALES REPORT</p>
<hr class="dbl">
<p class="ono">SHIFT #${esc(d.shift_id.slice(0, 8).toUpperCase())}</p>
<p class="c s">Opened: ${esc(formatOrderDateTime(d.opened_at))}${d.opened_by ? ` by ${esc(d.opened_by)}` : ""}</p>
${d.closed_at ? `<p class="c s">Closed: ${esc(formatOrderDateTime(d.closed_at))}${d.closed_by ? ` by ${esc(d.closed_by)}` : ""}</p>` : `<p class="c b s" style="color:#090">STATUS: ACTIVE SHIFT (LIVE)</p>`}
<hr class="solid">

<p class="b">CASH DRAWER RECONCILIATION</p>
<table>
  <tr><td>Opening Float</td><td class="r">${rs(d.drawer.opening_cash)}</td></tr>
  <tr><td>(+) Cash Sales (Counter)</td><td class="r">${rs(d.drawer.cash_sales_counter)}</td></tr>
  <tr><td>(+) Cash from Riders</td><td class="r">${rs(d.drawer.cash_sales_rider)}</td></tr>
  <tr><td>(−) Cash Expenses</td><td class="r">-${rs(d.drawer.cash_expenses)}</td></tr>
  <tr class="b"><td>Expected Cash in Drawer</td><td class="r">${rs(d.drawer.expected_cash)}</td></tr>
  ${d.drawer.counted_cash != null ? `<tr><td>Counted Cash</td><td class="r">${rs(d.drawer.counted_cash)}</td></tr>` : ""}
  ${d.drawer.difference != null ? `<tr class="b"><td>Difference</td><td class="r" style="color:${d.drawer.difference < 0 ? "#c00" : "#090"}">${rs(d.drawer.difference)}</td></tr>` : ""}
</table>
<hr class="solid">

<p class="b">SALES &amp; REVENUE</p>
<table>
  <tr><td>Total Orders (Paid)</td><td class="r">${d.orders} (${d.paid_orders})</td></tr>
  <tr><td>Gross Food Sales</td><td class="r">${rs(d.gross_sales)}</td></tr>
  ${d.discounts > 0 ? `<tr><td>Discounts Given</td><td class="r">-${rs(d.discounts)}</td></tr>` : ""}
  ${d.delivery_fees > 0 ? `<tr><td>Delivery Fees</td><td class="r">${rs(d.delivery_fees)}</td></tr>` : ""}
  <tr class="b"><td>Net Paid Revenue</td><td class="r">${rs(d.revenue)}</td></tr>
  <tr><td>Total Shift Expenses</td><td class="r">-${rs(d.expenses)}</td></tr>
  <tr class="b" style="font-size:14px"><td>Net Operating Balance</td><td class="r">${rs(d.net)}</td></tr>
</table>
<hr class="solid">

<p class="b">PAYMENTS BY METHOD</p>
<table>
  ${methodsHtml || `<tr><td colspan="2" class="c s">No payments recorded</td></tr>`}
  <tr class="b"><td>Total Cleared</td><td class="r">${rs(totalReceived)}</td></tr>
</table>

${itemsHtml ? `
<hr class="solid">
<p class="b">TOP ITEMS SOLD</p>
<table>
  <tr class="b s"><td>ITEM</td><td class="r">QTY &amp; TOTAL</td></tr>
  ${itemsHtml}
</table>` : ""}

${d.note ? `<hr><p class="s">Note: ${esc(d.note)}</p>` : ""}
<hr class="dbl">
<p class="c s">Printed: ${esc(formatReceiptDateTime(new Date().toISOString()))}</p>
</div>`;
}

export async function printShiftSalesReport(report: ShiftSalesReportData) {
  const shop = await shopInfo();
  await printDocument(`Shift_Report_${report.shift_id.slice(0, 8)}`, shiftSalesReportHtml(report, shop));
}

export type DailySalesReportData = {
  revenue: number;
  gross_sales?: number;
  discounts?: number;
  delivery_fees: number;
  expenses: number;
  net: number;
  orders: number;
  paid_orders: number;
  unpaid_total: number;
  by_method: Record<string, number>;
  by_source: Record<string, number>;
  by_type: Record<string, number>;
  items?: Array<{
    item_name: string;
    variant_name?: string | null;
    quantity_sold: number;
    total_sales: number;
  }>;
};

export function dailySalesReportHtml(d: DailySalesReportData, badge: string, shop: Shop): string {
  const standardMethods = ["cash", "easypaisa", "jazzcash", "card"];
  const allMethods = Array.from(new Set([...standardMethods, ...Object.keys(d.by_method || {})]));
  const totalReceived = Object.values(d.by_method || {}).reduce((a, b) => a + b, 0);

  const methodsHtml = allMethods
    .map((m) => {
      const val = d.by_method?.[m] || 0;
      const pct = totalReceived > 0 ? Math.round((val / totalReceived) * 100) : 0;
      return `<tr><td>${esc(payName[m] || m)}</td><td class="r">${rs(val)} (${pct}%)</td></tr>`;
    })
    .join("");

  const topItems = (d.items || []).slice(0, 15);
  const itemsHtml = topItems
    .map(
      (it) => `<tr>
        <td>${esc(it.item_name)}${it.variant_name ? ` (${esc(it.variant_name)})` : ""}</td>
        <td class="r">${it.quantity_sold}× ${rs(it.total_sales)}</td>
      </tr>`,
    )
    .join("");

  return `<div class="ticket">
<p class="brand">${esc(shop.name ?? "YUMBOX PIZZERIA")}</p>
<p class="tag" style="background:#000;color:#fff;padding:2px 4px;font-weight:bold">SALES REPORT</p>
<hr class="dbl">
<p class="c s b">${esc(badge)}</p>
<hr class="solid">

<p class="b">FINANCIAL SUMMARY</p>
<table>
  <tr><td>Total Orders (Paid)</td><td class="r">${d.orders} (${d.paid_orders})</td></tr>
  <tr><td>Gross Food Sales</td><td class="r">${rs(d.gross_sales ?? d.revenue)}</td></tr>
  ${(d.discounts ?? 0) > 0 ? `<tr><td>Discounts</td><td class="r">-${rs(d.discounts ?? 0)}</td></tr>` : ""}
  ${d.delivery_fees > 0 ? `<tr><td>Delivery Fees</td><td class="r">${rs(d.delivery_fees)}</td></tr>` : ""}
  <tr class="b"><td>Total Paid Revenue</td><td class="r">${rs(d.revenue)}</td></tr>
  <tr><td>Total Expenses</td><td class="r">-${rs(d.expenses)}</td></tr>
  <tr class="b" style="font-size:14px"><td>Net Revenue</td><td class="r">${rs(d.net)}</td></tr>
</table>
<hr class="solid">

<p class="b">PAYMENTS BY METHOD</p>
<table>
  ${methodsHtml || `<tr><td colspan="2" class="c s">No payments recorded</td></tr>`}
  <tr class="b"><td>Total Cleared</td><td class="r">${rs(totalReceived)}</td></tr>
</table>

${itemsHtml ? `
<hr class="solid">
<p class="b">TOP ITEMS SOLD</p>
<table>
  <tr class="b s"><td>ITEM</td><td class="r">QTY &amp; TOTAL</td></tr>
  ${itemsHtml}
</table>` : ""}

<hr class="dbl">
<p class="c s">Printed: ${esc(formatReceiptDateTime(new Date().toISOString()))}</p>
</div>`;
}

export async function printDailySalesReport(report: DailySalesReportData, badge: string) {
  const shop = await shopInfo();
  await printDocument("Daily_Sales_Report", dailySalesReportHtml(report, badge, shop));
}

export type VoidKotData = {
  order_number: string;
  table_number?: string | null;
  items: Array<{ item_name: string; variant_name?: string | null; void_qty: number; reason?: string }>;
  reason?: string;
};

export function voidKotHtml(data: VoidKotData): string {
  const itemsHtml = data.items
    .map(
      (it) => `
    <tr>
      <td class="b" style="color:#c00">*** CANCELLED ***</td>
      <td class="r b">${it.void_qty}</td>
    </tr>
    <tr>
      <td colspan="2" class="b">${esc(it.item_name)}${it.variant_name ? ` (${esc(it.variant_name)})` : ""}</td>
    </tr>
    ${it.reason ? `<tr><td colspan="2" class="s">Reason: ${esc(it.reason)}</td></tr>` : ""}
    <tr><td colspan="2"><hr></td></tr>`,
    )
    .join("");

  return `<div class="ticket">
<p class="brand" style="color:#c00">*** VOID / CORRECTION ***</p>
<p class="tag" style="background:#000;color:#fff;padding:2px 4px;font-weight:bold">KITCHEN VOID TICKET</p>
<hr class="dbl">
<p class="ono">ORDER #${esc(data.order_number)}</p>
${data.table_number ? `<p class="b c" style="font-size:16px">TABLE #${esc(data.table_number)}</p>` : ""}
<p class="c s">Time: ${esc(formatReceiptDateTime(new Date().toISOString()))}</p>
<hr class="solid">
<table>
  <tr class="b"><td>CANCELLED ITEM</td><td class="r">QTY</td></tr>
  ${itemsHtml}
</table>
${data.reason ? `<p class="s b" style="margin-top:6px">Note: ${esc(data.reason)}</p>` : ""}
<hr class="dbl">
<p class="c b s">DO NOT PREPARE VOIDED ITEMS</p>
</div>`;
}

export async function printVoidKot(data: VoidKotData) {
  await printDocument(`Void_KOT_${data.order_number}`, voidKotHtml(data));
}

export type PrintKind = "receipt" | "kot" | "both";

let printing = false;

function printDocument(title: string, bodyHtml: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) {
      try {
        frame.remove();
      } catch (_err) {
        // Ignore frame cleanup errors
      }
      resolve();
      return;
    }

    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      try {
        frame.remove();
      } catch (_err) {
        // Ignore frame cleanup errors
      }
      resolve();
    };

    win.addEventListener("afterprint", cleanup);

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${bodyHtml}</body></html>`;
    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
        // In interactive dialogs, win.print() is blocking and returns after dialog closes.
        // In kiosk mode or asynchronous spooling, afterprint fires immediately.
        // As a safeguard in case afterprint does not fire in an atypical browser:
        setTimeout(cleanup, 150);
      } catch (err) {
        console.error("Print error:", err);
        cleanup();
      }
    };

    setTimeout(triggerPrint, 150);
  });
}

export async function printOrder(o: QueueOrder, kind: PrintKind) {
  if (printing) return; // Prevent duplicate print jobs while active
  printing = true;
  try {
    const shop = kind === "kot" ? {} : await shopInfo();
    if (kind === "kot") {
      await printDocument(o.order_number, kotHtml(o));
    } else if (kind === "receipt") {
      await printDocument(o.order_number, receiptHtml(o, shop));
    } else if (kind === "both") {
      // 1. Print Kitchen Order Ticket (KOT) first as an independent print job
      await printDocument(o.order_number, kotHtml(o));

      // Settle browser print subsystem before mounting and submitting the second job
      await new Promise((r) => setTimeout(r, 100));

      // 2. Print Customer Receipt as a separate print job
      await printDocument(o.order_number, receiptHtml(o, shop));
    }
  } finally {
    printing = false;
  }
}
