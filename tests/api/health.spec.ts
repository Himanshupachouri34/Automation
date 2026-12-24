import { expect, test } from "../../src/fixtures";

test.describe("API: health check", () => {
  test("GET /api/health reports the database as up", async ({ healthApi }) => {
    const res = await healthApi.get();
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", database: "up" });
  });
});
