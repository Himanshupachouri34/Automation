import type { APIRequestContext, APIResponse } from "@playwright/test";

/**
 * Payment routes (task 2.3): /api/payments/start, /api/payments/mock and
 * /api/payments/confirm. The mock route exists only while the app runs with
 * PAYMENT_PROVIDER="mock" (the default, and what these tests use).
 */
export class PaymentsApi {
  constructor(private readonly request: APIRequestContext) {}

  start(orderId: string): Promise<APIResponse> {
    return this.request.post("/api/payments/start", { data: { orderId } });
  }

  mock(providerOrderId: string, method: "upi_intent" | "upi_qr" | "card" | "netbanking", outcome: "success" | "failure"): Promise<APIResponse> {
    return this.request.post("/api/payments/mock", { data: { providerOrderId, method, outcome } });
  }

  confirm(body: {
    orderId: string;
    providerOrderId: string;
    locale?: "en" | "hi";
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  }): Promise<APIResponse> {
    return this.request.post("/api/payments/confirm", { data: body });
  }

  /**
   * Test-only route (developer-4, Tech Lead 24 Dec): settles an order's
   * payment in one call. Exists only when the app runs with E2E_TEST_HOOKS=1.
   */
  testPay(orderId: string, outcome: "success" | "fail" | "abandon"): Promise<APIResponse> {
    return this.request.post("/api/test/pay", { data: { orderId, outcome } });
  }

  /** Starts an attempt, lets the mock settle it, then confirms it. Returns the confirm body. */
  async payOnce(
    orderId: string,
    outcome: "success" | "failure",
    opts: { method?: "upi_intent" | "upi_qr" | "card" | "netbanking"; locale?: "en" | "hi" } = {},
  ): Promise<{ orderStatus: string; paymentStatus: string; reference: string; failureReason: string | null; providerOrderId: string }> {
    const started = await this.start(orderId);
    if (!started.ok()) throw new Error(`start failed: ${started.status()} ${await started.text()}`);
    const { providerOrderId } = (await started.json()) as { providerOrderId: string };
    const mocked = await this.mock(providerOrderId, opts.method ?? "card", outcome);
    if (!mocked.ok()) throw new Error(`mock failed: ${mocked.status()} ${await mocked.text()}`);
    const confirmed = await this.confirm({ orderId, providerOrderId, locale: opts.locale });
    if (!confirmed.ok()) throw new Error(`confirm failed: ${confirmed.status()} ${await confirmed.text()}`);
    return { ...(await confirmed.json()), providerOrderId };
  }
}
