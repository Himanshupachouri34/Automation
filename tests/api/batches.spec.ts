import { expect, test } from "../../src/fixtures";
import { READY_BATCHES, SEED_BATCHES } from "../../src/data/batches";

// Batch APIs and addresses (tasks 3.2 to 3.4): the QR address, the lab
// report PDF, the batch-number box's redirect and the admin QR files.

test.describe("3.2 Batch address and QR files", () => {
  for (const batch of SEED_BATCHES) {
    test(`the QR address /batch/${batch.code} goes to the English batch page`, async ({ batchApi }) => {
      const res = await batchApi.qrAddress(batch.code);
      expect([307, 308]).toContain(res.status());
      expect(res.headers()["location"]).toMatch(new RegExp(`/en/batch/${batch.code}$`));
    });
  }

  test("QR as SVG for print", async ({ batchApi }) => {
    const res = await batchApi.qr("SAMPLE-HALDI-2612-01", "svg");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("image/svg+xml");
    expect(res.headers()["content-disposition"]).toBe('inline; filename="SAMPLE-HALDI-2612-01-qr.svg"');
    const svg = await res.text();
    expect(svg).toMatch(/^<svg[\s\S]*<\/svg>\s*$/);
    expect(svg).toContain("<path");
  });

  test("QR as a 1024 px PNG download", async ({ batchApi }) => {
    const res = await batchApi.qr("SAMPLE-HALDI-2612-01", "png", true);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    expect(res.headers()["content-disposition"]).toBe('attachment; filename="SAMPLE-HALDI-2612-01-qr.png"');
    const png = await res.body();
    expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
    // Width and height live in the IHDR chunk at bytes 16 to 23.
    expect(png.readUInt32BE(16)).toBe(1024);
    expect(png.readUInt32BE(20)).toBe(1024);
  });

  test("each batch's QR file is its own", async ({ batchApi }) => {
    const a = await (await batchApi.qr("SAMPLE-HALDI-2612-01", "svg")).text();
    const b = await (await batchApi.qr("SAMPLE-HALDI-2611-01", "svg")).text();
    expect(a).not.toBe(b);
  });

  test("QR for an unknown batch is 404", async ({ batchApi }) => {
    expect((await batchApi.qr("SAMPLE-NOPE-0000-00", "svg")).status()).toBe(404);
  });

  test("a lower-case code in the QR route works", async ({ batchApi }) => {
    expect((await batchApi.qr("sample-haldi-2612-01", "svg")).status()).toBe(200);
  });
});

test.describe("3.3 Lab report PDF", () => {
  for (const batch of READY_BATCHES) {
    test(`${batch.code}: report opens inline as a SAMPLE PDF`, async ({ batchApi }) => {
      const res = await batchApi.report(batch.code);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toBe("application/pdf");
      expect(res.headers()["content-disposition"]).toBe(`inline; filename="${batch.code}-lab-report.pdf"`);
      expect(res.headers()["x-content-type-options"]).toBe("nosniff");
      const body = (await res.body()).toString("latin1");
      expect(body.startsWith("%PDF-")).toBe(true);
      expect(body).toContain("SAMPLE, NOT A REAL TEST");
    });
  }

  test("?download=1 sends the report as a download", async ({ batchApi }) => {
    const res = await batchApi.report("SAMPLE-HALDI-2612-01", true);
    expect(res.headers()["content-disposition"]).toBe('attachment; filename="SAMPLE-HALDI-2612-01-lab-report.pdf"');
  });

  test("no public report for a Failed batch", async ({ batchApi }) => {
    expect((await batchApi.report("SAMPLE-DHANIYA-2612-01")).status()).toBe(404);
  });

  test("no public report for a draft batch", async ({ batchApi }) => {
    expect((await batchApi.report("SAMPLE-MIRCH-2612-01")).status()).toBe(404);
  });

  test("no report for an unknown or badly formed code", async ({ batchApi }) => {
    expect((await batchApi.report("SAMPLE-NOPE-0000-00")).status()).toBe(404);
    expect((await batchApi.report("../../etc/passwd")).status()).toBe(404);
  });

  test("a lower-case code still finds the report", async ({ batchApi }) => {
    expect((await batchApi.report("sample-haldi-2612-01")).status()).toBe(200);
  });

  test("admin can preview a stored report of a Failed batch", async ({ batchApi }) => {
    const res = await batchApi.adminReport("SAMPLE-DHANIYA-2612-01");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("application/pdf");
  });
});

test.describe("3.4 Batch-number box redirect", () => {
  test("a valid code goes to its batch page, upper-cased", async ({ batchApi }) => {
    const res = await batchApi.lookup("  sample-haldi-2612-01 ");
    expect(res.status()).toBe(303);
    expect(res.headers()["location"]).toMatch(/\/en\/batch\/SAMPLE-HALDI-2612-01$/);
  });

  test("Hindi keeps Hindi", async ({ batchApi }) => {
    const res = await batchApi.lookup("SAMPLE-HALDI-2612-01", "hi");
    expect(res.headers()["location"]).toMatch(/\/hi\/batch\/SAMPLE-HALDI-2612-01$/);
  });

  test("a badly formed code goes back to the box with what was typed", async ({ batchApi }) => {
    const res = await batchApi.lookup("HALDI 2612");
    expect(res.status()).toBe(303);
    expect(res.headers()["location"]).toMatch(/\/en\/lab-reports\?invalid=HALDI%202612$/);
  });

  test("an empty box goes to the reports list", async ({ batchApi }) => {
    const res = await batchApi.lookup("");
    expect(res.headers()["location"]).toMatch(/\/en\/lab-reports$/);
  });

  test("a very long input is cut, not echoed back whole", async ({ batchApi }) => {
    const res = await batchApi.lookup("X ".repeat(200));
    const location = decodeURIComponent(res.headers()["location"] ?? "");
    expect(location.length).toBeLessThan(200);
  });
});
