/**
 * Batches the app's seed (prisma/seed.ts, tasks 3.1 to 3.4) puts in the
 * database. Dates are SAMPLE dates. If the seed changes, update this list.
 */
export type SeedBatch = {
  code: string;
  productSlug: string;
  productNameEn: string;
  status: "READY_TO_SELL" | "FAILED" | "DRAFT";
  /** Dates as the English page shows them (en-IN, long). */
  grindDate: string;
  packDate: string;
  bestBefore: string;
  /** Private: must never show on a public page. */
  supplier: string;
  rawLot: string;
};

export const SEED_BATCHES: SeedBatch[] = [
  {
    code: "SAMPLE-HALDI-2612-01",
    productSlug: "sample-haldi",
    productNameEn: "Haldi (Turmeric)",
    status: "READY_TO_SELL",
    grindDate: "2 December 2026",
    packDate: "4 December 2026",
    bestBefore: "3 December 2027",
    supplier: "SAMPLE-Supplier A",
    rawLot: "SAMPLE-LOT-H-0112",
  },
  {
    code: "SAMPLE-HALDI-2611-01",
    productSlug: "sample-haldi",
    productNameEn: "Haldi (Turmeric)",
    status: "READY_TO_SELL",
    grindDate: "5 November 2026",
    packDate: "6 November 2026",
    bestBefore: "5 November 2027",
    supplier: "SAMPLE-Supplier A",
    rawLot: "SAMPLE-LOT-H-0098",
  },
  {
    code: "SAMPLE-HING-2612-01",
    productSlug: "sample-hing",
    productNameEn: "Hing (Asafoetida)",
    status: "READY_TO_SELL",
    grindDate: "8 December 2026",
    packDate: "9 December 2026",
    bestBefore: "8 June 2028",
    supplier: "SAMPLE-Supplier B",
    rawLot: "SAMPLE-LOT-G-0007",
  },
  {
    code: "SAMPLE-MIRCH-2612-01",
    productSlug: "sample-mirch",
    productNameEn: "Lal Mirch (Red Chilli)",
    status: "DRAFT",
    grindDate: "15 December 2026",
    packDate: "16 December 2026",
    bestBefore: "15 December 2027",
    supplier: "SAMPLE-Supplier C",
    rawLot: "SAMPLE-LOT-M-0031",
  },
  {
    code: "SAMPLE-DHANIYA-2612-01",
    productSlug: "sample-dhaniya",
    productNameEn: "Dhaniya (Coriander)",
    status: "FAILED",
    grindDate: "10 December 2026",
    packDate: "11 December 2026",
    bestBefore: "10 December 2027",
    supplier: "SAMPLE-Supplier A",
    rawLot: "SAMPLE-LOT-D-0044",
  },
];

export const READY_BATCHES = SEED_BATCHES.filter((b) => b.status === "READY_TO_SELL");
export const seedBatch = (code: string): SeedBatch => {
  const batch = SEED_BATCHES.find((b) => b.code === code);
  if (!batch) throw new Error(`No seed batch ${code}`);
  return batch;
};

/** A tiny valid PDF for upload tests, stamped SAMPLE. */
export function samplePdf(label = "SAMPLE, NOT A REAL TEST"): Buffer {
  const text = `BT /F1 18 Tf 56 780 Td (${label}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
