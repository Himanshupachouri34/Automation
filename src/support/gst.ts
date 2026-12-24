/**
 * The GST rule the shop uses (plan 2.5; app src/lib/money/gst.ts), written
 * again here so the tests check the invoice against the rule, not against
 * the app's own code. Prices include GST:
 * GST = round(amount × rate ÷ (100 + rate)) to the paisa, CGST is the lower
 * half, SGST the rest, and the taxable value is what is left.
 */
export type GstSplit = { taxable: number; gst: number; cgst: number; sgst: number; total: number };

export function splitInclusive(inclusivePaise: number, ratePercent = 5): GstSplit {
  // Math.round in JavaScript rounds .5 up, as the app does.
  const gst = Math.round((inclusivePaise * ratePercent) / (100 + ratePercent));
  const cgst = Math.floor(gst / 2);
  return { taxable: inclusivePaise - gst, gst, cgst, sgst: gst - cgst, total: inclusivePaise };
}

/** Paise as the invoice PDF and email print them: 14900 → "Rs. 149.00". */
export function formatRs(paise: number): string {
  const rupees = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    paise / 100,
  );
  return `Rs. ${rupees}`;
}

/** The Indian financial year short form used in invoice numbers, e.g. "2627". */
export function financialYearShort(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric" }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const start = month >= 4 ? year : year - 1;
  return `${String(start % 100).padStart(2, "0")}${String((start + 1) % 100).padStart(2, "0")}`;
}
