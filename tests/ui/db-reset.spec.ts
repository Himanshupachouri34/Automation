import { expect, test } from "../../src/fixtures";

// Shows how @db-reset works: the test starts from a database that was just
// reset to the app's seed data, and no other reset runs at the same time.
test(
  "freshDb starts from the seed data only",
  { tag: "@db-reset" },
  async ({ freshDb, page }) => {
    void freshDb;
    await page.goto("/admin/orders");
    const rows = page.getByTestId("order-row");
    // The seed adds exactly three sample orders: one paid, one failed, one refunded.
    await expect(rows).toHaveCount(3);
    await expect(page.locator('[data-testid="order-row"][data-status="paid"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="order-row"][data-status="failed"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="order-row"][data-status="refunded"]')).toHaveCount(1);
  },
);
