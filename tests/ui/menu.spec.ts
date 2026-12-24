import { expect, test } from "../../src/fixtures";
import { waitsOnTask } from "../../src/support/pending";

// Task 1.4: menu and collections. Shop all, Hing, Blends, Combos, Lab
// reports, Our story. Acceptance: every menu item opens a working page on
// mobile; Our story can be a placeholder page.
// Written from the plan: the menu isn't in the app yet, so these are skipped.

const MENU = ["Shop all", "Hing", "Blends", "Combos", "Lab reports", "Our story"];

test.describe("1.4 Menu and collections", () => {
  test.beforeEach(() => waitsOnTask("1.4", "menu not built yet"));

  for (const item of MENU) {
    test(`"${item}" in the menu opens a working page on a phone`, async ({ page, homePage }) => {
      await homePage.open("en");
      await homePage.header.getByRole("button", { name: /menu/i }).click();
      const link = page.getByRole("navigation").getByRole("link", { name: item, exact: true });
      await expect(link).toBeVisible();
      const [response] = await Promise.all([page.waitForResponse((r) => r.request().isNavigationRequest()), link.click()]);
      expect(response.status()).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await homePage.expectNoHorizontalScroll();
    });
  }

  test("menu links are big enough to tap (48 px)", async ({ page, homePage }) => {
    await homePage.open("en");
    await homePage.header.getByRole("button", { name: /menu/i }).click();
    for (const item of MENU) {
      const box = await page.getByRole("navigation").getByRole("link", { name: item, exact: true }).boundingBox();
      expect(box?.height ?? 0, item).toBeGreaterThanOrEqual(48);
    }
  });

  test("Hing collection lists only hing products", async ({ page }) => {
    await page.goto("/en/collections/hing");
    await expect(page.getByRole("link", { name: /Hing \(Asafoetida\)/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Haldi/ })).toHaveCount(0);
  });
});
