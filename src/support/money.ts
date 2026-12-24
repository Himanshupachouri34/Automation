/**
 * Reads rupee amounts as the shop shows them ("₹1,299.00", "MRP ₹79.00",
 * or Hindi-locale text) and returns whole paise.
 */
export function parseInr(text: string): number {
  const match = text.replace(/\u00a0/g, " ").match(/₹\s*([\d,]+(?:\.\d{1,2})?)/);
  if (!match) throw new Error(`No rupee amount in "${text}"`);
  return Math.round(Number(match[1].replace(/,/g, "")) * 100);
}

/** Every rupee amount in a piece of text, in order. */
export function allInr(text: string): number[] {
  return [...text.replace(/\u00a0/g, " ").matchAll(/₹\s*([\d,]+(?:\.\d{1,2})?)/g)].map((m) =>
    Math.round(Number(m[1].replace(/,/g, "")) * 100),
  );
}

/** The plan's rule (task 1.1): price ÷ grams × 100, rounded to the rupee. */
export function expectedPer100gPaise(pricePaise: number, grams: number): number {
  return Math.round((pricePaise / 100 / grams) * 100) * 100;
}
