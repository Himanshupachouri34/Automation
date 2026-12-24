// Resets and reseeds the local database from the command line:
//   npm run db:reset
// Used before a Docker run (see README), where the container has no docker CLI.
import path from "node:path";
import fs from "node:fs";
import { resetAndSeed } from "./db.ts";

const envFile = path.resolve(import.meta.dirname, "../../.env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const appDir = path.resolve(process.env.APP_DIR || "../masalaBrandProject");
resetAndSeed(appDir);
console.log(`Local database reset and reseeded from ${appDir}.`);
