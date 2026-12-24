import { expect, test } from "../../src/fixtures";
import { SEED_PRODUCTS } from "../../src/data/catalogue";

// Task 1.1 at the HTTP level: every product page answers in both languages,
// and drafts or unknown products don't leak a product.

test.describe("1.1 Product pages over HTTP", () => {
  for (const product of SEED_PRODUCTS) {
    for (const locale of ["en", "hi"] as const) {
      test(`GET /${locale}/products/${product.slug} returns the page`, async ({ request }) => {
        const res = await request.get(`/${locale}/products/${product.slug}`, { headers: { Accept: "text/html" } });
        expect(res.status()).toBe(200);
        const html = await res.text();
        expect(html).toContain(locale === "en" ? product.nameEn : product.nameHi);
        expect(html).toContain(`lang="${locale}"`);
      });
    }
  }

  test("an unknown product is marked noindex and shows no price", async ({ request }) => {
    const res = await request.get("/en/products/SAMPLE-not-a-product", { headers: { Accept: "text/html" } });
    const html = await res.text();
    expect(html).toMatch(/<meta name="robots" content="noindex"/);
    expect(html).not.toContain('data-testid="price"');
  });

  test("a product page without a language prefix goes to English", async ({ request }) => {
    const res = await request.get("/products/sample-haldi", { maxRedirects: 0, headers: { Accept: "text/html" } });
    expect([307, 308]).toContain(res.status());
    expect(res.headers()["location"]).toMatch(/\/en\/products\/sample-haldi$/);
  });
});
