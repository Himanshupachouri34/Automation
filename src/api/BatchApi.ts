import type { APIRequestContext, APIResponse } from "@playwright/test";

/** Batch and lab report routes (tasks 3.2 to 3.4). */
export class BatchApi {
  constructor(private readonly request: APIRequestContext) {}

  /** Public lab report PDF of a ready batch. */
  report(code: string, download = false): Promise<APIResponse> {
    return this.request.get(`/api/batches/${encodeURIComponent(code)}/report${download ? "?download=1" : ""}`);
  }

  /** The batch-number box's target: answers with a redirect. */
  lookup(code: string, locale: "en" | "hi" = "en"): Promise<APIResponse> {
    return this.request.get(`/${locale}/batch`, { params: { code }, maxRedirects: 0 });
  }

  /** The address printed in the QR code, before the language redirect. */
  qrAddress(code: string): Promise<APIResponse> {
    return this.request.get(`/batch/${encodeURIComponent(code)}`, { maxRedirects: 0, headers: { Accept: "text/html" } });
  }

  /** QR file from admin. */
  qr(code: string, format: "svg" | "png", download = false): Promise<APIResponse> {
    return this.request.get(`/admin/batches/${encodeURIComponent(code)}/qr`, {
      params: { format, ...(download ? { download: "1" } : {}) },
    });
  }

  /** Stored report PDF from admin (drafts too). */
  adminReport(code: string): Promise<APIResponse> {
    return this.request.get(`/admin/batches/${encodeURIComponent(code)}/report`);
  }
}
