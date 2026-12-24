import { expect, test } from "../../src/fixtures";
import { PINCODE, SETTING, SKU } from "../../src/data/checkout";
import { CheckoutPage } from "../../src/pages";
import { countRows, readOrder, readPricePaise, readSettingPaise } from "../../src/support/shop";
import { HOOKS_TAG, waitsOn } from "../../src/support/waits";

// B2: guest checkout, email, pincode check, flat shipping fee and delivery
// range (plan 2.4, 2.1). Test cases doc section B2.

const ONE_HALDI = [{ skuId: SKU.haldi100, quantity: 1 }];

/** The delivery date as checkout prints it: India dates, "Sat, 26 Dec". */
function shownDate(daysFromToday: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(date);
}

/** The order id from the pay page address, /en/pay/<id>. */
const orderIdFrom = (url: string) => decodeURIComponent(url.split("/pay/")[1].split(/[/?#]/)[0]);

test.describe("B2 Guest checkout", () => {
  test.beforeEach(async ({ cartPage }) => {
    waitsOn.wiring();
    await cartPage.seed(ONE_HALDI);
  });

  test("B2-01 checkout needs no account, and the pincode comes first", async ({ checkoutPage, page }) => {
    await checkoutPage.open("en");
    await expect(page.getByText("No account needed.")).toBeVisible();
    await expect(page.getByRole("textbox").first()).toHaveAccessibleName(/Pincode/);
    await expect(page.getByRole("link", { name: /sign in|log in|create account/i })).toHaveCount(0);
    await checkoutPage.expectNoHorizontalScroll();
  });

  test("B2-02 valid details go on to payment and the order keeps phone and email", async ({ checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    const details = CheckoutPage.validDetails({ phone: "98765 43210" });
    await checkoutPage.open("en");
    await checkoutPage.fill(details);
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/en\/pay\/[^/]+$/);
    const order = readOrder(orderIdFrom(page.url()));
    expect(order.customerPhone).toBe("9876543210");
    expect(order.customerEmail).toBe(details.email.toLowerCase());
    expect(order.shippingPincode).toBe(details.pincode);
  });

  for (const email of ["", "asha@", "asha@example"]) {
    test(`B2-03 email "${email}" is marked and Pay does nothing`, async ({ checkoutPage, page }) => {
      await checkoutPage.open("en");
      await checkoutPage.fill(CheckoutPage.validDetails({ email }));
      await checkoutPage.waitForTotal();
      await checkoutPage.pay();
      await expect.poll(() => checkoutPage.isMarked("email")).toBe(true);
      await expect(page.getByText("Enter an email address")).toBeVisible();
      await expect(page).toHaveURL(/\/checkout$/);
    });
  }

  test("B2-04 an email typed in mixed case is stored in lower case and still gets mail", async ({ checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    const details = CheckoutPage.validDetails();
    const mixed = details.email.replace("SAMPLE-", "SAMPLE-Mixed").replace("sample.invalid", "Sample.Invalid");
    await checkoutPage.open("en");
    await checkoutPage.fill({ ...details, email: mixed });
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/pay\//);
    expect(readOrder(orderIdFrom(page.url())).customerEmail).toBe(mixed.toLowerCase());
  });

  for (const typed of ["+91-98765-43210", "098765 43210", "919876543210"]) {
    test(`B2-05 phone "${typed}" is stored as 10 digits`, async ({ checkoutPage, page }) => {
      waitsOn.checkoutToPayment();
      await checkoutPage.open("en");
      await checkoutPage.fill(CheckoutPage.validDetails({ phone: typed }));
      await checkoutPage.waitForTotal();
      await checkoutPage.pay();
      await expect(page).toHaveURL(/\/pay\//);
      expect(readOrder(orderIdFrom(page.url())).customerPhone).toBe("9876543210");
    });
  }

  for (const phone of ["5876543210", "98765", "98765432101"]) {
    test(`B2-06 phone "${phone}" is marked`, async ({ checkoutPage, page }) => {
      await checkoutPage.open("en");
      await checkoutPage.fill(CheckoutPage.validDetails({ phone }));
      await checkoutPage.waitForTotal();
      await checkoutPage.pay();
      await expect.poll(() => checkoutPage.isMarked("phone")).toBe(true);
      await expect(page).toHaveURL(/\/checkout$/);
    });
  }

  test("B2-07 Hathras shows a delivery range from today + 2 to today + 4 days", async ({ checkoutPage }) => {
    await checkoutPage.open("en");
    await checkoutPage.typePincode(PINCODE.hathras.code);
    await expect(checkoutPage.deliveryRange).toHaveText(
      `We deliver here. Expected between ${shownDate(PINCODE.hathras.days)} and ${shownDate(PINCODE.hathras.days + 2)}.`,
    );
  });

  for (const { code, days } of [PINCODE.codBlocked, PINCODE.courierNoCod]) {
    test(`B2-08 pincode ${code} shows the courier's ${days} days to ${days + 2} days`, async ({ checkoutPage }) => {
      await checkoutPage.open("en");
      await checkoutPage.typePincode(code);
      await expect(checkoutPage.deliveryRange).toHaveText(
        `We deliver here. Expected between ${shownDate(days)} and ${shownDate(days + 2)}.`,
      );
    });
  }

  test("B2-09 an unserviceable pincode is told before Pay, and Pay stays off", async ({ checkoutPage }) => {
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails({ pincode: PINCODE.unserviceable.code }));
    await expect(checkoutPage.unserviceable).toBeVisible();
    await expect(checkoutPage.payButton).toBeDisabled();
  });

  for (const code of ["012345", "20410", "abcdef"]) {
    test(`B2-10 pincode "${code}" gets no delivery range and Pay stays off`, async ({ checkoutPage }) => {
      await checkoutPage.open("en");
      await checkoutPage.fill(CheckoutPage.validDetails({ pincode: code }));
      await expect(checkoutPage.deliveryRange).toHaveCount(0);
      await expect(checkoutPage.payButton).toBeDisabled();
      if (code === "012345") await expect(checkoutPage.page.getByText("Enter a 6-digit pincode.")).toBeVisible();
    });
  }

  test("B2-11 the pay step checks the pincode again on the server", { tag: HOOKS_TAG }, async ({ checkoutApi }) => {
    waitsOn.e2eHooks("POST /api/test/checkout (developer-3)");
    const lines = ONE_HALDI;
    const shownTotalPaise = readPricePaise(SKU.haldi100) + readSettingPaise(SETTING.shippingFee);
    const ordersBefore = countRows("Order");
    const res = await checkoutApi.place({
      lines,
      method: "online",
      details: CheckoutPage.validDetails({ pincode: PINCODE.unserviceable.code }),
      shownTotalPaise,
      locale: "en",
    });
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).status).toBe("unserviceable");
    expect(countRows("Order")).toBe(ordersBefore);
  });

  test("B2-12 below the threshold, checkout shows the flat shipping fee on its own line", async ({ checkoutPage }) => {
    const price = readPricePaise(SKU.haldi100);
    const fee = readSettingPaise(SETTING.shippingFee);
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    expect(await checkoutPage.summaryPaise("Items")).toBe(price);
    expect(await checkoutPage.summaryPaise("Shipping")).toBe(fee);
    expect(await checkoutPage.totalPaise()).toBe(price + fee);
  });

  test("B2-13 at or above the threshold, shipping is free at checkout", async ({ checkoutPage }) => {
    const price = readPricePaise(SKU.haldi100);
    const qty = Math.ceil(readSettingPaise(SETTING.freeShippingThreshold) / price);
    test.skip(qty > 20, "the sample price is too low to pass the threshold with one line");
    // Runs after the beforeEach seed, so this cart wins.
    await checkoutPage.page.addInitScript(
      (value) => window.localStorage.setItem("masala-cart-v1", value),
      JSON.stringify([{ skuId: SKU.haldi100, quantity: qty }]),
    );
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    expect(await checkoutPage.summaryPaise("Shipping")).toBe("Free");
  });

  test("B2-14 the privacy notice is above Pay and the marketing box is unticked", async ({ checkoutPage, page }) => {
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    const notice = page.locator("form").getByRole("link", { name: /privacy/i }).first();
    await expect(notice).toBeVisible();
    const noticeBox = await notice.boundingBox();
    const payBox = await checkoutPage.payButton.boundingBox();
    expect(noticeBox!.y).toBeLessThan(payBox!.y);
    for (const box of await page.locator('form input[type="checkbox"]').all()) await expect(box).not.toBeChecked();
  });

  test("B2-15 checkout takes under a minute on a phone", async ({ checkoutPage, page }) => {
    waitsOn.checkoutToPayment();
    const started = Date.now();
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/pay\//);
    expect(Date.now() - started).toBeLessThan(60_000);
  });

  test("B2-16 a one-letter name and a too-short address are marked", async ({ checkoutPage, page }) => {
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails({ name: "A", addressLine1: "SAMP" }));
    await checkoutPage.waitForTotal();
    await checkoutPage.pay();
    await expect.poll(() => checkoutPage.isMarked("name")).toBe(true);
    await expect.poll(() => checkoutPage.isMarked("addressLine1")).toBe(true);
    await expect(page).toHaveURL(/\/checkout$/);
  });
});
