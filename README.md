# Automation

Playwright tests (TypeScript) for the [masalaBrandProject](https://github.com/Himanshupachouri34/masalaBrandProject) dummy build: UI flows on a 360 px phone screen, and API tests with Playwright's request client.

Everything runs against the **local** dummy build only: sample data (every value starts with `SAMPLE-`), payments in test mode or the mock gateway, and emails caught by Mailpit. Never put real customer data, real keys or real card or bank details in this repo. It's public.

## What you need

- Node.js 22.18 or newer (`nvm use` reads `.nvmrc`)
- Docker running (the app's Postgres and Mailpit run in it)
- A local checkout of masalaBrandProject, set up with its own `npm run setup`

## Set up once

```bash
git clone https://github.com/Himanshupachouri34/Automation.git
cd Automation
cp .env.example .env          # then set APP_DIR to your masalaBrandProject folder
npm install
npm run install:browsers      # downloads Chromium for Playwright
```

## Run the tests

1. Start the shop in your masalaBrandProject folder:

   ```bash
   npm run services:up                 # Postgres and Mailpit
   npm run build && npm run start      # or: npm run dev
   ```

2. In this folder:

   ```bash
   npm test              # everything
   npm run test:ui       # phone-screen UI tests only
   npm run test:api      # API tests only
   npm run test:headed   # watch the UI tests in a browser window
   npm run report        # open the HTML report from the last run
   ```

   To run one file without the `@db-reset` tests, add `--no-deps`, for example `npx playwright test tests/ui/menu.spec.ts --project=mobile-ui --no-deps`. Without it, the `db-reset` project runs too, because it is the teardown of the `ready` project.

Before the tests start, the run checks that `BASE_URL` is a local address, waits for `/api/health` to report the database up, and resets the database to the app's seed data.

### No local browser? Use Playwright's Docker image

If `npm run install:browsers` can't download Chromium, run the browser in Playwright's official image and point the tests at it:

```bash
npm run browser:docker                                      # terminal 1, leave it running
PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:3001/ npm test   # terminal 2
```

The tests themselves still run on your machine, so the database reset works as usual. Use the image at exactly this tag (`v1.66.1-noble`, matching `@playwright/test` 1.66.1); it's the one the Senior Developer approved.

### Testing an app branch that isn't merged yet

Many features are still on their own branches in masalaBrandProject. To test one without touching your main checkout, give it its own folder, database and port, and share the one Postgres container:

```bash
# in your masalaBrandProject folder
git worktree add ../app-1.2 origin/p0-1.2-label-details
docker compose exec -T postgres psql -U masala -d masala -c "CREATE DATABASE masala_1_2;"
cd ../app-1.2
sed 's#/masala?#/masala_1_2?#' .env.example > .env
npm ci && npx prisma migrate deploy && npx prisma db seed
npm run build && npm run start -- --port 3002

# in this folder
BASE_URL=http://localhost:3002 APP_DIR=../app-1.2 COMPOSE_PROJECT_NAME=masalabrandproject npm test
```

`COMPOSE_PROJECT_NAME` points the reset at the Postgres container your main checkout started (docker compose names it after that folder).

## Settings (`.env`)

| Setting | Default | What it does |
| --- | --- | --- |
| `BASE_URL` | `http://localhost:3000` | Where the shop runs. Must be a local address |
| `APP_DIR` | `../masalaBrandProject` | Your app checkout. Its `.env` and docker compose are used for the database reset |
| `DB_RESET` | `on` | `off` skips the reset before the run (`freshDb` tests still reset) |
| `MAILPIT_URL` | `http://localhost:8025` | Mailpit's web API |
| `APP_WAIT_SECONDS` | `60` | How long to wait for the shop's health check |
| `WORKERS` | Playwright's default | Number of parallel workers |
| `ADMIN_PASSWORD` | `SAMPLE-admin-password` | The local dummy admin password from the app's `.env`. Never a real one |
| `COMPOSE_PROJECT_NAME` | (folder name) | Only when `APP_DIR` is a second checkout, see above |

## How the database is reset

- **Once per run**, before any test (`global-setup.ts`).
- **Per test**, only when a test asks for the `freshDb` fixture and is tagged `@db-reset`. These tests run in the `db-reset` project after all the other tests have finished, whether those passed or failed (it is the teardown of the `ready` project), and one at a time (a lock in `src/support/lock.ts` makes sure of that). `freshDb.reset()` resets again mid-test, and `freshDb.sql("...")` runs a SQL statement for setup or checks.
- **What a reset does:** it empties every app table (the migrations table stays, so the schema doesn't change) with psql inside the app's Postgres container, then runs the app's own `npx prisma db seed`. Sample data lives only in the app's `prisma/seed.ts`; this repo never adds its own copy.
- **Safety:** it refuses to run if the app's `DATABASE_URL` doesn't point at this machine.
- **By hand:** `npm run db:reset`. It runs a TypeScript file directly with Node, so it needs Node 22.18 or newer.

```ts
import { expect, test } from "../../src/fixtures";

test("an order starts from clean data", { tag: "@db-reset" }, async ({ freshDb, page }) => {
  // The database was just reset and reseeded.
  expect(freshDb.sql(`SELECT value FROM "SiteSetting" WHERE key = 'brandName'`)).toBe("SAMPLE-Masala Co.");
  // ...
});
```

## Layout

```
.
├── playwright.config.ts   Projects: ready, mobile-ui (360 px phone), api, db-reset
├── global-setup.ts        Local-URL check, health wait, database reset
├── src/
│   ├── config/env.ts      Reads settings from the shell and .env
│   ├── fixtures/index.ts  The `test` to import: page objects, API clients, mailpit, freshDb
│   ├── pages/             Page objects, one class per page (extend BasePage)
│   ├── api/               API clients, one class per area of the shop's API
│   └── support/
│       ├── db.ts          Database reset and seed
│       ├── lock.ts        Keeps @db-reset tests from overlapping
│       ├── mailpit.ts     Reads emails from Mailpit (search, wait for, read)
│       ├── pending.ts     waitsOnTask(): skips tests for app tasks not built yet
│       └── sample.ts      SAMPLE- test data: emails, phones, names
└── tests/
    ├── setup/             The "ready" project: first check of each run
    ├── ui/                Browser tests on a phone screen
    └── api/               API tests
```

## Writing tests

- Import `test` and `expect` from `src/fixtures`, not from `@playwright/test`, so page objects and helpers are ready to use.
- Add a page object in `src/pages/`, export it from `src/pages/index.ts`, and add a one-line fixture in `src/fixtures/index.ts`.
- Find elements the way a customer sees them: `getByRole`, `getByLabel`, `getByText`. Use `data-testid` only where the app provides one.
- Test data you type into the shop comes from `sample` in `src/support/sample.ts`, so it starts with `SAMPLE-`. The app only sends email to `SAMPLE-...@sample.invalid` addresses.
- Payments: use the app's mock gateway (`PAYMENT_PROVIDER="mock"`, the default) or Razorpay **test mode** with Razorpay's documented test data. Never real cards, UPI IDs or bank logins.
- A test written ahead of an app task that isn't built yet starts with `waitsOnTask("1.4")`. It shows as skipped with the task named; delete the call once the task is merged.
- One spec file per feature, named after the plan item, for example `tests/ui/product-page.spec.ts`.

## Cart to payment (B1 to B5)

Test cases: the qa-2 doc "qa-2 cart to payment test cases (B1-B5)". Each test's title starts with its case ID.

| File | Cases |
| --- | --- |
| `tests/ui/cart.spec.ts` | B1: cart, free-shipping bar, starter combo, stock, saved-cart links |
| `tests/ui/checkout.spec.ts` | B2: guest checkout, email, phone, pincode, delivery range, shipping fee |
| `tests/ui/cod.spec.ts` | B3: cash on delivery, cap, block list, confirmation code |
| `tests/ui/payments.spec.ts` | B4: paying on the pay page with the mock gateway |
| `tests/api/payments.spec.ts` | B4: payment routes |
| `tests/api/failed-payment-reminder.spec.ts` | B4: the failed-payment reminder and its cart link |
| `tests/api/gst-invoice.spec.ts` | B5: GST invoice figures, numbering, email and PDF |

- Cases for app work that isn't merged yet call `waitsOn.*()` from `src/support/waits.ts`, which marks them fixme and names the app branch they wait on. Delete the call when that branch merges.
- Expected tax figures come from `src/support/gst.ts`, the plan's rule written out again, never from the app's code.
- Amounts are read from the shop's settings and catalogue (`src/support/shop.ts`), so the tests keep passing when real values replace the SAMPLE ones. `@db-reset` tests change settings and stock with `src/support/settings.ts`.
- Payments always use the app's mock gateway. The Razorpay test-mode cases wait for the later run with test keys in a local `.env`.

## Branches and pull requests

Code moves **develop → release → master**, as in masalaBrandProject. Branch from `develop` (for example `feature/A2-product-pages`), open the pull request into `develop`, and wait for the Senior Developer's review. No direct pushes to `develop`, `release` or `master`. Run `npm test` before you open a pull request.

Adding an npm package needs the Senior Developer's OK first.
