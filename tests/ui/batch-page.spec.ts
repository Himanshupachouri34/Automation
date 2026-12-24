import { expect, test } from "../../src/fixtures";
import { READY_BATCHES, SEED_BATCHES, seedBatch } from "../../src/data/batches";
import { waitsOnTask } from "../../src/support/pending";

// Task 3.3: public batch page. Product, origin, dates, the report to view or
// download, and a short summary in Hindi and English. Unknown batch codes
// show a helpful message and the WhatsApp link; a Failed batch's page says
// it isn't on sale. Dummy defaults: best-before shows with SAMPLE dates; the
// WhatsApp button uses the dummy number +91 00000 00000 and nothing is sent.

test.describe("3.3 Batch page", () => {
  for (const batch of READY_BATCHES) {
    test(`${batch.code}: shows product, origin, dates and the report links`, async ({ batchPage }) => {
      await batchPage.openBatch(batch.code);
      await expect(batchPage.heading).toHaveText(`Lab report for batch ${batch.code}`);
      await expect(batchPage.fact("Product")).toContainText(batch.productNameEn);
      await expect(batchPage.fact("Origin")).toContainText("Hathras, Uttar Pradesh");
      await expect(batchPage.fact("Ground on")).toHaveText(batch.grindDate);
      await expect(batchPage.fact("Packed on")).toHaveText(batch.packDate);
      await expect(batchPage.fact("Best before")).toHaveText(batch.bestBefore);
      await expect(batchPage.viewReport).toHaveText("View the lab report (PDF)");
      await expect(batchPage.viewReport).toHaveAttribute("href", `/api/batches/${batch.code}/report`);
      await expect(batchPage.downloadReport).toHaveAttribute("href", `/api/batches/${batch.code}/report?download=1`);
      await batchPage.expectNoHorizontalScroll();
    });

    test(`${batch.code}: summary in both Hindi and English, with the lab results`, async ({ batchPage }) => {
      await batchPage.openBatch(batch.code);
      const hi = batchPage.summary.locator('p[lang="hi"]');
      const en = batchPage.summary.locator('p[lang="en"]');
      await expect(hi).toContainText(batch.code);
      await expect(hi).toContainText("FSSAI सीमा के अंदर");
      await expect(hi).toContainText(/[\u0900-\u097F]/);
      await expect(en).toContainText(`Batch ${batch.code}`);
      await expect(en).toContainText("Pesticide residues: within FSSAI limits");
      await expect(en).toContainText("Ethylene oxide: not detected");
    });

    test(`${batch.code}: supplier and raw lot stay private`, async ({ batchPage }) => {
      await batchPage.openBatch(batch.code);
      await expect(batchPage.main).not.toContainText(batch.supplier);
      await expect(batchPage.main).not.toContainText(batch.rawLot);
    });
  }

  test("report buttons are big enough to tap (48 px)", async ({ batchPage }) => {
    await batchPage.openBatch("SAMPLE-HALDI-2612-01");
    for (const link of [batchPage.viewReport, batchPage.downloadReport]) {
      expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(48);
    }
  });

  test("Viewing the report opens the SAMPLE PDF", async ({ page, batchPage }) => {
    await batchPage.openBatch("SAMPLE-HALDI-2612-01");
    const href = await batchPage.viewReport.getAttribute("href");
    const res = await page.request.get(href!);
    expect(res.headers()["content-type"]).toBe("application/pdf");
    const body = (await res.body()).toString("latin1");
    expect(body.startsWith("%PDF-")).toBe(true);
    expect(body).toContain("SAMPLE, NOT A REAL TEST");
    expect(body).toContain("SAMPLE-HALDI-2612-01");
  });

  test("Download the report saves a PDF named after the batch", async ({ page, batchPage }) => {
    await batchPage.openBatch("SAMPLE-HALDI-2612-01");
    const [download] = await Promise.all([page.waitForEvent("download"), batchPage.downloadReport.click()]);
    expect(download.suggestedFilename()).toBe("SAMPLE-HALDI-2612-01-lab-report.pdf");
  });

  test("Hindi batch page shows Hindi labels and dates", async ({ batchPage }) => {
    await batchPage.openBatch("SAMPLE-HALDI-2612-01", "hi");
    await batchPage.expectLanguage("hi");
    await expect(batchPage.heading).toHaveText("बैच SAMPLE-HALDI-2612-01 की लैब रिपोर्ट");
    await expect(batchPage.fact("उत्पाद")).toContainText("हल्दी");
    await expect(batchPage.fact("इस तारीख से पहले उपयोग करें")).toContainText("2027");
    await expect(batchPage.viewReport).toHaveText("लैब रिपोर्ट देखें (PDF)");
  });

  test("a code in lower case in the address still opens the batch", async ({ page }) => {
    await page.goto("/en/batch/sample-haldi-2612-01");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lab report for batch SAMPLE-HALDI-2612-01");
  });
});

test.describe("3.3 Failed, draft and unknown batches", () => {
  const failed = seedBatch("SAMPLE-DHANIYA-2612-01");

  test("a Failed batch's page says it isn't on sale and shows no report or results", async ({ batchPage }) => {
    await batchPage.openBatch(failed.code);
    await expect(batchPage.heading).toHaveText(`Batch ${failed.code} is not on sale`);
    await expect(batchPage.main).toContainText("We don't sell packs from this batch");
    await expect(batchPage.viewReport).toHaveCount(0);
    await expect(batchPage.downloadReport).toHaveCount(0);
    await expect(batchPage.main).not.toContainText(/above FSSAI limits|Pesticide/i);
    await expect(batchPage.main).not.toContainText(failed.supplier);
    await expect(batchPage.main).not.toContainText("SAMPLE-Pesticide residues above FSSAI limits");
  });

  test("a Failed batch's page offers WhatsApp help", async ({ batchPage }) => {
    await batchPage.openBatch(failed.code);
    await expect(batchPage.whatsappHelp).toHaveText("Ask us on WhatsApp");
    // The message names the batch, so the team knows which pack it is.
    const href = (await batchPage.whatsappHelp.getAttribute("href")) ?? "";
    expect(decodeURIComponent(href)).toContain(failed.code);
  });

  test("a draft batch isn't public: its page says the batch can't be found", async ({ batchPage }) => {
    const draft = seedBatch("SAMPLE-MIRCH-2612-01");
    await batchPage.openBatch(draft.code);
    await expect(batchPage.heading).toHaveText(`We couldn't find batch ${draft.code}`);
    await expect(batchPage.main).not.toContainText(draft.supplier);
  });

  test("an unknown code shows a helpful message, the WhatsApp link and the batch-number box", async ({ batchPage }) => {
    await batchPage.openBatch("SAMPLE-NOPE-0000-00");
    await expect(batchPage.heading).toHaveText("We couldn't find batch SAMPLE-NOPE-0000-00");
    await expect(batchPage.main).toContainText("Check the batch code printed on your pack");
    await expect(batchPage.whatsappHelp).toHaveText("Ask us on WhatsApp");
    expect(decodeURIComponent((await batchPage.whatsappHelp.getAttribute("href")) ?? "")).toContain("SAMPLE-NOPE-0000-00");
    await expect(batchPage.lookupBox).toBeVisible();
    await expect(batchPage.main.getByRole("link", { name: "Browse all lab reports" })).toHaveAttribute("href", "/en/lab-reports");
  });

  test("a code that breaks the format shows the not-found message, not an error", async ({ page }) => {
    const res = await page.goto("/en/batch/not%20a%20code!");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("We couldn't find batch");
  });

  test("WhatsApp help uses the dummy number and doesn't open a real chat", async ({ batchPage }) => {
    await batchPage.openBatch("SAMPLE-NOPE-0000-00");
    const href = (await batchPage.whatsappHelp.getAttribute("href")) ?? "";
    // A SAMPLE number must never become a wa.me link to a real person.
    expect(href).not.toContain("wa.me");
    expect(href).toMatch(/^\/en\/sample-whatsapp\?text=/);
  });

  test("the WhatsApp help link opens a working page", async ({ page, batchPage }) => {
    waitsOnTask("5.1", "the sample chat page comes with the WhatsApp button (app PR #5)");
    await batchPage.openBatch("SAMPLE-NOPE-0000-00");
    const href = await batchPage.whatsappHelp.getAttribute("href");
    const res = await page.goto(href!);
    expect(res?.status()).toBe(200);
    await expect(page.locator("main")).toContainText("+91 00000 00000");
  });

  test("every seed batch opens the right kind of page", async ({ batchPage }) => {
    for (const batch of SEED_BATCHES) {
      await batchPage.openBatch(batch.code);
      const expected =
        batch.status === "READY_TO_SELL"
          ? `Lab report for batch ${batch.code}`
          : batch.status === "FAILED"
            ? `Batch ${batch.code} is not on sale`
            : `We couldn't find batch ${batch.code}`;
      await expect(batchPage.heading, batch.code).toHaveText(expected);
    }
  });
});
