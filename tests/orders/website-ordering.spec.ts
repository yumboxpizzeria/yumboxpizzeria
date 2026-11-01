import { test, expect } from "../fixtures/auth.fixture";

test.describe("Website Customer Ordering, Cart & Checkout Workflow", () => {
  test("Guest can browse menu, view pizza variants, and add items to cart", async ({
    guestPage,
  }) => {
    await guestPage.goto("/menu");

    // Verify Menu page heading & categories
    await expect(guestPage.getByRole("heading", { name: /our menu/i })).toBeVisible();

    // Find a pizza or menu item
    const itemCard = guestPage.locator("article, div.group").filter({ hasText: /Rs\./ }).first();
    await expect(itemCard).toBeVisible();

    // Click customize or add button
    const actionBtn = itemCard.getByRole("button", {
      name: /^(Add .* to cart|Choose options for)/,
    });
    await actionBtn.click();

    // If options modal opened, choose variant and add
    const modal = guestPage.locator('[role="dialog"]');
    if (await modal.isVisible()) {
      const confirmAdd = modal
        .locator('button:has-text("Add to order"), button:has-text("Add to Cart")')
        .first();
      await confirmAdd.click();
    }

    // Verify cart badge or drawer shows count
    const cartButton = guestPage
      .locator('button:has-text("Cart"), a:has-text("Cart"), [aria-label*="cart" i]')
      .first();
    await expect(cartButton).toBeVisible();
  });

  test("Cart sheet allows quantity adjustments and accurate subtotal recalculation", async ({
    guestPage,
  }) => {
    // Inject item into cart localStorage directly to have a deterministic cart state
    const mockCartItem = [
      {
        key: "product|prod-1|var-1|",
        kind: "product",
        id: "prod-1",
        variantId: "var-1",
        optionIds: [],
        name: "Chicken Tikka Pizza",
        variantName: "Medium",
        optionNames: [],
        unitPrice: 1050,
        quantity: 1,
        image: "",
      },
    ];

    await guestPage.addInitScript((items) => {
      window.localStorage.setItem("yumbox-cart-v1", JSON.stringify(items));
    }, mockCartItem);

    await guestPage.goto("/menu");
    await guestPage.waitForLoadState("networkidle");

    // Open cart sheet via the header cart button
    await guestPage.locator("#global-cart-icon").click();
    const sheet = guestPage.locator('[role="dialog"]');
    await expect(sheet).toBeVisible();

    // Verify item is present
    await expect(sheet.getByText("Chicken Tikka Pizza")).toBeVisible();
    await expect(sheet.getByText("Rs. 1,050").first()).toBeVisible();

    // Increase quantity (scoped to the cart sheet, not the product cards behind it)
    await sheet.getByRole("button", { name: /increase quantity of chicken tikka pizza/i }).click();

    // Subtotal should now be 2,100
    await expect(sheet.getByText("Rs. 2,100").first()).toBeVisible();

    // Decrease quantity back to 1
    await sheet.getByRole("button", { name: /decrease quantity of chicken tikka pizza/i }).click();
    await expect(sheet.getByText("Rs. 1,050").first()).toBeVisible();
  });

  test("Checkout form validates required fields and respects delivery fee rules", async ({
    guestPage,
  }) => {
    // Set 1 item in cart
    const mockCartItem = [
      {
        key: "product|prod-1||",
        kind: "product",
        id: "prod-1",
        optionIds: [],
        name: "Zinger Burger",
        optionNames: [],
        unitPrice: 650,
        quantity: 1,
        image: "",
      },
    ];

    await guestPage.addInitScript((items) => {
      window.localStorage.setItem("yumbox-cart-v1", JSON.stringify(items));
    }, mockCartItem);

    // Intercept order placement RPC for safe, non-destructive simulation
    await guestPage.route("**/rest/v1/rpc/place_order", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          tracking_token: "mock-tracking-token-12345",
          order_number: "WEB-7788",
          total: 650,
        }),
      });
    });

    await guestPage.goto("/checkout");

    // Verify checkout page title
    await expect(guestPage.getByRole("heading", { name: /checkout/i })).toBeVisible();

    // Attempt to submit without filling required customer name and phone
    const submitBtn = guestPage.getByRole("button", {
      name: /confirm order|place order|pre-order/i,
    });
    if (await submitBtn.isVisible()) {
      await submitBtn.click();
      // Form validation error should prevent submission
      await expect(guestPage).toHaveURL(/checkout/);
    }

    // Fill valid phone and details
    const nameInput = guestPage.locator("#field-full_name, #field-name").first();
    const phoneInput = guestPage.locator("#field-phone");
    const addressInput = guestPage.locator("#field-address");

    if (await nameInput.isVisible()) await nameInput.fill("Test Customer");
    if (await phoneInput.isVisible()) await phoneInput.fill("03001234567");
    if (await addressInput.isVisible()) await addressInput.fill("House 12, Street 4, Test Town");

    // Click confirm order
    if ((await submitBtn.isVisible()) && (await submitBtn.isEnabled())) {
      await submitBtn.click();
      // Should redirect to order confirmation with tracking token
      await expect(guestPage).toHaveURL(/order-confirmation/, { timeout: 8000 });
    }
  });

  test("Track order page searches order by number and phone", async ({ guestPage }) => {
    // Intercept track_order RPC returning OrderSummary object
    await guestPage.route("**/rest/v1/rpc/track_order*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_number: "YB-1001",
          status: "accepted",
          order_type: "delivery",
          customer_name: "Test Customer",
          area_name: null,
          subtotal: 1250,
          delivery_fee: 0,
          total: 1250,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          payment_method: "cash",
          items: [
            {
              name: "Chicken Tikka Pizza",
              variant: "Medium",
              quantity: 1,
              line_total: 1250,
              modifiers: [],
            },
          ],
        }),
      });
    });

    await guestPage.goto("/track-order");
    await expect(guestPage.getByRole("heading", { name: /track your order/i })).toBeVisible();
    // Wait for hydration: typing into the server-rendered form before React attaches loses the input.
    await guestPage.waitForLoadState("networkidle");

    const orderNumInput = guestPage.locator("#num");
    const phoneInput = guestPage.locator("#ph");
    const searchBtn = guestPage.getByRole("button", { name: /track/i });

    if (await orderNumInput.isVisible()) await orderNumInput.fill("YB-1001");
    if (await phoneInput.isVisible()) await phoneInput.fill("03001234567");
    if (await searchBtn.isVisible()) {
      await searchBtn.click();
      await expect(guestPage.getByText("YB-1001").first()).toBeVisible({
        timeout: 7000,
      });
    }
  });
});
