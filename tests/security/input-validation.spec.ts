import { test, expect } from "../fixtures/auth.fixture";

test.describe("Security, Edge Cases & Robust Input Validation", () => {
  test("POS customer lookup rejects invalid mobile numbers", async ({ cashierPage }) => {
    await cashierPage.goto("/pos");

    // Switch to Phone order
    const phoneBtn = cashierPage.getByRole("button", { name: /phone/i });
    if (await phoneBtn.isVisible()) {
      await phoneBtn.click();

      const phoneInput = cashierPage
        .locator('input[placeholder*="03" i], input[placeholder*="phone" i]')
        .first();
      await phoneInput.fill("12345"); // Invalid phone number

      const findBtn = cashierPage
        .locator('button:has-text("Find"), button:has-text("Lookup")')
        .first();
      if (await findBtn.isVisible()) {
        await findBtn.click();
        await expect(cashierPage.getByText(/valid 11-digit mobile number/i)).toBeVisible();
      }
    }
  });

  test("Network failure during order placement triggers visible error toast and does not clear cart", async ({
    cashierPage,
  }) => {
    // Intercept order RPC and force network error
    await cashierPage.route("**/rest/v1/rpc/pos_place_order", async (route) => {
      await route.abort("failed");
    });

    await cashierPage.goto("/pos");

    // Add item to cart
    const itemCard = cashierPage.locator("button:has(p.font-heading)").first();
    await expect(itemCard).toBeVisible({ timeout: 10000 });
    await itemCard.click();

    // Submit order
    const submitBtn = cashierPage
      .locator('button:has-text("Save & Print"), button:has-text("Place Order")')
      .first();
    await submitBtn.click();

    // Verify error toast or feedback
    const toast = cashierPage
      .locator("[data-sonner-toast]")
      .or(cashierPage.getByRole("status"))
      .or(cashierPage.getByText(/failed|error/i));
    await expect(toast.first()).toBeVisible({ timeout: 7000 });

    // Verify item remains in cart so cashier does not lose data
    await expect(
      cashierPage.locator('span.w-6.text-center, span:has-text("1")').first(),
    ).toBeVisible();
  });

  test("Missing product images gracefully fall back without broken image icons", async ({
    page,
  }) => {
    await page.goto("/menu");

    // Inspect all product images on the menu page
    const images = page.locator("article img, .group img");
    const count = await images.count();

    for (let i = 0; i < Math.min(count, 5); i++) {
      const img = images.nth(i);
      // Menu images are lazy-loaded: bring each into view and wait for it to finish loading.
      await img.scrollIntoViewIfNeeded();
      // Fallback images should have rendered with positive width
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0)))
        .toBeGreaterThan(0);
    }
  });
});
