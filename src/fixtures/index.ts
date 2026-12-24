import { test as base, expect } from "@playwright/test";
import { HealthApi } from "../api";
import { env } from "../config/env";
import { resetAndSeed } from "../support/db";
import { withDbLock } from "../support/lock";
import { Mailpit } from "../support/mailpit";
import { HomePage } from "../pages";

type Fixtures = {
  /** Page objects. Add one line per new page. */
  homePage: HomePage;
  /** API clients. */
  healthApi: HealthApi;
  /** Local mail catcher. */
  mailpit: Mailpit;
  /**
   * Gives the test a freshly reset and seeded database. Only for tests
   * tagged @db-reset (they run one at a time, after the others).
   */
  freshDb: void;
};

export const test = base.extend<Fixtures>({
  homePage: async ({ page }, use) => use(new HomePage(page)),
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
      await use();
    });
  },
});

export { expect };
