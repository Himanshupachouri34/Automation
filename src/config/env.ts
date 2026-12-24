import fs from "node:fs";
import path from "node:path";

/**
 * Reads the run settings. Values come from the shell first, then from a
 * local .env file (copy .env.example). Nothing here is secret: this repo is
 * public and only talks to the local dummy build.
 */
const envFile = path.resolve(__dirname, "../../.env");
if (fs.existsSync(envFile)) {
  // Built into Node 22, so no dotenv package is needed. Shell values win.
  process.loadEnvFile(envFile);
}

function read(name: string, fallback: string): string {
  const value = process.env[name];
  return value === undefined || value === "" ? fallback : value;
}

export const env = {
  /** Where the shop runs. */
  baseUrl: read("BASE_URL", "http://localhost:3000").replace(/\/$/, ""),
  /** Local masalaBrandProject checkout, used to reset and seed the database. */
  appDir: path.resolve(read("APP_DIR", "../masalaBrandProject")),
  /** "on" resets and reseeds the local database before the run. */
  dbReset: read("DB_RESET", "on").toLowerCase() !== "off",
  /** Mailpit web API from the app's docker compose. */
  mailpitUrl: read("MAILPIT_URL", "http://localhost:8025").replace(/\/$/, ""),
  /** Local dummy admin password from the app's .env.example. Never a real one. */
  adminPassword: read("ADMIN_PASSWORD", "SAMPLE-admin-password"),
  /** Seconds to wait for the shop's health check before giving up. */
  appWaitSeconds: Number(read("APP_WAIT_SECONDS", "60")),
} as const;

/** The tests only ever run against a laptop or a container on it. */
export function isLocalUrl(url: string): boolean {
  const host = new URL(url).hostname;
  return ["localhost", "127.0.0.1", "::1", "[::1]", "host.docker.internal"].includes(host);
}
