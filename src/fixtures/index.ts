import { test as base, expect } from "@playwright/test";
import { BatchApi, HealthApi } from "../api";
import { env } from "../config/env";
import { resetAndSeed, sql } from "../support/db";
import { withDbLock } from "../support/lock";
import { Mailpit } from "../support/mailpit";
import { startMailpit, stopMailpit } from "../support/mailpit-service";
import { AdminBatchesPage, AdminPage, BatchPage, ContactPage, HomePage, LabReportsPage, ProductPage, SiteChrome } from "../pages";

type Fixtures = {
  /** Page objects. Add one line per new page. */
  homePage: HomePage;
  productPage: ProductPage;
  /** Admin screens, already signed in with the local dummy password. */
  adminPage: AdminPage;
  batchPage: BatchPage;
  contactPage: ContactPage;
  /** Header, language switch, footer and WhatsApp button of the current page. */
  site: SiteChrome;
  labReportsPage: LabReportsPage;
  /** Admin batch screens (signs in first on builds that have admin sign-in). */
  adminBatches: AdminBatchesPage;
  /** API clients. */
  healthApi: HealthApi;
  batchApi: BatchApi;
  /** Local mail catcher. */
  mailpit: Mailpit;
  /**
   * Gives the test a freshly reset and seeded database. Only for tests
   * tagged @db-reset (they run one at a time, after the others).
   */
  freshDb: FreshDb;
  /**
   * Takes local email down and brings it back, to test what the shop does
   * when it can't send email. Only for tests tagged @db-reset, which run one
   * at a time after the others. Mailpit is always started again afterwards.
   */
  mailOutage: MailOutage;
};

export type MailOutage = {
  /** Stops the app's Mailpit container: SMTP and the inbox go away. */
  stop(): void;
  /** Starts it again and waits for the inbox to answer. */
  start(): Promise<void>;
};

export type FreshDb = {
  /** Resets and reseeds again, mid-test. */
  reset(): void;
  /** Runs SQL in the local database (setup and checks only). */
  sql(statement: string): string;
};

function requireSerialTag(fixture: string, tags: string[], title: string): void {
  if (!tags.includes("@db-reset")) {
    throw new Error(`"${title}" uses ${fixture} but isn't tagged @db-reset. Add { tag: "@db-reset" } so it runs alone.`);
  }
}

export const test = base.extend<Fixtures>({
  homePage: async ({ page }, use) => use(new HomePage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  adminPage: async ({ page }, use) => {
    const admin = new AdminPage(page);
    await admin.signIn(env.adminPassword);
    await use(admin);
  },
  batchPage: async ({ page }, use) => use(new BatchPage(page)),
  contactPage: async ({ page }, use) => use(new ContactPage(page)),
  site: async ({ page }, use) => use(new SiteChrome(page)),
  labReportsPage: async ({ page }, use) => use(new LabReportsPage(page)),
  adminBatches: async ({ page }, use) => {
    await new AdminPage(page).signIn(env.adminPassword);
    await use(new AdminBatchesPage(page));
  },
  healthApi: async ({ request }, use) => use(new HealthApi(request)),
  batchApi: async ({ request }, use) => use(new BatchApi(request)),
  mailpit: async ({ request }, use) => use(new Mailpit(request, env.mailpitUrl)),

  freshDb: [async ({}, use, testInfo) => {
    requireSerialTag("freshDb", testInfo.tags, testInfo.title);
    // Hold the lock for the whole test, so no other reset can run under it.
    await withDbLock(async () => {
      resetAndSeed(env.appDir);
      await use({
        reset: () => resetAndSeed(env.appDir),
        sql: (statement) => sql(env.appDir, statement),
      });
    });
    // Its own timeout: waiting for the lock mustn't use up the test's 30 s.
  }, { timeout: 300_000 }],

  // No lock of its own: @db-reset tests already run one at a time (one
  // worker, after the other projects), and this can be combined with freshDb.
  mailOutage: [async ({}, use, testInfo) => {
    requireSerialTag("mailOutage", testInfo.tags, testInfo.title);
    try {
      await use({
        stop: () => stopMailpit(env.appDir),
        start: () => startMailpit(env.appDir, env.mailpitUrl),
      });
    } finally {
      // Whatever happened in the test (even a crash right after stop), leave
      // email working for the next one. Always start: it does nothing to a
      // running container, and it waits until the inbox answers, which also
      // covers a container that is still starting.
      await startMailpit(env.appDir, env.mailpitUrl);
    }
  }, { timeout: 120_000 }],
});

export { expect };
