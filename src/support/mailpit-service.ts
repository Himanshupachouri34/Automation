import { execFileSync } from "node:child_process";
import { readAppDatabase } from "./db";

/**
 * Stops and starts the app's LOCAL Mailpit container (docker compose service
 * "mailpit"), to test what the shop does when email can't be sent.
 *
 * Safety: only runs when the app's DATABASE_URL is local (the same check as
 * the database reset), and only touches the "mailpit" service of the app's
 * own compose project. Use it through the mailOutage fixture, which runs
 * one test at a time and always starts Mailpit again afterwards.
 */
function compose(appDir: string, args: string[]): void {
  readAppDatabase(appDir); // throws unless the app's setup is local
  execFileSync("docker", ["compose", ...args], { cwd: appDir, stdio: ["ignore", "pipe", "pipe"], timeout: 60_000 });
}

export function stopMailpit(appDir: string): void {
  compose(appDir, ["stop", "mailpit"]);
}

export async function startMailpit(appDir: string, mailpitUrl: string): Promise<void> {
  compose(appDir, ["start", "mailpit"]);
  // Wait until the web API answers, so the next test can read the inbox.
  const deadline = Date.now() + 30_000;
  for (;;) {
    try {
      const res = await fetch(`${mailpitUrl}/api/v1/info`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    if (Date.now() > deadline) throw new Error(`Mailpit didn't come back at ${mailpitUrl}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

export async function isMailpitUp(mailpitUrl: string): Promise<boolean> {
  try {
    return (await fetch(`${mailpitUrl}/api/v1/info`)).ok;
  } catch {
    return false;
  }
}
