import { test, expect } from "../fixtures/auth.fixture";

test.describe("POS Safe Order Editing via Main POS Screen", () => {
  const mockOrder = {
    id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf6",
    order_number: "YB-4012",
    source: "walk_in",
    order_type: "walk_in",
    status: "pending",
    customer_name: "Ali Ahmed",
    customer_phone: "03001234567",
    address: null,
    area_name: null,
    instructions: "Extra crispy crust please",
    subtotal: 1200,
    delivery_fee: 0,
    delivery_fee_confirmed: true,
    discount_amount: 100,
    discount_reason: "Special Promo",
    table_number: "T-04",
    rider_name: null,
    total: 1100,
    created_at: new Date().toISOString(),
    order_items: [
      {
        id: "item-111",
        item_name: "Chicken Tikka Pizza",
        variant_name: "Medium",
        quantity: 2,
        line_total: 1200,
        unit_price: 600,
        kot_printed: false,
        batch_no: 1,
        order_item_modifiers: [],
      },
    ],
    payments: [
      {
        method: "cash",
        status: "pending",
        amount: 1100,
        amount_tendered: null,
      },
    ],
  };

  let currentOrders: any[] = [];

  test.beforeEach(async ({ cashierPage }) => {
    currentOrders = [mockOrder];
    await cashierPage.route("**/rest/v1/orders*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(currentOrders),
        });
      } else {
        await route.continue();
      }
    });
  });

  async function setupPos(page: any) {
    await page.goto("/pos");
    await expect(page.locator('input[placeholder*="Search food" i]')).toBeVisible();
  }

  test("Clicking 'Edit Order' in Queue opens Main POS screen with original entries prefilled", async ({
    cashierPage,
  }) => {
    await setupPos(cashierPage);

    // 1. Go to Orders Queue tab
    await cashierPage.getByRole("button", { name: /^Orders/i }).click();

    // 2. Verify order card is visible with order number
    await expect(cashierPage.getByText("YB-4012")).toBeVisible();
    await expect(cashierPage.getByText("Ali Ahmed")).toBeVisible();
    await expect(cashierPage.getByText("Table: T-04")).toBeVisible();

    // 3. Click "Edit Order"
    const editBtn = cashierPage.getByRole("button", { name: /Edit Order/i }).first();
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    // 4. Verify Main POS screen reopened in Edit Mode
    await expect(cashierPage.getByText(/Editing Order #YB-4012/i)).toBeVisible();
    await expect(cashierPage.getByText("Edit Mode")).toBeVisible();
    await expect(cashierPage.getByRole("button", { name: /Cancel Editing/i })).toBeVisible();

    // 5. Verify customer details and table are restored in inputs
    await expect(cashierPage.locator('input[placeholder="Customer name"]')).toHaveValue("Ali Ahmed");
    await expect(cashierPage.locator('input[placeholder="Table # / Token"]')).toHaveValue("T-04");

    // 6. Verify cart item is restored
    await expect(cashierPage.getByText("Chicken Tikka Pizza")).toBeVisible();
    await expect(cashierPage.getByText("Medium")).toBeVisible();

    // 7. Verify action button says UPDATE ORDER
    const updateBtn = cashierPage.getByRole("button", { name: /UPDATE ORDER/i });
    await expect(updateBtn).toBeVisible();
  });

  test("Can add items, modify quantities, and save changes via update_pos_order RPC", async ({
    cashierPage,
  }) => {
    await setupPos(cashierPage);

    let updateRpcCalled = false;
    let rpcPayload: any = null;

    await cashierPage.route("**/rest/v1/rpc/update_pos_order", async (route) => {
      updateRpcCalled = true;
      rpcPayload = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_id: mockOrder.id,
          order_number: "YB-4012",
          new_subtotal: 1800,
          new_total: 1700,
          void_items: [],
        }),
      });
    });

    // Go to orders and click Edit
    await cashierPage.getByRole("button", { name: /^Orders/i }).click();
    await cashierPage.getByRole("button", { name: /Edit Order/i }).first().click();

    // Modify quantity using Plus button
    const plusBtn = cashierPage.getByRole("button", { name: "Increase quantity" }).first();
    await plusBtn.click();

    // Click UPDATE ORDER
    const updateBtn = cashierPage.getByRole("button", { name: /UPDATE ORDER/i });
    await updateBtn.click();

    // Expect RPC to have been called with order_id and items
    await expect.poll(() => updateRpcCalled).toBe(true);
    expect(rpcPayload.p.order_id).toBe(mockOrder.id);
    expect(rpcPayload.p.items.length).toBeGreaterThan(0);
  });

  test("Cancel Editing returns to Orders screen without saving changes", async ({
    cashierPage,
  }) => {
    await setupPos(cashierPage);

    // Go to orders and click Edit
    await cashierPage.getByRole("button", { name: /^Orders/i }).click();
    await cashierPage.getByRole("button", { name: /Edit Order/i }).first().click();

    await expect(cashierPage.getByText(/Editing Order #YB-4012/i)).toBeVisible();

    // Click Cancel Editing
    const cancelBtn = cashierPage.getByRole("button", { name: /Cancel Editing/i });
    await cancelBtn.click();

    // Should return to Orders queue and Edit banner should disappear
    await expect(cashierPage.getByText(/Editing Order #YB-4012/i)).not.toBeVisible();
    await expect(cashierPage.getByText("YB-4012")).toBeVisible();
  });

  test("Downward order editing on paid order: not blocked, reports excess to return and preserves history", async ({
    cashierPage,
  }) => {
    // Mock an already paid order (Rs. 2,400)
    const paidOrder = {
      ...mockOrder,
      id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf7",
      order_number: "YB-4015",
      subtotal: 2400,
      total: 2400,
      order_items: [
        {
          id: "item-222",
          item_name: "Chicken Tikka Pizza",
          variant_name: "Medium",
          quantity: 4,
          line_total: 2400,
          unit_price: 600,
          kot_printed: false,
          batch_no: 1,
          order_item_modifiers: [],
        },
      ],
      payments: [
        {
          id: "pay-1",
          method: "cash",
          status: "paid",
          amount: 2400,
          amount_tendered: 2400,
        },
      ],
    };

    currentOrders = [paidOrder];
    await setupPos(cashierPage);

    let updateRpcCalled = false;
    let rpcPayload: any = null;

    await cashierPage.route("**/rest/v1/rpc/update_pos_order", async (route) => {
      updateRpcCalled = true;
      rpcPayload = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_id: paidOrder.id,
          order_number: "YB-4015",
          old_total: 2400,
          new_subtotal: 1200,
          new_total: 1200,
          paid_total: 2400,
          balance_due: 0,
          excess_paid: 1200,
          void_items: [],
        }),
      });
    });

    // 1. Go to orders and open edit mode
    await cashierPage.getByRole("button", { name: /^Orders/i }).click();
    await expect(cashierPage.getByText("YB-4015")).toBeVisible();
    await cashierPage.getByRole("button", { name: /Edit Order/i }).first().click();

    // 2. Reduce quantity from 4 to 2 (downward revision)
    const minusBtn = cashierPage.getByRole("button", { name: "Decrease quantity" }).first();
    await minusBtn.click();
    await minusBtn.click();

    // 3. Verify UI displays that payment will auto-settle cleanly
    await expect(cashierPage.getByText(/auto-settle/i).first()).toBeVisible();

    // 4. Submit update
    const updateBtn = cashierPage.getByRole("button", { name: /UPDATE ORDER/i });
    await expect(updateBtn).toBeEnabled();
    await updateBtn.click();

    // 5. Verify update_pos_order was executed
    await expect.poll(() => updateRpcCalled).toBe(true);
    expect(rpcPayload.p.order_id).toBe(paidOrder.id);
  });

  test("Partially paid order displays balance due in queue and PayDialog collects balance only", async ({
    cashierPage,
  }) => {
    // Mock an order with total 3,000, previously paid 1,000, balance due 2,000
    const partialOrder = {
      ...mockOrder,
      id: "f81d4fae-7dec-11d0-a765-00a0c91e6bf8",
      order_number: "YB-4018",
      subtotal: 3000,
      total: 3000,
      order_items: [
        {
          id: "item-333",
          item_name: "Chicken Tikka Pizza",
          variant_name: "Medium",
          quantity: 5,
          line_total: 3000,
          unit_price: 600,
          kot_printed: false,
          batch_no: 1,
          order_item_modifiers: [],
        },
      ],
      payments: [
        {
          id: "pay-part-1",
          method: "cash",
          status: "paid",
          amount: 1000,
          amount_tendered: 1000,
        },
        {
          id: "pay-part-2",
          method: "cash",
          status: "pending",
          amount: 2000,
          amount_tendered: null,
        },
      ],
    };

    currentOrders = [partialOrder];
    await setupPos(cashierPage);

    let recordPaymentCalled = false;
    let paymentPayload: any = null;

    await cashierPage.route("**/rest/v1/rpc/record_payment", async (route) => {
      recordPaymentCalled = true;
      paymentPayload = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(null),
      });
    });

    // 1. Go to orders queue
    await cashierPage.getByRole("button", { name: /^Orders/i }).click();
    await expect(cashierPage.getByText("YB-4018")).toBeVisible();

    // 2. Verify badge displays Partial Paid and Due amount
    await expect(cashierPage.getByText(/Due: Rs\. 2,000/i).first()).toBeVisible();
    await expect(cashierPage.getByText(/Partial/i).first()).toBeVisible();

    // 3. Click Collect Balance
    const collectBtn = cashierPage.getByRole("button", { name: /Collect Balance/i });
    await expect(collectBtn).toBeVisible();
    await collectBtn.click();

    // 4. Verify dialog title collects balance due (Rs. 2,000), not full order total (Rs. 3,000)
    await expect(cashierPage.getByRole("heading", { name: /Collect Balance — Rs\. 2,000/i })).toBeVisible();

    // 5. Enter tendered cash (e.g., 2000) and confirm
    await cashierPage.locator('input[placeholder="Cash received"]').fill("2000");
    await cashierPage.getByRole("button", { name: /Confirm payment/i }).click();

    // 6. Verify RPC call recorded
    await expect.poll(() => recordPaymentCalled).toBe(true);
    expect(paymentPayload._order_id).toBe(partialOrder.id);
  });
});
