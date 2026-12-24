import type { Locator, Page } from "@playwright/test";
import { BusinessDetails } from "./ContactPage";

/** Parts on every shop page: header, language switch, footer and the WhatsApp button. */
export class SiteChrome {
  readonly header: Locator;
  readonly footer: Locator;
  readonly languageSwitch: Locator;
  readonly footerDetails: BusinessDetails;
  readonly whatsappButton: Locator;

  constructor(readonly page: Page) {
    this.header = page.locator("header").first();
    this.footer = page.locator("footer").first();
    this.languageSwitch = this.header.locator("a[hreflang]");
    this.footerDetails = new BusinessDetails(this.footer);
    // The floating button (task 5.1), outside the footer.
    this.whatsappButton = page.getByTestId("whatsapp-button");
  }

  /** A footer section by its heading, such as "Contact us". */
  footerSection(title: string): Locator {
    return this.footer.locator("section").filter({ has: this.page.getByRole("heading", { level: 2, name: title }) });
  }
}
