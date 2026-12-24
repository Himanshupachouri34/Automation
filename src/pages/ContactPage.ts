import type { Locator, Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/** Contact page (task 4.2): /{locale}/contact */
export class ContactPage extends BasePage {
  protected path = "contact";
  constructor(page: Page) {
    super(page);
  }
}

/**
 * Business details as a list of fields (task 4.2), in a footer or on the
 * contact page. `scope` is the footer, or the contact page's main.
 */
export class BusinessDetails {
  constructor(readonly scope: Locator) {}

  /** One group, such as "contact", "business" or "grievance". */
  group(name: "contact" | "business" | "grievance"): Locator {
    return this.scope.getByTestId(`business-details-${name}`);
  }

  /** The value shown for a field, such as "fssaiLicence". */
  value(field: string): Locator {
    return this.scope.locator(`[data-field="${field}"] dd`);
  }

  label(field: string): Locator {
    return this.scope.locator(`[data-field="${field}"] dt`);
  }
}
