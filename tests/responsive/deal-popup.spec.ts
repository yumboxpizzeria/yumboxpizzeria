import { test, expect } from "../fixtures/auth.fixture";

test.describe("Today's deal promo is non-blocking", () => {
  test("appears after a delay, never locks the page, dismisses and stays dismissed", async ({
    guestPage: page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const promo = page.getByRole("complementary", { name: /today's deal/i });
    // Not shown immediately: the page is usable on load
    await expect(promo).toHaveCount(0);
    await page
      .getByRole("link", { name: /see deals/i })
      .first()
      .waitFor();

    // Shown after the delay, and it is not a modal
    await expect(promo).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");

    // Page content behind it stays clickable and scrollable
    await page.mouse.wheel(0, 600);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);

    // Keyboard: Esc inside the card dismisses it
    await promo.getByRole("button", { name: /dismiss/i }).focus();
    await page.keyboard.press("Escape");
    await expect(promo).toHaveCount(0);

    // Does not come back on reload or navigation
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(9500);
    await expect(promo).toHaveCount(0);
  });

  test("never appears on checkout", async ({ guestPage: page }) => {
    await page.addInitScript(() => {
      sessionStorage.removeItem("yumbox-deal-seen");
      localStorage.removeItem("yumbox-deal-seen");
    });
    await page.goto("/checkout");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(9500);
    await expect(page.getByRole("complementary", { name: /today's deal/i })).toHaveCount(0);
  });
});
