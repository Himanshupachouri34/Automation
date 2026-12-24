import { expect, test } from "../../src/fixtures";
import { PINCODE, SETTING, SKU } from "../../src/data/checkout";
import type { Page } from "@playwright/test";
import type { FreshDb } from "../../src/fixtures";
import { CartPage, CheckoutPage, type CartLine } from "../../src/pages";
import { formatInr } from "../../src/support/inr";
import { codOn, deleteSetting, setSetting } from "../../src/support/settings";
import { countRows, readOrder, readPricePaise, readSettingPaise } from "../../src/support/shop";
import { HOOKS_TAG, waitsOn } from "../../src/support/waits";

// B3: cash on delivery (plan 2.7). COD is offered only when it is switched
// on, the pincode isn't blocked, the courier collects cash there, and items
// + shipping are at or under the cap. The fee is added after that check.
// Delivery and pincode rules run before the cap; the first match is shown
// (Tech Lead, 24 Dec). Test cases doc section B3.

const ONE_HALDI: CartLine[] = [{ skuId: SKU.haldi100, quantity: 1 }];

async function toCheckout(
  cartPage: CartPage,
  checkoutPage: CheckoutPage,
  lines: CartLine[],
  pincode: string = PINCODE.hathras.code,
): Promise<void> {
  await cartPage.seed(lines);
  await checkoutPage.open("en");
  await checkoutPage.fill(CheckoutPage.validDetails({ pincode }));
  await checkoutPage.waitForTotal();
}

/** Items + shipping for a cart of one SKU, the value the cap is checked against. */
function orderValue(sku: string, qty: number): number {
  const items = readPricePaise(sku) * qty;
  const free = items >= readSettingPaise(SETTING.freeShippingThreshold);
  return items + (free ? 0 : readSettingPaise(SETTING.shippingFee));
}

test.describe("B3 Cash on delivery", () => {
  test.beforeEach(() => waitsOn.cod());

  test("B3-01 COD is off in the seed: only online payment, no COD fee", async ({ cartPage, checkoutPage, page }) => {
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await expect(checkoutPage.onlineMethod).toBeChecked();
    await expect(checkoutPage.codMethod).toHaveCount(0);
    await expect(checkoutPage.summary).not.toContainText("Cash on delivery fee");
    await expect(page.getByText(/Cash on delivery/)).toHaveCount(0);
  });

  test("B3-02 the pay step refuses COD while it is off", { tag: HOOKS_TAG }, async ({ checkoutApi }) => {
    waitsOn.e2eHooks("POST /api/test/checkout (developer-3)");
    // The seed has COD off; ask the server for COD anyway.
    const shownTotalPaise =
      readPricePaise(SKU.haldi100) + readSettingPaise(SETTING.shippingFee) + readSettingPaise(SETTING.codFee);
    const ordersBefore = countRows("Order");
    const res = await checkoutApi.place({
      lines: ONE_HALDI,
      method: "cod",
      details: CheckoutPage.validDetails(),
      shownTotalPaise,
      locale: "en",
    });
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).status).toBe("cod_unavailable");
    expect(countRows("Order")).toBe(ordersBefore);
  });

  test("B3-03 with COD on, the fee shows on its own line before the button", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    codOn(freshDb);
    const fee = readSettingPaise(SETTING.codFee);
    const items = readPricePaise(SKU.haldi100);
    const shipping = readSettingPaise(SETTING.shippingFee);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await expect(checkoutPage.codMethod).toContainText(formatInr(fee));
    await checkoutPage.codMethod.check();
    await expect.poll(() => checkoutPage.summaryPaise("Cash on delivery fee")).toBe(fee);
    expect(await checkoutPage.summaryPaise("Items")).toBe(items);
    expect(await checkoutPage.summaryPaise("Shipping")).toBe(shipping);
    expect(await checkoutPage.totalPaise()).toBe(items + shipping + fee);
    await expect(checkoutPage.payButton).toHaveText(`Place order, pay ${formatInr(items + shipping + fee)} on delivery`);
  });

  test("B3-04 switching back to online removes the COD fee", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    codOn(freshDb);
    const items = readPricePaise(SKU.haldi100);
    const shipping = readSettingPaise(SETTING.shippingFee);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await checkoutPage.codMethod.check();
    await expect(checkoutPage.summary).toContainText("Cash on delivery fee");
    await checkoutPage.onlineMethod.check();
    await expect(checkoutPage.summary).not.toContainText("Cash on delivery fee");
    await expect.poll(() => checkoutPage.totalPaise()).toBe(items + shipping);
  });

  test("B3-05 the cap is checked before the fee: an order just under the cap still gets COD", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    const qty = 6;
    const value = orderValue(SKU.hing50, qty);
    const fee = readSettingPaise(SETTING.codFee);
    // Value fits the cap, value + fee doesn't.
    codOn(freshDb, { capPaise: value + Math.max(1, Math.floor(fee / 2)) });
    await toCheckout(cartPage, checkoutPage, [{ skuId: SKU.hing50, quantity: qty }]);
    await expect(checkoutPage.codMethod).toBeEnabled();
    await checkoutPage.codMethod.check();
    await expect.poll(() => checkoutPage.totalPaise()).toBe(value + fee);
  });

  test("B3-06 over the cap, COD isn't offered and the reason is shown", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    const qty = 7;
    codOn(freshDb, { capPaise: orderValue(SKU.hing50, qty) - 1 });
    await toCheckout(cartPage, checkoutPage, [{ skuId: SKU.hing50, quantity: qty }]);
    await expect(checkoutPage.codReason).toHaveText("Cash on delivery isn't available for orders this large.");
    await expect(checkoutPage.codMethod).toBeDisabled();
  });

  test("B3-07 an order exactly at the cap gets COD", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    const qty = 6;
    codOn(freshDb, { capPaise: orderValue(SKU.hing50, qty) });
    await toCheckout(cartPage, checkoutPage, [{ skuId: SKU.hing50, quantity: qty }]);
    await expect(checkoutPage.codMethod).toBeEnabled();
  });

  test("B3-08 shipping counts toward the cap", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    const items = readPricePaise(SKU.haldi100);
    // Items alone fit the cap; items + shipping don't.
    codOn(freshDb, { capPaise: items + 1 });
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await expect(checkoutPage.codReason).toHaveText("Cash on delivery isn't available for orders this large.");
  });

  test("B3-09 a pincode on the COD block list sees no COD option", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    codOn(freshDb);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI, PINCODE.codBlocked.code);
    await expect(checkoutPage.codReason).toHaveText("Cash on delivery isn't offered for this pincode.");
    await expect(checkoutPage.codMethod).toHaveCount(0);
  });

  test("B3-10 where the courier collects no cash, COD isn't offered", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    codOn(freshDb);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI, PINCODE.courierNoCod.code);
    await expect(checkoutPage.codReason).toHaveText("Cash on delivery isn't available at this pincode.");
    await expect(checkoutPage.codMethod).toHaveCount(0);
  });

  test("B3-11 COD switched on without a fee or cap stays off", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    codOn(freshDb);
    deleteSetting(freshDb, SETTING.codFee);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await expect(checkoutPage.codMethod).toHaveCount(0);
    await expect(checkoutPage.codReason).toHaveCount(0);
  });

  test("B3-12 a COD fee changed after it was shown is caught, and nothing is placed", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page }) => {
    codOn(freshDb);
    await toCheckout(cartPage, checkoutPage, ONE_HALDI);
    await checkoutPage.codMethod.check();
    await expect(checkoutPage.payButton).toHaveText(/^Place order/);
    const shown = await checkoutPage.totalPaise();
    const ordersBefore = countRows("Order");

    setSetting(freshDb, SETTING.codFee, String(readSettingPaise(SETTING.codFee) + 1000));
    await checkoutPage.pay();
    await expect(checkoutPage.notice).toContainText(`The total has changed to ${formatInr(shown + 1000)}`);
    await expect(page).toHaveURL(/\/checkout$/);
    expect(countRows("Order")).toBe(ordersBefore);
  });

  test("B3-16 a blocked pincode on an order over the cap shows the pincode reason", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage }) => {
    const qty = 7;
    codOn(freshDb, { capPaise: orderValue(SKU.hing50, qty) - 1 });
    await toCheckout(cartPage, checkoutPage, [{ skuId: SKU.hing50, quantity: qty }], PINCODE.codBlocked.code);
    await expect(checkoutPage.codReason).toHaveText("Cash on delivery isn't offered for this pincode.");
  });
});

test.describe("B3 COD confirmation code", () => {
  test.beforeEach(() => waitsOn.cod());

  type Args = { freshDb: FreshDb; cartPage: CartPage; checkoutPage: CheckoutPage; page: Page };

  async function placeCod({ freshDb, cartPage, checkoutPage, page }: Args): Promise<{ orderId: string; email: string }> {
    codOn(freshDb);
    const details = CheckoutPage.validDetails();
    await cartPage.seed(ONE_HALDI);
    await checkoutPage.open("en");
    await checkoutPage.fill(details);
    await checkoutPage.waitForTotal();
    await checkoutPage.codMethod.check();
    await expect(checkoutPage.payButton).toHaveText(/^Place order/);
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/en\/cod\/[^/]+$/);
    const orderId = decodeURIComponent(page.url().split("/cod/")[1]);
    return { orderId, email: details.email.toLowerCase() };
  }

  test("B3-13 placing a COD order emails a 6-digit code", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page, mailpit }) => {
    const args = { freshDb, cartPage, checkoutPage, page };
    const { email } = await placeCod(args);
    await expect(page.getByText(/You pay ₹[\d,.]+ in cash when it arrives/)).toBeVisible();
    const mail = await mailpit.waitFor(`to:"${email}"`);
    const body = await mailpit.get(mail.ID);
    expect(body.Text).toMatch(/\b\d{6}\b/);
  });

  test("B3-14 the order can't be dispatched before the code, and 5 wrong codes lock it", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page, mailpit }) => {
    const args = { freshDb, cartPage, checkoutPage, page };
    const { orderId, email } = await placeCod(args);
    expect(readOrder(orderId).codConfirmedAt).toBeNull();
    const real = (await mailpit.get((await mailpit.waitFor(`to:"${email}"`)).ID)).Text.match(/\b(\d{6})\b/)![1];
    const box = page.getByLabel("Enter the 6-digit code we emailed you");
    for (let i = 1; i <= 5; i++) {
      // Each wrong code differs from the real one in its last digit.
      const wrong = real.slice(0, 5) + String((Number(real[5]) + i) % 10);
      await box.fill(wrong);
      await page.getByRole("button", { name: "Confirm order" }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();
    }
    await expect(page.getByRole("alert").filter({ hasText: "Too many wrong codes" })).toBeVisible();
    const order = readOrder(orderId);
    expect(order.codConfirmedAt).toBeNull();
    expect(Number(order.codAttempts)).toBe(5);
  });

  test("B3-15 the right code confirms the order", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page, mailpit }) => {
    const args = { freshDb, cartPage, checkoutPage, page };
    const { orderId, email } = await placeCod(args);
    const mail = await mailpit.waitFor(`to:"${email}"`);
    const code = (await mailpit.get(mail.ID)).Text.match(/\b(\d{6})\b/)![1];
    await page.getByLabel("Enter the 6-digit code we emailed you").fill(code);
    await page.getByRole("button", { name: "Confirm order" }).click();
    await expect(page.getByRole("status")).toHaveText("Thank you, your order is confirmed. We'll pack and send it now.");
    expect(readOrder(orderId).codConfirmedAt).not.toBeNull();
  });
});
