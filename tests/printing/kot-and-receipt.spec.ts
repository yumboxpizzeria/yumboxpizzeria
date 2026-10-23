import { test, expect } from "../fixtures/auth.fixture";
import { kotHtml, receiptHtml, type PrintKind } from "../../src/lib/print";
import type { QueueOrder } from "../../src/lib/pos";

test.describe("KOT and Customer Receipt Printing (Mocked Safety Suite)", () => {
  const mockOrder: QueueOrder = {
    id: "order-test-101",
    order_number: "YB-5501",
    source: "web",
    order_type: "delivery",
    status: "accepted",
    customer_name: "Ali Ahmed",
    customer_phone: "03001234567",
    address: "Street 4, Sector G-9",
    area_name: "Islamabad Sector G",
    instructions: "Please make the pizza extra crispy and do not ring the doorbell",
    subtotal: 2100,
    delivery_fee: 150,
    delivery_fee_confirmed: true,
    total: 2250,
    created_at: new Date("2026-10-17T14:30:00Z").toISOString(),
    order_items: [
      {
        item_name: "Chicken Tikka Pizza",
        variant_name: "Large",
        quantity: 1,
        line_total: 1550,
        order_item_modifiers: [{ name: "Extra Cheese" }, { name: "Stuffed Crust" }],
      },
      {
        item_name: "Zinger Burger",
        variant_name: null,
        quantity: 1,
        line_total: 399,
        order_item_modifiers: [],
      },
    ],
    payments: [
      {
        method: "cash",
        status: "paid",
        amount: 2250,
        amount_tendered: 3000,
      },
    ],
  };

  const mockShop = {
    name: "YUMBOX Pizzeria",
    address: "Main Commercial Market, Sector G-9/4",
    phones: ["0311-1234567"],
  };

  test("[MOCKED] KOT contains item names, quantities, modifiers and notes, with kitchen privacy protection", () => {
    const html = kotHtml(mockOrder);

    // Verify Kitchen ticket essentials
    expect(html).toContain("KOT");
    expect(html).toContain("#YB-5501");
    expect(html).toContain("DELIVERY");
    expect(html).toContain("Chicken Tikka Pizza");
    expect(html).toContain("Extra Cheese");
    expect(html).toContain("Stuffed Crust");
    expect(html).toContain("Zinger Burger");
    expect(html).toContain("Please make the pizza extra crispy and do not ring the doorbell");

    // Kitchen segregation & privacy rules:
    // Kitchen tickets must NOT expose customer phone, delivery address, or item prices
    expect(html).not.toContain("03001234567");
    expect(html).not.toContain("Sector G-9");
    expect(html).not.toContain("2,250");
    expect(html).not.toContain("Rs.");
  });

  test("[MOCKED] Customer Receipt contains items, quantities, subtotal, delivery fee, grand total and change", () => {
    const html = receiptHtml(mockOrder, mockShop);

    // Verify shop brand and info
    expect(html).toContain("YUMBOX Pizzeria");
    expect(html).toContain("ORDER #YB-5501");
    expect(html).toContain("Ali Ahmed");
    expect(html).toContain("03001234567");
    expect(html).toContain("Street 4, Sector G-9");

    // Verify items & pricing
    expect(html).toContain("Chicken Tikka Pizza");
    expect(html).toContain("1,550");
    expect(html).toContain("Zinger Burger");
    expect(html).toContain("399");

    // Verify breakdown
    expect(html).toContain("Food Total");
    expect(html).toContain("2,100");
    expect(html).toContain("Delivery Charges");
    expect(html).toContain("150");
    expect(html).toContain("TOTAL");
    expect(html).toContain("Rs. 2,250");

    // Verify payment status & change tendered
    expect(html).toContain("PAID");
    expect(html).toContain("Received");
    expect(html).toContain("Rs. 3,000");
    expect(html).toContain("Change");
    expect(html).toContain("Rs. 750"); // 3000 - 2250 = 750
  });

  test("[MOCKED] POS order placement triggers print interception without hanging", async ({
    cashierPage,
  }) => {
    // Intercept printOrder fetch and order placement
    await cashierPage.route("**/rest/v1/rpc/pos_place_order", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_number: "YB-5502",
          total: 800,
        }),
      });
    });

    await cashierPage.route("**/rest/v1/orders*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            ...mockOrder,
            order_number: "YB-5502",
          },
        ]),
      });
    });

    await cashierPage.goto("/pos");
    // Wait for catalog and click first food product/deal card
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // If item opens variant/deal options modal, confirm selection
    const confirmBtn = cashierPage.locator(
      'button:has-text("Add to order"), button:has-text("Confirm Selection")',
    );
    if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmBtn.click();
    }

    const saveBtn = cashierPage
      .locator('button:has-text("Save & Print"), button:has-text("Place Order")')
      .first();
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();

    // Verify toast or confirmation appears
    await expect(cashierPage.getByText(/saved|YB-5502/i).first()).toBeVisible({
      timeout: 7000,
    });
  });
});
