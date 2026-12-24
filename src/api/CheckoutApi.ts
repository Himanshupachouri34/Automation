import type { APIRequestContext, APIResponse } from "@playwright/test";
import type { GuestDetails } from "../data/checkout";
import type { CartLine } from "../pages";

/**
 * Test-only checkout route (developer-3, Tech Lead 24 Dec): POST
 * /api/test/checkout calls the same server-side checkout function as the
 * checkout page's Pay button. It exists only when the app runs with
 * E2E_TEST_HOOKS=1. The body is written to match the page's pay step
 * (lines, method, details, shownTotalPaise, locale); check it when the
 * route merges.
 */
export type CheckoutRequest = {
  lines: CartLine[];
  method: "online" | "cod";
  details: GuestDetails;
  shownTotalPaise: number;
  locale: "en" | "hi";
  marketingOptIn?: boolean;
};

export class CheckoutApi {
  constructor(private readonly request: APIRequestContext) {}

  place(body: CheckoutRequest): Promise<APIResponse> {
    return this.request.post("/api/test/checkout", { data: body });
  }
}
