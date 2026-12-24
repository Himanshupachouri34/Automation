import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

export class HomePage extends BasePage {
  protected readonly path = "";
  readonly dummyNotice: Locator;

  constructor(page: Page) {
    super(page);
    this.dummyNotice = page.getByRole("note");
  }
}
