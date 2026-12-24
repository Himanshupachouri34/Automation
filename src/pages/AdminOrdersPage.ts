import { expect, type Locator, type Page } from "@playwright/test";
import { env } from "../config/env";
import { sql } from "../support/db";
import { quote } from "../support/shop";

/**
 * Admin order list (task 2.3): /admin/orders. Until F3 (app PR #18) merges,
 * admin pages have no sign-in, so this page object opens them directly; the
 * adminPage fixture signs in once F3 is there.
 */
export class AdminOrdersPage {
  constructor(readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto("/admin/orders");
    await expect(this.page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  }

  row(reference: string): Locator {
    return this.page.locator(`[data-testid="order-row"][data-reference="${reference}"]`);
  }

  /**
   * Creates a test order with the admin form, the way the app's own tests
   * do, and returns its reference (ORD-000123) and id. An empty email makes
   * an order with no email. Tests run in parallel, so the new order is found
   * in the database by its email (or, with no email, by a one-off amount),
   * not by being first in the list.
   */
  async createTestOrder(opts: { rupees?: number; email?: string | null } = {}): Promise<{ reference: string; id: string }> {
    const email = opts.email ?? "";
    // Without an email, a random paise amount tells this order apart.
    const rupees = opts.rupees ?? (email ? undefined : 100 + Math.floor(Math.random() * 90000) / 100);
    await this.open();
    if (rupees !== undefined) await this.page.getByLabel("Amount (₹)").fill(String(rupees));
    await this.page.getByLabel(/Customer email/).fill(email);
    await this.page.getByRole("button", { name: "Create a test order" }).click();
    await expect(this.page.getByRole("button", { name: "Create a test order" })).toBeEnabled();

    const where = email
      ? `"customerEmail" = ${quote(email)}`
      : `coalesce("customerEmail", '') = '' AND "amountPaise" = ${Math.round(rupees! * 100)}`;
    let row = "";
    await expect
      .poll(() => (row = sql(env.appDir, `SELECT id || ' ' || number FROM "Order" WHERE ${where} ORDER BY "createdAt" DESC LIMIT 1`)), {
        message: "the test order didn't appear in the database",
      })
      .not.toBe("");
    const [id, number] = row.split(" ");
    const reference = `ORD-${number.padStart(6, "0")}`;
    await this.open();
    await expect(this.row(reference)).toHaveAttribute("data-status", "pending");
    return { reference, id };
  }

  async openPayPage(reference: string, locale: "en" | "hi" = "en"): Promise<void> {
    await this.open();
    const href = (await this.row(reference).getByRole("link", { name: "Open pay page" }).getAttribute("href"))!;
    await this.page.goto(locale === "en" ? href : href.replace("/en/", `/${locale}/`));
  }

  async refund(reference: string): Promise<void> {
    await this.open();
    this.page.once("dialog", (dialog) => dialog.accept());
    await this.row(reference).getByRole("button", { name: "Refund" }).click();
  }
}
