import { expect, type Locator, type Page } from "@playwright/test";
import { parseInr } from "../support/money";

/** The mock gateway's payment methods, as the mock checkout labels them. */
export const MOCK_METHODS = {
  upiIntent: { label: "UPI app on this phone", listed: "UPI app" },
  upiQr: { label: "UPI QR code", listed: "UPI QR" },
  card: { label: "Debit or credit card", listed: "Card" },
  netbanking: { label: "Net banking", listed: "Net banking" },
} as const;
export type MockMethod = keyof typeof MOCK_METHODS;

/**
 * Pay page and the mock checkout (task 2.3): /{locale}/pay/{orderId}, then
 * /{locale}/pay/{orderId}/result. UI tests always use the mock gateway
 * (PAYMENT_PROVIDER="mock"), so no Razorpay keys are needed.
 */
export class PayPage {
  readonly payButton: Locator;
  readonly mock: Locator;
  readonly result: Locator;

  constructor(readonly page: Page) {
    this.payButton = page.getByRole("button", { name: /^Pay ₹/ });
    this.mock = page.getByTestId("mock-checkout");
    this.result = page.getByTestId("pay-result");
  }

  async amountPaise(): Promise<number> {
    return parseInr(await this.payButton.innerText());
  }

  /** Every method the mock checkout offers, in order. */
  methods(): Locator {
    return this.mock.getByRole("radio");
  }

  /** Pays on the page that is open now, with the mock's success or failure. */
  async payWithMock(method: MockMethod, outcome: "success" | "failure"): Promise<void> {
    await this.payButton.click();
    await this.mock.getByRole("radio", { name: MOCK_METHODS[method].label }).check();
    await this.mock
      .getByRole("button", { name: outcome === "success" ? "Pay (test success)" : "Fail (test failure)" })
      .click();
    await expect(this.page).toHaveURL(/\/result$/);
  }

  async expectResult(status: "paid" | "failed" | "pending" | "refunded"): Promise<void> {
    await expect(this.result).toHaveAttribute("data-status", status);
  }
}
