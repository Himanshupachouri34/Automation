import { expect, test } from "../../src/fixtures";
import { PINCODE, SETTING, SKU } from "../../src/data/checkout";
import type { Page } from "@playwright/test";
import type { PaymentsApi } from "../../src/api";
import { CartPage, CheckoutPage, type CartLine } from "../../src/pages";
import { financialYearShort, formatRs, splitInclusive } from "../../src/support/gst";
import { pdfText } from "../../src/support/pdf";
import { sample } from "../../src/support/sample";
import { codOn, setSetting } from "../../src/support/settings";
import { countRows, quote, readInvoice, readPricePaise, readSettingPaise, readSettingRaw } from "../../src/support/shop";
import { HOOKS_TAG, waitsOn } from "../../src/support/waits";

// B5: GST invoice (plan 2.5). Prices include 5% GST; tax per line is
// round(amount × 5 ÷ 105) to the paisa, CGST the lower half and SGST the
// rest; a buyer outside the seller's state (shop settings, seeded SAMPLE
// Uttar Pradesh) pays IGST instead. Shipping and the COD fee take the same
// 5% from one setting (Tech Lead, 24 Dec). The expected figures come from
// the rule in src/support/gst.ts, never from the app's own code.
//
// On develop today an invoice has one SAMPLE line for the whole amount; the
// line-by-line cases wait on real order lines.

const invoiceQuery = (email: string) => `to:"${email}" subject:"Tax invoice"`;
const INVOICE_NUMBER = /^SAMPLE\/(\d{4})\/(\d{4,6})$/;

test.describe("B5 GST invoice from a paid order", () => {
  test("B5-04 the invoice adds up to exactly what was paid", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-inv");
    const { id, reference } = await adminOrders.createTestOrder({ rupees: 149, email });
    await paymentsApi.payOnce(id, "success");
    const mail = await mailpit.waitFor(invoiceQuery(email));
    const expected = splitInclusive(14900, 5);

    const doc = readInvoice(reference)!;
    expect(doc.totals.total).toBe(14900);
    expect(doc.totals.gst).toBe(expected.gst);
    expect(doc.totals.taxable).toBe(expected.taxable);
    expect(doc.lines.reduce((sum, l) => sum + l.total, 0)).toBe(doc.totals.total);
    for (const line of doc.lines) expect(line.taxable + line.cgst + line.sgst + line.igst).toBe(line.total);

    const body = await mailpit.get(mail.ID);
    expect(body.Text).toContain(`Invoice total: ${formatRs(14900)} (includes GST of ${formatRs(expected.gst)})`);
  });

  test("B5-07 invoice numbers run on without gaps within the financial year", { tag: "@db-reset" }, async ({ freshDb, adminOrders, paymentsApi }) => {
    const refs: string[] = [];
    for (let i = 0; i < 2; i++) {
      const { id, reference } = await adminOrders.createTestOrder({ email: sample.email(`qa2-seq${i}`) });
      await paymentsApi.payOnce(id, "success");
      refs.push(reference);
    }
    const [first, second] = refs.map((ref) => readInvoice(ref)!.number);
    for (const number of [first, second]) {
      expect(number).toMatch(INVOICE_NUMBER);
      expect(number.length).toBeLessThanOrEqual(16);
      expect(number.match(INVOICE_NUMBER)![1]).toBe(financialYearShort());
    }
    expect(Number(second.match(INVOICE_NUMBER)![2])).toBe(Number(first.match(INVOICE_NUMBER)![2]) + 1);
    expect(freshDb.sql(`SELECT count(*) FROM "Invoice"`)).toBe("2");
  });

  // The app reads APP_NOW (an ISO date) as "now" when E2E_TEST_HOOKS=1, so
  // this runs twice, with the app started each time: once with APP_NOW just
  // before 1 April (e.g. 2027-03-31T18:00:00+05:30) and once just after
  // (2027-04-01T09:00:00+05:30). Give the tests the same APP_NOW.
  test("B5-08 numbering starts again at 0001 on 1 April", { tag: ["@db-reset", HOOKS_TAG] }, async ({ freshDb, adminOrders, paymentsApi }) => {
    waitsOn.e2eHooks("APP_NOW clock");
    const appNow = process.env.APP_NOW;
    test.skip(!appNow, "set APP_NOW to the same value the app was started with");
    const { id, reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-fy") });
    await paymentsApi.payOnce(id, "success");
    const number = readInvoice(reference)!.number;
    // After a reset, the first invoice of the app's financial year is 0001.
    expect(number).toBe(`SAMPLE/${financialYearShort(new Date(appNow!))}/0001`);
    expect(freshDb.sql(`SELECT count(*) FROM "Invoice"`)).toBe("1");
  });

  test("B5-09 a retried payment confirmation reuses the invoice and sends no second email", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-retry-inv");
    const { id, reference } = await adminOrders.createTestOrder({ email });
    const { providerOrderId } = await paymentsApi.payOnce(id, "success");
    await mailpit.waitFor(invoiceQuery(email));
    const number = readInvoice(reference)!.number;

    expect((await paymentsApi.confirm({ orderId: id, providerOrderId })).ok()).toBeTruthy();
    await new Promise((r) => setTimeout(r, 2_000));
    expect(readInvoice(reference)!.number).toBe(number);
    expect(countRows("Invoice", `"orderRef" = ${quote(reference)}`)).toBe(1);
    expect(await mailpit.search(invoiceQuery(email))).toHaveLength(1);
  });

  test("B5-10 the invoice email goes to the buyer, with a hidden copy to the shop and the PDF attached", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-mail");
    const { id, reference } = await adminOrders.createTestOrder({ email });
    await paymentsApi.payOnce(id, "success");
    const summary = await mailpit.waitFor(invoiceQuery(email));
    const mail = await mailpit.message(summary.ID);
    const number = readInvoice(reference)!.number;

    expect(mail.Subject).toBe(`[SAMPLE] Tax invoice ${number} for order ${reference}`);
    expect(mail.To.map((a) => a.Address.toLowerCase())).toEqual([email.toLowerCase()]);
    expect((mail.Bcc ?? []).map((a) => a.Address)).toContain(readSettingRaw(SETTING.invoiceCopyEmail));
    expect(mail.Text).toContain("SAMPLE: this is a test order from the dummy build. It is not a real tax invoice.");
    expect(mail.Attachments).toHaveLength(1);
    expect(mail.Attachments[0].FileName).toBe(`invoice-${number.replace(/\//g, "-")}.pdf`);
    expect(mail.Attachments[0].ContentType).toBe("application/pdf");
  });

  test("B5-11 the attached PDF is a real PDF", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-pdf");
    const { id } = await adminOrders.createTestOrder({ email });
    await paymentsApi.payOnce(id, "success");
    const mail = await mailpit.message((await mailpit.waitFor(invoiceQuery(email))).ID);
    const pdf = await mailpit.attachment(mail.ID, mail.Attachments[0].PartID);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });

  // English text and amounts only, until app PR #17's Hindi font fix lands
  // (Senior Developer, 24 Dec).
  test("B5-11 the PDF shows number, seller, GSTIN, FSSAI, HSN, tax split and Sample mark", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-pdftext");
    const { id, reference } = await adminOrders.createTestOrder({ rupees: 149, email });
    await paymentsApi.payOnce(id, "success");
    const mail = await mailpit.message((await mailpit.waitFor(invoiceQuery(email))).ID);
    const text = await pdfText(await mailpit.attachment(mail.ID, mail.Attachments[0].PartID));
    const doc = readInvoice(reference)!;
    const want = splitInclusive(14900, 5);

    expect(text).toContain(doc.number);
    expect(text).toContain(reference);
    expect(text).toContain("SAMPLE");
    for (const key of ["invoiceSellerLegalName", "invoiceSellerGstin", "invoiceSellerFssai"]) {
      expect(text).toContain(readSettingRaw(key)!);
    }
    for (const line of doc.lines) expect(text).toContain(line.hsn);
    for (const amount of [want.taxable, want.cgst, want.sgst, want.total]) expect(text).toContain(formatRs(amount));
  });

  test("B5-12 an order with no email still sends the invoice, to the shop's copy address", async ({ adminOrders, paymentsApi, mailpit }) => {
    const copy = readSettingRaw(SETTING.invoiceCopyEmail)!;
    const { id, reference } = await adminOrders.createTestOrder({ email: "" });
    await paymentsApi.payOnce(id, "success");
    await expect.poll(() => readInvoice(reference)?.number ?? null, { timeout: 10_000 }).not.toBeNull();
    const number = readInvoice(reference)!.number;
    const summary = await mailpit.waitFor(`subject:"Tax invoice ${number}"`);
    const mail = await mailpit.message(summary.ID);
    expect(mail.To.map((a) => a.Address)).toEqual([copy]);
  });

  test("B5-13 a failed payment issues no invoice", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-noinv");
    const { id, reference } = await adminOrders.createTestOrder({ email });
    await paymentsApi.payOnce(id, "failure");
    await mailpit.waitFor(`to:"${email}" subject:"didn't go through"`);
    expect(readInvoice(reference)).toBeNull();
    expect(await mailpit.search(invoiceQuery(email))).toHaveLength(0);
  });

  test("B5-14 the order screen shows Download invoice once the invoice exists", async ({ adminOrders, paymentsApi, page }) => {
    waitsOn.invoiceDownload();
    const { id, reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-dl") });
    await adminOrders.open();
    await expect(adminOrders.row(reference).getByRole("link", { name: "Download invoice" })).toHaveCount(0);
    await paymentsApi.payOnce(id, "success");
    await adminOrders.open();
    const link = adminOrders.row(reference).getByRole("link", { name: "Download invoice" });
    await expect(link).toBeVisible();
    const res = await page.request.get((await link.getAttribute("href"))!);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    expect(countRows("Invoice", `"orderRef" = ${quote(reference)}`)).toBe(1);
  });

  test("B5-15 bad seller details stop the invoice, and the payment still goes through", { tag: "@db-reset" }, async ({ freshDb, adminOrders, paymentsApi, mailpit }) => {
    // A real (non-SAMPLE) GSTIN that is badly formed.
    setSetting(freshDb, SETTING.sellerGstin, "09ABC");
    const email = sample.email("qa2-badgst");
    const { id, reference } = await adminOrders.createTestOrder({ email });
    const paid = await paymentsApi.payOnce(id, "success");
    expect(paid.orderStatus).toBe("paid");
    await new Promise((r) => setTimeout(r, 2_000));
    expect(readInvoice(reference)).toBeNull();
    expect(await mailpit.search(invoiceQuery(email))).toHaveLength(0);
  });
});

/** Places an order through checkout, pays it with the mock, returns its reference. */
async function placeAndPay(
  { cartPage, checkoutPage, page, paymentsApi }: {
    cartPage: CartPage;
    checkoutPage: CheckoutPage;
    page: Page;
    paymentsApi: PaymentsApi;
  },
  lines: CartLine[],
  overrides: Partial<Parameters<typeof CheckoutPage.validDetails>[0]> = {},
): Promise<string> {
  await cartPage.seed(lines);
  await checkoutPage.open("en");
  await checkoutPage.fill(CheckoutPage.validDetails(overrides));
  await checkoutPage.waitForTotal();
  await checkoutPage.pay();
  await expect(page).toHaveURL(/\/pay\//);
  const orderId = decodeURIComponent(page.url().split("/pay/")[1]);
  return (await paymentsApi.payOnce(orderId, "success")).reference;
}

test.describe("B5 GST invoice line by line", () => {
  test.beforeEach(() => {
    waitsOn.wiring();
    waitsOn.orderLines();
  });

  test("B5-01 a buyer in the seller's state pays CGST + SGST on each line, shipping included", async ({ cartPage, checkoutPage, page, paymentsApi }) => {
    const args = { cartPage, checkoutPage, page, paymentsApi };
    const price = readPricePaise(SKU.haldi100);
    const shipping = readSettingPaise(SETTING.shippingFee);
    const ref = await placeAndPay(args, [{ skuId: SKU.haldi100, quantity: 1 }], { state: "Uttar Pradesh" });
    const doc = readInvoice(ref)!;
    expect(doc.intraState).toBe(true);
    const [item, ship] = doc.lines;
    for (const [line, amount] of [[item, price], [ship, shipping]] as const) {
      const want = splitInclusive(amount, 5);
      expect({ taxable: line.taxable, cgst: line.cgst, sgst: line.sgst, igst: line.igst }).toEqual({
        taxable: want.taxable,
        cgst: want.cgst,
        sgst: want.sgst,
        igst: 0,
      });
    }
    expect(doc.totals.total).toBe(price + shipping);
  });

  test("B5-02 a buyer in another state pays IGST instead", async ({ cartPage, checkoutPage, page, paymentsApi }) => {
    const args = { cartPage, checkoutPage, page, paymentsApi };
    const price = readPricePaise(SKU.haldi100);
    const shipping = readSettingPaise(SETTING.shippingFee);
    const ref = await placeAndPay(args, [{ skuId: SKU.haldi100, quantity: 1 }], {
      pincode: PINCODE.codBlocked.code,
      city: "SAMPLE-New Delhi",
      state: "Delhi",
    });
    const doc = readInvoice(ref)!;
    expect(doc.intraState).toBe(false);
    expect(doc.placeOfSupply.code).toBe("07");
    expect(doc.totals.cgst + doc.totals.sgst).toBe(0);
    expect(doc.totals.igst).toBe(splitInclusive(price, 5).gst + splitInclusive(shipping, 5).gst);
  });

  test("B5-03 the combo is one line whose parts add up exactly", async ({ cartPage, checkoutPage, page, paymentsApi }) => {
    const args = { cartPage, checkoutPage, page, paymentsApi };
    const price = readPricePaise(SKU.combo);
    const ref = await placeAndPay(args, [{ skuId: SKU.combo, quantity: 1 }]);
    const line = readInvoice(ref)!.lines[0];
    const want = splitInclusive(price, 5);
    expect([line.taxable, line.cgst, line.sgst]).toEqual([want.taxable, want.cgst, want.sgst]);
    expect(line.taxable + line.cgst + line.sgst).toBe(line.total);
  });

  test("B5-05 an order at or above the free-shipping threshold has no shipping line", async ({ cartPage, checkoutPage, page, paymentsApi }) => {
    const args = { cartPage, checkoutPage, page, paymentsApi };
    const price = readPricePaise(SKU.haldi100);
    const qty = Math.ceil(readSettingPaise(SETTING.freeShippingThreshold) / price);
    test.skip(qty > 20, "the sample price is too low to pass the threshold with one line");
    const ref = await placeAndPay(args, [{ skuId: SKU.haldi100, quantity: qty }]);
    expect(readInvoice(ref)!.lines.map((l) => l.description)).not.toContain("Shipping and handling");
  });

  test("B5-06 a line with no HSN uses the default HSN from settings", async ({ cartPage, checkoutPage, page, paymentsApi }) => {
    const args = { cartPage, checkoutPage, page, paymentsApi };
    const ref = await placeAndPay(args, [{ skuId: SKU.haldi100, quantity: 1 }]);
    const defaultHsn = readSettingRaw("invoiceDefaultHsn")!;
    for (const line of readInvoice(ref)!.lines) expect(line.hsn.length).toBeGreaterThan(0);
    expect(readInvoice(ref)!.lines.some((l) => l.hsn === defaultHsn)).toBe(true);
  });
});

test.describe("B5 COD invoices", () => {
  test.beforeEach(() => {
    waitsOn.cod();
    waitsOn.codInvoice();
  });

  test("B5-16 the COD fee is its own invoice line at 5%", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page }) => {
    codOn(freshDb);
    const fee = readSettingPaise(SETTING.codFee);
    await cartPage.seed([{ skuId: SKU.haldi100, quantity: 1 }]);
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    await checkoutPage.codMethod.check();
    const total = await checkoutPage.totalPaise();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/cod\//);
    const ref = freshDb.sql(`SELECT 'ORD-' || lpad(number::text, 6, '0') FROM "Order" ORDER BY "createdAt" DESC LIMIT 1`);
    const doc = readInvoice(ref)!;
    const feeLine = doc.lines.find((l) => /cash on delivery/i.test(l.description))!;
    const want = splitInclusive(fee, 5);
    expect([feeLine.total, feeLine.taxable, feeLine.cgst, feeLine.sgst]).toEqual([fee, want.taxable, want.cgst, want.sgst]);
    expect(doc.totals.total).toBe(total);
  });

  test("B5-17 COD orders are invoiced when placed; every invoice shows its payment mode", { tag: "@db-reset" }, async ({ freshDb, cartPage, checkoutPage, page, paymentsApi }) => {
    codOn(freshDb);
    await cartPage.seed([{ skuId: SKU.haldi100, quantity: 1 }]);
    await checkoutPage.open("en");
    await checkoutPage.fill(CheckoutPage.validDetails());
    await checkoutPage.waitForTotal();
    await checkoutPage.codMethod.check();
    await checkoutPage.pay();
    await expect(page).toHaveURL(/\/cod\//);
    const codRef = freshDb.sql(`SELECT 'ORD-' || lpad(number::text, 6, '0') FROM "Order" ORDER BY "createdAt" DESC LIMIT 1`);
    expect(readInvoice(codRef)?.paymentMode).toMatch(/cod|cash on delivery/i);

    const onlineRef = await placeAndPay({ cartPage, checkoutPage, page, paymentsApi }, [{ skuId: SKU.haldi100, quantity: 1 }]);
    expect(readInvoice(onlineRef)?.paymentMode).toMatch(/online|upi|card|net/i);
  });
});
