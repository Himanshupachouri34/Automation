import { expect, type Locator, type Page } from "@playwright/test";

export type Locale = "en" | "hi";

/**
 * Shared parts of every shop page. Each page object extends this and adds
 * its own locators and actions. Prefer role and label locators (what a
 * customer sees) over CSS classes.
 */
export abstract class BasePage {
  /** Path after the language prefix, such as "" for home or "products/haldi". */
  protected abstract readonly path: string;

  readonly header: Locator;
  readonly footer: Locator;
  readonly main: Locator;
  readonly heading: Locator;

  constructor(readonly page: Page) {
    this.header = page.locator("header").first();
    this.footer = page.locator("footer").first();
    this.main = page.locator("main").first();
    this.heading = page.getByRole("heading", { level: 1 });
  }

  /** Opens the page in a language, for example /en/... or /hi/... */
  async open(locale: Locale = "en"): Promise<this> {
    const suffix = this.path ? `/${this.path.replace(/^\//, "")}` : "";
    await this.page.goto(`/${locale}${suffix}`);
    return this;
  }

  async expectLanguage(locale: Locale): Promise<void> {
    await expect(this.page.locator("html")).toHaveAttribute("lang", locale);
  }

  /** Fails if the page scrolls sideways on a phone (a common mobile bug). */
  async expectNoHorizontalScroll(): Promise<void> {
    const overflow = await this.page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, "page is wider than the phone screen").toBeLessThanOrEqual(1);
  }
}
