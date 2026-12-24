/**
 * Reads the text out of a PDF, such as the invoice attached in Mailpit.
 * Uses pdfjs-dist's legacy build, the one meant for Node (approved by the
 * Senior Developer on 24 Dec, devDependency only, pinned). Only ever give it
 * PDFs from the local test app or Mailpit.
 */
export async function pdfText(bytes: Uint8Array): Promise<string> {
  // A variable keeps TypeScript from needing pdfjs-dist's types to compile.
  const specifier = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(specifier)) as {
    getDocument(src: { data: Uint8Array; isEvalSupported: boolean; useSystemFonts: boolean }): {
      promise: Promise<{
        numPages: number;
        getPage(n: number): Promise<{ getTextContent(): Promise<{ items: { str?: string }[] }> }>;
      }>;
    };
  };
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, useSystemFonts: false })
    .promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    pages.push(content.items.map((item) => item.str ?? "").join(" "));
  }
  return pages.join("\n").replace(/\s+/g, " ");
}
