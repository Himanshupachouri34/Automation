import type { APIRequestContext, APIResponse } from "@playwright/test";

/**
 * API clients wrap the shop's routes, one class per area, so tests read as
 * "healthApi.get()" and a route change is fixed in one place.
 */
export class HealthApi {
  constructor(private readonly request: APIRequestContext) {}

  get(): Promise<APIResponse> {
    return this.request.get("/api/health");
  }
}
