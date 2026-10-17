import { test, expect } from "../fixtures/auth.fixture";

test.describe("Admin Dashboard and Metric Rendering", () => {
  test("Dashboard loads cleanly with valid metrics and no NaN/undefined values", async ({
    managerPage,
  }) => {
    // Collect console errors to detect uncaught exceptions
    const consoleErrors: string[] = [];
    managerPage.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await managerPage.goto("/admin?tab=dashboard");

    // Verify main header
    await expect(managerPage.getByText("Live Operations Dashboard")).toBeVisible();

    // Verify presence of operational counter cards
    await expect(managerPage.getByText("Needs Confirmation")).toBeVisible();
    await expect(managerPage.getByText("Kitchen & Prep")).toBeVisible();
    await expect(managerPage.getByText("Ready / Delivering")).toBeVisible();
    await expect(managerPage.getByText("Completed Today")).toBeVisible();

    // Verify no broken "NaN" or "undefined" text rendered in the dashboard view
    const bodyText = await managerPage.locator("body").innerText();
    expect(bodyText).not.toContain("NaN");
    expect(bodyText).not.toContain("undefined");
    expect(bodyText).not.toContain("Rs. NaN");

    // Filter out expected benign network/telemetry logs if any, but ensure no React runtime crashes
    const fatalErrors = consoleErrors.filter(
      (err) => err.includes("Uncaught") || err.includes("TypeError")
    );
    expect(fatalErrors).toHaveLength(0);
  });

  test("Dashboard action buttons navigate to correct destinations", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin?tab=dashboard");

    // Quick action: POS Terminal shortcut
    const posBtn = managerPage.getByRole("link", { name: /pos terminal/i });
    await expect(posBtn).toBeVisible();
    expect(await posBtn.getAttribute("href")).toBe("/pos");

    // Quick action: View Queue shortcut
    const queueBtn = managerPage.getByRole("button", { name: /view queue/i });
    if (await queueBtn.isVisible()) {
      await queueBtn.click();
      await expect(managerPage).toHaveURL(/tab=orders/);
    }
  });

  test("Handling empty or loading states gracefully", async ({ managerPage }) => {
    // Mock queueQuery with empty array
    await managerPage.route("**/rest/v1/orders*", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([]),
        });
      } else {
        await route.continue();
      }
    });

    await managerPage.goto("/admin?tab=dashboard");
    // All counters should display 0 cleanly without errors
    await expect(managerPage.getByText("0 orders waiting review")).toBeVisible();
  });
});
