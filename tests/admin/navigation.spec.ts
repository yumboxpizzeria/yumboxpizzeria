import { test, expect } from "../fixtures/auth.fixture";

test.describe("Admin Navigation & Tab State Management", () => {
  const tabs = [
    { key: "dashboard", label: "Dashboard" },
    { key: "orders", label: "Orders" },
    { key: "menu", label: "Menu" },
    { key: "deals", label: "Deals" },
    { key: "areas", label: "Delivery areas" },
    { key: "settings", label: "Shop settings" },
    { key: "reports", label: "Reports" },
    { key: "expenses", label: "Expenses" },
    { key: "shifts", label: "Shifts" },
    { key: "customers", label: "Customers" },
    { key: "staff", label: "Staff" },
    { key: "audit", label: "Activity log" },
  ];

  test("Every admin navigation tab is present and switchable", async ({ managerPage }) => {
    await managerPage.goto("/admin");

    for (const tab of tabs) {
      // Find tab button in top navigation bar
      const tabButton = managerPage
        .locator("nav")
        .getByRole("button", { name: tab.label, exact: true });
      await expect(tabButton).toBeVisible();

      // Click tab
      await tabButton.click();

      // Verify URL search parameter
      await expect(managerPage).toHaveURL(new RegExp(`tab=${tab.key}`));
    }
  });

  test("Direct URL loading with ?tab parameter renders the corresponding module", async ({
    managerPage,
  }) => {
    // 1. Menu tab
    await managerPage.goto("/admin?tab=menu");
    await expect(managerPage.getByRole("button", { name: /add category/i })).toBeVisible();

    // 2. Deals tab
    await managerPage.goto("/admin?tab=deals");
    await expect(managerPage.getByRole("heading", { name: /special deals/i })).toBeVisible();

    // 3. Reports tab
    await managerPage.goto("/admin?tab=reports");
    await expect(managerPage.getByRole("button", { name: "Today" })).toBeVisible();

    // 4. Expenses tab
    await managerPage.goto("/admin?tab=expenses");
    await expect(managerPage.getByText(/expenses/i).first()).toBeVisible();
  });

  test("Browser back and forward navigation preserves tab state correctly", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin?tab=menu");
    await expect(managerPage).toHaveURL(/tab=menu/);

    // Switch to deals using nav tab button
    await managerPage.locator("nav").getByRole("button", { name: "Deals", exact: true }).click();
    await expect(managerPage).toHaveURL(/tab=deals/);

    // Back button
    await managerPage.goBack();
    await expect(managerPage).toHaveURL(/tab=menu/);

    // Forward button
    await managerPage.goForward();
    await expect(managerPage).toHaveURL(/tab=deals/);
  });
});
