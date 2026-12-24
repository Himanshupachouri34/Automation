import { expect, type Locator, type Page } from "@playwright/test";
import { parseInr } from "../support/money";
import { BasePage, type Locale } from "./BasePage";

/** One line in the cart, as the shop stores it in the browser. */
export type CartLine = { skuId: string; quantity: number };

/** Where the cart keeps its lines (app src/lib/cart/use-cart.ts). */
export const CART_STORAGE_KEY = "masala-cart-v1";

/** Cart page (tasks 2.1, 2.2, 2.6): /{locale}/cart */
export class CartPage extends BasePage {
  protected path = "cart";

  readonly freeShippingBar: Locator;
  readonly freeShippingLabel: Locator;
  readonly freeShippingProgress: Locator;
  readonly summary: Locator;
  readonly total: Locator;
  readonly gstNote: Locator;
  readonly checkout: Locator;
  readonly fixProblems: Locator;
  readonly problems: Locator;
  readonly lines: Locator;
  readonly empty: Locator;

  constructor(page: Page) {
    super(page);
    this.freeShippingBar = page.getByTestId("free-shipping-bar");
    this.freeShippingLabel = this.freeShippingBar.locator("#free-shipping-label");
    this.freeShippingProgress = this.freeShippingBar.getByRole("progressbar");
    this.summary = page.getByTestId("order-summary");
    this.total = page.getByTestId("order-total");
    this.gstNote = page.getByTestId("gst-included");
    this.checkout = page.getByRole("link", { name: "Go to checkout" });
    this.fixProblems = page.getByText("Fix the items marked above to go to checkout.");
    this.problems = this.main.getByRole("alert");
    this.lines = this.main.locator("ul > li");
    this.empty = page.getByText("Your cart is empty.");
  }

  /**
   * Puts lines in the browser's cart before the page loads, the same way
   * the product page's Add to cart does, so a test can start from any cart.
   */
  async seed(lines: CartLine[]): Promise<void> {
    await this.page.addInitScript(
      ([key, value]) => {
        if (!window.sessionStorage.getItem("qa-cart-seeded")) {
          window.localStorage.setItem(key, value);
          window.sessionStorage.setItem("qa-cart-seeded", "1");
        }
      },
      [CART_STORAGE_KEY, JSON.stringify(lines)] as const,
    );
  }

  async openWith(lines: CartLine[], locale: Locale = "en"): Promise<this> {
    await this.seed(lines);
    await this.open(locale);
    await this.waitForTotals();
    return this;
  }

  /** Opens a saved cart from a link such as the reminder email's. */
  async openSaved(token: string, locale: Locale = "en"): Promise<void> {
    await this.page.goto(`/${locale}/cart?cart=${encodeURIComponent(token)}`);
  }

  async waitForTotals(): Promise<void> {
    await expect(this.page.getByText("Working out your total…")).toHaveCount(0);
  }

  /** What the browser's cart holds now. */
  async storedLines(): Promise<CartLine[]> {
    const raw = await this.page.evaluate((key) => window.localStorage.getItem(key), CART_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CartLine[]) : [];
  }

  /** A summary row's amount, by its label ("Items", "Shipping", "Cash on delivery fee"). */
  async summaryPaise(label: string): Promise<number | "Free"> {
    const value = this.summary.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
    const text = (await value.innerText()).trim();
    return text === "Free" ? "Free" : parseInr(text);
  }

  async totalPaise(): Promise<number> {
    return parseInr(await this.total.innerText());
  }

  /** The cart line for a product name, such as "Haldi (Turmeric)". */
  line(productName: string | RegExp): Locator {
    return this.lines.filter({ hasText: productName });
  }

  async increase(productName: string | RegExp): Promise<void> {
    await this.line(productName).getByRole("button", { name: "Add one more" }).click();
    await this.waitForTotals();
  }

  async decrease(productName: string | RegExp): Promise<void> {
    await this.line(productName).getByRole("button", { name: "Remove one" }).click();
    await this.waitForTotals();
  }

  async remove(productName: string | RegExp): Promise<void> {
    await this.line(productName).getByRole("button", { name: "Remove" }).click();
    await this.waitForTotals();
  }
}
