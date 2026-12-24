import { request, type FullConfig } from "@playwright/test";
import { env, isLocalUrl } from "./src/config/env";
import { resetAndSeed } from "./src/support/db";
import { clearStaleLock } from "./src/support/lock";

/**
 * Runs once before all tests:
 * 1. refuses any BASE_URL that isn't local (tests reset data and send email),
 * 2. waits for the shop's health check, so a stopped app fails fast and clearly,
 * 3. resets and reseeds the local database (unless DB_RESET=off).
 */
export default async function globalSetup(_config: FullConfig): Promise<void> {
  if (!isLocalUrl(env.baseUrl)) {
    throw new Error(`BASE_URL must be a local address for the dummy build, got ${env.baseUrl}.`);
  }
  clearStaleLock();

  const ctx = await request.newContext({ baseURL: env.baseUrl });
  const deadline = Date.now() + env.appWaitSeconds * 1000;
  let last = "no response";
  for (;;) {
    try {
      const res = await ctx.get("/api/health", { timeout: 5_000 });
      const body = await res.json().catch(() => ({}));
      if (res.ok() && body.database === "up") break;
      last = `${res.status()} ${JSON.stringify(body)}`;
    } catch (error) {
      last = (error as Error).message.split("\n")[0];
    }
    if (Date.now() > deadline) {
      await ctx.dispose();
      throw new Error(
        `The shop isn't ready at ${env.baseUrl}/api/health (${last}). Start it first: see README "Run the tests".`,
      );
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }
  await ctx.dispose();

  if (env.dbReset) {
    resetAndSeed(env.appDir);
    console.log(`Reset and reseeded the local database from ${env.appDir}.`);
  }
}
