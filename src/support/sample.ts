import { randomUUID } from "node:crypto";

/**
 * Test data helpers. Every value a test types into the shop starts with
 * SAMPLE-, so a search for SAMPLE finds it, and the app's mail guard only
 * sends to addresses like SAMPLE-...@sample.invalid.
 */
const short = () => randomUUID().slice(0, 8);

export const sample = {
  /** Unique sample email the app is allowed to send to (Mailpit only). */
  email: (tag = "qa") => `SAMPLE-${tag}-${short()}@sample.invalid`,
  /** Ten digits, as the shop's phone fields expect. Not a real number. */
  phone: () => `90000${String(Math.floor(Math.random() * 100000)).padStart(5, "0")}`,
  name: (tag = "Tester") => `SAMPLE-${tag} ${short()}`,
  text: (tag = "note") => `SAMPLE-${tag}-${short()}`,
};

/** Razorpay is test mode only. Never put real card or bank details in tests. */
export const RAZORPAY_TEST_ONLY = "Use only Razorpay test mode data from its docs.";
