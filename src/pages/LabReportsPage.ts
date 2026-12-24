import { expect, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Lab reports list and batch-number box (task 3.4): /{locale}/lab-reports */
export class LabReportsPage extends BasePage {
  protected path = "lab-reports";

  readonly lookupBox: Locator;
  readonly codeInput: Locator;
  readonly openReport: Locator;
  readonly invalidCodeAlert: Locator;
  readonly allProductsLink: Locator;

  constructor(page: Page) {
    super(page);
    this.lookupBox = page.getByRole("search");
    this.codeInput = this.lookupBox.locator('input[name="code"]');
    this.openReport = this.lookupBox.getByRole("button");
    this.invalidCodeAlert = this.main.locator('[role="alert"]');
    this.allProductsLink = this.main.getByRole("link", { name: /all products|सभी उत्पाद/ });
  }

  async openForProduct(slug: string, locale: "en" | "hi" = "en"): Promise<this> {
    await this.page.goto(`/${locale}/lab-reports?product=${encodeURIComponent(slug)}`);
    return this;
  }

  /** A product's group of batches, by its English (or Hindi) name. */
  productGroup(name: string | RegExp): Locator {
    return this.main.locator("section").filter({ has: this.page.getByRole("heading", { level: 2, name }) });
  }

  /** Batch codes in the order the page lists them, optionally in one product group. */
  async listedCodes(group?: Locator): Promise<string[]> {
    // The list streams in with the batch-number box; wait for it first.
    await expect(this.lookupBox).toBeVisible();
    const scope = group ?? this.main;
    return scope
      .locator('ul a[href*="/batch/"]')
      .evaluateAll((els) => els.map((el) => el.querySelector("span")?.textContent?.trim() ?? ""));
  }

  async lookUp(code: string): Promise<void> {
    await this.codeInput.fill(code);
    await this.openReport.click();
    await expect(this.page).not.toHaveURL(/\/batch\?code=/);
  }
}
