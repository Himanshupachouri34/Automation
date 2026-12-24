import { expect, test } from "../../src/fixtures";
import { waitsOnTask } from "../../src/support/pending";

// Task 4.1: policy pages. Privacy, Terms, Shipping, Returns and refunds,
// Cancellation, Grievance, editable in admin. Acceptance: all six linked
// from the footer, each marked draft. Written from the plan: 4.1 isn't in
// the app yet, so these are skipped. /privacy is fixed already (the app's
// PRIVACY_PATH, linked from the checkout notice); the other paths are a
// guess to check when 4.1 lands.

const POLICIES = [
  { name: "Privacy", path: "/privacy" },
  { name: "Terms", path: "/terms" },
  { name: "Shipping", path: "/shipping" },
  { name: "Returns and refunds", path: "/returns" },
  { name: "Cancellation", path: "/cancellation" },
  { name: "Grievance", path: "/grievance" },
];

test.describe("4.1 Policy pages", () => {
  test.beforeEach(() => waitsOnTask("4.1", "policy pages not built yet"));

  test("all six policies are linked from the footer", async ({ page, site }) => {
    await page.goto("/en");
    for (const policy of POLICIES) {
      await expect(site.footer.getByRole("link", { name: new RegExp(policy.name, "i") }), policy.name).toBeVisible();
    }
  });

  for (const policy of POLICIES) {
    test(`${policy.name}: opens from the footer, is marked draft, in both languages`, async ({ page, site }) => {
      for (const locale of ["en", "hi"] as const) {
        await page.goto(`/${locale}`);
        await site.footer.getByRole("link", { name: new RegExp(policy.name, "i") }).first().click();
        await expect(page).toHaveURL(new RegExp(`/${locale}${policy.path}$`));
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.locator("main")).toContainText(/draft|ड्राफ़्ट|मसौदा/i);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
      }
    });
  }

  test("footer policy links are big enough to tap (48 px)", async ({ page, site }) => {
    await page.goto("/en");
    for (const policy of POLICIES) {
      const box = await site.footer.getByRole("link", { name: new RegExp(policy.name, "i") }).first().boundingBox();
      expect(box?.height ?? 0, policy.name).toBeGreaterThanOrEqual(48);
    }
  });

  test("the checkout privacy notice's link opens the privacy policy", async ({ page }) => {
    await page.goto("/en/preview/privacy-notice");
    const link = page.locator('main a[href="/en/privacy"]').first();
    await expect(link).toBeVisible();
    const res = await page.goto("/en/privacy");
    expect(res?.status()).toBe(200);
  });

  test("a policy edited in admin shows on its page", { tag: "@db-reset" }, async () => {
    // Fill in once 4.1 says how admin edits policy text.
  });
});
