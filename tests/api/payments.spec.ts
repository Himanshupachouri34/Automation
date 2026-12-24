import { expect, test } from "../../src/fixtures";
import { sample } from "../../src/support/sample";
import { waitsOn } from "../../src/support/waits";

// B4 (API): the payment routes (plan 2.3) against the mock gateway.
// /api/payments/start, /api/payments/mock, /api/payments/confirm.

test.describe("B4 Payment routes", () => {
  test("B4-05 a checkout closed without paying leaves the order pending and sends nothing", async ({ adminOrders, paymentsApi, mailpit }) => {
    const email = sample.email("qa2-close");
    const { id } = await adminOrders.createTestOrder({ email });
    const started = await paymentsApi.start(id);
    expect(started.ok()).toBeTruthy();
    const { providerOrderId } = await started.json();
    const confirmed = await (await paymentsApi.confirm({ orderId: id, providerOrderId })).json();
    expect(confirmed.orderStatus).toBe("pending");
    expect(confirmed.paymentStatus).toBe("created");
    expect(await mailpit.search(`to:"${email}"`)).toHaveLength(0);
  });

  test("B4-06 a wrong Razorpay signature doesn't mark the order paid", async () => {
    // Razorpay signatures exist only with PAYMENT_PROVIDER="razorpay" and test keys.
    waitsOn.realRazorpay();
  });

  test("B4-07 a paid order can't start another payment", async ({ adminOrders, paymentsApi }) => {
    const { id } = await adminOrders.createTestOrder({ email: sample.email("qa2-paid") });
    const paid = await paymentsApi.payOnce(id, "success");
    expect(paid.orderStatus).toBe("paid");
    const again = await paymentsApi.start(id);
    expect(again.status()).toBe(409);
    expect((await again.json()).error).toBe("not_payable");
  });

  test("B4-08 a payment for a different amount than the order doesn't count", { tag: "@db-reset" }, async ({ freshDb, adminOrders, paymentsApi }) => {
    const { id } = await adminOrders.createTestOrder({ rupees: 149, email: sample.email("qa2-amount") });
    const { providerOrderId } = await (await paymentsApi.start(id)).json();
    expect((await paymentsApi.mock(providerOrderId, "card", "success")).ok()).toBeTruthy();
    // The order's amount changes after the gateway took ₹149.
    freshDb.sql(`UPDATE "Order" SET "amountPaise" = "amountPaise" + 100 WHERE id = '${id.replace(/'/g, "''")}'`);
    const result = await (await paymentsApi.confirm({ orderId: id, providerOrderId })).json();
    expect(result.orderStatus).not.toBe("paid");
    expect(result.failureReason).toContain("but the order is for");
  });

  test("B4-10 a key that isn't a Razorpay test key stops the app at start-up", async () => {
    test.fixme(true, "Needs the app started a second time with a non-test key in its env; covered by the app's unit test env.test.ts until the suite can restart the app.");
  });

  test("B4-11 the mock route is gone when the app runs Razorpay test mode", async () => {
    waitsOn.realRazorpay();
  });
});
