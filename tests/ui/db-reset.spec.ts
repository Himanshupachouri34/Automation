import { expect, test } from "../../src/fixtures";

// Shows how @db-reset works: the test starts from a database that was just
// reset to the app's seed data, and no other reset runs at the same time.
test("freshDb removes test changes and keeps the seed data", { tag: "@db-reset" }, async ({ freshDb, homePage }) => {
  // The seed's brand name is there after the reset.
  expect(freshDb.sql(`SELECT value FROM "SiteSetting" WHERE key = 'brandName'`)).toBe("SAMPLE-Masala Co.");

  // A change a test makes is gone after the next reset.
  freshDb.sql(`INSERT INTO "SiteSetting"(key, value, "updatedAt") VALUES ('SAMPLE-qa-marker', 'SAMPLE-x', now())`);
  expect(freshDb.sql(`SELECT count(*) FROM "SiteSetting" WHERE key = 'SAMPLE-qa-marker'`)).toBe("1");
  freshDb.reset();
  expect(freshDb.sql(`SELECT count(*) FROM "SiteSetting" WHERE key = 'SAMPLE-qa-marker'`)).toBe("0");
  expect(freshDb.sql(`SELECT value FROM "SiteSetting" WHERE key = 'brandName'`)).toBe("SAMPLE-Masala Co.");

  // And the shop still works on the reset data.
  await homePage.open("en");
  await expect(homePage.heading).toBeVisible();
});
