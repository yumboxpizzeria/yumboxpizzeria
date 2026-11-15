import { test, expect } from "@playwright/test";

/** Server-rendered pages must be readable before any JavaScript runs. */
for (const path of ["/", "/menu", "/deals", "/about", "/contact", "/track-order"]) {
  test(`SSR content is visible without JavaScript: ${path}`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    // No page-level fade-in baked into the HTML, and no full-screen loader.
    expect(html).not.toMatch(/<main[^>]*>\s*<div[^>]*style="[^"]*opacity:0/);
    expect(html).not.toContain('aria-label="Loading YUMBOX"');
    expect(html).toMatch(/<h1[\s>]/);
    // Exactly one canonical, pointing at this page.
    const canonicals = html.match(/rel="canonical"[^>]*/g) ?? [];
    expect(canonicals).toHaveLength(1);
    expect(canonicals[0]).toContain(`yumboxpizzeria.com${path === "/" ? "/" : path}`);
    expect(html).not.toContain("aggregateRating");
  });
}

test("private pages are noindex and have no canonical", async ({ request }) => {
  for (const path of ["/checkout", "/order-confirmation"]) {
    const html = await (await request.get(path)).text();
    expect(html).toContain('name="robots" content="noindex"');
    expect(html).not.toContain('rel="canonical"');
  }
});

const widths = [375, 390, 768, 1024, 1366, 1920];

for (const width of widths) {
  test(`checkout cards fit the screen at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      localStorage.setItem("yumbox-deal-seen", String(Date.now()));
      localStorage.setItem(
        "yumbox-cart-v1",
        JSON.stringify([
          {
            key: "deal|d1|||Pizza Flavour: Chicken Tikka|",
            kind: "deal",
            id: "d1",
            optionIds: [],
            optionNames: ["Pizza Flavour: Chicken Tikka", "Included Drink: Coke"],
            name: "YUM Deal 1",
            unitPrice: 1599,
            quantity: 1,
            image: "",
          },
        ]),
      );
    });
    await page.goto("/checkout");
    await expect(page.getByRole("heading", { name: /checkout/i })).toBeVisible();
    const overflow = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      return [...document.querySelectorAll("form section, form aside")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && (r.right > vw + 1 || r.left < -1)).length;
    });
    expect(overflow).toBe(0);
    // The order button is always reachable.
    await expect(page.getByRole("button", { name: /place order/i })).toBeVisible();
  });

  for (const path of ["/", "/menu", "/deals", "/about", "/contact", "/track-order"]) {
    test(`no horizontal overflow on ${path} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      // Some pages show a different h1 on phones and desktop (the other one is display:none).
      await expect(page.locator("h1:visible").first()).toBeVisible();
      const offenders = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        return [...document.querySelectorAll("main *")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return false;
            // Ignore content inside horizontal scrollers (category strips).
            let p = el.parentElement;
            while (p) {
              const ox = getComputedStyle(p).overflowX;
              if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip")
                return false;
              p = p.parentElement;
            }
            return r.right > vw + 1;
          })
          .slice(0, 5)
          .map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`);
      });
      expect(offenders).toEqual([]);
    });
  }
}

/** No runtime errors (React render errors, hydration mismatches, failed imports) on key pages. */
test("key customer pages load without console errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 200));
  });
  await page.addInitScript(() => localStorage.setItem("yumbox-deal-seen", String(Date.now())));
  for (const path of [
    "/",
    "/menu",
    "/deals",
    "/about",
    "/contact",
    "/checkout",
    "/track-order",
    "/terms",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(errors).toEqual([]);
});
