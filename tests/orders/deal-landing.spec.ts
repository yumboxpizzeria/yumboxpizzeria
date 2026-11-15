import { test, expect, type Page } from "@playwright/test";

/**
 * Ad landing pages (/deal/<slug>) must take a first tap even before the page's JavaScript has
 * loaded (slow mobile data from Meta ads), and must put the right deal in the cart.
 */

type SavedLine = { kind: string; id: string; quantity: number; optionNames: string[] };
const readCart = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("yumbox-cart-v1") ?? "[]")) as Promise<
    SavedLine[]
  >;

/** First deal on /deals that has choices (pizza flavour / drink). */
async function firstConfigurableDealPath(page: Page): Promise<string> {
  await page.goto("/deals");
  const href = await page
    .getByRole("button", { name: /^Choose options for/ })
    .first()
    .getAttribute("href");
  expect(href).toMatch(/^\/deal\/[\w-]+$/);
  return href!;
}

/** Picks the first option in every choice group on the landing page. */
async function pickFirstChoices(page: Page) {
  const groups = page.locator("form fieldset");
  const n = await groups.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) await groups.nth(i).locator("label").first().click();
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("yumbox-deal-seen", String(Date.now())));
});

test.describe("without JavaScript (first tap before the page finished loading)", () => {
  test.use({ javaScriptEnabled: false });

  test("deal card button is a real link to the deal page", async ({ page }) => {
    const path = await firstConfigurableDealPath(page);
    await page
      .getByRole("button", { name: /^Choose options for/ })
      .first()
      .click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("landing page form submits the chosen deal to checkout", async ({ page }) => {
    const path = await firstConfigurableDealPath(page);
    await page.goto(path);
    await pickFirstChoices(page);
    await page
      .getByRole("button", { name: /order now/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/checkout\?add=[\w-]+&o0=/);
  });
});

test("checkout adds a deal submitted by the no-JavaScript form, then cleans the URL", async ({
  page,
  browser,
}) => {
  // 1) Build the URL exactly as a no-JS browser would submit it.
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const p = await noJs.newPage();
  const path = await firstConfigurableDealPath(p);
  await p.goto(path);
  await pickFirstChoices(p);
  await p
    .getByRole("button", { name: /order now/i })
    .first()
    .click();
  await p.waitForURL(/\/checkout\?add=/);
  const submitted = new URL(p.url());
  await noJs.close();

  // 2) Open it with JavaScript (the page finished loading): the deal lands in the cart once.
  await page.goto(submitted.pathname + submitted.search);
  await expect(page).toHaveURL(/\/checkout$/);
  await expect.poll(async () => (await readCart(page)).length).toBe(1);
  const [line] = await readCart(page);
  expect(line!.kind).toBe("deal");
  expect(line!.optionNames.length).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: /checkout/i })).toBeVisible();

  // Reloading the cleaned checkout URL must not add it again.
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect((await readCart(page))[0]!.quantity).toBe(1);
});

test("with JavaScript, Order now adds the deal and opens checkout", async ({ page }) => {
  const path = await firstConfigurableDealPath(page);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await pickFirstChoices(page);
  await page
    .getByRole("button", { name: /order now/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect.poll(async () => (await readCart(page)).length).toBe(1);
});

test("tampered choices are not added to the cart", async ({ page }) => {
  const path = await firstConfigurableDealPath(page);
  const slug = path.split("/").pop();
  await page.goto(
    `/checkout?add=${slug}&o0=${encodeURIComponent("Pizza Flavour: Not A Real Pizza")}`,
  );
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  expect(await readCart(page)).toHaveLength(0);
});

test("unknown deal shows a friendly page", async ({ page }) => {
  await page.goto("/deal/this-deal-does-not-exist");
  await expect(page.getByRole("heading", { name: /isn.t available/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /see today.s deals/i })).toBeVisible();
});

test("public pages are CDN-cacheable; checkout is not", async ({ request }) => {
  for (const path of ["/", "/menu", "/deals"]) {
    const res = await request.get(path);
    expect(res.headers()["cache-control"]).toContain("s-maxage=60");
  }
  const checkout = await request.get("/checkout");
  expect(checkout.headers()["cache-control"] ?? "").not.toContain("s-maxage");
});
