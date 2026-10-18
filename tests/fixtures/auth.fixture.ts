/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/rules-of-hooks */
import { test as base, type Page } from "@playwright/test";

export interface MockUserSession {
  userId: string;
  email: string;
  roles: ("admin" | "manager" | "cashier" | "kitchen")[];
}

/**
 * Injects a mock authenticated Supabase session into the page context
 * and intercepts auth / user_roles queries so the UI behaves as the specified staff role.
 * This ensures 100% test isolation and zero production state corruption.
 */
export async function setupMockStaffSession(page: Page, sessionConfig: MockUserSession) {
  const projectId = "nlxrxcxlfzmvixwwkwcl";
  const storageKey = `sb-${projectId}-auth-token`;
  const legacyStorageKey = `sb-kukedyjvenwkaepyucvg-auth-token`;

  const jwtHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const jwtPayload = Buffer.from(
    JSON.stringify({
      sub: sessionConfig.userId,
      email: sessionConfig.email,
      role: "authenticated",
      aud: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString("base64url");
  const fakeJwt = `${jwtHeader}.${jwtPayload}.fakeSignatureBase64Url`;

  const fakeSessionData = {
    access_token: fakeJwt,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "mock-refresh-token",
    user: {
      id: sessionConfig.userId,
      aud: "authenticated",
      role: "authenticated",
      email: sessionConfig.email,
      email_confirmed_at: new Date().toISOString(),
      phone: "",
      app_metadata: { provider: "email", providers: ["email"] },
      user_metadata: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };

  // Set local storage before page loads
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: storageKey, value: fakeSessionData },
  );

  let sessionActive = true;

  // Intercept logout to simulate session termination
  await page.route(`**/auth/v1/logout**`, async (route) => {
    sessionActive = false;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({}),
    });
  });

  // Intercept Supabase Auth user & session endpoints
  await page.route(`**/auth/v1/user**`, async (route) => {
    if (!sessionActive) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Invalid JWT token" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fakeSessionData.user),
    });
  });

  await page.route(`**/auth/v1/token**`, async (route) => {
    if (!sessionActive) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "invalid_grant" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(fakeSessionData),
    });
  });

  // Intercept user_roles queries
  await page.route(`**/rest/v1/user_roles*`, async (route) => {
    if (!sessionActive) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
      return;
    }
    const rolesPayload = sessionConfig.roles.map((r) => ({ role: r }));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(rolesPayload),
    });
  });

  // Intercept staff rest queries for safe isolated test execution
  await page.route(`**/rest/v1/categories*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        { id: "cat-1", name: "Pizza", slug: "pizza", sort_order: 1 },
        { id: "cat-2", name: "Burgers", slug: "burgers", sort_order: 2 },
      ]),
    });
  });

  await page.route(`**/rest/v1/products*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "prod-1",
          category_id: "cat-1",
          name: "CHICKEN TIKKA",
          slug: "chicken-tikka",
          description: "Spicy chicken pizza",
          base_price: null,
          image_url: null,
          is_active: true,
          sort_order: 1,
          product_variants: [
            { id: "v1", name: "Small", price: 550, sort_order: 1 },
            { id: "v2", name: "Medium", price: 1050, sort_order: 2 },
            { id: "v3", name: "Large", price: 1550, sort_order: 3 },
          ],
          product_modifiers: [],
        },
        {
          id: "prod-2",
          category_id: "cat-2",
          name: "Zinger Burger",
          slug: "zinger-burger",
          description: "Crispy chicken burger",
          base_price: 399,
          image_url: null,
          is_active: true,
          sort_order: 2,
          product_variants: [],
          product_modifiers: [],
        },
      ]),
    });
  });

  await page.route(`**/rest/v1/deals*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "deal-1",
          name: "WOW DEAL 1",
          slug: "deal-1",
          description: "Small Pizza + Drink",
          price: 799,
          image_url: null,
          is_active: true,
          sort_order: 1,
        },
      ]),
    });
  });

  await page.route(`**/rest/v1/modifiers*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "mod-1",
          name: "Extras",
          modifier_options: [{ id: "opt-1", name: "Extra Cheese", price: 150, sort_order: 1 }],
        },
      ]),
    });
  });

  await page.route(`**/rest/v1/delivery_areas*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        { id: "area-1", name: "Sector G-9", fee: 150, is_active: true, sort_order: 1 },
      ]),
    });
  });

  await page.route(`**/rest/v1/settings*`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          key: "shop",
          value: { name: "YUMBOX Pizzeria", address: "Commercial Area", phones: ["0311-1234567"] },
        },
        {
          key: "announcement",
          value: { enabled: false, text: "", subtext: "" },
        },
      ]),
    });
  });
}

/**
 * Intercepts iframe print actions to capture printing calls without spawning system print dialogs.
 */
export async function setupPrintMock(page: Page) {
  await page.addInitScript(() => {
    // Intercept window.print on main window and iframes
    const originalPrint = window.print;
    (window as any).__printCalls = [];
    window.print = () => {
      (window as any).__printCalls.push({ type: "main", timestamp: Date.now() });
    };

    // Observer to intercept iframe print calls
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((node) => {
          if (node.nodeName === "IFRAME") {
            const iframe = node as HTMLIFrameElement;
            iframe.addEventListener("load", () => {
              try {
                if (iframe.contentWindow) {
                  iframe.contentWindow.print = () => {
                    (window as any).__printCalls.push({
                      type: "iframe",
                      title: iframe.contentDocument?.title,
                      content: iframe.contentDocument?.body?.innerHTML,
                      timestamp: Date.now(),
                    });
                    iframe.contentWindow?.dispatchEvent(new Event("afterprint"));
                  };
                }
              } catch (e) {
                // Cross origin safeguard
              }
            });
          }
        });
      }
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

export const test = base.extend<{
  managerPage: Page;
  cashierPage: Page;
  guestPage: Page;
}>({
  guestPage: async ({ page }, use) => {
    await setupPrintMock(page);
    await page.route("**/auth/v1/user**", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "No active session" }),
      });
    });
    await page.route("**/auth/v1/token**", async (route) => {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "no_session" }),
      });
    });
    await page.route("**/rest/v1/user_roles*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([]),
      });
    });
    await use(page);
  },
  managerPage: async ({ page }, use) => {
    await setupPrintMock(page);
    await setupMockStaffSession(page, {
      userId: "manager-test-user-id",
      email: "manager@yumboxpizzeria.test",
      roles: ["manager", "admin"],
    });
    await use(page);
  },
  cashierPage: async ({ page }, use) => {
    await setupPrintMock(page);
    await setupMockStaffSession(page, {
      userId: "cashier-test-user-id",
      email: "cashier@yumboxpizzeria.test",
      roles: ["cashier"],
    });
    await use(page);
  },
});

export { expect } from "@playwright/test";
