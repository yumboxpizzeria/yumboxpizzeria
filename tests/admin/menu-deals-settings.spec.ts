import { test, expect } from "../fixtures/auth.fixture";

test.describe("Admin Menu, Deals, Delivery Areas & Shop Settings", () => {
  test("Menu management renders categories and products catalog", async ({ managerPage }) => {
    await managerPage.goto("/admin?tab=menu");

    // Verify presence of category cards/tabs and item actions
    await expect(managerPage.getByRole("button", { name: /add category/i })).toBeVisible();
    await expect(managerPage.getByText("Pizza").first()).toBeVisible();
    await expect(managerPage.getByRole("button", { name: /add item/i })).toBeVisible();
  });

  test("Deals management renders active deals with prices and toggles", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin?tab=deals");

    // Verify Deals heading & Add Deal button
    await expect(managerPage.getByRole("heading", { name: /special deals/i })).toBeVisible();
    await expect(managerPage.getByRole("button", { name: /add deal/i })).toBeVisible();

    // Verify presence of deal card
    await expect(managerPage.getByRole("heading", { name: /wow deal 1/i })).toBeVisible();
    await expect(managerPage.locator('text=/Rs\\.\\s*\\d+/').first()).toBeVisible();
  });

  test("Delivery areas module loads and displays fee configuration", async ({ managerPage }) => {
    await managerPage.goto("/admin?tab=areas");

    // Verify Delivery Zones heading
    await expect(managerPage.getByRole("heading", { name: /delivery zones/i })).toBeVisible();
    await expect(managerPage.getByText("Active Delivery Coverage")).toBeVisible();
    await expect(managerPage.getByText("Sector G-9")).toBeVisible();
  });

  test("Shop settings module loads store contact and operating details", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin?tab=settings");

    // Verify shop configuration heading
    await expect(managerPage.getByRole("heading", { name: /shop configuration/i })).toBeVisible();

    // Check store name / brand field
    const storeInput = managerPage.locator('input[value*="YUMBOX" i]').first();
    await expect(storeInput).toBeVisible();
  });
});
