import type { FreshDb } from "../fixtures";

/**
 * Changes the shop's settings and stock straight in the local database, for
 * @db-reset tests only (the next reset puts the seed values back). Tests
 * that check the admin screens themselves use the screens instead.
 */
const quote = (value: string) => `'${value.replace(/'/g, "''")}'`;

export function setSetting(db: FreshDb, key: string, value: string): void {
  db.sql(
    `INSERT INTO "SiteSetting"(key, value, "updatedAt") VALUES (${quote(key)}, ${quote(value)}, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now()`,
  );
}

export function deleteSetting(db: FreshDb, key: string): void {
  db.sql(`DELETE FROM "SiteSetting" WHERE key = ${quote(key)}`);
}

/** Paise as the settings store them. */
export const paise = (rupees: number) => String(Math.round(rupees * 100));

/** Turns COD on with the seed's sample fee and cap unless others are given. */
export function codOn(db: FreshDb, opts: { feePaise?: number; capPaise?: number; blocked?: string } = {}): void {
  setSetting(db, "codEnabled", "true");
  if (opts.feePaise !== undefined) setSetting(db, "codFeePaise", String(opts.feePaise));
  if (opts.capPaise !== undefined) setSetting(db, "codMaxOrderPaise", String(opts.capPaise));
  if (opts.blocked !== undefined) setSetting(db, "codBlockedPincodes", opts.blocked);
}

/**
 * Stock of one pack size. The table and column come from F3's data model
 * (PackSize.sku, PackSize.stock); check them when F3 (app PR #18) merges.
 */
export function setStock(db: FreshDb, sku: string, stock: number): void {
  db.sql(`UPDATE "PackSize" SET stock = ${Math.trunc(stock)} WHERE sku = ${quote(sku)}`);
}

export function stockOf(db: FreshDb, sku: string): number {
  return Number(db.sql(`SELECT stock FROM "PackSize" WHERE sku = ${quote(sku)}`));
}

export function setPrice(db: FreshDb, sku: string, pricePaise: number): void {
  db.sql(`UPDATE "PackSize" SET "pricePaise" = ${Math.trunc(pricePaise)} WHERE sku = ${quote(sku)}`);
}
