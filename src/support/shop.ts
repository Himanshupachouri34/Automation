import { env } from "../config/env";
import { sql } from "./db";

/**
 * Read-only lookups in the local database, so tests take amounts from the
 * shop's own settings and catalogue instead of hard-coding SAMPLE prices.
 * Writes go through freshDb in @db-reset tests (see settings.ts).
 */
const quote = (value: string) => `'${value.replace(/'/g, "''")}'`;

/** A SiteSetting value with any SAMPLE- prefix taken off, or null. */
export function readSetting(key: string): string | null {
  const raw = sql(env.appDir, `SELECT value FROM "SiteSetting" WHERE key = ${quote(key)}`);
  return raw === "" ? null : raw.replace(/^SAMPLE-/, "");
}

/** A SiteSetting value exactly as stored, SAMPLE- prefix and all, or null. */
export function readSettingRaw(key: string): string | null {
  const raw = sql(env.appDir, `SELECT value FROM "SiteSetting" WHERE key = ${quote(key)}`);
  return raw === "" ? null : raw;
}

/** The invoice issued for an order reference (ORD-000123), or null. */
export function readInvoice(orderRef: string): InvoiceDocument | null {
  const raw = sql(env.appDir, `SELECT document::text FROM "Invoice" WHERE "orderRef" = ${quote(orderRef)}`);
  return raw ? (JSON.parse(raw) as InvoiceDocument) : null;
}

/** The parts of an invoice the tests check (app src/lib/invoice/types.ts). */
export type InvoiceLine = {
  description: string;
  hsn: string;
  quantity: number;
  unitPriceInclusive: number;
  gstRate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
};
export type InvoiceDocument = {
  number: string;
  financialYear: string;
  sequence: number;
  orderRef: string;
  sample: boolean;
  intraState: boolean;
  placeOfSupply: { code: string; name: string };
  paymentMode?: string;
  lines: InvoiceLine[];
  totals: { taxable: number; cgst: number; sgst: number; igst: number; gst: number; total: number };
};

export function readSettingPaise(key: string): number {
  const value = readSetting(key);
  if (value === null || !/^\d+$/.test(value)) throw new Error(`Setting ${key} is not a paise amount: ${value}`);
  return Number(value);
}

/** Price of one pack, GST included, in paise (F3's PackSize table). */
export function readPricePaise(sku: string): number {
  return Number(sql(env.appDir, `SELECT "pricePaise" FROM "PackSize" WHERE sku = ${quote(sku)}`));
}

/** One order's row as the tests check it. */
export function readOrder(id: string): Record<string, string> {
  const row = sql(
    env.appDir,
    `SELECT row_to_json(o)::text FROM (SELECT * FROM "Order" WHERE id = ${quote(id)}) o`,
  );
  if (!row) throw new Error(`No order ${id}`);
  return JSON.parse(row);
}

export function countRows(table: string, where = "true"): number {
  return Number(sql(env.appDir, `SELECT count(*) FROM "${table.replace(/"/g, "")}" WHERE ${where}`));
}

export { quote };
