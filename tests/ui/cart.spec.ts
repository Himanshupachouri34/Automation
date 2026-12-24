import { expect, test } from "../../src/fixtures";
import { COMBO_PARTS, SETTING, SKU } from "../../src/data/checkout";
import { env } from "../../src/config/env";
import { CartPage, CheckoutPage } from "../../src/pages";
import { sql } from "../../src/support/db";
import { formatInr } from "../../src/support/inr";
import { deleteSetting, setPrice, setSetting, setStock, stockOf } from "../../src/support/settings";
import { countRows, readOrder, readPricePaise, readSetting, readSettingPaise } from "../../src/support/shop";
import { waitsOn } from "../../src/support/waits";

// B1: cart, free-shipping bar, starter combo and stock (plan 2.1, 2.2, 2.6).
// Test cases: "qa-2 cart to payment test cases (B1-B5)", section B1.
// Amounts come from the shop's settings and catalogue, never hard-coded,
// so these keep passing when real values replace the SAMPLE ones.

const HALDI = /Haldi/;
const COMBO = /Combo/i;

test.describe("B1 Cart and free-shipping bar", () => {
  test.beforeEach(() => waitsOn.wiring());

  test("B1-01 one pack below the threshold shows the amount still to add", async ({ cartPage }) => {
    const price = readPricePaise(SKU.haldi100);
    const threshold = readSettingPaise(SETTING.freeShippingThreshold);
    const fee = readSettingPaise(SETTING.shippingFee);
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);

    await expect(cartPage.freeShippingLabel).toHaveText(`Add ${formatInr(threshold - price)} more for free shipping`);
    await expect(cartPage.freeShippingProgress).toHaveAttribute(
      "aria-valuenow",
      String(Math.floor((price / threshold) * 100)),
    );
    expect(await cartPage.summaryPaise("Shipping")).toBe(fee);
    expect(await cartPage.totalPaise()).toBe(price + fee);
    await cartPage.expectNoHorizontalScroll();
  });

  test("B1-02 raising the quantity moves the bar but keeps shipping below the threshold", async ({ cartPage }) => {
    const price = readPricePaise(SKU.haldi100);
    const threshold = readSettingPaise(SETTING.freeShippingThreshold);
    const fee = readSettingPaise(SETTING.shippingFee);
    const qty = Math.min(20, Math.ceil(threshold / price) - 1);
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    for (let i = 1; i < qty; i++) await cartPage.increase(HALDI);

    await expect(cartPage.freeShippingLabel).toHaveText(
      `Add ${formatInr(threshold - qty * price)} more for free shipping`,
    );
    expect(await cartPage.summaryPaise("Shipping")).toBe(fee);
  });

  test("B1-03 one rupee short pays shipping; reaching the threshold exactly makes it free", { tag: "@db-reset" }, async ({ freshDb, cartPage, page }) => {
    const lines = [
      { skuId: SKU.mirch200, quantity: 1 },
      { skuId: SKU.mirch500, quantity: 1 },
    ];
    const subtotal = readPricePaise(SKU.mirch200) + readPricePaise(SKU.mirch500);
    setSetting(freshDb, SETTING.freeShippingThreshold, String(subtotal + 100));
    await cartPage.openWith(lines);
    await expect(cartPage.freeShippingLabel).toHaveText(`Add ${formatInr(100)} more for free shipping`);
    expect(await cartPage.summaryPaise("Shipping")).toBe(readSettingPaise(SETTING.shippingFee));

    setSetting(freshDb, SETTING.freeShippingThreshold, String(subtotal));
    await page.reload();
    await cartPage.waitForTotals();
    await expect(cartPage.freeShippingLabel).toHaveText("You get free shipping");
    await expect(cartPage.freeShippingProgress).toHaveAttribute("aria-valuenow", "100");
    expect(await cartPage.summaryPaise("Shipping")).toBe("Free");
  });

  test("B1-04 dropping below the threshold brings shipping back", async ({ cartPage }) => {
    const price = readPricePaise(SKU.haldi100);
    const threshold = readSettingPaise(SETTING.freeShippingThreshold);
    const above = Math.ceil(threshold / price);
    test.skip(above > 20, "the sample price is too low to pass the threshold with one line");
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: above }]);
    await expect(cartPage.freeShippingLabel).toHaveText("You get free shipping");

    await cartPage.decrease(HALDI);
    await expect(cartPage.freeShippingLabel).toHaveText(
      `Add ${formatInr(threshold - (above - 1) * price)} more for free shipping`,
    );
    expect(await cartPage.summaryPaise("Shipping")).toBe(readSettingPaise(SETTING.shippingFee));
  });

  test("B1-05 a threshold changed in admin is used by the cart", { tag: "@db-reset" }, async ({ freshDb, cartPage, page }) => {
    expect(readSetting(SETTING.freeShippingThreshold)).not.toBeNull();
    // Admin has no sign-in until F3 merges; then the adminPage fixture signs in.
    await page.goto("/admin/shipping");
    await page.locator('input[name="threshold"]').fill("600");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Saved");
    expect(freshDb.sql(`SELECT value FROM "SiteSetting" WHERE key = '${SETTING.freeShippingThreshold}'`)).toBe("60000");

    const price = readPricePaise(SKU.haldi100);
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    await expect(cartPage.freeShippingLabel).toHaveText(`Add ${formatInr(60000 - price)} more for free shipping`);
  });

  test("B1-06 a shipping fee changed in admin is what the cart charges", { tag: "@db-reset" }, async ({ freshDb, cartPage, page }) => {
    await page.goto("/admin/shipping");
    await page.locator('input[name="fee"]').fill("59");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Saved");
    expect(freshDb.sql(`SELECT value FROM "SiteSetting" WHERE key = '${SETTING.shippingFee}'`)).toBe("5900");

    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    expect(await cartPage.summaryPaise("Shipping")).toBe(5900);
  });

  test("B1-07 a broken threshold shows no bar, and a missing fee charges no shipping", { tag: "@db-reset" }, async ({ freshDb, cartPage, page }) => {
    setSetting(freshDb, SETTING.freeShippingThreshold, "not-a-number");
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    await expect(cartPage.freeShippingBar).toHaveCount(0);
    expect(await cartPage.summaryPaise("Shipping")).toBe(readSettingPaise(SETTING.shippingFee));

    deleteSetting(freshDb, SETTING.shippingFee);
    await page.reload();
    await cartPage.waitForTotals();
    expect(await cartPage.summaryPaise("Shipping")).toBe("Free");
  });

  test("B1-08 the full total sits above the pay step, with no pre-ticked add-ons", async ({ cartPage, page }) => {
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    const items = await cartPage.summaryPaise("Items");
    const shipping = await cartPage.summaryPaise("Shipping");
    expect(await cartPage.totalPaise()).toBe((items as number) + (shipping === "Free" ? 0 : shipping));
    await expect(cartPage.summary).toContainText("Includes GST, shipping and every fee");
    await expect(page.locator('input[type="checkbox"]:checked')).toHaveCount(0);

    await cartPage.checkout.click();
    await expect(page).toHaveURL(/\/en\/checkout$/);
    await expect(page.locator('input[type="checkbox"]:checked')).toHaveCount(0);
  });

  test("B1-09 a price change after the total is shown is caught at Pay, and nothing is charged", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    await cartPage.checkout.click();
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    const shown = await checkoutPage.totalPaise();
    const ordersBefore = countRows("Order");

    setPrice(freshDb, SKU.haldi100, readPricePaise(SKU.haldi100) + 1000);
    await checkoutPage.pay();
    await expect(checkoutPage.notice).toContainText("The total has changed to");
    await expect(checkoutPage.notice).toContainText(formatInr(shown + 1000));
    await expect(page).toHaveURL(/\/checkout$/);
    expect(countRows("Order")).toBe(ordersBefore);
  });
});

test.describe("B1 Starter combo", () => {
  test.beforeEach(() => waitsOn.wiring());

  test("B1-10 the combo is one cart line at its own price", async ({ cartPage }) => {
    const comboPrice = readPricePaise(SKU.combo);
    await cartPage.openWith([{ skuId: SKU.combo, quantity: 1 }]);
    await expect(cartPage.lines).toHaveCount(1);
    await expect(cartPage.line(COMBO)).toContainText(formatInr(comboPrice));
    await expect(cartPage.line(HALDI)).toHaveCount(0);
    expect(await cartPage.summaryPaise("Items")).toBe(comboPrice);
  });

  test("B1-11 buying one combo takes one pack of each of its three masalas", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    const before = COMBO_PARTS.map((sku) => stockOf(freshDb, sku));
    await cartPage.openWith([{ skuId: SKU.combo, quantity: 1 }]);
    await cartPage.checkout.click();
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/pay\//);
    expect(COMBO_PARTS.map((sku) => stockOf(freshDb, sku))).toEqual(before.map((n) => n - 1));
  });

  test("B1-12 the combo is sold out as soon as one of its masalas is", { tag: "@db-reset" }, async ({ freshDb, cartPage, productPage }) => {
    setStock(freshDb, SKU.dhaniya100, 0);
    await productPage.openProduct("sample-starter-combo");
    await expect(productPage.addToCart).toHaveText(/Sold out/);
    await cartPage.openWith([{ skuId: SKU.combo, quantity: 1 }]);
    await expect(cartPage.line(COMBO)).toContainText("Sold out. Remove it to continue.");
    await expect(cartPage.checkout).toHaveCount(0);
  });

  test("B1-13 a combo and loose packs of the same masala are checked against the real total", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    setStock(freshDb, SKU.haldi100, 2);
    await cartPage.openWith([
      { skuId: SKU.combo, quantity: 1 },
      { skuId: SKU.haldi100, quantity: 2 },
    ]);
    await cartPage.checkout.click();
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    const ordersBefore = countRows("Order");
    await checkoutPage.pay();
    await expect(checkoutPage.notice).toContainText("has just sold out");
    expect(countRows("Order")).toBe(ordersBefore);
    expect(stockOf(freshDb, SKU.haldi100)).toBe(2);
  });

  test("B1-14 when a part runs short, the combo line says so, not the masala inside it", { tag: "@db-reset" }, async ({ freshDb, cartPage }) => {
    setStock(freshDb, SKU.mirch100, 1);
    await cartPage.openWith([{ skuId: SKU.combo, quantity: 2 }]);
    await expect(cartPage.line(COMBO)).toContainText("Only 1 left. Lower the quantity to continue.");
    await expect(cartPage.line(/Mirch/)).toHaveCount(0);
  });

  test("B1-15 a combo that isn't three different masalas can't be saved", async () => {
    waitsOn.adminCatalogue();
    // No admin screen edits the combo's contents yet (they come from the
    // starterComboParts setting). Once one exists: save two parts, or the
    // combo inside itself, and expect the save to be refused.
  });

  test("B1-16 a combo price changed in admin shows in the cart", { tag: "@db-reset" }, async ({ freshDb, cartPage }) => {
    setPrice(freshDb, SKU.combo, 26900);
    await cartPage.openWith([{ skuId: SKU.combo, quantity: 1 }]);
    await expect(cartPage.line(COMBO)).toContainText(formatInr(26900));
  });
});

test.describe("B1 Stock limits", () => {
  test.beforeEach(() => waitsOn.wiring());

  test("B1-17 two shoppers paying for the last pack at once: one gets it, the other is refused", { tag: "@db-reset" }, async ({ freshDb, browser }) => {
    waitsOn.checkoutToPayment();
    setStock(freshDb, SKU.haldi100, 1);
    const shoppers = await Promise.all([browser.newContext(), browser.newContext()]);
    const pages = await Promise.all(shoppers.map((c) => c.newPage()));
    const checkouts = pages.map((p) => new CheckoutPage(p));
    for (const [i, p] of pages.entries()) {
      await p.addInitScript(
        (value) => window.localStorage.setItem("masala-cart-v1", value),
        JSON.stringify([{ skuId: SKU.haldi100, quantity: 1 }]),
      );
      await checkouts[i].open("en");
      await checkouts[i].fill(CheckoutPage.validDetails());
      await checkouts[i].waitForTotal();
    }
    await Promise.all(checkouts.map((c) => c.pay()));
    await Promise.all(pages.map((p) => p.waitForLoadState("networkidle")));

    const paid = pages.filter((p) => /\/pay\//.test(p.url())).length;
    expect(paid).toBe(1);
    await expect(checkouts.find((_, i) => !/\/pay\//.test(pages[i].url()))!.notice).toContainText("has just sold out");
    expect(stockOf(freshDb, SKU.haldi100)).toBe(0);
    await Promise.all(shoppers.map((c) => c.close()));
  });

  test("B1-18 a sold-out pack can't be added or bought", { tag: "@db-reset" }, async ({ freshDb, cartPage, productPage }) => {
    setStock(freshDb, SKU.haldi100, 0);
    await productPage.openProduct("sample-haldi");
    await productPage.selectPack(100);
    await expect(productPage.addToCart).toHaveText(/Sold out/);
    await expect(productPage.addToCart).toBeDisabled();

    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 1 }]);
    await expect(cartPage.line(HALDI)).toContainText("Sold out. Remove it to continue.");
    await expect(cartPage.fixProblems).toBeVisible();
    await expect(cartPage.checkout).toHaveCount(0);
  });

  test("B1-19 more in the cart than is left blocks checkout until it's lowered", { tag: "@db-reset" }, async ({ freshDb, cartPage }) => {
    setStock(freshDb, SKU.haldi100, 3);
    await cartPage.openWith([{ skuId: SKU.haldi100, quantity: 5 }]);
    await expect(cartPage.line(HALDI)).toContainText("Only 3 left. Lower the quantity to continue.");
    await expect(cartPage.checkout).toHaveCount(0);
    await cartPage.decrease(HALDI);
    await cartPage.decrease(HALDI);
    await expect(cartPage.checkout).toBeVisible();
  });

  test("B1-20 broken quantities are dropped and big ones capped at 20", async ({ cartPage }) => {
    await cartPage.openWith([
      { skuId: SKU.haldi100, quantity: 21 },
      { skuId: SKU.mirch100, quantity: 0 },
      { skuId: SKU.dhaniya100, quantity: -1 },
      { skuId: SKU.hing50, quantity: 1.5 },
    ]);
    await expect(cartPage.lines).toHaveCount(1);
    await expect(cartPage.line(HALDI).getByLabel("Quantity")).toHaveText("20");
    await expect(cartPage.line(HALDI).getByRole("button", { name: "Add one more" })).toBeDisabled();
  });

  test("B1-21 a cart holds at most 30 different items", async ({ cartPage }) => {
    const lines = Array.from({ length: 31 }, (_, i) => ({ skuId: `SAMPLE-QA2-NOT-A-SKU-${i}`, quantity: 1 }));
    await cartPage.openWith(lines);
    // Unknown items show as "no longer available", one row each.
    await expect(cartPage.lines).toHaveCount(30);
  });
});

test.describe("B1 Saved cart links", () => {
  test.beforeEach(() => waitsOn.wiring());

  test("B1-22 a saved cart link reopens the same items, and the saved cart holds nothing personal", async ({ cartPage, checkoutPage, page, browser }) => {
    waitsOn.checkoutToPayment();
    const lines = [
      { skuId: SKU.haldi100, quantity: 2 },
      { skuId: SKU.combo, quantity: 1 },
    ];
    const details = CheckoutPage.validDetails();
    await cartPage.openWith(lines);
    await cartPage.checkout.click();
    await checkoutPage.fill(details);
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/pay\//);
    const orderId = decodeURIComponent(page.url().split("/pay/")[1].split(/[/?#]/)[0]);
    const token = readOrder(orderId).cartToken;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const saved = sql(env.appDir, `SELECT lines FROM "SavedCart" WHERE token = '${token}'`);
    for (const personal of [details.email, details.phone, details.name, details.addressLine1]) {
      expect(saved).not.toContain(personal);
    }

    const other = await browser.newContext();
    const fresh = new CartPage(await other.newPage());
    await fresh.openSaved(token);
    await fresh.waitForTotals();
    await expect(fresh.line(HALDI).getByLabel("Quantity")).toHaveText("2");
    await expect(fresh.line(COMBO)).toBeVisible();
    // The token is taken out of the address bar so it isn't shared by accident.
    await expect(fresh.page).not.toHaveURL(/cart=/);
    await other.close();
  });

  test("B1-23 an expired or broken cart link shows an empty cart, not an error", { tag: "@db-reset" }, async ({ freshDb, cartPage, page }) => {
    const token = "SAMPLE_qa2_expired_token_0000000000000000000".slice(0, 43);
    freshDb.sql(
      `INSERT INTO "SavedCart"(token, lines, "expiresAt", "createdAt") VALUES ('${token}', '[{"skuId":"${SKU.haldi100}","quantity":1}]', now() - interval '1 day', now() - interval '31 days')`,
    );
    for (const link of [token, "not-a-token"]) {
      await cartPage.openSaved(link);
      await expect(page.getByRole("status").filter({ hasText: "That cart link has expired" })).toBeVisible();
      await expect(cartPage.empty).toBeVisible();
    }
  });
});
