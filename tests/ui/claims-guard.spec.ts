import { expect, test } from "../../src/fixtures";
import { waitsOnTask } from "../../src/support/pending";

// Task 1.3: claims guard. Blocks "organic", "Jaivik", health claims and the
// "Hathras Hing" GI name unless an admin records the certificate or
// authorised-user status. Acceptance: a test product containing a blocked
// word can't be saved; badges are factual only.
// Written from the plan: 1.3 isn't in the app yet, so these are skipped.

const BLOCKED = [
  { field: "nameEn", value: "SAMPLE-Organic Haldi" },
  { field: "shortDescriptionEn", value: "SAMPLE-100% organic turmeric" },
  { field: "shortDescriptionHi", value: "SAMPLE-जैविक हल्दी" },
  { field: "shortDescriptionEn", value: "SAMPLE-Jaivik turmeric" },
  { field: "nameEn", value: "SAMPLE-Hathras Hing" },
  { field: "shortDescriptionEn", value: "SAMPLE-Boosts immunity and cures colds" },
];

test.describe("1.3 Claims guard", () => {
  test.beforeEach(() => waitsOnTask("1.3", "claims guard not built yet"));

  for (const { field, value } of BLOCKED) {
    test(
      `admin refuses "${value}" in ${field}`,
      { tag: "@db-reset" },
      async ({ freshDb, adminPage }) => {
        void freshDb;
        await adminPage.openProduct(/Haldi \(Turmeric\)/);
        await adminPage.fillProductField(field, value);
        await adminPage.saveProduct();
        await expect(adminPage.error).toBeVisible();
        await adminPage.openProduct(/Haldi/);
        await expect(adminPage.productForm.locator(`[name="${field}"]`)).not.toHaveValue(value);
      },
    );
  }

  test("seeded product pages show none of the blocked words", async ({ productPage }) => {
    for (const slug of ["sample-hing", "sample-haldi", "sample-garam-masala"]) {
      await productPage.openProduct(slug);
      await expect(productPage.main).not.toContainText(/organic|jaivik|जैविक|hathras hing|cures|immunity/i);
    }
  });
});
