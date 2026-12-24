import { expect, test } from "../../src/fixtures";
import { waitsOnTask } from "../../src/support/pending";

// Task 6.3: Hindi and English switch on key pages: home, product, combo,
// cart, checkout, lab reports, policy summaries. Acceptance: the switch at
// the top remembers the choice; product names show both, such as
// "Haldi (Turmeric)"; pages are marked for search engines by language.
// Dummy defaults: English is the default, Hindi text is SAMPLE text.
// The switch itself is in develop (F2); these check it on the key pages
// that exist there now. Product names in both languages are checked in
// product-page.spec.ts (A2).

const KEY_PAGES_NOW = ["", "/contact"];

test.describe("6.3 Language switch", () => {
  test("English is the default: / opens /en", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  for (const path of KEY_PAGES_NOW) {
    test(`/en${path}: the switch opens the same page in Hindi, and back`, async ({ page, site }) => {
      await page.goto(`/en${path}`);
      await expect(site.languageSwitch).toHaveAttribute("hreflang", "hi");
      await expect(site.languageSwitch).toHaveText("हिंदी");
      await expect(site.languageSwitch).toHaveAccessibleName("View this page in हिंदी");
      await site.languageSwitch.click();
      await expect(page).toHaveURL(new RegExp(`/hi${path}$`));
      await expect(page.locator("html")).toHaveAttribute("lang", "hi");

      await expect(site.languageSwitch).toHaveText("English");
      await site.languageSwitch.click();
      await expect(page).toHaveURL(new RegExp(`/en${path}$`));
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  }

  test("the switch is at the top and big enough to tap (48 px)", async ({ page, site }) => {
    await page.goto("/en");
    const box = await site.languageSwitch.boundingBox();
    expect(box?.y ?? 999).toBeLessThan(80);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(48);
  });

  test("the switch remembers the choice: after picking Hindi, / opens Hindi", async ({ page, site }) => {
    await page.goto("/en");
    await site.languageSwitch.click();
    await expect(page).toHaveURL(/\/hi$/);
    await page.goto("/");
    await expect(page).toHaveURL(/\/hi$/);
  });

  test("the choice is remembered in a cookie, not only the address", async ({ page, context, site }) => {
    await page.goto("/en");
    await site.languageSwitch.click();
    await expect(page).toHaveURL(/\/hi$/);
    const cookie = (await context.cookies()).find((c) => c.name === "NEXT_LOCALE");
    expect(cookie?.value).toBe("hi");
  });

  test("the switch on the product page keeps the product", async ({ page }) => {
    waitsOnTask("1.1", "product pages aren't in develop yet");
    await page.goto("/en/products/sample-haldi");
    await page.locator("header a[hreflang]").click();
    await expect(page).toHaveURL(/\/hi\/products\/sample-haldi$/);
  });

  test("the switch on the lab reports page keeps the page", async ({ page }) => {
    waitsOnTask("3.4", "lab reports aren't in develop yet");
    await page.goto("/en/lab-reports");
    await page.locator("header a[hreflang]").click();
    await expect(page).toHaveURL(/\/hi\/lab-reports$/);
  });

  test("cart and checkout switch language", async () => {
    waitsOnTask("2.1 and 2.4", "cart and checkout pages aren't in develop yet");
  });
});

test.describe("6.3 Pages marked by language for search engines", () => {
  for (const path of KEY_PAGES_NOW) {
    test(`/en${path} and /hi${path} name each other as language versions`, async ({ request }) => {
      for (const locale of ["en", "hi"]) {
        const res = await request.get(`/${locale}${path}`, { headers: { Accept: "text/html" } });
        const link = res.headers()["link"] ?? "";
        expect(link, `/${locale}${path}`).toMatch(new RegExp(`/en${path}>; rel="alternate"; hreflang="en"`));
        expect(link).toMatch(new RegExp(`/hi${path}>; rel="alternate"; hreflang="hi"`));
        expect(link).toMatch(/rel="alternate"; hreflang="x-default"/);
        expect(await res.text()).toContain(`<html lang="${locale}"`);
      }
    });
  }

  test("each page also lists its language versions in the HTML head", async ({ page }) => {
    waitsOnTask("6.3", "alternate links in <head> not built yet (only the Link header exists)");
    await page.goto("/en");
    await expect(page.locator('head link[rel="alternate"][hreflang="hi"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
  });
});
