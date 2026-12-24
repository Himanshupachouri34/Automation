import { expect, test } from "../../src/fixtures";
import { waitsOnTask } from "../../src/support/pending";

// Task 1.4: menu and collections. Shop all, Hing, Blends, Combos, Lab
// reports, Our story. Acceptance: every menu item opens a working page on
// mobile; Our story can be a placeholder page. Routes follow the app's menu
// PR (#35): /shop, /shop/hing, /shop/blends, /shop/combos, /lab-reports,
// /our-story. The menu is a dialog opened from the header's "Open menu" button.

const MENU: Array<{ name: string; path: string; waitsOn?: string }> = [
  { name: "Shop all", path: "/shop" },
  { name: "Hing", path: "/shop/hing" },
  { name: "Blends", path: "/shop/blends" },
  { name: "Combos", path: "/shop/combos" },
  { name: "Lab reports", path: "/lab-reports", waitsOn: "3.4" },
  { name: "Our story", path: "/our-story" },
];

test.describe("1.4 Menu and collections", () => {
  test.beforeEach(() => waitsOnTask("1.4", "menu is in app PR #35, not merged yet"));

  test("the menu lists the six items in order, each 48 px tall", async ({ page, homePage }) => {
    await homePage.open("en");
    await page.getByRole("button", { name: "Open menu" }).click();
    const links = page.getByRole("dialog").getByRole("navigation").getByRole("link");
    await expect(links).toHaveText(MENU.map((m) => m.name));
    for (const [i, item] of MENU.entries()) {
      await expect(links.nth(i)).toHaveAttribute("href", `/en${item.path}`);
      expect((await links.nth(i).boundingBox())?.height ?? 0, item.name).toBeGreaterThanOrEqual(48);
    }
  });

  for (const item of MENU) {
    test(`"${item.name}" in the menu opens a working page on a phone`, async ({ page, homePage }) => {
      if (item.waitsOn) waitsOnTask(item.waitsOn, `${item.path} comes with task ${item.waitsOn}`);
      await homePage.open("en");
      await page.getByRole("button", { name: "Open menu" }).click();
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.request().isNavigationRequest() || r.url().includes(item.path)),
        page.getByRole("dialog").getByRole("link", { name: item.name, exact: true }).click(),
      ]);
      expect(response.status()).toBeLessThan(400);
      await expect(page).toHaveURL(new RegExp(`/en${item.path}$`));
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await homePage.expectNoHorizontalScroll();
    });
  }

  test("Escape closes the menu, and the button says whether it is open", async ({ page, homePage }) => {
    await homePage.open("en");
    const button = page.getByRole("button", { name: "Open menu" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await button.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });

  test("the Hindi menu opens Hindi pages", async ({ page, homePage }) => {
    await homePage.open("hi");
    await page.getByRole("button", { name: "मेन्यू खोलें" }).click();
    const links = page.getByRole("dialog").getByRole("navigation").getByRole("link");
    await expect(links).toHaveCount(MENU.length);
    for (const [i, item] of MENU.entries()) await expect(links.nth(i)).toHaveAttribute("href", `/hi${item.path}`);
  });

  test("placeholder collection and story pages are kept out of search results", async ({ page }) => {
    for (const path of ["/en/shop/hing", "/en/our-story"]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    }
  });

  test("an unknown collection is not found", async ({ page }) => {
    await page.goto("/en/shop/SAMPLE-nope");
    await expect(page.getByText(/could not be found/i).first()).toBeVisible();
  });

  test("Hing collection lists only hing products", async ({ page }) => {
    waitsOnTask("F3", "collection pages show an empty state until the catalogue is wired in");
    await page.goto("/en/shop/hing");
    await expect(page.getByRole("link", { name: /Hing \(Asafoetida\)/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Haldi/ })).toHaveCount(0);
  });
});
