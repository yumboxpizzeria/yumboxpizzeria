export const SELECTORS = {
  // Navigation & Header
  siteLogo:
    'a[href="/"]:has-text("YUMBOX"), a[aria-label="YUMBOX Home"], header a:has-text("YUMBOX")',
  cartButton: 'button:has-text("Cart"), button[aria-label*="cart" i]',
  cartSheet: '[role="dialog"]:has-text("Your Order"), div:has-text("Your Order")',

  // POS Selectors
  posSearchInput: 'input[placeholder*="Search food" i]',
  posCategoryBtn: (name: string) => `button:has-text("${name}")`,
  posOrderTypeToggle: (type: "walk_in" | "phone") =>
    `button:has-text("${type === "walk_in" ? "Walk-in" : "Phone"}")`,
  posPaymentMethod: (method: string) => `button:has-text("${method}")`,
  posTenderedInput: 'input[placeholder*="Amount" i], input[type="number"]',
  posSubmitBtn: 'button:has-text("Save & Print"), button:has-text("Place Order")',

  // Admin Navigation Tabs
  adminTab: (label: string) => `nav button:has-text("${label}"), aside button:has-text("${label}")`,
};
