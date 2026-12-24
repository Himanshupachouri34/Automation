import { expect, test } from "../../src/fixtures";
import { READY_BATCHES, SEED_BATCHES } from "../../src/data/batches";

// Task 3.4: lab reports list and batch-number box. Reports listed by product
// and date, newest first; typing a batch code opens its page.

test.describe("3.4 Lab reports list", () => {
  test("lists every ready batch and no draft or failed batch", async ({ labReportsPage }) => {
    await labReportsPage.open("en");
    await expect(labReportsPage.heading).toHaveText("Lab reports");
    const listed = await labReportsPage.listedCodes();
    expect(listed.sort()).toEqual(READY_BATCHES.map((b) => b.code).sort());
    for (const hidden of SEED_BATCHES.filter((b) => b.status !== "READY_TO_SELL")) {
      expect(listed).not.toContain(hidden.code);
    }
  });

  test("groups reports by product, newest batch first", async ({ labReportsPage }) => {
    await labReportsPage.open("en");
    const haldi = labReportsPage.productGroup(/Haldi \(Turmeric\)/);
    await expect(haldi).toBeVisible();
    expect(await labReportsPage.listedCodes(haldi)).toEqual(["SAMPLE-HALDI-2612-01", "SAMPLE-HALDI-2611-01"]);
    await expect(haldi).toContainText("Packed on 4 December 2026");
    expect(await labReportsPage.listedCodes(labReportsPage.productGroup(/Hing \(Asafoetida\)/))).toEqual([
      "SAMPLE-HING-2612-01",
    ]);
  });

  test("each report in the list opens its batch page", async ({ page, labReportsPage }) => {
    await labReportsPage.open("en");
    await labReportsPage.main.getByRole("link", { name: /SAMPLE-HING-2612-01/ }).click();
    await expect(page).toHaveURL(/\/en\/batch\/SAMPLE-HING-2612-01$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lab report for batch SAMPLE-HING-2612-01");
  });

  test("list rows are big enough to tap (48 px)", async ({ labReportsPage }) => {
    await labReportsPage.open("en");
    const links = labReportsPage.main.locator('ul a[href*="/batch/"]');
    for (let i = 0; i < (await links.count()); i++) {
      expect((await links.nth(i).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(48);
    }
    await labReportsPage.expectNoHorizontalScroll();
  });

  test("the product page's link shows only that product's reports", async ({ labReportsPage }) => {
    // Product pages link here with ?product=<slug> (task 1.1).
    await labReportsPage.openForProduct("sample-haldi");
    expect(await labReportsPage.listedCodes()).toEqual(["SAMPLE-HALDI-2612-01", "SAMPLE-HALDI-2611-01"]);
    await expect(labReportsPage.allProductsLink).toHaveAttribute("href", "/en/lab-reports");
  });

  test("a product with no ready batch shows an empty list, not an error", async ({ labReportsPage }) => {
    await labReportsPage.openForProduct("sample-dhaniya");
    await expect(labReportsPage.main).toContainText("No lab reports yet.");
  });

  test("Hindi lab reports page shows Hindi text and product names", async ({ labReportsPage }) => {
    await labReportsPage.open("hi");
    await labReportsPage.expectLanguage("hi");
    await expect(labReportsPage.productGroup(/हल्दी/)).toBeVisible();
    await expect(labReportsPage.heading).toContainText(/[\u0900-\u097F]/);
  });
});

test.describe("3.4 Batch-number box", () => {
  test("typing a batch code opens its page", async ({ page, labReportsPage }) => {
    await labReportsPage.open("en");
    await labReportsPage.lookUp("SAMPLE-HALDI-2612-01");
    await expect(page).toHaveURL(/\/en\/batch\/SAMPLE-HALDI-2612-01$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lab report for batch SAMPLE-HALDI-2612-01");
  });

  test("a code typed in lower case with spaces still opens the batch", async ({ page, labReportsPage }) => {
    await labReportsPage.open("en");
    await labReportsPage.lookUp("  sample-hing-2612-01 ");
    await expect(page).toHaveURL(/\/en\/batch\/SAMPLE-HING-2612-01$/);
  });

  test("a code that breaks the format comes back with a message and the typed text", async ({ page, labReportsPage }) => {
    await labReportsPage.open("en");
    await labReportsPage.lookUp("HALDI 2612");
    await expect(page).toHaveURL(/\/en\/lab-reports\?invalid=/);
    await expect(labReportsPage.invalidCodeAlert).toContainText("“HALDI 2612” isn't a batch code");
    await expect(labReportsPage.codeInput).toHaveValue("HALDI 2612");
  });

  test("an unknown but valid code opens the not-found batch page", async ({ page, labReportsPage }) => {
    await labReportsPage.open("en");
    await labReportsPage.lookUp("SAMPLE-HALDI-1999-99");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find batch SAMPLE-HALDI-1999-99");
  });

  test("the box can't be sent empty", async ({ labReportsPage }) => {
    await labReportsPage.open("en");
    await expect(labReportsPage.codeInput).toHaveAttribute("required", "");
  });

  test("the box works on the Hindi page and keeps Hindi", async ({ page, labReportsPage }) => {
    await labReportsPage.open("hi");
    await labReportsPage.lookUp("SAMPLE-HALDI-2612-01");
    await expect(page).toHaveURL(/\/hi\/batch\/SAMPLE-HALDI-2612-01$/);
  });
});
