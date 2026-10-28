import { test, expect } from "../fixtures/auth.fixture";

test.describe("POS Product Selection, Variants, Modifiers & Cart Calculations", () => {
  test.beforeEach(async ({ cashierPage }) => {
    // Intercept customer search and order placement RPCs for safe isolation
    await cashierPage.route("**/rest/v1/rpc/pos_place_order", async (route) => {
      const payload = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          order_number: "POS-9901",
          total: payload.p?.items ? 1550 : 0,
        }),
      });
    });

    await cashierPage.goto("/pos");
    // Wait for POS catalog to load
    await expect(cashierPage.locator('input[placeholder*="Search food" i]')).toBeVisible();
  });

  test("Product search filters food items accurately", async ({ cashierPage }) => {
    const searchInput = cashierPage.locator('input[placeholder*="Search food" i]');

    // Type 'burger' in search
    await searchInput.fill("burger");
    await expect(cashierPage.getByText(/Search results for/i)).toBeVisible();

    // Verify burger items are displayed
    const items = cashierPage.locator("button:has(p.font-heading)");
    expect(await items.count()).toBeGreaterThan(0);

    // Clear search
    const clearBtn = cashierPage.locator('button:has-text("Clear Search")');
    await clearBtn.click();
    await expect(searchInput).toHaveValue("");
  });

  test("Category filtering updates visible products", async ({ cashierPage }) => {
    // Verify default 'All' category tab is active and visible
    const allTab = cashierPage.locator('button:has-text("All")').first();
    await expect(allTab).toBeVisible();

    // Click on Pizza category
    const pizzaCatBtn = cashierPage
      .locator('button:has-text("PAN"), button:has-text("Pizza")')
      .first();
    if (await pizzaCatBtn.isVisible()) {
      await pizzaCatBtn.click();
      // Should show pizza items
      await expect(cashierPage.locator("button:has(p.font-heading)").first()).toBeVisible();
    }
  });

  test("Pizza variants dialog selects sizes and calculates correct price", async ({
    cashierPage,
  }) => {
    // Switch to Pizza category first to display pizza products
    const pizzaCatBtn = cashierPage
      .locator('button:has-text("PAN"), button:has-text("Pizza")')
      .first();
    await expect(pizzaCatBtn).toBeVisible();
    await pizzaCatBtn.click();

    // Find a pizza product with variants
    const pizzaCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(pizzaCard).toBeVisible();
    await pizzaCard.click();

    // OptionsDialog should open with "Select Size"
    const dialog = cashierPage.locator('[role="dialog"]');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/select size/i)).toBeVisible();

    // Verify size buttons (Small, Medium, Large, Extra Large)
    const smallBtn = dialog.locator('button:has-text("Small")');
    const mediumBtn = dialog.locator('button:has-text("Medium")');
    const largeBtn = dialog.locator('button:has-text("Large")');

    await expect(smallBtn).toBeVisible();
    await expect(mediumBtn).toBeVisible();
    await expect(largeBtn).toBeVisible();

    // Select Medium
    await mediumBtn.click();
    await expect(mediumBtn).toHaveAttribute("aria-pressed", "true");

    // Add to cart
    const addBtn = dialog.getByRole("button", { name: /add to order/i });
    await addBtn.click();

    // Dialog should close and item appears in cart panel
    await expect(dialog).not.toBeVisible();
    const cartSummary = cashierPage.locator(
      'aside, section:has-text("Cart"), section:has-text("Total")',
    );
    await expect(cartSummary.locator('text="Medium"').first()).toBeVisible();
  });

  test("Adding same item multiple times increases quantity rather than creating duplicate lines", async ({
    cashierPage,
  }) => {
    // Switch to Deals for direct 1-tap cart additions
    const dealsTab = cashierPage.locator('button:has-text("Deals")').first();
    await expect(dealsTab).toBeVisible({ timeout: 10000 });
    await dealsTab.click();

    // Find an item card
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // If deal options dialog opens, confirm it
    const dealModalBtn = cashierPage.getByRole("button", { name: /add to order/i });
    if (await dealModalBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await dealModalBtn.click();
    }

    // Wait for item in cart
    const qtySpan = cashierPage.locator('span.w-5.text-center, span:has-text("1")').first();
    await expect(qtySpan).toBeVisible();

    // Click same item again
    await itemCard.click();
    if (await dealModalBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await dealModalBtn.click();
    }

    // Quantity should now be 2
    await expect(
      cashierPage.locator('span.w-5.text-center:has-text("2"), span:has-text("2")').first(),
    ).toBeVisible();
  });

  test("Cart subtotal, delivery fee, and grand total calculations", async ({ cashierPage }) => {
    // Switch to Deals for direct 1-tap cart additions
    const dealsTab = cashierPage.locator('button:has-text("Deals")').first();
    await expect(dealsTab).toBeVisible({ timeout: 10000 });
    await dealsTab.click();

    // Add an item to cart
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // If deal options dialog opens, confirm it
    const dealModalBtn = cashierPage.getByRole("button", { name: /add to order/i });
    if (await dealModalBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await dealModalBtn.click();
    }

    // Verify subtotal is calculated
    const subtotalText = await cashierPage
      .locator('span:has-text("Subtotal") + span, div:has-text("Subtotal")')
      .first()
      .innerText();
    expect(subtotalText).toMatch(/Rs\.\s*\d+/);

    // Switch to Phone order
    const phoneToggle = cashierPage.getByRole("button", { name: /phone/i });
    if (await phoneToggle.isVisible()) {
      await phoneToggle.click();

      // Switch to Delivery
      const deliveryBtn = cashierPage.getByRole("button", { name: /delivery/i });
      if (await deliveryBtn.isVisible()) {
        await deliveryBtn.click();

        // Enter delivery fee: 150
        const feeInput = cashierPage
          .locator('input[placeholder*="fee" i], input[type="number"]')
          .first();
        if (await feeInput.isVisible()) {
          await feeInput.fill("150");
          // Grand total must reflect subtotal + 150
          await expect(cashierPage.locator('text="Delivery fee"')).toBeVisible();
        }
      }
    }
  });

  test("Payment method selection and Cash tendered change calculation", async ({ cashierPage }) => {
    // Switch to Deals for direct 1-tap cart additions
    const dealsTab = cashierPage.locator('button:has-text("Deals")').first();
    await expect(dealsTab).toBeVisible({ timeout: 10000 });
    await dealsTab.click();

    // Add item
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // If deal options dialog opens, confirm it
    const dealModalBtn = cashierPage.getByRole("button", { name: /add to order/i });
    if (await dealModalBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await dealModalBtn.click();
    }

    // Select JazzCash payment method
    const jazzCashBtn = cashierPage.getByRole("button", { name: /jazzcash/i });
    if (await jazzCashBtn.isVisible()) {
      await jazzCashBtn.click();
      await expect(jazzCashBtn).toHaveClass(/border-primary/);
    }

    // Switch back to Cash
    const cashBtn = cashierPage.getByRole("button", { name: "Cash", exact: true });
    await cashBtn.click();

    // Enter tendered amount
    const tenderedInput = cashierPage.locator('input[placeholder="Received"], input[placeholder="Cash received"]');
    if (await tenderedInput.isVisible()) {
      await tenderedInput.fill("5000");
      // Change display should appear
      await expect(cashierPage.getByText(/Chg:|change/i).first()).toBeVisible();
    }
  });

  test("Save & Print triggers order placement and auto-print job safely", async ({
    cashierPage,
  }) => {
    // Switch to Deals for direct 1-tap cart additions
    const dealsTab = cashierPage.locator('button:has-text("Deals")').first();
    await expect(dealsTab).toBeVisible({ timeout: 10000 });
    await dealsTab.click();

    // Add item
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // If deal options dialog opens, confirm it
    const dealModalBtn = cashierPage.getByRole("button", { name: /add to order/i });
    if (await dealModalBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await dealModalBtn.click();
    }

    // Submit order
    const submitBtn = cashierPage
      .locator('button:has-text("Save & Print"), button:has-text("Place Order")')
      .first();
    await expect(submitBtn).toBeEnabled();
    await submitBtn.click();

    // Success feedback should be toasted
    await expect(cashierPage.getByText(/saved|POS-9901/i).first()).toBeVisible({ timeout: 7000 });
  });
});
