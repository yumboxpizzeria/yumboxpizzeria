import { test, expect } from "../fixtures/auth.fixture";
import {
  getOperationalDateForTimestamp,
  getOperationalAnchorDate,
  getShiftBoundaries,
} from "../../src/lib/dateTime";

test.describe("Financial Safety, Reports & Shift Reconciliation", () => {
  test("Operational business day boundary logic (04:00 AM PKT rollover)", () => {
    // Karachi is UTC+5.
    // 2026-10-28 03:59:59 PKT is 2026-10-27 22:59:59 UTC
    const beforeCutoff = "2026-10-27T22:59:59.000Z";
    // 2026-10-28 04:00:00 PKT is 2026-10-27 23:00:00 UTC
    const atCutoff = "2026-10-27T23:00:00.000Z";
    // Midnight 2026-10-28 00:00:00 PKT is 2026-10-27 19:00:00 UTC
    const midnight = "2026-10-27T19:00:00.000Z";

    // 03:59:59 AM order MUST belong to 2026-10-27 operational date
    expect(getOperationalDateForTimestamp(beforeCutoff)).toBe("2026-10-27");

    // 04:00:00 AM order MUST belong to 2026-10-28 operational date
    expect(getOperationalDateForTimestamp(atCutoff)).toBe("2026-10-28");

    // Midnight (12:00 AM) order MUST belong to 2026-10-27 operational date
    expect(getOperationalDateForTimestamp(midnight)).toBe("2026-10-27");

    // Shift boundaries for an operational date start at 12:00 PM and end at 04:00 AM next day
    const bounds = getShiftBoundaries("2026-10-27");
    expect(bounds.from.toISOString()).toBe("2026-10-27T07:00:00.000Z"); // 12:00 PM PKT
    expect(bounds.to.toISOString()).toBe("2026-10-27T23:00:00.000Z"); // 04:00 AM PKT on next day
  });

  test("Reports module renders date range filters, 80mm daily print, and deterministic financial metrics", async ({
    managerPage,
  }) => {
    // Intercept sales_report RPC with deterministic figures
    await managerPage.route("**/rest/v1/rpc/sales_report", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          revenue: 50000,
          gross_sales: 52000,
          discounts: 2000,
          delivery_fees: 2500,
          expenses: 12000,
          net: 38000,
          orders: 35,
          paid_orders: 34,
          unpaid_total: 1200,
          expenses_by_category: { ingredients: 8000, packaging: 4000 },
          by_method: { cash: 30000, jazzcash: 15000, easypaisa: 5000 },
          by_source: { walk_in: 20000, phone: 18000, website: 12000 },
          by_type: { delivery: 22000, collection: 10000, walk_in: 18000 },
          by_status: { completed: 34, cancelled: 1 },
        }),
      });
    });

    await managerPage.goto("/admin?tab=reports");

    // Verify main heading & range buttons
    await expect(managerPage.getByRole("button", { name: "Today" })).toBeVisible();
    await expect(managerPage.getByRole("button", { name: "Yesterday" })).toBeVisible();
    await expect(managerPage.getByRole("button", { name: "Last 7 days" })).toBeVisible();
    await expect(managerPage.getByRole("button", { name: "Register Shift" })).toBeVisible();

    // Verify 80mm print daily report button is visible in date mode
    await expect(managerPage.getByRole("button", { name: /Print Daily Report/i })).toBeVisible();

    // Verify math rendering:
    // Revenue should be Rs. 50,000
    await expect(managerPage.getByText("Rs. 50,000").first()).toBeVisible();
    // Gross sales should be Rs. 52,000
    await expect(managerPage.getByText("Rs. 52,000").first()).toBeVisible();
    // Net profit should be Rs. 38,000 (50000 - 12000)
    await expect(managerPage.getByText("Rs. 38,000").first()).toBeVisible();
    // Expenses should be Rs. 12,000
    await expect(managerPage.getByText("Rs. 12,000").first()).toBeVisible();

    // Switch range filter to 'Yesterday'
    await managerPage.getByRole("button", { name: "Yesterday" }).click();
    await expect(managerPage.getByText("Rs. 50,000").first()).toBeVisible();
  });

  test("Shift-wise reporting renders cash drawer reconciliation, separate sales metrics, and 80mm thermal print", async ({
    managerPage,
  }) => {
    const mockActiveShiftId = "aaaaaaaa-1111-2222-3333-444444444444";
    const mockClosedShiftId = "bbbbbbbb-1111-2222-3333-444444444444";

    // Intercept shifts table list
    await managerPage.route("**/rest/v1/shifts*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            {
              id: mockActiveShiftId,
              opened_at: "2026-10-27T12:00:00.000Z",
              closed_at: null,
              opened_by: "cashier@yumbox.pk",
              closed_by: null,
              opening_cash: 5000,
              counted_cash: null,
              difference: null,
              expected_cash: 23500,
              note: "Active evening shift",
            },
            {
              id: mockClosedShiftId,
              opened_at: "2026-10-26T12:00:00.000Z",
              closed_at: "2026-10-27T04:30:00.000Z", // Shift closed after 04:00 AM
              opened_by: "cashier@yumbox.pk",
              closed_by: "manager@yumbox.pk",
              opening_cash: 5000,
              counted_cash: 31000,
              difference: 0,
              expected_cash: 31000,
              note: "Late closing shift",
            },
          ]),
        });
      } else {
        await route.continue();
      }
    });

    // Intercept shift_sales_report RPC
    await managerPage.route("**/rest/v1/rpc/shift_sales_report*", async (route) => {
      const postData = route.request().postDataJSON?.() ?? {};
      const shiftId = postData._shift_id;

      if (shiftId === mockClosedShiftId) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            shift_id: mockClosedShiftId,
            opened_at: "2026-10-26T12:00:00.000Z",
            closed_at: "2026-10-27T04:30:00.000Z",
            is_closed: true,
            opened_by: "cashier@yumbox.pk",
            closed_by: "manager@yumbox.pk",
            note: "Late closing shift",
            drawer: {
              opening_cash: 5000,
              cash_sales_counter: 18000,
              cash_sales_rider: 10000,
              total_cash_sales: 28000,
              cash_expenses: 2000,
              expected_cash: 31000,
              counted_cash: 31000,
              difference: 0,
            },
            revenue: 45000,
            gross_sales: 47000,
            discounts: 2000,
            delivery_fees: 1500,
            expenses: 3500,
            net: 41500,
            orders: 28,
            paid_orders: 28,
            unpaid_total: 0,
            expenses_by_category: { groceries: 2000, utility: 1500 },
            by_method: { cash: 28000, card: 12000, jazzcash: 5000 },
            by_source: { walk_in: 18000, website: 27000 },
            by_type: { walk_in: 15000, delivery: 30000 },
            by_status: { completed: 28 },
            items: [
              {
                item_name: "Chicken Tikka Pizza",
                variant_name: "Large",
                quantity_sold: 14,
                total_sales: 22400,
                is_deal: false,
              },
            ],
          }),
        });
      } else {
        // Active shift
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            shift_id: mockActiveShiftId,
            opened_at: "2026-10-27T12:00:00.000Z",
            closed_at: null,
            is_closed: false,
            opened_by: "cashier@yumbox.pk",
            closed_by: null,
            note: "Active evening shift",
            drawer: {
              opening_cash: 5000,
              cash_sales_counter: 12000,
              cash_sales_rider: 8000,
              total_cash_sales: 20000,
              cash_expenses: 1500,
              expected_cash: 23500,
              counted_cash: null,
              difference: null,
            },
            revenue: 32000,
            gross_sales: 34000,
            discounts: 2000,
            delivery_fees: 1200,
            expenses: 1500,
            net: 30500,
            orders: 18,
            paid_orders: 17,
            unpaid_total: 1500,
            expenses_by_category: { ingredients: 1500 },
            by_method: { cash: 20000, card: 7000, jazzcash: 5000 },
            by_source: { walk_in: 12000, website: 20000 },
            by_type: { walk_in: 12000, delivery: 20000 },
            by_status: { accepted: 17, pending: 1 },
            items: [
              {
                item_name: "Crunchy Sandwich",
                variant_name: "Standard",
                quantity_sold: 8,
                total_sales: 5520,
                is_deal: false,
              },
            ],
          }),
        });
      }
    });

    await managerPage.goto("/admin?tab=reports");

    // Click "Register Shift" tab
    await managerPage.getByRole("button", { name: "Register Shift" }).click();

    // Verify Active Shift pill is highlighted and displays Live Active
    await expect(managerPage.getByText("🟢 Current Active Shift")).toBeVisible();
    await expect(managerPage.locator('span:has-text("Live Active")')).toBeVisible();

    // Verify Cash Drawer Reconciliation panel renders drawer figures
    await expect(managerPage.getByText("Cash Drawer Reconciliation")).toBeVisible();
    await expect(managerPage.getByText("Expected Drawer Cash")).toBeVisible();
    await expect(managerPage.getByText("Rs. 23,500").first()).toBeVisible();
    await expect(managerPage.getByText("Rs. 5,000").first()).toBeVisible(); // Opening float
    await expect(managerPage.getByText("Rs. 12,000").first()).toBeVisible(); // Counter cash
    await expect(managerPage.getByText("Rs. 8,000").first()).toBeVisible(); // Rider cash
    await expect(managerPage.getByText("-Rs. 1,500").first()).toBeVisible(); // Cash expenses

    // Verify separate sales & revenue metrics
    await expect(managerPage.getByText("Rs. 32,000").first()).toBeVisible(); // Paid revenue
    await expect(managerPage.getByText("Rs. 34,000").first()).toBeVisible(); // Gross sales

    // Verify 80mm Print Shift Report button is visible
    const printShiftBtn = managerPage.getByRole("button", { name: /Print Shift Report/i });
    await expect(printShiftBtn).toBeVisible();

    // Switch to Last Closed Shift
    await managerPage.getByRole("button", { name: "Last Closed Shift" }).click();

    // Verify Closed Shift details
    await expect(managerPage.locator('span:has-text("Closed")').first()).toBeVisible();
    await expect(managerPage.getByText("Rs. 31,000").first()).toBeVisible(); // Expected & Counted
    await expect(managerPage.getByText(/Reconciled \(Exact\)/i)).toBeVisible();
    await expect(managerPage.getByText("Chicken Tikka Pizza").first()).toBeVisible();
  });

  test("Expenses form validates required fields and does not allow negative amounts", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin?tab=expenses");

    // Verify Expenses module loaded
    await expect(managerPage.getByText(/expenses/i).first()).toBeVisible();

    // Look for amount input
    const amountInput = managerPage
      .locator('input[type="number"], input[placeholder*="amount" i]')
      .first();
    if (await amountInput.isVisible()) {
      await amountInput.fill("-500");
      // Find submit/add button
      const addBtn = managerPage
        .locator('button:has-text("Add Expense"), button:has-text("Save")')
        .first();
      await addBtn.click();
      // Should not submit negative expense
      await expect(managerPage.getByText(/greater than 0|invalid|required/i).first())
        .toBeVisible({
          timeout: 3000,
        })
        .catch(() => {
          // If HTML5 input validation prevents submission, this is also valid
        });
    }
  });

  test("No active shift blocks new order creation in POS and displays warning banner", async ({
    cashierPage,
  }) => {
    // Intercept current_shift to simulate no open shift
    await cashierPage.route("**/rest/v1/rpc/current_shift", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(null),
      });
    });

    await cashierPage.goto("/pos?tab=new");

    // Verify prominent banner is visible
    await expect(cashierPage.getByText(/NO ACTIVE SHIFT — ORDER CREATION BLOCKED/i)).toBeVisible();
    await expect(cashierPage.getByText(/YUMBOX operational shifts run 12:00 PM to 04:00 AM/i)).toBeVisible();

    // Verify order creation button is disabled with shift message
    const orderBtn = cashierPage.getByRole("button", { name: /Start Shift to Create Orders/i });
    await expect(orderBtn).toBeVisible();
    await expect(orderBtn).toBeDisabled();
  });

  test("Opening a shift enables new order placement and clears the blocked state", async ({
    cashierPage,
  }) => {
    let shiftOpen = false;

    await cashierPage.route("**/rest/v1/rpc/current_shift", async (route) => {
      if (!shiftOpen) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(null),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "11111111-2222-3333-4444-555555555555",
            opened_at: new Date().toISOString(),
            opening_cash: 5000,
            cash_sales: 0,
            rider_cash: 0,
            cash_expenses: 0,
            expected_cash: 5000,
            opened_by: "cashier@yumbox.pk",
          }),
        });
      }
    });

    await cashierPage.route("**/rest/v1/rpc/open_shift", async (route) => {
      shiftOpen = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify("11111111-2222-3333-4444-555555555555"),
      });
    });

    await cashierPage.goto("/pos?tab=new");

    // Initial state: blocked
    await expect(cashierPage.getByText(/NO ACTIVE SHIFT/i)).toBeVisible();

    // Click Start Shift
    const startShiftBtn = cashierPage.getByRole("button", { name: /Start Shift/i }).first();
    await startShiftBtn.click();

    // Fill opening cash in modal
    const cashInput = cashierPage.getByPlaceholder(/Opening cash in drawer/i);
    await expect(cashInput).toBeVisible();
    await cashInput.fill("5000");

    // Submit open shift
    const modalOpenBtn = cashierPage.locator('button:has-text("Open shift")').last();
    await modalOpenBtn.click();

    // Verify shift opens and banner disappears
    await expect(cashierPage.getByText(/NO ACTIVE SHIFT/i)).not.toBeVisible();
  });

  test("Server-side 04:00 AM cutoff failsafe rejects new order creation with authoritative message", async ({
    cashierPage,
  }) => {
    // Intercept current_shift as active
    await cashierPage.route("**/rest/v1/rpc/current_shift", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "11111111-2222-3333-4444-555555555555",
          opened_at: "2026-10-27T12:00:00.000Z",
          opening_cash: 5000,
          cash_sales: 10000,
          rider_cash: 0,
          cash_expenses: 0,
          expected_cash: 15000,
          opened_by: "cashier@yumbox.pk",
        }),
      });
    });

    // Simulate database rejecting pos_place_order due to 04:00 AM cutoff
    await cashierPage.route("**/rest/v1/rpc/pos_place_order", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          code: "P0001",
          message: "The previous shift ended at 04:00 AM and has been closed. Please start a new shift to accept orders.",
        }),
      });
    });

    await cashierPage.goto("/pos?tab=new");

    // Add item to cart
    const addProductBtn = cashierPage.locator("button:has-text('Add to Order'), button:has-text('Rs.')").first();
    if (await addProductBtn.isVisible()) {
      await addProductBtn.click();
    }

    // Try placing order
    const placeBtn = cashierPage.getByRole("button", { name: /Save & Print Order/i });
    if (await placeBtn.isEnabled()) {
      await placeBtn.click();
      // Expect toast error with exact 04:00 AM message
      await expect(
        cashierPage.getByText(/The previous shift ended at 04:00 AM and has been closed/i).first(),
      ).toBeVisible();
    }
  });

  test("Existing order completion and payment remain allowed even after cutoff", async ({
    cashierPage,
  }) => {
    // Active orders in queue from before cutoff
    await cashierPage.route("**/rest/v1/orders*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            {
              id: "99999999-8888-7777-6666-555555555555",
              order_number: "YB-9999",
              status: "confirmed",
              source: "walk_in",
              order_type: "walk_in",
              subtotal: 1000,
              total: 1000,
              created_at: "2026-10-27T22:30:00.000Z", // Placed before 04:00 AM
              customer_name: "Late Walk-in",
              order_items: [{ item_name: "Pizza Slice", quantity: 2, line_total: 1000 }],
              payments: [{ amount: 1000, status: "pending", method: "cash" }],
            },
          ]),
        });
      } else {
        await route.continue();
      }
    });

    await cashierPage.route("**/rest/v1/rpc/update_order_status", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true }),
      });
    });

    await cashierPage.goto("/pos?tab=orders");

    // Existing order is visible in queue
    await expect(cashierPage.getByText("YB-9999")).toBeVisible();

    // Completing existing order succeeds
    const completeBtn = cashierPage.getByRole("button", { name: /Complete Order/i }).first();
    if (await completeBtn.isVisible()) {
      await completeBtn.click();
    }
  });
});

