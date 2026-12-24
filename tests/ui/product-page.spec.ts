import { expect, test } from "../../src/fixtures";
import { SEED_PRODUCTS, SEED_SINGLE_PRODUCTS, seedProduct } from "../../src/data/catalogue";
import { expectedPer100gPaise, parseInr } from "../../src/support/money";

// Task 1.1: product page template. Plan acceptance: all 8 products render
// from data with no hard-coded price; price per 100 g = price ÷ grams × 100,
// rounded to the rupee, and updates with the pack size.

test.describe("1.1 Product page", () => {
  test("the seed has the 8 products the plan asks for", () => {
    expect(SEED_SINGLE_PRODUCTS).toHaveLength(8);
  });

  for (const product of SEED_PRODUCTS) {
    test(`${product.slug}: page shows name, packs, price block, Add to cart and sections`, async ({ productPage }) => {
      await productPage.openProduct(product.slug);
      await expect(productPage.heading).toContainText(product.nameEn);
      // The other language's name sits under the title (6.3: "Haldi (Turmeric)" with "हल्दी").
      await expect(productPage.otherLanguageName).toContainText(product.nameHi);
      await expect(productPage.packOptions).toHaveCount(product.grams.length);
      for (const grams of product.grams) await expect(productPage.pack(grams)).toBeVisible();
      await expect(productPage.price).toContainText("₹");
      await expect(productPage.priceBlock).toContainText("incl. of all taxes");
      await expect(productPage.per100g).toContainText("per 100 g");
      await expect(productPage.addToCart).toHaveText("Add to cart");
      await expect(productPage.section("How to use")).toBeVisible();
      await expect(productPage.section("Where it comes from")).toBeVisible();
      await expect(productPage.section("Label photo")).toBeVisible();
      await expect(productPage.labReportLink).toHaveText("See this batch's lab report");
      await productPage.expectNoHorizontalScroll();
    });

    test(`${product.slug}: price per 100 g follows the rule for every pack size`, async ({ productPage }) => {
      await productPage.openProduct(product.slug);
      for (const grams of product.grams) {
        await productPage.selectPack(grams);
        const price = await productPage.pricePaise();
        await expect
          .poll(() => productPage.per100gPaise(), { message: `${grams} g pack` })
          .toBe(expectedPer100gPaise(price, grams));
        // Rounded to the rupee: no paise left over.
        expect((await productPage.per100gPaise()) % 100).toBe(0);
      }
    });

    test(`${product.slug}: price is never above the MRP, and a saving shows when it is lower`, async ({ productPage }) => {
      await productPage.openProduct(product.slug);
      for (const grams of product.grams) {
        await productPage.selectPack(grams);
        const price = await productPage.pricePaise();
        const mrp = await productPage.mrpPaise();
        expect(price, `${grams} g`).toBeLessThanOrEqual(mrp);
        const priceText = await productPage.priceBlock.innerText();
        if (price < mrp) {
          expect(priceText).toContain("You save");
          const saving = parseInr(priceText.slice(priceText.indexOf("You save")));
          expect(saving).toBe(mrp - price);
        } else {
          expect(priceText).not.toContain("You save");
        }
      }
    });
  }

  test("changing the pack size updates price, MRP and price per 100 g", async ({ productPage }) => {
    const haldi = seedProduct("sample-haldi");
    await productPage.openProduct(haldi.slug);
    const seen = new Set<number>();
    for (const grams of haldi.grams) {
      await productPage.selectPack(grams);
      seen.add(await productPage.pricePaise());
    }
    // Each pack size has its own price, so the block really changed.
    expect(seen.size).toBe(haldi.grams.length);
  });

  test("the first pack in stock is selected when the page opens", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi");
    await expect(productPage.packOptions.first()).toBeChecked();
  });

  test("Add to cart stays on screen while scrolling on a phone", async ({ page, productPage }) => {
    await productPage.openProduct("sample-haldi");
    // Down past the price block, to the label details and the end of the page.
    for (const y of [400, 900, 5000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await expect(productPage.addToCart, `after scrolling to ${y}px`).toBeInViewport();
    }
    const box = await productPage.addToCart.boundingBox();
    expect(box?.height ?? 0, "tap target at least 48 px").toBeGreaterThanOrEqual(48);
  });

  test("pack-size options are big enough to tap (48 px)", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi");
    const labels = productPage.packSizeGroup.locator("label");
    for (let i = 0; i < (await labels.count()); i++) {
      const box = await labels.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(48);
    }
  });

  test("the lab report link opens the lab reports list for this product", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi");
    const href = await productPage.labReportLink.getAttribute("href");
    expect(href).toMatch(/^\/en\/lab-reports\?product=sample-haldi$/);
  });

  test("sample values carry a visible Sample tag", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi");
    await expect(productPage.sampleTags.first()).toBeVisible();
    await expect(productPage.heading.locator("[data-sample-tag]")).toBeVisible();
    await expect(productPage.priceBlock.locator("[data-sample-tag]")).toBeVisible();
  });

  test("the browser tab title names the product without the SAMPLE- prefix", async ({ page, productPage }) => {
    await productPage.openProduct("sample-haldi");
    await expect(page).toHaveTitle(/^Haldi \(Turmeric\) \|/);
  });

  test("an unknown product shows a not-found page that search engines skip", async ({ page }) => {
    await page.goto("/en/products/SAMPLE-not-a-product");
    await expect(page.getByText(/could not be found/i).first()).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });

  test("Hindi product page shows Hindi text and the English name beside it", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi", "hi");
    await productPage.expectLanguage("hi");
    await expect(productPage.heading).toContainText("हल्दी");
    await expect(productPage.otherLanguageName).toContainText("Haldi (Turmeric)");
    await expect(productPage.otherLanguageName).toHaveAttribute("lang", "en");
    await expect(productPage.priceBlock).toContainText("सभी करों सहित");
    await expect(productPage.per100g).toContainText("प्रति 100 ग्राम");
    await expect(productPage.addToCart).toHaveText("कार्ट में डालें");
  });
});

test.describe("1.1 Product page: data comes from admin", () => {
  test(
    "a price changed in admin shows on the product page (no hard-coded price)",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage, productPage }) => {
      void freshDb;
      await adminPage.openProduct(/Haldi \(Turmeric\)/);
      // 100 g pack: sample price 77.00, MRP stays 79.00, so a saving of ₹2.00 shows.
      await adminPage.savePack("SAMPLE-HALDI-100", { price: "77.00", mrp: "79.00" });
      await expect(adminPage.saved).toBeVisible();

      await productPage.openProduct("sample-haldi");
      await productPage.selectPack(100);
      await expect(productPage.price).toContainText("₹77.00");
      await expect(productPage.per100g).toContainText("₹77.00 per 100 g");
      await expect(productPage.priceBlock).toContainText("You save ₹2.00");
    },
  );

  test(
    "a sold-out pack can't be picked, and Add to cart says Sold out when all are sold out",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage, productPage }) => {
      void freshDb;
      await adminPage.openProduct(/Haldi \(Turmeric\)/);
      await adminPage.savePack("SAMPLE-HALDI-100", { stock: "0" });

      await productPage.openProduct("sample-haldi");
      await expect(productPage.pack(100).getByRole("radio")).toBeDisabled();
      // The first pack still in stock (200 g) is picked instead.
      await expect(productPage.pack(200).getByRole("radio")).toBeChecked();
      await expect(productPage.addToCart).toBeEnabled();

      await adminPage.openProduct(/Haldi \(Turmeric\)/);
      await adminPage.savePack("SAMPLE-HALDI-200", { stock: "0" });
      await adminPage.savePack("SAMPLE-HALDI-500", { stock: "0" });
      await productPage.openProduct("sample-haldi");
      await expect(productPage.addToCart).toHaveText("Sold out");
      await expect(productPage.addToCart).toBeDisabled();
    },
  );

  test(
    "admin refuses a price above the MRP",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage }) => {
      void freshDb;
      await adminPage.openProduct(/Haldi \(Turmeric\)/);
      await adminPage.savePack("SAMPLE-HALDI-100", { price: "99.00", mrp: "79.00" });
      await expect(adminPage.error).toContainText("Price can't be more than the MRP");
    },
  );

  test(
    "a product set to Draft in admin disappears from the shop",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage, page }) => {
      void freshDb;
      await adminPage.openProduct(/Jeera \(Cumin\)/);
      await adminPage.productForm.locator('select[name="status"]').selectOption("DRAFT");
      await adminPage.saveProduct();
      await expect(adminPage.saved).toBeVisible();
      await page.goto("/en/products/sample-jeera");
      await expect(page.getByText(/could not be found/i).first()).toBeVisible();
    },
  );
});
