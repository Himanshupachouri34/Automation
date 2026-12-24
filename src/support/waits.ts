import { waitsOnTask } from "./pending";

/**
 * What the cart-to-payment tests (B1 to B5) wait on in the app, so every
 * fixme names the same work. Delete a call when its app PR merges.
 * App branches as read on 24 Dec 2026.
 */
/** Tag for tests that need the app's test-only hooks, run by the second Playwright config against the dev server with E2E_TEST_HOOKS=1 (Tech Lead, 24 Dec). */
export const HOOKS_TAG = "@hooks";

export const waitsOn = {
  /** Cart, checkout and combo stock read the real catalogue. */
  wiring: () =>
    waitsOnTask(
      "2.x wiring",
      "developer-3's catalogue, cart, checkout and combo-stock wiring (app branch p0-2.x-catalogue-stock-wiring) and F3's catalogue (app PR #18)",
    ),
  /** COD at checkout: option, fee line, cap and confirmation code. */
  cod: () =>
    waitsOnTask("2.7", "COD at checkout (app branch p0-2.7-cod, merged into the wiring branch) and the catalogue wiring"),
  /** Orders made by checkout hand over to payment with a cart token. */
  checkoutToPayment: () =>
    waitsOnTask("2.4 to 2.3", "checkout using developer-4's payment handoff with a real cart token (wiring branch)"),
  /** Invoices built from real order lines and the buyer's state. */
  orderLines: () =>
    waitsOnTask(
      "2.5 order lines",
      "invoices from real order lines and the buyer's state: F3 order items (app PR #18) and app branch feature/2.5-invoice-cod-download",
    ),
  /** COD orders invoiced when placed, with COD as payment mode. */
  codInvoice: () =>
    waitsOnTask("2.5 COD invoice", "developer-4's COD invoice at placement (app branch feature/2.5-invoice-cod-download)"),
  /** Download invoice link on the order screen. */
  invoiceDownload: () =>
    waitsOnTask("2.5 download", "Download invoice on the order screen (app branch feature/2.5-invoice-download)"),
  /** Admin sign-in and catalogue screens. */
  adminCatalogue: () => waitsOnTask("F3", "admin sign-in and product screens (app PR #18)"),
  /** Test-only hooks in the app, on only with E2E_TEST_HOOKS=1. */
  e2eHooks: (what: string) =>
    waitsOnTask("E2E hooks", `developer-4's test-only hook: ${what}, on only when the app runs with E2E_TEST_HOOKS=1`),
  /** Runs only in the later real Razorpay test-mode run, with keys in a local .env. */
  realRazorpay: () =>
    waitsOnTask("Real Razorpay run", "needs Razorpay test keys in a local .env; UI runs use the mock gateway"),
};
