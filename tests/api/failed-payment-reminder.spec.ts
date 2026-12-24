import { expect, test } from "../../src/fixtures";
import type { PaymentsApi } from "../../src/api";
import { type AdminOrdersPage, CheckoutPage } from "../../src/pages";
import type { Mailpit } from "../../src/support/mailpit";
import { sample } from "../../src/support/sample";
import { waitsOnTask } from "../../src/support/pending";
import { waitsOn } from "../../src/support/waits";

// B4: the failed-payment reminder (plan 2.8). One email per order, sent at
// once in the dummy (FAILED_PAYMENT_REMINDER_DELAY_MINUTES defaults to 0),
// with a link to /<locale>/cart?cart=<token>. The token must be random and
// never the order id (plan 2.1). Emails land in Mailpit.

const reminderQuery = (email: string) => `to:"${email}" subject:"didn't go through"`;
const cartLinkIn = (text: string) => text.match(/https?:\/\/\S+\/(en|hi)\/cart\?cart=([^\s"<>&]+)/);

test.describe("B4 Failed-payment reminder", () => {
  test("B4-12 one failed payment sends one reminder at once, with the amount and a cart link", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-remind");
    const { id, reference } = await adminOrders.createTestOrder({ rupees: 149, email });
    const failed = await paymentsApi.payOnce(id, "failure");
    expect(failed.orderStatus).toBe("failed");

    const mail = await mailpit.waitFor(reminderQuery(email), 10_000);
    expect(mail.Subject).toBe(`[SAMPLE] Your payment for order ${reference} didn't go through`);
    const body = await mailpit.get(mail.ID);
    expect(body.Text).toContain("₹149.00");
    expect(body.HTML).toContain("Return to your cart");
    expect(cartLinkIn(body.Text)?.[1]).toBe("en");
  });

  test("B4-13 the cart link uses a random token, never the order id or number", async ({ cartPage, checkoutPage, page, mailpit, paymentsApi }) => {
    // Only orders made by checkout carry a real cart token.
    waitsOn.checkoutToPayment();
    const tokens: string[] = [];
    for (let i = 0; i < 2; i++) {
      const details = CheckoutPage.validDetails();
      await cartPage.seed([{ skuId: "SAMPLE-HALDI-100", quantity: 1 }]);
      await checkoutPage.open("en");
      await checkoutPage.fill(details);
      await checkoutPage.waitForTotal();
      await checkoutPage.pay();
      await expect(page).toHaveURL(/\/pay\//);
      const orderId = decodeURIComponent(page.url().split("/pay/")[1]);
      const failed = await paymentsApi.payOnce(orderId, "failure");
      const mail = await mailpit.waitFor(reminderQuery(details.email.toLowerCase()));
      const token = cartLinkIn((await mailpit.get(mail.ID)).Text)![2];
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(token).not.toContain(orderId);
      expect(token).not.toContain(failed.reference);
      expect(token).not.toContain(failed.reference.replace(/\D/g, "").replace(/^0+/, ""));
      expect(token).not.toBe("SAMPLE-no-cart-yet");
      tokens.push(token);
    }
    expect(tokens[0]).not.toBe(tokens[1]);
  });

  test("B4-14 the reminder's link reopens the same cart in a fresh browser", async () => {
    // Covered end to end in cart.spec.ts B1-22 (saved-cart link). The email
    // half joins it once checkout orders carry a real token.
    waitsOn.checkoutToPayment();
  });

  test("B4-15 failing the same order again sends no second reminder", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-twice");
    const { id } = await adminOrders.createTestOrder({ email });
    await paymentsApi.payOnce(id, "failure");
    await mailpit.waitFor(reminderQuery(email));
    await paymentsApi.payOnce(id, "failure");
    await paymentsApi.payOnce(id, "failure", { method: "upi_qr" });
    // Give a second email time to arrive if one were sent.
    await new Promise((r) => setTimeout(r, 2_000));
    expect(await mailpit.search(reminderQuery(email))).toHaveLength(1);
  });

  test("B4-16 two failure reports at the same moment send exactly one reminder", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-race");
    const { id } = await adminOrders.createTestOrder({ email });
    const { providerOrderId } = await (await paymentsApi.start(id)).json();
    await paymentsApi.mock(providerOrderId, "card", "failure");
    const results = await Promise.all([
      paymentsApi.confirm({ orderId: id, providerOrderId }),
      paymentsApi.confirm({ orderId: id, providerOrderId }),
    ]);
    for (const res of results) expect(res.ok()).toBeTruthy();
    await mailpit.waitFor(reminderQuery(email));
    await new Promise((r) => setTimeout(r, 2_000));
    expect(await mailpit.search(reminderQuery(email))).toHaveLength(1);
  });

  test("B4-17 an order paid in Hindi gets the reminder in Hindi, with a /hi/cart link", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-hindi");
    const { id } = await adminOrders.createTestOrder({ email });
    await paymentsApi.payOnce(id, "failure", { locale: "hi" });
    const mail = await mailpit.waitFor(`to:"${email}"`);
    const body = await mailpit.get(mail.ID);
    expect(body.Text).toMatch(/[\u0900-\u097F]/); // Devanagari
    expect(cartLinkIn(body.Text)?.[1]).toBe("hi");
  });

  test("B4-18 an order with no email gets no reminder, and the failure is still recorded", async ({ adminOrders, paymentsApi, payPage }) => {
    const { id, reference } = await adminOrders.createTestOrder({ email: "" });
    const failed = await paymentsApi.payOnce(id, "failure");
    expect(failed.orderStatus).toBe("failed");
    await adminOrders.open();
    await expect(adminOrders.row(reference)).toHaveAttribute("data-status", "failed");
    // Nothing to search for in Mailpit without an address; the order list
    // and the pay page still work.
    await adminOrders.openPayPage(reference);
    await expect(payPage.payButton).toBeVisible();
  });

  // Uses qa's mailOutage fixture from Automation PR #4. Playwright refuses to
  // load a file that asks for an unknown fixture, so until #4 merges the
  // steps live in reminderAfterOutage() below and the test is fixme. When #4
  // merges: add `mailOutage` to this test's fixtures, pass it in, and delete
  // the waitsOnTask call.
  test("B4-19 a reminder that couldn't be sent goes out on the next failure", { tag: "@db-reset" }, async ({ freshDb, adminOrders, paymentsApi, mailpit }) => {
    waitsOnTask("A1 mailOutage", "qa's mailOutage fixture (Automation PR #4)");
    void freshDb;
    await reminderAfterOutage({ adminOrders, paymentsApi, mailpit, mailOutage: MAIL_OUTAGE_PENDING });
  });

  test("B4-20 a successful payment sends no reminder", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-ok");
    const { id } = await adminOrders.createTestOrder({ email });
    expect((await paymentsApi.payOnce(id, "success")).orderStatus).toBe("paid");
    await mailpit.waitFor(`to:"${email}" subject:"Tax invoice"`);
    expect(await mailpit.search(reminderQuery(email))).toHaveLength(0);
  });
});

/** The shape of qa's mailOutage fixture (Automation PR #4). */
type MailOutage = { stop(): void; start(): Promise<void> };
const MAIL_OUTAGE_PENDING: MailOutage = {
  stop: () => {
    throw new Error("mailOutage fixture not merged yet (Automation PR #4)");
  },
  start: async () => {},
};

async function reminderAfterOutage({
  adminOrders,
  paymentsApi,
  mailpit,
  mailOutage,
}: {
  adminOrders: AdminOrdersPage;
  paymentsApi: PaymentsApi;
  mailpit: Mailpit;
  mailOutage: MailOutage;
}): Promise<void> {
  const email = sample.email("qa2-outage");
  const { id } = await adminOrders.createTestOrder({ email });

  // First failure while Mailpit is down: the send fails, the reminder's
  // claim is given back, and the failure is still recorded.
  mailOutage.stop();
  expect((await paymentsApi.payOnce(id, "failure")).orderStatus).toBe("failed");
  await mailOutage.start();
  expect(await mailpit.search(reminderQuery(email))).toHaveLength(0);

  // Next failure: the one reminder goes out now, and only once.
  await paymentsApi.payOnce(id, "failure");
  await mailpit.waitFor(reminderQuery(email));
  await new Promise((r) => setTimeout(r, 2_000));
  expect(await mailpit.search(reminderQuery(email))).toHaveLength(1);
}
