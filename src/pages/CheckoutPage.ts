import { expect, type Locator, type Page } from "@playwright/test";
import type { GuestDetails } from "../data/checkout";
import { parseInr } from "../support/money";
import { sample } from "../support/sample";
import { BasePage } from "./BasePage";

/** Field labels on the checkout form (app messages/en.json, Checkout.fields). */
const LABELS: Record<keyof GuestDetails, string> = {
  pincode: "Pincode",
  name: "Full name",
  phone: "Mobile number",
  email: "Email (for your invoice)",
  addressLine1: "House, street and area",
  addressLine2: "Landmark",
  city: "City or town",
  state: "State",
};

/** Guest checkout (tasks 2.4 and 2.7): /{locale}/checkout */
export class CheckoutPage extends BasePage {
  protected path = "checkout";

  readonly pincodeNote: Locator;
  readonly deliveryRange: Locator;
  readonly unserviceable: Locator;
  readonly onlineMethod: Locator;
  readonly codMethod: Locator;
  readonly codReason: Locator;
  readonly summary: Locator;
  readonly total: Locator;
  readonly notice: Locator;
  readonly payButton: Locator;
  readonly privacyNotice: Locator;

  constructor(page: Page) {
    super(page);
    this.deliveryRange = page.getByRole("status").filter({ hasText: "We deliver here" });
    this.unserviceable = page.getByRole("alert").filter({ hasText: "can't deliver to this pincode" });
    this.pincodeNote = this.deliveryRange.or(this.unserviceable);
    this.onlineMethod = page.getByRole("radio", { name: "UPI, card or net banking" });
    this.codMethod = page.getByRole("radio", { name: /^Cash on delivery/ });
    this.codReason = page.getByTestId("cod-unavailable-reason");
    this.summary = page.getByTestId("order-summary");
    this.total = page.getByTestId("order-total");
    this.notice = page.locator("form").getByRole("alert").filter({ hasNotText: "can't deliver to this pincode" });
    this.payButton = page.locator("form").getByRole("button", { name: /^(Pay ₹|Place order, pay ₹)/ });
    this.privacyNotice = page.getByRole("link", { name: /privacy/i }).first();
  }

  field(name: keyof GuestDetails): Locator {
    return this.page.getByLabel(LABELS[name], { exact: false }).first();
  }

  /** Details that pass every check. Every value starts with SAMPLE-. */
  static validDetails(overrides: Partial<GuestDetails> = {}): GuestDetails {
    return {
      pincode: "204101",
      name: sample.name("Buyer"),
      phone: sample.phone(),
      email: sample.email("qa2"),
      addressLine1: "SAMPLE-1 Test Street",
      city: "SAMPLE-Hathras",
      state: "Uttar Pradesh",
      ...overrides,
    };
  }

  async typePincode(code: string): Promise<void> {
    await this.field("pincode").fill(code);
  }

  async fill(details: GuestDetails): Promise<void> {
    await this.typePincode(details.pincode);
    for (const key of Object.keys(LABELS) as (keyof GuestDetails)[]) {
      if (key === "pincode") continue;
      const value = details[key];
      if (value !== undefined) await this.field(key).fill(value);
    }
  }

  /** True when the form marks this field as wrong. */
  async isMarked(name: keyof GuestDetails): Promise<boolean> {
    return (await this.field(name).getAttribute("aria-invalid")) === "true";
  }

  async waitForTotal(): Promise<void> {
    await expect(this.payButton).toBeVisible();
    await expect(this.page.getByText("Working out your total…")).toHaveCount(0);
  }

  async totalPaise(): Promise<number> {
    return parseInr(await this.total.innerText());
  }

  async summaryPaise(label: string): Promise<number | "Free"> {
    const value = this.summary.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
    const text = (await value.innerText()).trim();
    return text === "Free" ? "Free" : parseInr(text);
  }

  async pay(): Promise<void> {
    await this.payButton.click();
  }
}
