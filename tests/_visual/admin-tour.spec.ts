import { test } from "../fixtures/auth.fixture";
import type { Page } from "@playwright/test";

/* Screenshot-only tour of the admin with sample data (test scaffolding, not app data). */
const OUT = process.env.SHOT_DIR!;
const W = Number(process.env.SHOT_W ?? 1366);
const H = Number(process.env.SHOT_H ?? 768);
const now = Date.now();
const ago = (m: number) => new Date(now - m * 60000).toISOString();

const orders = Array.from({ length: 14 }, (_, i) => ({
  id: `o${i}`,
  order_number: `YB-${1240 - i}`,
  source: ["website", "walk_in", "phone"][i % 3],
  order_type: ["delivery", "walk_in", "collection"][i % 3],
  status: ["pending", "accepted", "completed", "completed", "cancelled"][i % 5],
  customer_name: ["Ahmed Khan", "Sana Ali", "Bilal Shah", "Hira Noor", "Usman Tariq"][i % 5],
  customer_phone: "03001234567",
  address: i % 3 === 0 ? "House 12, Street 4, Hayatabad Phase 3" : null,
  area_name: null,
  instructions: i % 4 === 0 ? "Extra ketchup please" : null,
  rider_name: null,
  subtotal: 1200 + i * 150,
  discount_amount: i % 6 === 0 ? 100 : 0,
  discount_reason: null,
  table_number: i % 3 === 1 ? String(i) : null,
  delivery_fee: i % 3 === 0 ? 150 : 0,
  delivery_fee_confirmed: true,
  total: 1200 + i * 150 + (i % 3 === 0 ? 150 : 0) - (i % 6 === 0 ? 100 : 0),
  created_at: ago(i * 37 + 5),
  order_items: [
    { id: `i${i}a`, product_id: "prod-1", variant_id: "v2", deal_id: null, unit_price: 1050, item_name: "Chicken Tikka", variant_name: "Medium", quantity: 1, line_total: 1050, kot_printed: true, batch_no: 1, order_item_modifiers: [] },
    { id: `i${i}b`, product_id: "prod-2", variant_id: null, deal_id: null, unit_price: 399, item_name: "Zinger Burger", variant_name: null, quantity: 1 + (i % 2), line_total: 399 * (1 + (i % 2)), kot_printed: true, batch_no: 1, order_item_modifiers: [] },
  ],
  payments: [{ method: ["cash", "jazzcash", "card"][i % 3], status: i % 5 === 0 ? "pending" : "paid", amount: 1200 + i * 150, amount_tendered: null }],
}));

const report = {
  revenue: 184250, gross_sales: 191400, discounts: 3150, delivery_fees: 6900, expenses: 22400, net: 161850,
  orders: 96, paid_orders: 92, unpaid_total: 4800,
  expenses_by_category: { ingredients: 15400, packaging: 4200, utilities: 2800 },
  by_method: { cash: 121000, jazzcash: 38250, easypaisa: 15000, card: 10000 },
  by_source: { walk_in: 72000, phone: 51250, website: 61000 },
  by_type: { delivery: 83000, collection: 29250, walk_in: 72000 },
  by_status: { completed: 92, cancelled: 4 },
};
const items = [
  ["Chicken Tikka", "Large", 38, 62700], ["Zinger Burger", null, 64, 28800], ["YUM Deal 2", null, 21, 31479],
  ["Creamy Blast", "Medium", 18, 19800], ["Loaded Fries", null, 41, 18450], ["Chicken Shawarma", null, 33, 9900],
].map(([item_name, variant_name, quantity_sold, revenue]) => ({ item_name, variant_name, quantity_sold, revenue }));
const shifts = Array.from({ length: 6 }, (_, i) => ({
  id: `s${i}`, opened_at: ago(60 * 24 * i + 600), closed_at: i === 0 ? null : ago(60 * 24 * i + 20),
  opened_by: "u1", closed_by: i === 0 ? null : "u2", opening_cash: 5000, counted_cash: i === 0 ? null : 41200 - i * 300,
  expected_cash: i === 0 ? null : 41200, difference: i === 0 ? null : -i * 300, cash_sales: 36200, rider_cash: 8000,
  cash_expenses: 2000, note: i === 2 ? "Short by Rs. 600, rider change" : null, created_at: ago(60 * 24 * i + 600),
}));
const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

async function mockAdmin(page: Page) {
  await page.route("**/rest/v1/rpc/sales_report*", (r) => r.fulfill(json(report)));
  await page.route("**/rest/v1/rpc/item_sales_report*", (r) => r.fulfill(json(items)));
  await page.route("**/rest/v1/rpc/shift_sales_report*", (r) => r.fulfill(json({ ...report, shift_id: "s1", drawer: { opening_cash: 5000, cash_sales_counter: 28000, cash_sales_rider: 8200, total_cash_sales: 36200, cash_expenses: 2000, expected_cash: 39200, counted_cash: 38600, difference: -600 }, items })));
  await page.route("**/rest/v1/rpc/current_shift*", (r) => r.fulfill(json(shifts[0])));
  await page.route("**/rest/v1/rpc/admin_list_staff*", (r) =>
    r.fulfill(json([
      { user_id: "u1", email: "owner@yumbox.pk", full_name: "Asim Khan", roles: ["admin"], created_at: ago(90000) },
      { user_id: "u2", email: "manager@yumbox.pk", full_name: "Imran Ali", roles: ["manager"], created_at: ago(60000) },
      { user_id: "u3", email: "cashier1@yumbox.pk", full_name: "Zain", roles: ["cashier"], created_at: ago(30000) },
      { user_id: "u4", email: "kitchen@yumbox.pk", full_name: "Kitchen Tab", roles: ["kitchen"], created_at: ago(20000) },
    ])),
  );
  await page.route("**/rest/v1/orders*", (r) => r.fulfill(json(orders)));
  await page.route("**/rest/v1/order_items*", (r) => r.fulfill(json([])));
  await page.route("**/rest/v1/shifts*", (r) => r.fulfill(json(shifts)));
  await page.route("**/rest/v1/expenses*", (r) =>
    r.fulfill(json([
      { id: "e1", category: "ingredients", amount: 8400, payment_method: "cash", expense_date: ago(100).slice(0, 10), description: "Cheese and chicken from supplier" },
      { id: "e2", category: "packaging", amount: 4200, payment_method: "jazzcash", expense_date: ago(1500).slice(0, 10), description: "Pizza boxes 13 inch" },
      { id: "e3", category: "utilities", amount: 2800, payment_method: "cash", expense_date: ago(3000).slice(0, 10), description: "Gas cylinder" },
    ])),
  );
  await page.route("**/rest/v1/customers*", (r) =>
    r.fulfill(json(["Ahmed Khan", "Sana Ali", "Bilal Shah", "Hira Noor"].map((n, i) => ({ id: `c${i}`, full_name: n, phone: `030012345${60 + i}`, address: "Hayatabad, Peshawar", created_at: ago(5000 * i) })))),
  );
  await page.route("**/rest/v1/audit_logs*", (r) =>
    r.fulfill(json([
      { id: "a1", actor_id: "u2", action: "UPDATE", entity: "products", entity_id: "prod-1", details: { name: "Chicken Tikka", is_active: true }, created_at: ago(30) },
      { id: "a2", actor_id: "u1", action: "INSERT", entity: "deals", entity_id: "deal-1", details: { name: "Night Owl" }, created_at: ago(400) },
      { id: "a3", actor_id: null, action: "order.cancel", entity: "order", entity_id: "o4", details: { reason: "Customer not answering" }, created_at: ago(900) },
    ])),
  );
}

const tabs = ["dashboard", "orders", "shifts", "menu", "deals", "areas", "reports", "expenses", "settings", "customers", "staff", "audit"];
for (const tab of tabs) {
  test(`admin ${tab}`, async ({ managerPage: page }) => {
    await page.setViewportSize({ width: W, height: H });
    await mockAdmin(page);
    await page.goto(`/admin?tab=${tab}`);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${tab}-${W}.png`, fullPage: true });
  });
}
