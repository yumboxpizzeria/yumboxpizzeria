/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from "../fixtures/auth.fixture";
import type { Page } from "@playwright/test";

/**
 * End-to-end customer checkout flow with the order RPC intercepted.
 *
 * SAFETY: `place_order` and `get_order_by_token` are fulfilled locally and any other write
 * (POST/PATCH/PUT/DELETE) to the backend is aborted and fails the test, so this spec can never
 * create or modify a real order. Menu data is read (GET) from the configured backend.
 */

type Captured = { placeOrderBodies: any[]; blockedWrites: string[] };

async function guardBackend(page: Page): Promise<Captured> {
  const captured: Captured = { placeOrderBodies: [], blockedWrites: [] };
  await page.addInitScript(() => sessionStorage.setItem("yumbox-deal-seen", "1"));

  await page.route("**/rest/v1/rpc/get_order_by_token*", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "null" }),
  );
  await page.route("**/rest/v1/**", async (route) => {
    const req = route.request();
    const url = req.url();
    if (req.method() === "GET" || req.method() === "HEAD" || req.method() === "OPTIONS") {
      return route.fallback();
    }
    if (url.includes("/rpc/place_order")) return route.fallback(); // handled per test
    captured.blockedWrites.push(`${req.method()} ${url}`);
    return route.abort();
  });
  return captured;
}

async function mockPlaceOrder(page: Page, captured: Captured, status = 200, body?: unknown) {
  await page.route("**/rest/v1/rpc/place_order*", async (route) => {
    captured.placeOrderBodies.push(route.request().postDataJSON());
    await route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(
        body ?? { tracking_token: "test-token-123", order_number: "WEB-TEST", total: 0 },
      ),
    });
  });
}

const rs = (text: string | null) => Number((text ?? "").replace(/[^0-9]/g, ""));

/** Opens the first multi-size product, picks its second size, adds it, returns the unit price. */
async function addSizedProduct(page: Page): Promise<number> {
  await page.goto("/menu");
  await page.waitForLoadState("networkidle");
  const choose = page.getByRole("button", { name: /^Choose options for/ }).first();
  await choose.scrollIntoViewIfNeeded();
  await choose.click();

  const dialog = page.locator('[role="dialog"]');
  await expect(dialog).toBeVisible();
  // Size is a real radio group now (arrow keys, "checked" state for screen readers).
  const sizes = dialog.getByRole("radiogroup", { name: "Size" }).getByRole("radio");
  await sizes.nth(1).click();
  await expect(sizes.nth(1)).toHaveAttribute("aria-checked", "true");
  const addBtn = dialog.getByRole("button", { name: /^Add to Cart/ });
  const price = rs(await addBtn.textContent());
  expect(price).toBeGreaterThan(0);
  await addBtn.click();
  await expect(page.locator("#global-cart-icon span").first()).toHaveText("1");
  return price;
}

test.describe("Checkout flow (order RPC intercepted)", () => {
  test("variant -> cart quantity -> checkout validation -> submit -> confirmation", async ({
    guestPage: page,
  }) => {
    const captured = await guardBackend(page);
    await mockPlaceOrder(page, captured);

    const unit = await addSizedProduct(page);

    // Cart: variant price shown, quantity changes recompute the subtotal
    await page.locator("#global-cart-icon").click();
    const sheet = page.locator('[role="dialog"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText(`Rs. ${unit.toLocaleString("en-PK")}`).first()).toBeVisible();
    await sheet.getByRole("button", { name: /^Increase quantity/ }).click();
    const doubled = unit * 2;
    await expect(sheet.getByText(`Rs. ${doubled.toLocaleString("en-PK")}`).first()).toBeVisible();
    await sheet.getByRole("button", { name: /^Decrease quantity/ }).click();
    await sheet.getByRole("button", { name: /^Increase quantity/ }).click();

    // Go to checkout (delivery minimum is Rs. 500; the chosen size must clear it twice over)
    await sheet
      .getByRole("link", { name: /checkout/i })
      .or(sheet.getByRole("button", { name: /checkout/i }))
      .first()
      .click();
    await expect(page).toHaveURL(/\/checkout/);
    await page.waitForLoadState("networkidle");

    // Empty submit: validation errors, focus moves to the first invalid field, no order sent
    const confirm = page.getByRole("button", { name: /confirm order|place order|pre-order/i });
    await confirm.click();
    await expect(page.getByText("Please enter your full name")).toBeVisible();
    expect(captured.placeOrderBodies).toHaveLength(0);

    // Valid submit
    await page.locator("#field-full_name").fill("QA Test Customer");
    await page.locator("#field-phone").fill("03001234567");
    await page.locator("#field-address").fill("House 12, Street 4, QA Town");
    await confirm.click();
    await expect(page).toHaveURL(/\/order-confirmation\?t=test-token-123/);

    // Exactly one order request, with ids and quantities only (server re-prices everything)
    expect(captured.placeOrderBodies).toHaveLength(1);
    const p = captured.placeOrderBodies[0].p;
    expect(p.order_type).toBe("delivery");
    expect(typeof p.idempotency_key).toBe("string");
    expect(p.customer.full_name).toBe("QA Test Customer");
    expect(p.items).toHaveLength(1);
    expect(p.items[0].product_id).toBeTruthy();
    expect(p.items[0].variant_id).toBeTruthy();
    expect(p.items[0].quantity).toBe(2);
    expect(JSON.stringify(p.items)).not.toMatch(/price|total/i);

    // Cart is emptied after a successful order
    const stored = await page.evaluate(() => localStorage.getItem("yumbox-cart-v1"));
    expect(JSON.parse(stored ?? "[]")).toHaveLength(0);
    expect(captured.blockedWrites).toEqual([]);
  });

  test("server error keeps the customer on checkout with the cart intact", async ({
    guestPage: page,
  }) => {
    const captured = await guardBackend(page);
    await mockPlaceOrder(page, captured, 400, {
      message: "Item is no longer available",
      code: "P0001",
    });
    await page.addInitScript(() => {
      localStorage.setItem(
        "yumbox-cart-v1",
        JSON.stringify([
          {
            key: "product|p1||",
            kind: "product",
            id: "00000000-0000-0000-0000-000000000001",
            optionIds: [],
            optionNames: [],
            name: "QA Item",
            unitPrice: 800,
            quantity: 1,
            image: "",
          },
        ]),
      );
    });
    await page.goto("/checkout");
    await page.waitForLoadState("networkidle");
    await page.locator("#field-full_name").fill("QA Test Customer");
    await page.locator("#field-phone").fill("03001234567");
    await page.locator("#field-address").fill("House 12, Street 4, QA Town");
    const confirm = page.getByRole("button", { name: /confirm order|place order|pre-order/i });
    await confirm.click();

    await expect(page.getByText("Item is no longer available")).toBeVisible();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(confirm).toBeEnabled();
    const stored = await page.evaluate(() => localStorage.getItem("yumbox-cart-v1"));
    expect(JSON.parse(stored ?? "[]")).toHaveLength(1);
    expect(captured.blockedWrites).toEqual([]);
  });

  test("delivery minimum blocks small orders; pickup does not", async ({ guestPage: page }) => {
    const captured = await guardBackend(page);
    await mockPlaceOrder(page, captured);
    await page.addInitScript(() => {
      localStorage.setItem(
        "yumbox-cart-v1",
        JSON.stringify([
          {
            key: "product|p2||",
            kind: "product",
            id: "00000000-0000-0000-0000-000000000002",
            optionIds: [],
            optionNames: [],
            name: "QA Drink",
            unitPrice: 100,
            quantity: 1,
            image: "",
          },
        ]),
      );
    });
    await page.goto("/checkout");
    await page.waitForLoadState("networkidle");

    await expect(
      page.getByRole("button", { name: /Add Rs\. 400 more for delivery/ }),
    ).toBeDisabled();
    await page.getByRole("radio", { name: /Pickup\s+Store collection/ }).click();
    await expect(
      page.getByRole("button", { name: /confirm order|place order|pre-order/i }),
    ).toBeEnabled();
    expect(captured.placeOrderBodies).toHaveLength(0);
    expect(captured.blockedWrites).toEqual([]);
  });
});
