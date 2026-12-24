import { expect, test } from "../../src/fixtures";

test.describe("Smoke: shop opens on a phone", () => {
  test("home page opens in English and fits a 360 px screen", async ({ page, homePage }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en$/);
    await homePage.expectLanguage("en");
    await expect(homePage.heading).toContainText("SAMPLE");
    await expect(homePage.dummyNotice).toBeVisible();
    await homePage.expectNoHorizontalScroll();
  });

  test("Hindi home page opens at /hi with Devanagari text", async ({ homePage }) => {
    await homePage.open("hi");
    await homePage.expectLanguage("hi");
    await expect(homePage.heading).toContainText(/[\u0900-\u097F]/);
  });
});
