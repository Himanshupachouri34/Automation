/**
 * What the app's seed and mock courier put in place for cart to payment
 * (tasks 2.1 to 2.8). Amounts are read from the database or the page in the
 * tests wherever they can be; the SAMPLE values below are only the ones the
 * seed sets, so a test can say which case it is in.
 *
 * Sources (masalaBrandProject): prisma/seed.ts and src/lib/courier/mock.ts on
 * the p0-2.x-catalogue-stock-wiring branch, as read on 24 Dec 2026.
 */

/** Pack-size SKUs from the seed. */
export const SKU = {
  haldi100: "SAMPLE-HALDI-100",
  haldi200: "SAMPLE-HALDI-200",
  mirch100: "SAMPLE-MIRCH-100",
  mirch200: "SAMPLE-MIRCH-200",
  mirch500: "SAMPLE-MIRCH-500",
  dhaniya100: "SAMPLE-DHANIYA-100",
  hing50: "SAMPLE-HING-50",
  combo: "SAMPLE-COMBO-300",
} as const;

/** The starter combo: one 100 g pack each of haldi, mirch and dhaniya (Tech Lead, 24 Dec). */
export const COMBO_PARTS = [SKU.haldi100, SKU.mirch100, SKU.dhaniya100] as const;

/** SiteSetting keys the cart, COD and invoice read. */
export const SETTING = {
  freeShippingThreshold: "freeShippingThresholdPaise",
  shippingFee: "shippingFeePaise",
  gstRate: "gstRatePercent",
  codEnabled: "codEnabled",
  codFee: "codFeePaise",
  codCap: "codMaxOrderPaise",
  codBlocked: "codBlockedPincodes",
  sellerStateCode: "invoiceSellerStateCode",
  sellerGstin: "invoiceSellerGstin",
  invoiceCopyEmail: "invoiceCopyEmail",
} as const;

/**
 * Mock courier pincodes. developer-3's seed gives each one at most one COD
 * reason, so a test can tell the reasons apart.
 */
export const PINCODE = {
  /** Hathras: delivers in 2 days, COD allowed. */
  hathras: { code: "204101", days: 2 },
  /** New Delhi: delivers in 3 days, on the seed's COD block list. */
  codBlocked: { code: "110001", days: 3 },
  /** Mumbai: delivers in 5 days, the courier collects no cash. */
  courierNoCod: { code: "400001", days: 5 },
  /** A valid pincode the mock courier doesn't serve. */
  unserviceable: { code: "600001" },
} as const;

/** The card a test types at checkout. Everything starts with SAMPLE-. */
export type GuestDetails = {
  pincode: string;
  name: string;
  phone: string;
  email: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
};
