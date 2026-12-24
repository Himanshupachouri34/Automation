import { test as base, expect } from "@playwright/test";
import { HealthApi } from "../api";
import { env } from "../config/env";
import { resetAndSeed, sql } from "../support/db";
import { withDbLock } from "../support/lock";
import { Mailpit } from "../support/mailpit";
import { AdminPage, HomePage, ProductPage } from "../pages";

type Fixtures = {
  /** Page objects. Add one line per new page. */
  homePage: HomePage;
  productPage: ProductPage;
  /** Admin screens, already signed in with the local dummy password. */
  adminPage: AdminPage;
  /** API clients. */
  healthApi: HealthApi;
  /** Local mail catcher. */
  mailpit: Mailpit;
  /**
   * Gives the test a freshly reset and seeded database. Only for tests
   * tagged @db-reset (they run one at a time, after the others).
   */
  freshDb: FreshDb;
};

export type FreshDb = {
  /** Resets and reseeds again, mid-test. */
  reset(): void;
  /** Runs SQL in the local database (setup and checks only). */
  sql(statement: string): string;
};

export const test = base.extend<Fixtures>({
  homePage: async ({ page }, use) => use(new HomePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  adminPage: async ({ page }, use) => {
    const admin = new AdminPage(page);
    await admin.signIn(env.adminPassword);
    await use(admin);
  },
  healthApi: async ({ request }, use) => use(new HealthApi(request)),
  mailpit: async ({ request }, use) => use(new Mailpit(request, env.mailpitUrl)),

  freshDb: async ({}, use, testInfo) => {
    if (!testInfo.tags.includes("@db-reset")) {
      throw new Error(
        `"${testInfo.title}" uses freshDb but isn't tagged @db-reset. Add { tag: "@db-reset" } so it runs alone.`,
      );
    }
    // Hold the lock for the whole test, so no other reset can run under it.
    await withDbLock(async () => {
      resetAndSeed(env.appDir);
      await use({
        reset: () => resetAndSeed(env.appDir),
        sql: (statement) => sql(env.appDir, statement),
      });
    });
  },
});

export { expect };
