import { expect, test } from "../../src/fixtures";
import { MOCK_METHODS, type MockMethod } from "../../src/pages";
import { sample } from "../../src/support/sample";
import { waitsOn } from "../../src/support/waits";

// B4 (UI): test-mode payments on the pay page (plan 2.3). UI runs always use
// the app's mock gateway (PAYMENT_PROVIDER="mock", the default), so no
// Razorpay keys are needed (Tech Lead, 24 Dec). Orders come from the admin
// "Create a test order" form, which works on develop today; checkout orders
// are covered in cart.spec.ts and checkout.spec.ts once the wiring merges.

test.describe("B4 Payments on the pay page", () => {
  for (const method of Object.keys(MOCK_METHODS) as MockMethod[]) {
    test(`B4-01 pays by ${MOCK_METHODS[method].listed} and the order shows paid`, async ({ adminOrders, payPage }) => {
      const { reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-pay") });
      await adminOrders.openPayPage(reference);
      await payPage.payWithMock(method, "success");
      await payPage.expectResult("paid");
      await expect(payPage.result).toContainText(reference);

      await adminOrders.open();
      await expect(adminOrders.row(reference)).toHaveAttribute("data-status", "paid");
      await expect(adminOrders.row(reference)).toContainText(MOCK_METHODS[method].listed);
    });
  }

  test("B4-02 pays with Razorpay's own test-mode checkout", async () => {
    waitsOn.realRazorpay();
  });

  test("B4-03 a failed payment shows clearly, with its reason, and no invoice is sent", async ({ adminOrders, payPage, mailpit }) => {
    const email = sample.email("qa2-fail");
    const { reference } = await adminOrders.createTestOrder({ email });
    await adminOrders.openPayPage(reference);
    await payPage.payWithMock("card", "failure");
    await payPage.expectResult("failed");
    await expect(payPage.result).toContainText("Reason:");

    await adminOrders.open();
    await expect(adminOrders.row(reference)).toHaveAttribute("data-status", "failed");
    await expect(adminOrders.row(reference)).toContainText("Payment failed");
    // The reminder arrives; an invoice must not.
    await mailpit.waitFor(`to:"${email}" subject:"didn't go through"`);
    expect(await mailpit.search(`to:"${email}" subject:"Tax invoice"`)).toHaveLength(0);
  });

  test("B4-04 after a failure, a second attempt can pay and both attempts are kept", async ({ adminOrders, payPage }) => {
    const { reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-retry") });
    await adminOrders.openPayPage(reference);
    await payPage.payWithMock("card", "failure");
    await payPage.expectResult("failed");
    await adminOrders.openPayPage(reference);
    await payPage.payWithMock("upiIntent", "success");
    await payPage.expectResult("paid");
    await adminOrders.open();
    await expect(adminOrders.row(reference)).toContainText("2 attempts");
  });

  test("B4-09 a paid order can be refunded and shows as refunded", async ({ adminOrders, payPage }) => {
    const { reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-refund") });
    await adminOrders.openPayPage(reference);
    await payPage.payWithMock("netbanking", "success");
    await adminOrders.refund(reference);
    await expect(adminOrders.row(reference)).toHaveAttribute("data-status", "refunded");
    await expect(adminOrders.row(reference)).toContainText("Refunded");
  });

  test("B4-21 payment offers UPI first, then cards and net banking, and no wallets", async ({ adminOrders, payPage, page }) => {
    const { reference } = await adminOrders.createTestOrder({ email: sample.email("qa2-methods") });
    await adminOrders.openPayPage(reference);
    await expect(page.getByText("UPI, cards and net banking.")).toBeVisible();
    await payPage.payButton.click();
    const labels = (await payPage.methods().evaluateAll((radios) =>
      radios.map((r) => (r.closest("label")?.textContent ?? r.getAttribute("aria-label") ?? "").trim()),
    )) as string[];
    expect(labels).toEqual(Object.values(MOCK_METHODS).map((m) => m.label));
    await expect(payPage.mock).not.toContainText(/wallet|paytm|phonepe wallet|amazon pay/i);
  });
});
