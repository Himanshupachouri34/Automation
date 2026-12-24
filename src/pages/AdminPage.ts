import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Admin screens (task F3): /admin. Sign-in uses the local dummy password
 * from the app's .env (ADMIN_PASSWORD, a SAMPLE- value). Never a real one.
 */
export class AdminPage {
  readonly error: Locator;
  readonly saved: Locator;

  constructor(readonly page: Page) {
    // Next.js adds an empty role="alert" route announcer to every page; skip it.
    this.error = page.locator('[role="alert"]:not(#__next-route-announcer__)');
    this.saved = page.getByRole("status");
  }

  async signIn(password: string): Promise<void> {
    const res = await this.page.goto("/admin/login");
    if (!this.page.url().includes("/admin/login")) return; // already signed in
    // Builds before task F3 have no admin sign-in: nothing to do.
    if (res?.status() === 404) return;
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign in" }).click();
    await expect(this.page).toHaveURL(/\/admin$/);
  }

  /** Opens a product's edit page from the admin product list. */
  async openProduct(nameEn: string | RegExp): Promise<void> {
    await this.page.goto("/admin");
    await this.page.getByRole("link", { name: nameEn }).first().click();
    await expect(this.page).toHaveURL(/\/admin\/products\/[^/]+/);
  }

  /** The edit form for one pack size, found by its SKU. */
  packForm(sku: string): Locator {
    return this.page.locator("form").filter({ has: this.page.locator(`input[name="sku"][value="${sku}"]`) });
  }

  async savePack(sku: string, values: Partial<Record<"price" | "mrp" | "stock", string>>): Promise<void> {
    const form = this.packForm(sku);
    for (const [name, value] of Object.entries(values)) {
      await form.locator(`input[name="${name}"]`).fill(value);
    }
    await form.getByRole("button", { name: "Save pack" }).click();
    await expect(this.saved.or(this.error)).toBeVisible();
  }

  /** The main product form (the one with the "Save product" button). */
  get productForm(): Locator {
    return this.page.locator("form").filter({ has: this.page.getByRole("button", { name: /Save product|Add product/ }) });
  }

  async fillProductField(name: string, value: string): Promise<void> {
    await this.productForm.locator(`[name="${name}"]`).fill(value);
  }

  async saveProduct(): Promise<void> {
    await this.productForm.getByRole("button", { name: /Save product|Add product/ }).click();
    await expect(this.saved.or(this.error)).toBeVisible();
  }
}
