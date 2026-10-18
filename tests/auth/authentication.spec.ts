import { test, expect } from "../fixtures/auth.fixture";
import { setupMockStaffSession } from "../fixtures/auth.fixture";

test.describe("Authentication and Role-Based Authorization", () => {
  test("Staff login page renders correctly at /staff", async ({ guestPage }) => {
    await guestPage.goto("/staff");
    await expect(guestPage).toHaveTitle(/Staff login/i);

    // Verify presence of staff login elements
    const emailInput = guestPage.locator('input[type="email"], input#email');
    const passwordInput = guestPage.locator('input[type="password"], input#password');
    const submitBtn = guestPage.getByRole("button", { name: /sign in/i });

    await expect(emailInput).toBeVisible();
    await expect(passwordInput).toBeVisible();
    await expect(submitBtn).toBeVisible();

    // Verify mode switches (e.g. Forgot password)
    const forgotBtn = guestPage.getByRole("button", { name: /forgot password/i });
    if (await forgotBtn.isVisible()) {
      await forgotBtn.click();
      await expect(
        guestPage.getByRole("button", { name: /send reset instructions/i }),
      ).toBeVisible();
    }
  });

  test("Invalid credentials display appropriate error feedback", async ({ guestPage }) => {
    await guestPage.goto("/staff");

    // Intercept auth request to return invalid credentials error
    await guestPage.route("**/auth/v1/token?grant_type=password", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: "invalid_grant",
          error_description: "Invalid login credentials",
        }),
      });
    });

    await guestPage.fill('input[type="email"], input#email', "wrong@example.com");
    await guestPage.fill('input[type="password"], input#password', "incorrectpass");
    await guestPage.getByRole("button", { name: /sign in/i }).click();

    // Verify user-facing error message translated by formatAuthError
    const errorBox = guestPage
      .getByRole("alert")
      .or(guestPage.getByText(/incorrect email or password/i));
    await expect(errorBox.first()).toBeVisible({ timeout: 7000 });
  });

  test("Unauthenticated user cannot access protected /admin route directly", async ({
    guestPage,
  }) => {
    // Clear any local storage
    await guestPage.addInitScript(() => window.localStorage.clear());
    await guestPage.goto("/admin");

    // Must show sign-in required message and a link to /staff
    await expect(guestPage.getByText("Sign-in required")).toBeVisible();
    const staffSignInBtn = guestPage.getByRole("link", { name: /staff sign in/i });
    await expect(staffSignInBtn).toBeVisible();
    await staffSignInBtn.click();
    await expect(guestPage).toHaveURL(/\/staff/);
  });

  test("Unauthenticated user cannot access protected /pos route directly", async ({
    guestPage,
  }) => {
    await guestPage.addInitScript(() => window.localStorage.clear());
    await guestPage.goto("/pos");

    await expect(guestPage.getByText(/please sign in first/i)).toBeVisible();
    const staffLink = guestPage.getByRole("link", { name: /staff sign in/i });
    await expect(staffLink).toBeVisible();
  });

  test("Unauthorized staff role (cashier) is blocked from /admin", async ({ page }) => {
    await setupMockStaffSession(page, {
      userId: "test-cashier-id",
      email: "cashier@yumboxpizzeria.test",
      roles: ["cashier"],
    });

    await page.goto("/admin");
    await expect(page.getByText("Restricted Access")).toBeVisible();
    await expect(
      page.getByText("The admin panel is reserved for store owners and managers."),
    ).toBeVisible();
  });

  test("Authorized manager successfully accesses /admin and can view dashboard", async ({
    managerPage,
  }) => {
    await managerPage.goto("/admin");
    // Verify that the restricted notice does NOT show
    await expect(managerPage.getByText("Restricted Access")).not.toBeVisible();
    await expect(managerPage.getByText("Live Operations Dashboard")).toBeVisible();
  });

  test("Sign-out invalidates session and updates state", async ({ managerPage }) => {
    await managerPage.goto("/admin");
    await expect(managerPage.getByText("Live Operations Dashboard")).toBeVisible();

    // Click Sign out button
    const signOutBtn = managerPage.getByRole("button", { name: /sign out/i });
    await expect(signOutBtn).toBeVisible();
    await signOutBtn.click();

    // Should return to Sign-in required or staff portal
    await expect(managerPage.getByText("Sign-in required")).toBeVisible({ timeout: 10000 });
  });
});
