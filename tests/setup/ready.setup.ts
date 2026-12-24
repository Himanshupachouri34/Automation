import { expect, test as setup } from "@playwright/test";

// First project of every run. The global setup has already waited for the
// shop and reset the database; this records that the shop is up. Its
// teardown project, db-reset, runs after the mobile-ui and api projects
// finish, whether they passed or not.
setup("shop is up and the database is reachable", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
});
