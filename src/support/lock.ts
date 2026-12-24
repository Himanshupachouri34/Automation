import fs from "node:fs";
import path from "node:path";

/**
 * A simple cross-worker lock (an atomic mkdir), so tests that reset the
 * database never run at the same time as each other.
 */
const LOCK_DIR = path.resolve(__dirname, "../../.db-lock");

export async function withDbLock<T>(fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  for (;;) {
    try {
      fs.mkdirSync(LOCK_DIR);
      break;
    } catch {
      // A lock older than 3 minutes belongs to a run that crashed.
      try {
        if (Date.now() - fs.statSync(LOCK_DIR).mtimeMs > 180_000) fs.rmdirSync(LOCK_DIR);
      } catch {
        /* someone else just released it */
      }
      if (Date.now() - started > 300_000) throw new Error("Timed out waiting for the database lock.");
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  try {
    return await fn();
  } finally {
    fs.rmSync(LOCK_DIR, { recursive: true, force: true });
  }
}

export function clearStaleLock(): void {
  fs.rmSync(LOCK_DIR, { recursive: true, force: true });
}
