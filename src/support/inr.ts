/**
 * Paise as the shop shows them on its pages: 14900 → "₹149.00" (en-IN),
 * matching the app's formatInr in src/lib/money/gst.ts.
 */
export function formatInr(paise: number, locale: "en" | "hi" = "en"): string {
  return new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(paise / 100);
}
