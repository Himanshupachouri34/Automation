import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Resets the LOCAL dummy-build database to the app's seed data.
 *
 * How: empties every app table (keeping the migrations table, so the schema
 * stays as it is), then runs the app's own seed (`npx prisma db seed`). This
 * works while the site is running, and the seed file in masalaBrandProject
 * stays the one place sample data lives.
 *
 * Safety: refuses to run unless the app's DATABASE_URL points at this laptop.
 * Only node built-ins are used, so `node src/support/db-cli.ts` can call it
 * outside Playwright.
 */

const TRUNCATE_SQL = `
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('TRUNCATE TABLE %I RESTART IDENTITY CASCADE', r.tablename);
  END LOOP;
END $$;`;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export type DbTarget = { user: string; database: string };

/** Reads DATABASE_URL from the app's .env and checks that it is local. */
export function readAppDatabase(appDir: string): DbTarget {
  const envPath = path.join(appDir, ".env");
  if (!fs.existsSync(envPath)) {
    throw new Error(
      `No .env in ${appDir}. Set APP_DIR to your masalaBrandProject checkout and run its npm run setup first.`,
    );
  }
  const line = fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .find((l) => /^\s*DATABASE_URL\s*=/.test(l));
  if (!line) throw new Error(`DATABASE_URL is missing from ${envPath}.`);
  const raw = line.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "");
  const url = new URL(raw);
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      `Refusing to reset the database: DATABASE_URL points at "${url.hostname}", not this laptop.`,
    );
  }
  return { user: decodeURIComponent(url.username), database: url.pathname.replace(/^\//, "") };
}

function run(cmd: string, args: string[], cwd: string, input?: string): void {
  execFileSync(cmd, args, {
    cwd,
    input,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    timeout: 120_000,
  });
}

/**
 * Runs one SQL statement in the app's local database and returns the
 * output (tab-separated, no headers). For test setup and checks only.
 */
export function sql(appDir: string, statement: string): string {
  const { user, database } = readAppDatabase(appDir);
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "postgres", "psql", "-U", user, "-d", database, "-v", "ON_ERROR_STOP=1", "-qtA"],
    { cwd: appDir, input: statement, stdio: ["pipe", "pipe", "pipe"], timeout: 60_000 },
  )
    .toString()
    .trim();
}

/** Empties the app tables and reloads the app's sample seed data. */
export function resetAndSeed(appDir: string): void {
  const { user, database } = readAppDatabase(appDir);
  try {
    // Runs psql inside the app's own Postgres container (docker compose).
    run(
      "docker",
      ["compose", "exec", "-T", "postgres", "psql", "-U", user, "-d", database, "-v", "ON_ERROR_STOP=1", "-q"],
      appDir,
      TRUNCATE_SQL,
    );
    run("npx", ["prisma", "db", "seed"], appDir);
  } catch (error) {
    const err = error as { stderr?: Buffer; message: string };
    const detail = err.stderr?.toString().trim() || err.message;
    throw new Error(
      `Database reset failed. Is Postgres running (npm run services:up in ${appDir})?\n${detail}`,
    );
  }
}
