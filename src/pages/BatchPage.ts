import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Public batch page (task 3.3): /{locale}/batch/{code}, opened from the pack's QR code. */
export class BatchPage extends BasePage {
  protected path = "";

  readonly facts: Locator;
  readonly viewReport: Locator;
  readonly downloadReport: Locator;
  readonly summary: Locator;
  readonly whatsappHelp: Locator;
  readonly lookupBox: Locator;

  constructor(page: Page) {
    super(page);
    this.facts = this.main.locator("dl");
    this.viewReport = this.main.locator('a[href^="/api/batches/"]:not([download])');
    this.downloadReport = this.main.locator('a[href^="/api/batches/"][download]');
    this.summary = page.locator('section[aria-labelledby="batch-summary"]');
    this.whatsappHelp = this.main.locator('a[href*="whatsapp"], a[href*="wa.me"]');
    this.lookupBox = page.getByRole("search");
  }

  async openBatch(code: string, locale: "en" | "hi" = "en"): Promise<this> {
    this.path = `batch/${encodeURIComponent(code)}`;
    return this.open(locale);
  }

  /** The value shown beside a label such as "Best before". */
  fact(label: string): Locator {
    return this.facts.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");
  }
}
