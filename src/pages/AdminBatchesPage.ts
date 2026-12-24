import { expect, type Locator, type Page } from "@playwright/test";

export type BatchFormValues = Partial<{
  code: string;
  productSlug: string;
  productNameEn: string;
  productNameHi: string;
  rawLot: string;
  supplier: string;
  originEn: string;
  originHi: string;
  grindDate: string;
  packDate: string;
  bestBefore: string;
  pesticideResult: "NOT_TESTED" | "WITHIN_LIMITS" | "ABOVE_LIMITS";
  ethyleneOxideResult: "NOT_TESTED" | "NOT_DETECTED" | "DETECTED";
  status: "DRAFT" | "READY_TO_SELL" | "FAILED";
  failureReason: string;
}>;

/** A complete, valid sample batch for the "Add a batch" form. */
export function sampleBatchValues(code: string, overrides: BatchFormValues = {}): BatchFormValues {
  return {
    code,
    productSlug: "sample-jeera",
    productNameEn: "SAMPLE-Jeera (Cumin)",
    productNameHi: "SAMPLE-जीरा",
    rawLot: "SAMPLE-LOT-QA-01",
    supplier: "SAMPLE-Supplier QA",
    originEn: "SAMPLE-Hathras, Uttar Pradesh",
    originHi: "SAMPLE-हाथरस, उत्तर प्रदेश",
    grindDate: "2026-12-01",
    packDate: "2026-12-02",
    bestBefore: "2027-12-01",
    pesticideResult: "WITHIN_LIMITS",
    ethyleneOxideResult: "NOT_DETECTED",
    status: "DRAFT",
    failureReason: "",
    ...overrides,
  };
}

/** Admin batch screens (tasks 3.1 and 3.2): /admin/batches */
export class AdminBatchesPage {
  readonly form: Locator;
  readonly formError: Locator;
  readonly saved: Locator;

  constructor(readonly page: Page) {
    this.form = page.locator("form").filter({ has: page.getByRole("button", { name: /Save batch|Saving/ }) });
    this.formError = this.form.locator('[role="alert"]');
    this.saved = page.locator('main [role="status"]');
  }

  async openList(): Promise<void> {
    await this.page.goto("/admin/batches");
  }

  /** The list row for a batch code. */
  row(code: string): Locator {
    return this.page.locator("main li").filter({ hasText: code });
  }

  async openNew(): Promise<void> {
    await this.page.goto("/admin/batches/new");
    await expect(this.form).toBeVisible();
  }

  async openBatch(code: string): Promise<void> {
    await this.page.goto(`/admin/batches/${encodeURIComponent(code)}`);
    await expect(this.form).toBeVisible();
  }

  /** The note under a field, such as "Say why this batch failed." */
  fieldError(name: string): Locator {
    return this.form.locator(`[name="${name}"]`).locator("xpath=ancestor::label[1]").locator("span.text-red-700");
  }

  async fill(values: BatchFormValues, pdf?: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) continue;
      const field = this.form.locator(`[name="${name}"]`);
      if ((await field.count()) === 0) continue; // the code is fixed when editing
      if (await field.evaluate((el) => el.tagName === "SELECT")) await field.selectOption(value);
      else await field.fill(value);
    }
    if (pdf) await this.form.locator('input[name="reportPdf"]').setInputFiles(pdf);
  }

  async save(): Promise<void> {
    await this.form.getByRole("button", { name: "Save batch" }).click();
    await expect(this.saved.or(this.formError)).toBeVisible();
  }
}
