import { expect, test } from "../../src/fixtures";
import { isMailpitUp } from "../../src/support/mailpit-service";
import { env } from "../../src/config/env";

// Shows how mailOutage works, for email-down tests such as a failed-payment
// reminder or an invoice email while Mailpit is stopped.
test("mailOutage stops and restarts local email", { tag: "@db-reset" }, async ({ mailOutage, healthApi }) => {
  expect(await isMailpitUp(env.mailpitUrl)).toBe(true);
  mailOutage.stop();
  expect(await isMailpitUp(env.mailpitUrl)).toBe(false);
  // The shop itself keeps running while email is down.
  expect((await healthApi.get()).status()).toBe(200);
  await mailOutage.start();
  expect(await isMailpitUp(env.mailpitUrl)).toBe(true);
});

test("Mailpit comes back even if a test forgets to start it", { tag: "@db-reset" }, async ({ mailOutage }) => {
  mailOutage.stop();
  expect(await isMailpitUp(env.mailpitUrl)).toBe(false);
  // No start(): the fixture starts Mailpit again when the test ends.
});

test("email is back after the outage tests", { tag: "@db-reset" }, async ({ mailpit }) => {
  // Runs after the two tests above in the same file (one worker, in order).
  expect(Array.isArray(await mailpit.search("SAMPLE"))).toBe(true);
});

test("Mailpit comes back even if the test fails right after stopping it", { tag: "@db-reset" }, async ({ mailOutage }) => {
  test.fail(true, "This test fails on purpose, to check the fixture still starts Mailpit.");
  mailOutage.stop();
  throw new Error("SAMPLE-crash mid-outage");
});

test("email is back after the failed outage test", { tag: "@db-reset" }, async ({ mailpit }) => {
  expect(Array.isArray(await mailpit.search("SAMPLE"))).toBe(true);
});
