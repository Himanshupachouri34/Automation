import { expect, type Locator, type Page } from "@playwright/test";
import { parseInr } from "../support/money";
import { BasePage } from "./BasePage";

/** Product page (tasks 1.1 and 1.2): /{locale}/products/{slug} */
export class ProductPage extends BasePage {
  protected path: string;

  readonly otherLanguageName: Locator;
  readonly packSizeGroup: Locator;
  readonly packOptions: Locator;
  readonly price: Locator;
  readonly mrp: Locator;
  readonly priceBlock: Locator;
  readonly per100g: Locator;
  readonly addToCart: Locator;
  readonly labelDetails: Locator;
  readonly nutritionTable: Locator;
  readonly labReportLink: Locator;
  readonly sampleTags: Locator;

  constructor(page: Page, slug = "") {
    super(page);
    this.path = `products/${slug}`;
    // The second line under the h1 shows the name in the other language.
    this.otherLanguageName = page.locator("main header p").first();
    this.packSizeGroup = page.getByRole("group").filter({ has: page.getByRole("radio") }).first();
    this.packOptions = this.packSizeGroup.getByRole("radio");
    this.priceBlock = page.getByTestId("price-block");
    this.price = page.getByTestId("price");
    this.mrp = page.getByTestId("mrp");
    this.per100g = page.getByTestId("per-100g");
    // Its name is "Add to cart", or "Sold out" when the pack is out of stock.
    this.addToCart = page.locator("main button").filter({ hasText: /Add to cart|Sold out|कार्ट|स्टॉक/ }).first();
    this.labelDetails = page.locator('section[aria-labelledby="label-details"]');
    this.nutritionTable = this.labelDetails.getByRole("table");
    this.labReportLink = page.locator('main a[href*="lab-reports"]');
    this.sampleTags = page.locator("[data-sample-tag]");
  }

  /** Opens the product page for a slug. */
  async openProduct(slug: string, locale: "en" | "hi" = "en"): Promise<this> {
    this.path = `products/${slug}`;
    return this.open(locale);
  }

  /** The pack-size option for a weight, such as 200 (grams). */
  pack(grams: number): Locator {
    return this.packSizeGroup.locator("label").filter({ hasText: new RegExp(`^\\s*${grams}\\s*(g|ग्राम)\\s*$`) });
  }

  async selectPack(grams: number): Promise<void> {
    await this.pack(grams).click();
    await expect(this.pack(grams).getByRole("radio")).toBeChecked();
  }

  async pricePaise(): Promise<number> {
    return parseInr(await this.price.innerText());
  }

  async mrpPaise(): Promise<number> {
    return parseInr(await this.mrp.innerText());
  }

  async per100gPaise(): Promise<number> {
    return parseInr(await this.per100g.innerText());
  }

  /** The value shown for a label row, such as "Ingredients". */
  labelRow(term: string | RegExp): Locator {
    return this.labelDetails
      .locator("dl > div")
      .filter({ has: this.page.locator("dt", { hasText: term }) })
      .locator("dd");
  }

  section(heading: string | RegExp): Locator {
    return this.main.locator("section").filter({ has: this.page.getByRole("heading", { level: 2, name: heading }) });
  }
}
