import { expect, type APIRequestContext } from "@playwright/test";

/** A message as Mailpit's API lists it. */
export type MailSummary = {
  ID: string;
  Subject: string;
  To: { Address: string; Name: string }[];
  From: { Address: string; Name: string };
  Created: string;
};

type Address = { Address: string; Name: string };

/** A full message as Mailpit's API returns it (the fields the tests use). */
export type MailMessage = {
  ID: string;
  Subject: string;
  From: Address;
  To: Address[];
  Cc: Address[] | null;
  Bcc: Address[] | null;
  Text: string;
  HTML: string;
  Attachments: { PartID: string; FileName: string; ContentType: string; Size: number }[];
};

/**
 * Talks to Mailpit, the local mail catcher, through its web API
 * (https://mailpit.axllent.org/docs/api-v1/).
 */
export class Mailpit {
  constructor(
    private readonly request: APIRequestContext,
    private readonly baseUrl: string,
  ) {}

  /** Messages matching a Mailpit search, such as `to:"SAMPLE-a@sample.invalid"`. */
  async search(query: string): Promise<MailSummary[]> {
    const res = await this.request.get(`${this.baseUrl}/api/v1/search`, { params: { query } });
    expect(res.ok(), `Mailpit search failed: ${res.status()}`).toBeTruthy();
    return (await res.json()).messages as MailSummary[];
  }

  /** Waits until at least one message matches, then returns the newest. */
  async waitFor(query: string, timeoutMs = 15_000): Promise<MailSummary> {
    let found: MailSummary[] = [];
    await expect
      .poll(async () => (found = await this.search(query)).length, {
        message: `No email in Mailpit matching ${query}`,
        timeout: timeoutMs,
      })
      .toBeGreaterThan(0);
    return found[0];
  }

  /** Full message: HTML and text body, headers and attachments list. */
  async get(id: string): Promise<{ HTML: string; Text: string; Attachments: { FileName: string }[] }> {
    const res = await this.request.get(`${this.baseUrl}/api/v1/message/${id}`);
    expect(res.ok()).toBeTruthy();
    return res.json();
  }

  /** Full message with its recipients, including Bcc, and attachment details. */
  async message(id: string): Promise<MailMessage> {
    const res = await this.request.get(`${this.baseUrl}/api/v1/message/${id}`);
    expect(res.ok()).toBeTruthy();
    return res.json();
  }

  /** Raw bytes of one attachment. */
  async attachment(id: string, partId: string): Promise<Buffer> {
    const res = await this.request.get(`${this.baseUrl}/api/v1/message/${id}/part/${partId}`);
    expect(res.ok()).toBeTruthy();
    return res.body();
  }

  /** Empties the inbox. Only use it in tests that also reset the database. */
  async deleteAll(): Promise<void> {
    const res = await this.request.delete(`${this.baseUrl}/api/v1/messages`);
    expect(res.ok()).toBeTruthy();
  }
}
