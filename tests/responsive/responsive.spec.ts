import { test, expect } from "../fixtures/auth.fixture";

test.describe("UI/UX & Responsive Viewport Adaptability", () => {
  const viewports = [
    { name: "Desktop (1440x900)", width: 1440, height: 900 },
    { name: "Laptop (1280x800)", width: 1280, height: 800 },
    { name: "Tablet (768x1024)", width: 768, height: 1024 },
    { name: "Mobile (390x844)", width: 390, height: 844 },
  ];

  for (const vp of viewports) {
    test(`Home page renders without horizontal overflow on ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      // Wait for content load
      await expect(page.locator("body")).toBeVisible();

      // Check for horizontal overflow: scrollWidth should equal clientWidth (within 2px margin)
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          hasOverflow: doc.scrollWidth > doc.clientWidth + 2,
        };
      });

      expect(
        overflow.hasOverflow,
        `Detected horizontal overflow on ${vp.name}: scrollWidth (${overflow.scrollWidth}) > clientWidth (${overflow.clientWidth})`,
      ).toBe(false);
    });

    test(`Menu page product cards and categories adapt cleanly on ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/menu");

      // Verify category navigation or filter
      // (the header's desktop <nav> is hidden below lg, so target the category strip explicitly)
      const categoryBar = page.getByRole("navigation", { name: "Menu categories" });
      await expect(categoryBar).toBeVisible();

      // Ensure no horizontal scroll blowout on menu page
      const hasOverflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth > doc.clientWidth + 2;
      });
      expect(hasOverflow).toBe(false);
    });

    test(`Admin Dashboard renders responsive navigation and cards on ${vp.name}`, async ({
      managerPage,
    }) => {
      await managerPage.setViewportSize({ width: vp.width, height: vp.height });
      await managerPage.goto("/admin?tab=dashboard");

      await expect(managerPage.getByText("Live Operations Dashboard")).toBeVisible();

      // Operational cards should fit and remain readable
      await expect(managerPage.getByText("Needs Confirmation")).toBeVisible();
      await expect(managerPage.getByText("Kitchen & Prep")).toBeVisible();

      // Check overflow
      const hasOverflow = await managerPage.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth > doc.clientWidth + 2;
      });
      expect(hasOverflow).toBe(false);
    });

    test(`POS Cashier Terminal renders without overflow and keeps checkout accessible on ${vp.name}`, async ({
      cashierPage,
    }) => {
      await cashierPage.setViewportSize({ width: vp.width, height: vp.height });
      await cashierPage.goto("/pos");

      // Verify POS interface loads
      await expect(cashierPage.locator('input[placeholder*="Search food" i]')).toBeVisible();

      // Verify the checkout button is present and not pushed off. Without an open shift the POS
      // intentionally shows "Start Shift to Create Orders" in its place (mandatory-shift rule).
      await expect(
        cashierPage.getByRole("button", {
          name: /Save & Print Order|Start Shift to Create Orders/,
        }),
      ).toBeVisible();

      // Verify no horizontal overflow blowout
      const hasOverflow = await cashierPage.evaluate(() => {
        const doc = document.documentElement;
        return doc.scrollWidth > doc.clientWidth + 2;
      });
      expect(hasOverflow).toBe(false);
    });
  }
});
