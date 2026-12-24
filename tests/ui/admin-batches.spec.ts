import { expect, test } from "../../src/fixtures";
import { samplePdf } from "../../src/data/batches";
import { sampleBatchValues } from "../../src/pages";
import { waitsOnTask } from "../../src/support/pending";

// Task 3.1: batch records in admin. A batch without a report PDF can't be
// marked ready to sell. Codes use letters, digits and single hyphens, are
// stored upper case, at most 40 characters, checked on save and on lookup.
// Pesticide results above limits or ethylene oxide detected make the batch
// Failed: it can't be sold or added to the cart. Task 3.2: one stable
// address per batch and a QR file per batch.

const pdf = () => ({ name: "SAMPLE-report.pdf", mimeType: "application/pdf", buffer: samplePdf() });

test.describe("3.1 Batch list in admin", () => {
  test("lists the seed batches with their status and report", async ({ adminBatches }) => {
    await adminBatches.openList();
    await expect(adminBatches.row("SAMPLE-HALDI-2612-01")).toContainText("Ready to sell");
    await expect(adminBatches.row("SAMPLE-HALDI-2612-01")).toContainText("report stored");
    await expect(adminBatches.row("SAMPLE-MIRCH-2612-01")).toContainText("Draft");
    await expect(adminBatches.row("SAMPLE-MIRCH-2612-01")).toContainText("no report yet");
    await expect(adminBatches.row("SAMPLE-DHANIYA-2612-01")).toContainText("Failed, not on sale");
    await expect(adminBatches.row("SAMPLE-DHANIYA-2612-01")).toContainText("Pesticide residues above FSSAI limits");
  });

  test("a batch's edit screen shows its fixed address and QR code", async ({ adminBatches, page }) => {
    await adminBatches.openBatch("SAMPLE-HALDI-2612-01");
    await expect(adminBatches.form).toContainText("Fixed, because it is printed on packs and in the QR code.");
    const qr = page.getByRole("img", { name: "QR code for batch SAMPLE-HALDI-2612-01" });
    await expect(qr).toBeVisible();
    // The image really loaded (not a broken image).
    expect(await qr.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await expect(page.locator("main code").filter({ hasText: "/batch/SAMPLE-HALDI-2612-01" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download SVG (for print)" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Download PNG" })).toBeVisible();
  });
});

test.describe("3.1 Batch rules in admin", () => {
  test("a draft can't be marked ready to sell without a report PDF", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openBatch("SAMPLE-MIRCH-2612-01");
    await adminBatches.fill({ status: "READY_TO_SELL", pesticideResult: "WITHIN_LIMITS", ethyleneOxideResult: "NOT_DETECTED" });
    await adminBatches.save();
    await expect(adminBatches.fieldError("status")).toHaveText(
      "Upload the NABL lab report PDF before marking this batch ready to sell.",
    );
    expect(freshDb.sql(`SELECT status FROM "Batch" WHERE code = 'SAMPLE-MIRCH-2612-01'`)).toBe("DRAFT");
  });

  test("with a report PDF the batch is ready to sell and goes public", { tag: "@db-reset" }, async ({ freshDb, adminBatches, batchPage }) => {
    await adminBatches.openBatch("SAMPLE-MIRCH-2612-01");
    await adminBatches.fill({ status: "READY_TO_SELL", pesticideResult: "WITHIN_LIMITS", ethyleneOxideResult: "NOT_DETECTED" }, pdf());
    await adminBatches.save();
    await expect(adminBatches.saved).toHaveText("Saved.");
    await batchPage.openBatch("SAMPLE-MIRCH-2612-01");
    await expect(batchPage.heading).toHaveText("Lab report for batch SAMPLE-MIRCH-2612-01");
  });

  test("pesticides above limits make a new batch Failed, whatever status was picked", { tag: "@db-reset" }, async ({ freshDb, adminBatches, batchPage }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("SAMPLE-QA-PEST-01", { pesticideResult: "ABOVE_LIMITS", status: "READY_TO_SELL" }), pdf());
    await adminBatches.save();
    await expect(adminBatches.saved).toHaveText("Saved as failed, because the lab results fail the batch. It is not on sale.");
    expect(freshDb.sql(`SELECT status || '|' || "failureReason" FROM "Batch" WHERE code = 'SAMPLE-QA-PEST-01'`)).toBe(
      "FAILED|Pesticide residues above FSSAI limits",
    );
    await batchPage.openBatch("SAMPLE-QA-PEST-01");
    await expect(batchPage.heading).toHaveText("Batch SAMPLE-QA-PEST-01 is not on sale");
  });

  test("ethylene oxide detected makes a batch Failed", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("SAMPLE-QA-ETO-01", { ethyleneOxideResult: "DETECTED", status: "DRAFT" }));
    await adminBatches.save();
    await expect(adminBatches.saved).toContainText("Saved as failed");
    expect(freshDb.sql(`SELECT "failureReason" FROM "Batch" WHERE code = 'SAMPLE-QA-ETO-01'`)).toBe("Ethylene oxide detected");
  });

  test("a batch marked Failed by hand needs a reason", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("SAMPLE-QA-FAIL-01", { status: "FAILED", failureReason: "" }));
    await adminBatches.save();
    await expect(adminBatches.fieldError("failureReason")).toHaveText("Say why this batch failed.");
  });

  test("a failed batch leaves the lab reports list and its report is withdrawn", { tag: "@db-reset" }, async ({ freshDb, adminBatches, labReportsPage, batchApi }) => {
    await adminBatches.openBatch("SAMPLE-HING-2612-01");
    await adminBatches.fill({ pesticideResult: "ABOVE_LIMITS" });
    await adminBatches.save();
    await expect(adminBatches.saved).toContainText("Saved as failed");
    await labReportsPage.open("en");
    expect(await labReportsPage.listedCodes()).not.toContain("SAMPLE-HING-2612-01");
    expect((await batchApi.report("SAMPLE-HING-2612-01")).status()).toBe(404);
  });

  test("a failed batch can't be added to the cart", async () => {
    waitsOnTask("2.1", "the cart isn't built yet, so there's nothing to add to");
  });

  test("a file that isn't a PDF is refused as the report", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("SAMPLE-QA-NOTPDF-01"), {
      name: "SAMPLE-report.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("SAMPLE not a pdf"),
    });
    await adminBatches.save();
    await expect(adminBatches.fieldError("reportPdf")).toHaveText("That file isn't a PDF");
  });
});

test.describe("3.1 Batch code format", () => {
  const BAD_CODES = [
    ["has a space", "SAMPLE HALDI 01"],
    ["double hyphen", "SAMPLE--HALDI"],
    ["starts with a hyphen", "-SAMPLE-HALDI"],
    ["ends with a hyphen", "SAMPLE-HALDI-"],
    ["underscore", "SAMPLE_HALDI"],
    ["too short", "AB"],
    ["41 characters", `SAMPLE-${"A".repeat(34)}`],
  ] as const;

  for (const [why, code] of BAD_CODES) {
    test(`admin refuses a code that ${why}: "${code}"`, { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
      await adminBatches.openNew();
      await adminBatches.fill(sampleBatchValues(code));
      await adminBatches.save();
      await expect(adminBatches.fieldError("code")).toContainText("letters, digits and single hyphens");
      expect(freshDb.sql(`SELECT count(*) FROM "Batch" WHERE code NOT LIKE 'SAMPLE-%-26__-0_'`)).toBe("0");
    });
  }

  test("a code of exactly 40 characters is accepted", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    const code = `SAMPLE-${"A".repeat(33)}`;
    expect(code).toHaveLength(40);
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues(code));
    await adminBatches.save();
    await expect(adminBatches.saved).toHaveText("Saved.");
    expect(freshDb.sql(`SELECT count(*) FROM "Batch" WHERE code = '${code}'`)).toBe("1");
  });

  test("a lower-case code is stored in upper case", { tag: "@db-reset" }, async ({ freshDb, adminBatches, page }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues(" sample-qa-lower-01 "));
    await adminBatches.save();
    await expect(page).toHaveURL(/\/admin\/batches\/SAMPLE-QA-LOWER-01/);
    expect(freshDb.sql(`SELECT count(*) FROM "Batch" WHERE code = 'SAMPLE-QA-LOWER-01'`)).toBe("1");
  });

  test("a code that already exists is refused", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("sample-haldi-2612-01"));
    await adminBatches.save();
    await expect(adminBatches.fieldError("code")).toHaveText("A batch with this code already exists");
  });

  test("dates must be in order: pack after grind, best-before after pack", { tag: "@db-reset" }, async ({ freshDb, adminBatches }) => {
    await adminBatches.openNew();
    await adminBatches.fill(sampleBatchValues("SAMPLE-QA-DATES-01", { grindDate: "2026-12-10", packDate: "2026-12-09", bestBefore: "2026-12-08" }));
    await adminBatches.save();
    await expect(adminBatches.fieldError("packDate")).toHaveText("Pack date can't be before the grind date");
  });
});
