import { expect, test } from "../../src/fixtures";
import { DETAIL_GROUPS, DUMMY_WHATSAPP_DIGITS, PAGES_WITH_FOOTER, SEED_BUSINESS_DETAILS } from "../../src/data/business";
import { BusinessDetails } from "../../src/pages";

// Task 4.2: footer and contact page. Legal name, addresses, FSSAI logo and
// licence, phone, WhatsApp, email, hours, grievance officer. Acceptance:
// every field shows in every footer and on the contact page. All values are
// SAMPLE data (dummy defaults); WhatsApp uses the dummy number +91 00000 00000
// and nothing is ever sent through it.

const FIELDS = Object.values(DETAIL_GROUPS).flatMap((group) => Object.keys(group));

test.describe("4.2 Footer", () => {
  for (const path of PAGES_WITH_FOOTER) {
    test(`${path}: footer shows every business detail, filled in`, async ({ page, site }) => {
      await page.goto(path);
      const details = site.footerDetails;
      for (const field of FIELDS) {
        await expect(details.value(field), field).toBeVisible();
        await expect(details.value(field), field).not.toHaveText(/Not set yet|अभी तय नहीं/);
      }
      await expect(site.footer.getByTestId("fssai-logo-placeholder")).toBeVisible();
    });
  }

  test("footer sections and labels, in order", async ({ page, site }) => {
    await page.goto("/en");
    for (const [title, fields] of Object.entries(DETAIL_GROUPS)) {
      const section = site.footerSection(title);
      await expect(section, title).toBeVisible();
      const details = new BusinessDetails(section);
      for (const [field, label] of Object.entries(fields)) await expect(details.label(field)).toHaveText(label);
    }
  });

  test("footer values are the SAMPLE seed values", async ({ page, site }) => {
    await page.goto("/en");
    for (const [field, value] of Object.entries(SEED_BUSINESS_DETAILS)) {
      await expect(site.footerDetails.value(field), field).toContainText(value);
    }
  });

  test("each detail group carries a Sample tag", async ({ page, site }) => {
    await page.goto("/en");
    for (const group of ["contact", "business", "grievance"] as const) {
      await expect(site.footerDetails.group(group).locator("[data-sample-tag], .sample-tag, :text('Sample')").first()).toBeVisible();
    }
  });

  test("sample phone numbers and emails are text, never tel: or mailto: links", async ({ page, site }) => {
    await page.goto("/en");
    await expect(site.footer.locator('a[href^="tel:"]')).toHaveCount(0);
    await expect(site.footer.locator('a[href^="mailto:"]')).toHaveCount(0);
  });

  test("All contact details opens the contact page and keeps the language", async ({ page, site }) => {
    await page.goto("/hi");
    const link = site.footer.locator('a[href="/hi/contact"]');
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(48);
    await link.click();
    await expect(page).toHaveURL(/\/hi\/contact$/);
  });

  test("Hindi footer shows Hindi labels", async ({ page, site }) => {
    await page.goto("/hi");
    await expect(site.footer.locator("section h2").first()).toContainText(/[\u0900-\u097F]/);
  });

  test("a missing detail shows Not set yet instead of disappearing", { tag: "@db-reset" }, async ({ freshDb, page, site }) => {
    freshDb.sql(`DELETE FROM "SiteSetting" WHERE key = 'supportHours'`);
    await page.goto("/en");
    await expect(site.footerDetails.value("hours")).toHaveText("Not set yet");
    await page.goto("/en/contact");
    await expect(site.page.locator("main [data-field=\"hours\"] dd")).toHaveText("Not set yet");
  });
});

test.describe("4.2 Contact page", () => {
  test("shows the same three groups and every field, with a heading each", async ({ page, contactPage }) => {
    await contactPage.open("en");
    await expect(contactPage.heading).toHaveText("Contact us");
    for (const title of Object.keys(DETAIL_GROUPS)) {
      await expect(contactPage.main.getByRole("heading", { level: 2, name: title })).toBeVisible();
    }
    const details = new BusinessDetails(page.locator("main"));
    for (const field of FIELDS) await expect(details.value(field), field).not.toHaveText(/Not set yet/);
    await expect(contactPage.main).toContainText("grievance officer");
  });

  test("shows exactly what the footer shows", async ({ page }) => {
    await page.goto("/en/contact");
    const main = new BusinessDetails(page.locator("main"));
    const footer = new BusinessDetails(page.locator("footer"));
    for (const field of FIELDS) {
      await expect(main.value(field)).toBeVisible();
      expect(await main.value(field).innerText(), field).toBe(await footer.value(field).innerText());
    }
  });

  test("fits a 360 px phone screen", async ({ contactPage }) => {
    await contactPage.open("en");
    await contactPage.expectNoHorizontalScroll();
  });

  test("Hindi contact page", async ({ contactPage }) => {
    await contactPage.open("hi");
    await contactPage.expectLanguage("hi");
    await expect(contactPage.heading).toContainText(/[\u0900-\u097F]/);
  });

  test("browser tab title names the page", async ({ page }) => {
    await page.goto("/en/contact");
    await expect(page).toHaveTitle(/^Contact us \|/);
  });
});

test.describe("4.2 and 5.1 WhatsApp (dummy number)", () => {
  test("the footer shows the dummy WhatsApp number +91 00000 00000", async ({ page, site }) => {
    await page.goto("/en");
    const shown = (await site.footerDetails.value("whatsapp").innerText()).replace(/\D/g, "");
    expect(shown).toBe(DUMMY_WHATSAPP_DIGITS);
  });

  test("the footer's Chat on WhatsApp opens the local sample page, never wa.me", async ({ page, site }) => {
    await page.goto("/en");
    const link = site.footerDetails.value("whatsapp").getByRole("link", { name: "Chat on WhatsApp" });
    await expect(link).toHaveAttribute("href", /^\/en\/sample-whatsapp/);
    await expect(site.footer.locator('a[href*="wa.me"]')).toHaveCount(0);
  });

  for (const path of PAGES_WITH_FOOTER) {
    test(`${path}: the WhatsApp button shows and points at the sample page`, async ({ page, site }) => {
      await page.goto(path);
      await expect(site.whatsappButton).toBeVisible();
      await expect(site.whatsappButton).toHaveAttribute("data-sample", "true");
      await expect(site.whatsappButton).toHaveAttribute("href", /^\/(en|hi)\/sample-whatsapp/);
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    });
  }

  test("the WhatsApp button is big enough to tap and stays on screen", async ({ page, site }) => {
    await page.goto("/en/contact");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(site.whatsappButton).toBeInViewport();
    expect((await site.whatsappButton.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(48);
  });

  test("tapping it shows the message it would send, naming the page, and sends nothing", async ({ page, site }) => {
    await page.goto("/en/contact");
    await site.whatsappButton.click();
    await expect(page).toHaveURL(/\/en\/sample-whatsapp\?text=/);
    await expect(page.getByTestId("sample-whatsapp-message")).toContainText("Contact us");
    await expect(page.getByTestId("sample-whatsapp-message")).toContainText("/en/contact");
  });
});
