import { test } from "@playwright/test";

/**
 * Marks tests for a feature that isn't in the app yet. They show as skipped
 * ("fixme") with the task named, and start running once you delete the call.
 * Written from the task plan, so check selectors when the feature lands.
 */
export function waitsOnTask(task: string, detail = "not built yet"): void {
  test.fixme(true, `Waits on app task ${task}: ${detail}`);
}
