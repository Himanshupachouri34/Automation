/**
 * What the app's seed (prisma/seed.ts in masalaBrandProject) puts in the
 * shop. Only names and pack sizes are listed here; prices are read from the
 * page, so a new sample price doesn't break the tests. If the seed adds or
 * renames a product, update this list.
 */
export type SeedProduct = {
  slug: string;
  /** English name without the SAMPLE- prefix. */
  nameEn: string;
  /** Hindi name without the SAMPLE- prefix. */
  nameHi: string;
  grams: number[];
};

export const SEED_PRODUCTS: SeedProduct[] = [
  { slug: "sample-hing", nameEn: "Hing (Asafoetida)", nameHi: "हींग", grams: [10, 25, 50] },
  { slug: "sample-haldi", nameEn: "Haldi (Turmeric)", nameHi: "हल्दी", grams: [100, 200, 500] },
  { slug: "sample-mirch", nameEn: "Lal Mirch (Red Chilli)", nameHi: "लाल मिर्च", grams: [100, 200, 500] },
  { slug: "sample-dhaniya", nameEn: "Dhaniya (Coriander)", nameHi: "धनिया", grams: [100, 200, 500] },
  { slug: "sample-jeera", nameEn: "Jeera (Cumin)", nameHi: "जीरा", grams: [100, 200] },
  { slug: "sample-garam-masala", nameEn: "Garam Masala", nameHi: "गरम मसाला", grams: [50, 100] },
  { slug: "sample-chana-masala", nameEn: "Chana Masala", nameHi: "चना मसाला", grams: [50, 100] },
  { slug: "sample-sabzi-masala", nameEn: "Sabzi Masala", nameHi: "सब्ज़ी मसाला", grams: [50, 100] },
  { slug: "sample-starter-combo", nameEn: "Starter Combo", nameHi: "स्टार्टर कॉम्बो", grams: [300] },
];

/** The eight single products (task 1.1 says "all 8 products"); the combo is task 2.2. */
export const SEED_SINGLE_PRODUCTS = SEED_PRODUCTS.filter((p) => p.slug !== "sample-starter-combo");

export function seedProduct(slug: string): SeedProduct {
  const product = SEED_PRODUCTS.find((p) => p.slug === slug);
  if (!product) throw new Error(`No seed product ${slug}`);
  return product;
}
