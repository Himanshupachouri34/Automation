import { expect, test } from "../../src/fixtures";
import { SEED_PRODUCTS } from "../../src/data/catalogue";
import { allInr } from "../../src/support/money";

// Task 1.2: label details block. It shows name, ingredients, nutrition
// information, veg logo, net quantity, MRP, manufacturer or packer name and
// address, FSSAI logo and licence, and allergen note. A product with any
// required field empty can't be published.

const ROWS = [
  "Product name",
  "Ingredients",
  "Net quantity",
  "MRP (incl. of all taxes)",
  "Manufactured and packed by",
  "FSSAI licence no.",
  "Allergen information",
];
const NUTRIENTS = ["Energy", "Protein", "Carbohydrate", "Total sugars", "Total fat", "Saturated fat", "Sodium"];

test.describe("1.2 Label details", () => {
  for (const product of SEED_PRODUCTS) {
    test(`${product.slug}: every label field is filled in`, async ({ productPage }) => {
      await productPage.openProduct(product.slug);
      const block = productPage.labelDetails;
      await expect(block.getByRole("heading", { name: "Label details" })).toBeVisible();
      for (const term of ROWS) {
        const value = productPage.labelRow(term);
        await expect(value, term).toBeVisible();
        expect((await value.innerText()).replace("SAMPLE", "").trim(), `${term} is empty`).not.toBe("");
      }
      await expect(block.getByRole("img", { name: "Vegetarian" })).toBeVisible();
      await expect(productPage.labelRow("FSSAI licence no.")).toContainText("FSSAI-000");

      const table = productPage.nutritionTable;
      await expect(table.locator("caption")).toHaveText("Nutrition information (per 100 g)");
      for (const nutrient of NUTRIENTS) {
        const row = table.getByRole("row").filter({ has: productPage.page.getByRole("rowheader", { name: nutrient, exact: true }) });
        await expect(row, nutrient).toHaveCount(1);
        expect((await row.getByRole("cell").innerText()).replace("SAMPLE", "").trim(), `${nutrient} empty`).not.toBe("");
      }
    });

    test(`${product.slug}: net quantity and MRP on the label match the pack sizes`, async ({ productPage }) => {
      await productPage.openProduct(product.slug);
      const netQuantity = await productPage.labelRow("Net quantity").innerText();
      for (const grams of product.grams) expect(netQuantity).toContain(`${grams} g`);

      const labelMrps = allInr(await productPage.labelRow("MRP (incl. of all taxes)").innerText());
      expect(labelMrps).toHaveLength(product.grams.length);
      for (const [i, grams] of product.grams.entries()) {
        await productPage.selectPack(grams);
        expect(await productPage.mrpPaise(), `${grams} g MRP`).toBe(labelMrps[i]);
      }
    });
  }

  test("sample label values carry the Sample tag", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi");
    for (const term of ["Ingredients", "Manufactured and packed by", "FSSAI licence no.", "Allergen information"]) {
      await expect(productPage.labelRow(term).locator("[data-sample-tag]").first(), term).toBeVisible();
    }
  });

  test("hing's allergen note names wheat (gluten)", async ({ productPage }) => {
    await productPage.openProduct("sample-hing");
    await expect(productPage.labelRow("Allergen information")).toContainText("wheat");
  });

  test("label details show in Hindi on the Hindi page", async ({ productPage }) => {
    await productPage.openProduct("sample-haldi", "hi");
    await expect(productPage.labelDetails.getByRole("heading", { name: "लेबल की जानकारी" })).toBeVisible();
    await expect(productPage.labelRow("सामग्री")).toContainText("हल्दी");
    await expect(productPage.labelDetails.getByRole("img", { name: "शाकाहारी" })).toBeVisible();
    await expect(productPage.nutritionTable.locator("caption")).toHaveText("पोषण जानकारी (प्रति 100 ग्राम)");
  });
});

test.describe("1.2 Publish rule in admin", () => {
  test(
    "a published product can't be saved with an empty FSSAI licence",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage, productPage }) => {
      void freshDb;
      await adminPage.openProduct(/Haldi \(Turmeric\)/);
      await adminPage.fillProductField("fssaiLicence", "");
      await adminPage.saveProduct();
      await expect(adminPage.error).toContainText("Fill these in before publishing");
      await expect(adminPage.error).toContainText("FSSAI licence number");

      // The shop still shows the product with its licence.
      await productPage.openProduct("sample-haldi");
      await expect(productPage.labelRow("FSSAI licence no.")).toContainText("FSSAI-000");
    },
  );

  test(
    "every required label field blocks publishing when empty",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage }) => {
      void freshDb;
      const required: Array<[string, string]> = [
        ["ingredientsEn", "Ingredients (English)"],
        ["ingredientsHi", "Ingredients (Hindi)"],
        ["nutritionEnergy", "Energy"],
        ["nutritionSodium", "Sodium"],
        ["manufacturerName", "Manufacturer or packer name"],
        ["manufacturerAddress", "Manufacturer or packer address"],
        ["allergenNoteEn", "Allergen note (English)"],
        ["allergenNoteHi", "Allergen note (Hindi)"],
      ];
      for (const [field, label] of required) {
        await adminPage.openProduct(/Dhaniya \(Coriander\)/);
        await adminPage.fillProductField(field, "");
        await adminPage.saveProduct();
        await expect(adminPage.error, field).toContainText(label);
      }
    },
  );

  test(
    "a draft with missing label fields can be saved, and admin lists what is missing",
    { tag: "@db-reset" },
    async ({ freshDb, adminPage }) => {
      void freshDb;
      await adminPage.openProduct(/Chana Masala/);
      await adminPage.productForm.locator('select[name="status"]').selectOption("DRAFT");
      await adminPage.fillProductField("ingredientsEn", "");
      await adminPage.saveProduct();
      await expect(adminPage.saved).toBeVisible();
      await expect(adminPage.page.getByRole("note")).toContainText("Ingredients (English)");
    },
  );
});
