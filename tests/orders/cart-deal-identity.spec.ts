import { test, expect, type Page } from "@playwright/test";

/**
 * Regression: the cart used to merge the same deal with different flavour/drink choices into one
 * line (keeping only the first choice), so the kitchen cooked the wrong food.
 * These tests drive the real deals UI and read the saved cart from localStorage.
 */

type SavedLine = {
  key: string;
  kind: string;
  id: string;
  quantity: number;
  optionNames: string[];
  variantName?: string;
  unitPrice: number;
};

const readCart = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("yumbox-cart-v1") ?? "[]")) as Promise<
    SavedLine[]
  >;

async function addFirstConfigurableDeal(page: Page, pick: number) {
  const choose = page.getByRole("button", { name: /^Choose options for/ }).first();
  await choose.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const groups = dialog.getByRole("radiogroup");
  const count = await groups.count();
  for (let g = 0; g < count; g++) {
    const radios = groups.nth(g).getByRole("radio");
    const n = await radios.count();
    await radios.nth(Math.min(pick, n - 1)).click();
  }
  await dialog.getByRole("button", { name: /add to order/i }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("cart-test-init")) {
      localStorage.removeItem("yumbox-cart-v1");
      sessionStorage.setItem("cart-test-init", "1");
    }
    // Keep the timed deal promo out of the way.
    localStorage.setItem("yumbox-deal-seen", String(Date.now()));
  });
});

test("same deal with different choices stays as two separate cart lines", async ({ page }) => {
  await page.goto("/deals");
  await page.waitForLoadState("networkidle");
  await addFirstConfigurableDeal(page, 0);
  await addFirstConfigurableDeal(page, 1);

  const lines = (await readCart(page)).filter((l) => l.kind === "deal");
  expect(lines).toHaveLength(2);
  expect(lines[0]!.id).toBe(lines[1]!.id);
  expect(lines[0]!.key).not.toBe(lines[1]!.key);
  expect(lines[0]!.optionNames).not.toEqual(lines[1]!.optionNames);
  expect(lines.every((l) => l.quantity === 1)).toBe(true);
});

test("identical deal choices merge into one line with quantity 2", async ({ page }) => {
  await page.goto("/deals");
  await page.waitForLoadState("networkidle");
  await addFirstConfigurableDeal(page, 1);
  await addFirstConfigurableDeal(page, 1);
  const lines = (await readCart(page)).filter((l) => l.kind === "deal");
  expect(lines).toHaveLength(1);
  expect(lines[0]!.quantity).toBe(2);
});

test("deal choices are required before adding on the website", async ({ page }) => {
  await page.goto("/deals");
  await page.waitForLoadState("networkidle");
  await page
    .getByRole("button", { name: /^Choose options for/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /add to order/i }).click();
  // Nothing is added until each pizza flavour is picked.
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/please choose one/i).first()).toBeVisible();
  expect((await readCart(page)).length).toBe(0);
});

test("cart lines persist across reloads and quantities change independently", async ({ page }) => {
  await page.goto("/deals");
  await page.waitForLoadState("networkidle");
  await addFirstConfigurableDeal(page, 0);
  await addFirstConfigurableDeal(page, 1);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator("#global-cart-icon").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet
    .getByRole("button", { name: /^Increase quantity of/ })
    .first()
    .click();
  await expect
    .poll(async () => (await readCart(page)).map((l) => l.quantity).sort())
    .toEqual([1, 2]);
});

test("old saved carts are re-keyed on load without losing items", async ({ page }) => {
  // Two lines saved by the old key format for the same deal with different choices.
  await page.addInitScript(() => {
    if (sessionStorage.getItem("legacy-seeded")) return;
    sessionStorage.setItem("legacy-seeded", "1");
    const base = {
      kind: "deal",
      id: "legacy-deal",
      optionIds: [],
      name: "Legacy Deal",
      unitPrice: 999,
      image: "",
    };
    localStorage.setItem(
      "yumbox-cart-v1",
      JSON.stringify([
        {
          ...base,
          key: "deal|legacy-deal||",
          optionNames: ["Pizza: A"],
          variantName: "Pizza: A",
          quantity: 1,
        },
        {
          ...base,
          key: "deal|legacy-deal||",
          optionNames: ["Pizza: B"],
          variantName: "Pizza: B",
          quantity: 2,
        },
      ]),
    );
  });
  await page.goto("/menu");
  await page.waitForLoadState("networkidle");
  await expect.poll(async () => (await readCart(page)).length).toBe(2);
  const lines = await readCart(page);
  expect(new Set(lines.map((l) => l.key)).size).toBe(2);
  expect(lines.map((l) => l.quantity).sort()).toEqual([1, 2]);
});
